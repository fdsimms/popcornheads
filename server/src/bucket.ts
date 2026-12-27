import { createHash, createHmac } from "node:crypto";
import { type IncomingMessage, request as overHttp } from "node:http";
import { request as overHttps } from "node:https";
import { Readable, type Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { Files } from "./files.ts";

// Photos and videos from the chat, in storage that speaks S3, which Fly's (Tigris) and Cloudflare's (R2) both do. A request is signed here
// rather than by Amazon's own package, because it takes a page of code and that package is most of what a small machine has room for.
// How to sign one: https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html

export interface Keys {
  /** "https://fly.storage.tigris.dev", without the bucket. */
  endpoint: string;
  bucket: string;
  region: string;
  id: string;
  secret: string;
}

/** Where everything in the bucket is. On this computer a bucket can't be part of the name, so it's in the path there. */
export function placeIn({ endpoint, bucket }: Pick<Keys, "endpoint" | "bucket">): { origin: string; path: string } {
  const at = new URL(endpoint);
  return at.hostname === "localhost" || at.hostname === "127.0.0.1" ? { origin: at.origin, path: `/${bucket}` } : { origin: `${at.protocol}//${bucket}.${at.host}`, path: "" };
}

const hex = (x: string) => createHash("sha256").update(x).digest("hex");
const hmac = (key: string | Buffer, x: string) => createHmac("sha256", key).update(x).digest();
/** As S3 wants it: everything but letters, digits and "-_.~". */
const encoded = (x: string) => encodeURIComponent(x).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** The headers to send with a request, signature and all. `path` is as it's sent, and `body` is what its hash is. */
export function signed({ id, secret, region }: Pick<Keys, "id" | "secret" | "region">, now: Date, method: string, host: string, path: string, query: [string, string][], more: Record<string, string>, body = "UNSIGNED-PAYLOAD"): Record<string, string> {
  const at = now.toISOString().replace(/[-:]|\.\d+/g, ""), day = at.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const headers: Record<string, string> = { ...more, host, "x-amz-content-sha256": body, "x-amz-date": at };
  const names = Object.keys(headers).sort(), list = names.join(";");
  const asked = query.map(([k, v]) => `${encoded(k)}=${encoded(v)}`).sort().join("&");
  const whole = [method, path, asked, ...names.map((k) => `${k}:${headers[k].trim()}`), "", list, body].join("\n");
  const key = [day, region, "s3", "aws4_request"].reduce<Buffer | string>((k, x) => hmac(k, x), `AWS4${secret}`);
  const signature = hmac(key, ["AWS4-HMAC-SHA256", at, scope, hex(whole)].join("\n")).toString("hex");
  return { ...headers, authorization: `AWS4-HMAC-SHA256 Credential=${id}/${scope},SignedHeaders=${list},Signature=${signature}` };
}

/** One page of what's in it, and what to ask with for the next. Every name is one of ours, so none has anything in it that's written another way here. */
export function readList(xml: string): { names: { name: string; at: number }[]; next: string | null } {
  const of = (tag: string, x: string) => new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(x)?.[1] ?? "";
  const names = [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map(([, x]) => ({ name: of("Key", x), at: Date.parse(of("LastModified", x)) }));
  const next = of("NextContinuationToken", xml).replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
  return { names, next: of("IsTruncated", xml) === "true" && next ? next : null };
}

/** How long to wait while nothing at all is happening. */
const SILENT = 30_000;
/** Something that new may still be on its way to being said, so it isn't cleared away. */
const NEW = 86_400_000;

export function bucket(keys: Keys, now: () => Date): Files {
  const { origin, path: root } = placeIn(keys), { protocol, host, hostname, port } = new URL(origin);
  async function send(method: string, name: string, { query = [], headers = {}, body, clean }: { query?: [string, string][]; headers?: Record<string, string>; body?: Uint8Array | Readable; clean?: Transform } = {}): Promise<IncomingMessage> {
    const path = `${root}/${name.split("/").map(encoded).join("/")}`;
    const { "content-length": length, ...rest } = headers;
    const asked = query.length ? `?${query.map(([k, v]) => `${encoded(k)}=${encoded(v)}`).join("&")}` : "";
    const req = (protocol === "http:" ? overHttp : overHttps)({
      method, hostname, port: port || undefined, path: path + asked, timeout: SILENT,
      headers: { ...signed(keys, now(), method, host, path, query, rest), ...(length !== undefined && { "content-length": length }) },
    });
    const answer = new Promise<IncomingMessage>((done, fail) => req.on("response", done).on("error", fail).on("timeout", () => req.destroy(new Error("nothing came back"))));
    // It's waited for below, unless what's being sent goes wrong first, and then that's what's told.
    answer.catch(() => {});
    if (body instanceof Readable) await (clean ? pipeline(body, clean, req) : pipeline(body, req));
    else req.end(body);
    return answer;
  }
  const text = async (r: IncomingMessage) => Buffer.concat(await r.toArray()).toString();
  /** When it isn't one of the answers that's expected, says so with what the storage said about it. */
  async function expect(r: IncomingMessage, ...fine: number[]): Promise<IncomingMessage> {
    if (fine.includes(r.statusCode!)) return r;
    throw new Error(`the storage answered ${r.statusCode}: ${/<Code>([^<]*)/.exec(await text(r))?.[1] ?? "nothing more"}`);
  }
  const done = async (r: IncomingMessage) => void r.resume();
  return {
    put: async (name, bytes, type) => done(await expect(await send("PUT", name, { headers: { "content-type": type, "content-length": String(bytes.length) }, body: bytes }), 200)),
    async get(name) {
      const r = await expect(await send("GET", name), 200, 404);
      if (r.statusCode === 404) return void r.resume(), null;
      return Buffer.concat(await r.toArray());
    },
    remove: async (name) => done(await expect(await send("DELETE", name), 200, 204, 404)),
    async sweep(keep) {
      const going: string[] = [], old = now().getTime() - NEW;
      for (let next: string | null = ""; next !== null; ) {
        const page = readList(await text(await expect(await send("GET", "", { query: [...(next ? [["continuation-token", next] as [string, string]] : []), ["list-type", "2"]] }), 200)));
        for (const { name, at } of page.names) if (at < old && !keep.has(name)) going.push(name);
        next = page.next;
      }
      // After the whole list, so taking something out of it can't move what's on the next page.
      for (const name of going) await this.remove(name);
    },
    big: {
      put: async (name, size, body, type, clean) => done(await expect(await send("PUT", name, { headers: { "content-type": type, "content-length": String(size) }, body, clean }), 200)),
      async open(name, range) {
        const r = await expect(await send("GET", name, { headers: range ? { range } : {} }), 200, 206, 404, 416);
        if (r.statusCode === 404) return void r.resume(), null;
        // Whoever is watching can stop partway for as long as they like.
        r.socket.setTimeout(0);
        const pass = ["content-length", "content-range"].flatMap((k) => (r.headers[k] ? [[k, String(r.headers[k])]] : []));
        return { status: r.statusCode as 200 | 206 | 416, headers: Object.fromEntries(pass), body: r };
      },
      async has(name) {
        const r = await expect(await send("HEAD", name), 200, 404);
        r.resume();
        return r.statusCode === 200;
      },
    },
  };
}

/** From the names `fly storage create` saves them under. Without all of them there isn't one. */
export function keysIn(env: Record<string, string | undefined>): Keys | null {
  const { AWS_ENDPOINT_URL_S3: endpoint, BUCKET_NAME: name, AWS_ACCESS_KEY_ID: id, AWS_SECRET_ACCESS_KEY: secret, AWS_REGION: region = "auto" } = env;
  return endpoint && name && id && secret ? { endpoint, bucket: name, id, secret, region } : null;
}
