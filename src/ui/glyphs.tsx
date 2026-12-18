import type { JSX } from "preact";

export function Glyph(props: { color: number; class?: string }): JSX.Element {
  const color = props.color;
  return (
    <svg class={props.class ?? "glyph"} viewBox="0 0 20 20" aria-hidden="true">
      {color === 1 && <circle cx="10" cy="10" r="7.2" />}
      {color === 2 && <path d="M10 1.8 18.2 17.4 H1.8 Z" />}
      {color === 3 && <rect x="3" y="3" width="14" height="14" rx="1.5" />}
      {color !== 1 && color !== 2 && color !== 3 && <path d="M10 1.5 18.5 10 10 18.5 1.5 10 Z" />}
    </svg>
  );
}

export function colorName(index: number): string {
  return ["Rose", "Iris", "Marigold", "Seafoam"][index] ?? "colour";
}
