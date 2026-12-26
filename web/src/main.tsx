import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo";
import "@fontsource/bagel-fat-one/latin-400.css";
import "@fontsource/bagel-fat-one/latin-ext-400.css";
import "./styles.css";
import { AppState } from "./app.tsx";
import { DEMO, go, useAddress } from "./route.tsx";
import { Shared } from "./popcorn.tsx";
import { registerWorker } from "./push.ts";
import { Page } from "./ui.tsx";
import { Add } from "./screens/Add.tsx";
import { Dress } from "./screens/Dress.tsx";
import { Finale } from "./screens/Finale.tsx";
import { History } from "./screens/History.tsx";
import { In, Join, Out, Start } from "./screens/Join.tsx";
import { Nights } from "./screens/Nights.tsx";
import { Now } from "./screens/Now.tsx";
import { Settings } from "./screens/Settings.tsx";
import { Instead } from "./screens/Instead.tsx";
import { Paste } from "./screens/Paste.tsx";
import { Services } from "./screens/Services.tsx";
import { Devices } from "./screens/Devices.tsx";
import { NewSeasons, Shelf } from "./screens/Shelf.tsx";
import { Talk } from "./screens/Talk.tsx";
import { Together } from "./screens/Together.tsx";
import { Over, Try } from "./screens/Try.tsx";
import { Vote } from "./screens/Vote.tsx";

function Screen() {
  const address = useAddress();
  const { pathname, searchParams } = new URL(address, location.origin);
  const [, first, second, third] = pathname.split("/");
  if (first === "join" && second) return <Join code={second} />;
  if (first === "in" && second) return <In token={second} to={searchParams.get("to")} />;
  if (first === "start") return <Start />;
  return (
    <AppState out={(again) => (DEMO ? <Over /> : <Out onIn={again} />)} loading={<Page><main><p className="wait">Loading</p></main></Page>}>
      {first === "" ? <Now />
        : first === "shelf" ? <Shelf />
        : first === "new" ? <NewSeasons />
        : first === "add" ? <Add key={address} to={searchParams.get("to")} then={searchParams.get("then")} />
        : first === "paste" ? <Paste />
        : first === "instead" ? <Instead />
        : first === "services" ? <Services />
        : first === "devices" ? <Devices />
        : first === "vote" ? <Vote />
        : first === "finale" ? <Finale key={address} of={second} />
        : first === "nights" ? <Nights />
        : first === "together" ? <Together />
        : first === "talk" && second ? <Talk key={pathname} id={second} episode={third} />
        : first === "history" ? <History />
        : first === "try" && DEMO ? <Try />
        // Nothing changed in the demo is kept, so it has neither of these.
        : first === "box" && !DEMO ? <Dress fresh={searchParams.has("new")} />
        : first === "settings" && !DEMO ? <Settings />
        : <Lost />}
    </AppState>
  );
}
function Lost() {
  useEffect(() => go("/", true), []);
  return null;
}

registerWorker();
createRoot(document.getElementById("root")!).render(<StrictMode><Shared /><Screen /></StrictMode>);
