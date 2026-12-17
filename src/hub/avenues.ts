export type AvenueId = "mirrorwick" | "starpeaks" | "ember" | "almanac";

export interface AvenueDef {
  id: AvenueId;
  /** One-line hook. The display name comes from names.json. */
  hook: string;
  ready: boolean;
  /** Optional illustrated card. Absent until the art manifest file is in public/. */
  image: string | null;
  glyph: string;
  fallback: string;
}

export const AVENUES: readonly AvenueDef[] = [
  {
    id: "mirrorwick",
    hook: "One pour, two worlds.",
    ready: true,
    image: "/art/avenues/mirrorwick.webp",
    glyph: "/glyphs/glyph-mirrorwick.svg",
    fallback: "fallback-mirrorwick",
  },
  {
    id: "starpeaks",
    hook: "Clear the peaks, one rank at a time.",
    ready: false,
    image: "/art/avenues/starpeaks.webp",
    glyph: "/glyphs/glyph-weekend.svg",
    fallback: "fallback-starpeaks",
  },
  {
    id: "ember",
    hook: "Slide the lanterns. Matching numbers merge.",
    ready: true,
    image: "/art/avenues/ember.webp",
    glyph: "/glyphs/glyph-tile.svg",
    fallback: "fallback-ember",
  },
  {
    id: "almanac",
    hook: "One word from today's garden.",
    ready: false,
    image: "/art/avenues/almanac.webp",
    glyph: "/glyphs/glyph-all.svg",
    fallback: "fallback-almanac",
  },
];

export function avenueById(id: AvenueId): AvenueDef {
  return AVENUES.find((avenue) => avenue.id === id) ?? AVENUES[0]!;
}
