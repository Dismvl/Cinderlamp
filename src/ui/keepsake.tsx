import type { ComponentChildren, JSX } from "preact";
import type { SaveV2 } from "../core/persist";

/** Shared keepsake results layout for the five hub games. */
export function ResultsLayout(props: {
  screen: string;
  title: string;
  headline: string;
  subline?: string;
  keepsake: ComponentChildren;
  stats: { label: string; value: string; class?: string }[];
  lantern: string;
  streak?: number;
  coins?: string;
  note?: string;
  share: string;
  header?: ComponentChildren;
  mode?: string;
  attrs?: Record<string, string | number>;
  children?: ComponentChildren;
}): JSX.Element {
  return (
    <main
      class="screen results-shared result-enter"
      data-screen={props.screen}
      data-results="yes"
      data-mode={props.mode}
      {...props.attrs}
    >
      {props.header}
      <p class="kicker">{props.title}</p>
      <div class="results-keepsake" data-keepsake="yes">{props.keepsake}</div>
      <h1 class="greeting">{props.headline}</h1>
      {props.subline && <p class="help results-subline">{props.subline}</p>}
      {props.note && <p class="help">{props.note}</p>}
      <section class="panel results-stats">
        {props.stats.map((stat) => (
          <div class="stat-row" key={stat.label}>
            <span class="stat-k">{stat.label}</span>
            <span class={`stat-v ${stat.class ?? ""}`.trim()}>{stat.value}</span>
          </div>
        ))}
        {props.streak != null && props.streak > 0 && <p class="streak-pill" data-streak={props.streak}>{props.streak}-day streak</p>}
        {props.coins && <p class="help" data-coins-line="yes">{props.coins}</p>}
      </section>
      <p class="help lantern-progress" data-lantern-progress="yes">{props.lantern}</p>
      <pre class="share-card share-card-offscreen" data-share-card="text" aria-label={props.share}>{props.share}</pre>
      <div class="result-actions" data-actions>{props.children}</div>
    </main>
  );
}

export function KeepsakeArt(props: { src: string; alt: string }): JSX.Element {
  return <img class="keepsake-art" src={props.src} alt={props.alt} />;
}

export function lanternProgressLine(save: SaveV2, today: string): string {
  const count = Math.min(2, (save.hub.cleared[today] ?? []).length);
  if (count >= 2) return "Today's lantern · Full Lantern";
  if (count >= 1) return "Today's lantern · Hub Light";
  return "Today's lantern · Not yet lit";
}
