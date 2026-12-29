import { useState } from "react";
import { useApp } from "../app.tsx";
import { titleIn } from "../asking.tsx";
import { KindList, KindMark, ThingsField, Wins, WordsField, enoughThings, useKinds } from "../kinds.tsx";
import { Box } from "../popcorn.tsx";
import { Prompt } from "../prompt.tsx";
import { A, go } from "../route.tsx";
import { Back, Field, Page, Sure, title } from "../ui.tsx";
import { KINDS, STARTER, isKind } from "../../../shared/kinds.ts";
import { type AnswerKind, FEWEST_CHOICES, isNames, linesOf } from "../../../shared/questions.ts";
import type { Title } from "../../../shared/types.ts";
import { type ItemId, MOST_PEOPLE, MOST_WEEKLY, type WeeklyAsk, itemName, itemOn } from "../../../shared/weekly.ts";

const starting = (kind: AnswerKind, words: string, pass: boolean): WeeklyAsk => ({ kind, words, pass, list: kind === "list" ? STARTER : [], minutes: null });

/** `/weekly/:title`: sets up the questions that ask themselves before every episode. `/add` picks what kind another one is, a kind's own name is for writing one, and a number is for changing the one in that place. Nothing is saved until the main button on the first page. */
export function Weekly({ id, at, back }: { id: string; at?: string; back: string }) {
  const { s, act, busy } = useApp();
  const t = titleIn(s, id), was = t?.weekly, running = !!was?.asks.length;
  const kinds = useKinds(t);
  const [people, setPeople] = useState(was?.people.join("\n") ?? "");
  const [changed, setChanged] = useState<WeeklyAsk[] | null>(running ? was!.asks : null);
  if (!t || t.kind !== "show") {
    return (
      <Page>
        <Back title="Weekly questions" to={back} />
        <main><p>You can only set these up for a show while it's on.</p></main>
      </Page>
    );
  }
  // Until something is changed, it's what suits the show, and the first of those is for the item.
  const asks = changed ?? kinds?.asks.map((a, i) => starting(a.kind, a.words, i === 0)) ?? null;
  const to = (page: string | number = "") => `/weekly/${id}${page === "" ? "" : `/${page}`}?${new URLSearchParams({ back })}`;
  const item = itemOn(t);
  if (asks && at === "add") {
    return (
      <Page of={t}>
        <Back title="What kind of question?" to={to()} />
        <main>{kinds ? <KindList kinds={Object.keys(KINDS) as AnswerKind[]} fits={kinds.fits} kind={t.kind} to={to} /> : <p className="g wait">Loading</p>}</main>
      </Page>
    );
  }
  const place = at && /^\d+$/.test(at) ? +at : null, one = isKind(at) ? starting(at, "", false) : place !== null ? asks?.[place] : undefined;
  if (asks && one) {
    // Only one of them can be for the item, so it goes from the one that was.
    const put = (a: WeeklyAsk) => { const rest = a.pass ? asks.map((x) => ({ ...x, pass: false })) : asks; setChanged(place === null ? [...rest, a] : rest.map((x, i) => (i === place ? a : x))); go(to(), true); };
    return <Edit key={at} t={t} item={item} was={place === null ? null : one} start={one} asked={asks.filter((_, i) => i !== place).map((a) => a.words)} back={to(place === null ? "add" : "")} onSave={put} onRemove={() => { setChanged(asks.filter((_, i) => i !== place)); go(to(), true); }} />;
  }
  const names = linesOf(people), needs = !!asks?.some((a) => isNames(a.kind)), called = itemName(item);
  const save = async (asks: WeeklyAsk[]) => { if (await act(`/titles/${id}/weekly`, { people: names, asks: asks.map((a) => ({ ...a, minutes: a.kind === "when" ? (kinds?.minutes ?? a.minutes) : null })) })) go(back); };
  const same = running && JSON.stringify([was!.people, was!.asks]) === JSON.stringify([names, asks]);
  const row = (a: WeeklyAsk, i: number) => <Prompt key={i} href={to(i)} left={<KindMark kind={a.kind} />} head={a.words} text={KINDS[a.kind].name} />;
  const main = asks?.findIndex((a) => a.pass) ?? -1, more = !!asks && asks.length < MOST_WEEKLY;
  return (
    <Page of={t}>
      <Back title="Weekly questions" to={back} label="Cancel" />
      <main>
        <div className="lines">
          <span className="b">{title(t)}</span>
          <span>Everyone guesses the answers before each new episode. You only have to set this up once.</span>
        </div>
        <section className="prompts" aria-label={`For the ${called}`}>
          <Box of={{ ...s.people.find((p) => p.id === s.me.id)!, left: item, spent: undefined }} size="8rem" clear label={`You holding the ${called}`} style={{ alignSelf: "center" }} />
          <h2>For the {called}</h2>
          <p>Whoever wins this one holds the {called} until somebody else wins it.</p>
          <ItemDoes item={item} />
          {!asks ? <p className="g wait">Loading</p> : main < 0 ? <p className="b">No question is for it.</p> : row(asks[main], main)}
        </section>
        <section className="prompts" aria-label="Just for fun">
          <h2>Just for fun</h2>
          {asks?.map((a, i) => i !== main && row(a, i))}
          {more && <A href={to("add")} className="btn">Add a question</A>}
        </section>
        {needs && (
          <div className="stack">
            <Field label="Who's on the show?" hint="Put each name on its own line. These are the names people pick from.">{(x) => <textarea id={x} rows={6} value={people} onChange={(e) => setPeople(e.target.value)} />}</Field>
            {!names.length && !!kinds?.cast.length && <Sure ask="Fill in the main characters" warn="This can name somebody you haven't met yet." yes="Fill them in" no="Don't" onYes={() => setPeople(kinds.cast.join("\n"))} />}
          </div>
        )}
        {needs && names.length > MOST_PEOPLE && <p>That's {names.length} names. The most there can be is {MOST_PEOPLE}.</p>}
        {needs && names.length < FEWEST_CHOICES && <p>Add at least {FEWEST_CHOICES} names to {running ? "save" : "start"}.</p>}
        <button className="btn main tall" disabled={busy || !asks?.length || same || (needs && (names.length < FEWEST_CHOICES || names.length > MOST_PEOPLE))} onClick={() => void save(asks!)}>{running ? "Save changes" : "Start weekly questions"}</button>
        {running && <button type="button" className="btn" disabled={busy} onClick={() => void save([])}>Stop weekly questions</button>}
      </main>
    </Page>
  );
}
/** What there is to do with the ones that do something. */
const ItemDoes = ({ item }: { item: ItemId }) =>
  item === "scroll" ? <p>They can vote someone off the island with it, until the next night starts.</p> : item === "outlast" ? <p>It's a fire starter you can tap to throw sparks.</p> : null;

/** Writing one, or changing it. */
function Edit({ t, item, was, start, asked, back, onSave, onRemove }: { t: Title; item: ItemId; was: WeeklyAsk | null; start: WeeklyAsk; asked: string[]; back: string; onSave: (a: WeeklyAsk) => void; onRemove: () => void }) {
  const [words, setWords] = useState(start.words), [list, setList] = useState(start.list.join("\n")), [pass, setPass] = useState(start.pass);
  const { kind } = start, called = itemName(item), typed = words.replace(/\s+/g, " ").trim(), twice = asked.some((x) => x.toLowerCase() === typed.toLowerCase());
  const open = !!was && !!t.weekly?.asks.some((a) => a.words === was.words);
  return (
    <Page of={t}>
      <Back title={KINDS[kind].name} to={back} label={was ? "Cancel" : "Back"} />
      <main>
        <WordsField kind={kind} words={words} onWords={setWords} />
        {twice && <p>You already ask that one every week.</p>}
        {open && typed !== was.words && <p>Changing the question clears the guesses that haven't locked.</p>}
        {kind === "list" && <ThingsField list={list} onList={setList} />}
        <Wins kind={kind} />
        {isNames(kind) && <p>People pick from the names of who's on the show. You add those on the page before this.</p>}
        <button type="button" role="switch" aria-checked={pass} className="flip" onClick={() => setPass(!pass)}>
          <span className="tight"><span className="b">This one is for the {called}</span><span>Only one question can be</span></span>
          <i />
        </button>
        <button type="button" className="btn main tall" disabled={!typed || twice || (kind === "list" && !enoughThings(list))} onClick={() => onSave({ ...start, words: typed, list: kind === "list" ? linesOf(list) : [], pass })}>{was ? "Done" : "Add this question"}</button>
        {was && <button type="button" className="btn" onClick={onRemove}>Remove this question</button>}
      </main>
    </Page>
  );
}
