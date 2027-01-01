import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo";
import "@fontsource/bagel-fat-one/latin-400.css";
import "@fontsource/bagel-fat-one/latin-ext-400.css";
import "./styles.css";
import { AppState, useApp } from "./app.tsx";
import { Unbroken } from "./broken.tsx";
import { useBringPush } from "./groups.tsx";
import { useIcon } from "./homeScreen.tsx";
import { DEMO, go, inside, useAddress } from "./route.tsx";
import { Shared } from "./popcorn.tsx";
import { keepPictures, openFromPhone } from "./phone.ts";
import { registerWorker, useRead } from "./push.ts";
import { FirstWait } from "./waiting.tsx";
import { Welcome } from "./welcome.tsx";
import { Add } from "./screens/Add.tsx";
import { Ask } from "./screens/Ask.tsx";
import { Decorate } from "./screens/Decorate.tsx";
import { Dress } from "./screens/Dress.tsx";
import { Finale } from "./screens/Finale.tsx";
import { Guest, Invited, NoNight } from "./screens/Guest.tsx";
import { History } from "./screens/History.tsx";
import { Scene } from "./screens/Scene.tsx";
import { In, Join, Out, SignIn, Start } from "./screens/Join.tsx";
import { Nights } from "./screens/Nights.tsx";
import { Now } from "./screens/Now.tsx";
import { Settings } from "./screens/Settings.tsx";
import { SETTINGS } from "./screens/SettingsPages.tsx";
import { Instead } from "./screens/Instead.tsx";
import { Paste } from "./screens/Paste.tsx";
import { Race } from "./screens/Race.tsx";
import { Question, Questions } from "./screens/Question.tsx";
import { Title } from "./screens/Title.tsx";
import { FirstServices } from "./screens/Services.tsx";
import { Shelf } from "./screens/Shelf.tsx";
import { Suggested } from "./screens/Suggested.tsx";
import { Suggestions } from "./screens/Suggestions.tsx";
import { Talk } from "./screens/Talk.tsx";
import { Together } from "./screens/Together.tsx";
import { Over, Try } from "./screens/Try.tsx";
import { Vote } from "./screens/Vote.tsx";
import { Drawings } from "./screens/Drawings.tsx";
import { Week } from "./screens/Week.tsx";
import { Weekly } from "./screens/Weekly.tsx";
import { After } from "./screens/After.tsx";
import { Credits } from "./credits.tsx";
import { wantedPage } from "./wanted.tsx";

function Screen() {
  const address = useAddress();
  const { pathname, searchParams } = new URL(address, location.origin);
  const [, first, second] = pathname.split("/");
  if (first === "join" && second) return <Join code={second} />;
  if (first === "in" && second) return <In token={second} as={searchParams.get("as")} to={searchParams.get("to")} />;
  if (first === "start") return <Start />;
  if (first === "sign-in") return <SignIn as={searchParams.get("as")} />;
  if (first === "guest" && second) return <Invited key={second} code={second} />;
  return (
    <AppState out={(again, noNight) => (DEMO ? <Over /> : noNight ? <NoNight onIn={again} /> : <Out onIn={again} />)} loading={<FirstWait first={first ?? ""} />}>
      <Inside address={address} />
    </AppState>
  );
}
function Inside({ address }: { address: string }) {
  const { s } = useApp();
  const { pathname, searchParams } = new URL(address, location.origin);
  useBringPush();
  useRead(pathname);
  useIcon();
  const [, first, second, third] = pathname.split("/");
  const night =
    first === "together" ? <Together />
    : first === "talk" && second ? <Talk key={pathname} id={second} episode={third} from={searchParams.has("back") ? inside(searchParams.get("back")) : null} />
    : first === "after" && second ? <After key={pathname} id={second} episode={third} back={(searchParams.has("back") && inside(searchParams.get("back"))) || "/"} />
    : first === "credits" && second ? <Credits key={pathname} id={second} episode={third} />
    // Nothing changed in the demo is kept, so it has neither this nor Settings.
    : first === "box" && !DEMO ? <Dress fresh={searchParams.has("new")} over={wantedPage(s, searchParams)} />
    : null;
  // A guest has these and their night, and the server refuses them the rest.
  if (s.visit) return first === "" ? <Guest /> : (night ?? <Lost />);
  if (night) return night;
  const back = searchParams.has("back") ? inside(searchParams.get("back")) : null;
  return first === "" ? <Now />
    : first === "shelf" ? <Shelf />
    : first === "new" ? (second ? <Suggested key={second} id={second} /> : <Suggestions />)
    : first === "add" ? <Add key={address} to={searchParams.get("to")} then={searchParams.get("then")} night={searchParams.get("night")} />
    : first === "paste" ? <Paste />
    : first === "instead" ? <Instead />
    : first === "race" ? <Race />
    : first === "services" ? <FirstServices />
    : first === "vote" ? <Vote />
    : first === "finale" ? <Finale key={address} of={second} />
    : first === "nights" ? <Nights />
    : first === "ask" && second ? <Ask key={address} id={second} kind={third} prize={searchParams.has("prize")} season={searchParams.has("season")} back={back ?? "/"} />
    : first === "question" && second ? <Question key={pathname} id={second} says={third === "happened"} back={back} />
    : first === "questions" && second ? <Questions key={second} id={second} back={back} />
    : first === "weekly" && second ? <Weekly key={second} id={second} at={third} back={back ?? "/"} />
    // A page from before this was everything about it, or a link to one, still goes to /season.
    : (first === "title" || first === "season") && second ? <Title key={second} id={second} back={back} />
    : first === "week" && second && third ? <Week key={pathname} id={second} episode={+third} />
    : first === "drawings" && second ? <Drawings key={second} id={second} />
    : first === "decorate" && second ? <Decorate key={second} id={second} back={back ?? "/"} />
    : first === "scene" && second ? <Scene key={second} id={second} back={back} />
    : first === "history" ? <History />
    : first === "try" && DEMO ? <Try />
    : first === "settings" && !DEMO ? (SETTINGS[second]?.() ?? <Settings />)
    : <Lost />;
}
function Lost() {
  useEffect(() => go("/", true), []);
  return null;
}

registerWorker();
openFromPhone();
keepPictures();
createRoot(document.getElementById("root")!).render(<StrictMode><Unbroken><Shared /><Screen /><Welcome /></Unbroken></StrictMode>);
