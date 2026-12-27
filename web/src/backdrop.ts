// What the drawings behind the scenery (camp.ts, room.ts) have in common.

/** It goes on far past the picture (WIDE, shared/scenery.ts) on each side, for a window that's much wider than it's tall, and the things are in the middle of it. */
export const FROM = -760, TO = 1530;
/** Something that comes back every `apart`, all the way across. */
export const across = (apart: number, draw: (x: number, i: number) => string) => Array.from({ length: Math.ceil((TO - FROM) / apart) }, (_, i) => draw(FROM + i * apart, i)).join("");
