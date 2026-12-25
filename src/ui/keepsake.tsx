import type { ComponentChildren, JSX } from "preact";

/** Shared keepsake results layout for the five hub games. */
export function ResultsLayout(props: {
  screen: string;
  title: string;
  headline: string;
  keepsake: ComponentChildren;
  stats: { label: string; value: string }[];
  streak?: number;
  coins?: string;
  note?: string;
  share: string;
  header?: ComponentChildren;
  mode?: string;
  children?: ComponentChildren;
}): JSX.Element {
  return (
    <main class="screen results-shared" data-screen={props.screen} data-results="yes" data-mode={props.mode}>
      {props.header}
      <p class="kicker">{props.title}</p>
      <div class="results-keepsake" data-keepsake="yes">{props.keepsake}</div>
      <h1 class="greeting">{props.headline}</h1>
      {props.note && <p class="help">{props.note}</p>}
      <section class="panel results-stats">
        {props.stats.map((stat) => (
          <div class="stat-row" key={stat.label}>
            <span class="stat-k">{stat.label}</span>
            <span class="stat-v">{stat.value}</span>
          </div>
        ))}
        {props.streak != null && props.streak > 0 && <p class="streak-pill" data-streak={props.streak}>{props.streak}-day streak</p>}
        {props.coins && <p class="help" data-coins-line="yes">{props.coins}</p>}
      </section>
      <pre class="share-card share-card-offscreen" data-share-card="text" aria-label={props.share}>{props.share}</pre>
      <div class="result-actions" data-actions>{props.children}</div>
    </main>
  );
}

export function KeepsakeArt(props: { src: string; alt: string }): JSX.Element {
  return <img class="keepsake-art" src={props.src} alt={props.alt} width="160" height="120" />;
}
