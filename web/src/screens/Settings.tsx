import { useApp } from "../app.tsx";
import { calendarText } from "../conflicts.tsx";
import { useGroups } from "../groups.tsx";
import { useHome } from "../have.tsx";
import { useIconRow } from "../homeScreen.tsx";
import { installed } from "../phone.ts";
import { Box } from "../popcorn.tsx";
import { useNotifications } from "../notifications.tsx";
import { A } from "../route.tsx";
import { Does, Part, Row, Standing, useSamePlace } from "../settingsParts.tsx";
import { useShakeChoice } from "../shaking.ts";
import { Back, ICONS, LOGO, Page, useSend } from "../ui.tsx";
import { hoursText, listText } from "../../../shared/rules.ts";

/**
 * A short list that says how everything is now, sorted by who a change is for, with those people's boxes standing on it. Each row opens a page of its own
 * (SettingsPages.tsx). The owner's choice, 27 December 2026, over rows that open in place, a tab for each of you, your TV and the group, and everything
 * open on one long page, as it was before. A red button is only for something that needs doing.
 */
export function Settings() {
  const { s, me, name } = useApp();
  useSamePlace();
  const home = useHome();
  const others = s.people.filter((p) => p.id !== me.id), together = s.people.filter((p) => p.household === me.household);
  const beside = together.filter((p) => p.id !== me.id);
  const services = s.group.services[me.household], playsOn = s.group.playsOn[me.household];
  const icon = useIconRow();
  const groups = useGroups();
  const alerts = useNotifications();
  const shakes = useShakeChoice("Shaking is on. Try it on Now.");
  const invite = useSend({ text: `Join ${s.group.name}:`, path: s.group.inviteUrl });
  const had = (list: string[] | null | undefined) => (!list ? "Not picked yet" : list.length ? listText(list) : "None");
  return (
    <Page tab="/settings" lay="cards">
      <Back title="Settings" />
      <main className="parts">
        <div>
          <Part name="You" whose={<Box of={me} size="6rem" lively idles />} more={<A href="/box" className="btn small">Change your popcornhead</A>}>
            <Row to="/settings/name" head="Name and email" now={[me.name, s.me.email || "No email yet"]} fix={!s.me.email && <A href="/settings/name" className="btn main small">Add email</A>} />
            {alerts.any && <Row to="/settings/notifications" head="Notifications" now={alerts.now} fix={alerts.can && alerts.on === false && <button type="button" className="btn main small" disabled={alerts.busy} onClick={alerts.flip}>Turn on</button>} />}
            <Row to="/settings/calendar" head="Calendar" now={calendarText(s.calendar)} />
            {icon && <Row to="/settings/icon" head={icon.head} now={icon.now} />}
          </Part>
          <Part name="Your TV" says={beside.length ? `Changes here are for ${listText(beside.map((p) => p.name))} too.` : undefined} whose={<Standing people={together} />}>
            {others.length > 0 && <Row to="/settings/tv" head="Who uses this TV" now={beside.length ? home[0].toUpperCase() + home.slice(1) : "Just you"} />}
            <Row to="/settings/services" head="Streaming services" now={had(services)} />
            <Row to="/settings/devices" head="Game devices" now={had(playsOn)} />
          </Part>
        </div>
        <div>
          <Part name="The group" says="Changes here are for everyone." whose={<Standing people={s.people} />}>
            <Row to="/settings/people" head="People" now={listText([me, ...others].map((p) => name(p.id)))} />
            <Does head="Invite someone" now="Send the link they can join with" icon={ICONS.share} onClick={() => void invite()} />
            <Row to="/settings/group" head="Group name" now={s.group.name} />
            <Row to="/settings/nights" head="Dates" now={[`${hoursText(s.group.nightMinutes / 60)} a session`, `${s.group.tz.split("/").pop()!.replace(/_/g, " ")} time`]} />
            {s.wants.drawer && s.wants.list.length + s.wants.later.length > 0 && <Row to="/box?wanted" head="What people would like to wear" />}
          </Part>
          <Part name="The app" whose={<img className="logo" src={LOGO} alt="" />}>
            <Row to="/settings/groups" head="Your groups" now={!groups ? "" : groups.length ? listText([s.group.name, ...groups.map((g) => g.group)]) : "Only this one"} />
            <Row to="/settings/demo" head="Try the demo" now="With pretend people" />
            {shakes && <Does head={shakes.label} now="Shake your phone, and everything on Now flies about" icon={shakes.icon} onClick={shakes.run} />}
            {installed() && <Does head="Reload" now="If something looks wrong or out of date" icon={ICONS.again} onClick={() => location.reload()} />}
            <Row to="/settings/credits" head="Where the info comes from" />
            <Row to="/settings/out" head="Sign out on this device" />
          </Part>
        </div>
      </main>
    </Page>
  );
}
