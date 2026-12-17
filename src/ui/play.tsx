import type { JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { PuzzleId } from "../core/daily";
import { ensureDaily, go, useSnap } from "../game/store";
import { INSTRUCTION, PUZZLE_NAME } from "./names";
import { TopBar } from "./shell";

/** Milestone 1 stand-in. The board arrives with the mechanic. */
export function PlayScreen(props: { puzzle: PuzzleId }): JSX.Element {
  const { save, view } = useSnap();
  const [ready, setReady] = useState(Boolean(save.dailies[view.today]));
  useEffect(() => {
    let live = true;
    void ensureDaily(view.today).then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, [view.today]);
  const daily = save.dailies[view.today];
  const size = !daily ? "" : props.puzzle === "panes" ? `${daily.panes.n}×${daily.panes.n}` : props.puzzle === "lanterns" ? `${daily.lanterns.n}×${daily.lanterns.n}` : `${daily.candles.hours} hours`;
  return (
    <main class="screen" data-screen="play" data-puzzle={props.puzzle}>
      <TopBar title={`${PUZZLE_NAME[props.puzzle]} #${daily?.number ?? "…"}`} onBack={() => go({ name: "home" })} />
      <p class="instruction">{INSTRUCTION[props.puzzle]}</p>
      <section class="panel lighting" aria-live="polite">
        {ready && daily ? <p>Today's board is {size}. The pieces are on the way.</p> : <p>Lighting the lamp…</p>}
      </section>
    </main>
  );
}
