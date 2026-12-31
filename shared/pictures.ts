/** The sharp version of a tall picture. */
export const sharp = (art: string | null | undefined) => art?.replace("/medium_portrait/", "/original_untouched/").replace("/t_cover_big/", "/t_720p/").replace("/t/p/w342/", "/t/p/w780/") ?? null;
