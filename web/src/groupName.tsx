import { useApp } from "./app.tsx";
import { GroupSwitch } from "./groups.tsx";
import { ICONS, Icon, Name } from "./ui.tsx";

/** The group's name at the top of Now, which is also how you get to your other groups. */
export function GroupName() {
  const { s } = useApp(), name = s.group.name;
  // The arrow stays on the last word's line.
  const cut = name.lastIndexOf(" ") + 1;
  return (
    <Name as="h1" most={1.9} tail={1} show={
      <GroupSwitch className="group-name" plain={name}>
        {name.slice(0, cut)}
        <span className="last">{name.slice(cut)}<Icon d={ICONS.down} size={20} /></span>
      </GroupSwitch>
    }>{name}</Name>
  );
}
