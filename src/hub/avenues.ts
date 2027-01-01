export type AvenueId = "mirrorwick" | "starpeaks" | "ember" | "almanac" | "blockgame";

export interface AvenueArt {
  file: string;
  alt: string;
  focal: { x: number; y: number };
}

export interface AvenueDef {
  id: AvenueId;
  hook: string;
  ready: boolean;
  image: string | null;
  art: AvenueArt;
  glyph: string;
  fallback: string;
}

export const AVENUES: readonly AvenueDef[] = [
  {
    id: "mirrorwick",
    hook: "One pour, two worlds.",
    ready: true,
    image: "/art/v1/cards/card-mirrorwick@1x.webp",
    art: {
      file: "card-mirrorwick",
      alt: "Mirrorwick: twin rows of glowing glass vials reflected in a misty pond at night.",
      focal: { x: 0.5, y: 0.5 },
    },
    glyph: "/art/v1/glyphs/glyph-mirrorwick.svg",
    fallback: "fallback-mirrorwick",
  },
  {
    id: "starpeaks",
    hook: "Clear the peaks, one rank at a time.",
    ready: true,
    image: "/art/v1/cards/card-starpeaks@1x.webp",
    art: {
      file: "card-starpeaks",
      alt: "Starpeaks: a TriPeaks tableau of cards beneath a twilight constellation sky, with a crescent moon card.",
      focal: { x: 0.5, y: 0.42 },
    },
    glyph: "/art/v1/glyphs/glyph-starpeaks.svg",
    fallback: "fallback-starpeaks",
  },
  {
    id: "ember",
    hook: "Slide the lanterns. Matching numbers merge.",
    ready: true,
    image: "/art/v1/cards/card-ember2048@1x.webp",
    art: {
      file: "card-ember2048",
      alt: "Ember 2048: terraced glowing lantern tiles rising to a sunburst-gold tile at the top.",
      focal: { x: 0.5, y: 0.45 },
    },
    glyph: "/art/v1/glyphs/glyph-ember2048.svg",
    fallback: "fallback-ember",
  },
  {
    id: "almanac",
    hook: "One word from today's garden.",
    ready: true,
    image: "/art/v1/cards/card-almanac@1x.webp",
    art: {
      file: "card-almanac",
      alt: "Almanac: an open botanical field book lit by starlight beside carved letter stones.",
      focal: { x: 0.5, y: 0.5 },
    },
    glyph: "/art/v1/glyphs/glyph-almanac.svg",
    fallback: "fallback-almanac",
  },
  {
    id: "blockgame",
    hook: "Kindle rows and columns.",
    ready: true,
    image: "/art/v1/cards/card-fyrn@1x.webp",
    art: {
      file: "card-fyrn-wide",
      alt: "Fyrn: a stone hearth ring holding smouldering coal blocks in the four wax colours under a night sky.",
      focal: { x: 0.5, y: 1 },
    },
    glyph: "/art/v1/wordmark/wordmark-fyrn-transparent.svg",
    fallback: "fallback-fyrn",
  },
];

export function avenueById(id: AvenueId): AvenueDef {
  return AVENUES.find((avenue) => avenue.id === id) ?? AVENUES[0]!;
}
