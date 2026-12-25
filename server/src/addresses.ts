import { lookup } from "node:dns";
import { isIP } from "node:net";

// A browser says where its notifications go, so that address could be anything. The server must never be pointed at
// something private: the host's internal network, localhost, a home network. The check runs inside the connection's own DNS
// lookup, so a name can't be public for the check and private for the request.

/** True for an address the internet can route to; false for loopback, private, link-local and the like. */
export function isPublicAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // carrier-grade NAT
    if (a === 169 && b === 254) return false; // link-local, cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 192 && b === 0) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    if (a >= 224) return false; // multicast and reserved
    return true;
  }
  if (v === 6) {
    const s = ip.toLowerCase();
    if (s === "::" || s === "::1") return false;
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s);
    if (mapped) return isPublicAddress(mapped[1]);
    // The same address written in hex, which is how a URL's host comes out ("::ffff:7f00:1" is 127.0.0.1).
    const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(s);
    if (hex) {
      const [hi, lo] = [parseInt(hex[1], 16), parseInt(hex[2], 16)];
      return isPublicAddress(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    // Other addresses that carry an IPv4 one inside them: the rest of ::/96, and 6to4.
    if (s.startsWith("::") || s.startsWith("2002:")) return false;
    const first = parseInt(s.split(":")[0] || "0", 16);
    if ((first & 0xfe00) === 0xfc00) return false; // unique local, including Fly's fdaa::/16
    if ((first & 0xffc0) === 0xfe80) return false; // link-local
    if ((first & 0xff00) === 0xff00) return false; // multicast
    if (s.startsWith("64:ff9b:") || s.startsWith("2001:db8:")) return false;
    return true;
  }
  return false;
}

/** A DNS lookup for a connection's own use that refuses a name with a private address. */
export function publicLookup(hostname: string, options: { all?: boolean }, callback: (...args: any[]) => void) {
  // Node asks for one address or, when it tries IPv4 and IPv6 in turn, for all of them.
  lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    const list = addresses as unknown as { address: string; family: number }[];
    if (!list.length || list.some((a) => !isPublicAddress(a.address))) {
      return callback(Object.assign(new Error("private address"), { code: "EPRIVATE" }));
    }
    if (options.all) callback(null, list);
    else callback(null, list[0].address, list[0].family);
  });
}

/**
 * What the lookup never sees: a web address with an unusual port, or with a private address written straight into it, where
 * there's no name to look up. False for either.
 */
export function mayConnect(url: URL): boolean {
  if (url.port && url.port !== "80" && url.port !== "443") return false;
  const literal = url.hostname.replace(/^\[|\]$/g, "");
  return !isIP(literal) || isPublicAddress(literal);
}
