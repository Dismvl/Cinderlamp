import type { JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { PuzzleId } from "../core/daily";
import { allowPartialTrioShare } from "../core/share";
import { formatRemain, nextRollover } from "../core/time";
import { go, openPuzzle, showToast, useSnap } from "../game/store";
import { PUZZLE_NAME } from "./names";
import { partialShare, ShareCard, trioShare } from "./sharecard";
import { shareText } from "../core/share";
import { TopBar } from "./shell";

const ORDER: PuzzleId[] = ["panes", "lanterns", "candles"];

function finished(status: string | undefined): boolean {
  return status === "solved" || status === "revealed";
}

export function ResultScreen(props: { puzzle: PuzzleId }): JSX.Element {
  const { save, view } = useSnap();
  const result = save.results[view.today]?.[props.puzzle];
  const next = ORDER.find((id) => !finished(save.results[view.today]?.[id]?.status));
  const all = ORDER.every((id) => finished(save.results[view.today]?.[id]?.status));
  const devShare = import.meta.env.DEV && allowPartialTrioShare(true, save.settings.allowPartialTrioShare, all ? 3 : 1);
  const partial = devShare && !all ? partialShare(save, view, props.puzzle) : null;
  return (
    <main class="screen" data-screen="result" data-puzzle={props.puzzle}>
      <TopBar title={PUZZLE_NAME[props.puzzle]} onBack={() => go({ name: "home" })} />
      <h1 class="greeting">{result?.status === "solved" ? `${PUZZLE_NAME[props.puzzle]} is lit` : "Left as it was"}</h1>
      {result && (
        <section class="panel">
          <div class="seal-row">
            <Seal k="Solved" v={result.seals.solved} />
            <Seal k="Clean" v={result.seals.clean} />
            <Seal k="Swift" v={result.seals.swift} />
          </div>
          {props.puzzle === "panes" && result.liveCheck && !result.seals.clean && (
            <p class="help">Clean needs live check off for the whole board.</p>
          )}
        </section>
      )}
      {partial && (
        <section>
          <ShareCard input={partial} />
          <button class="tool" type="button" onClick={() => copyShare(shareText(partial))}>Copy dev share</button>
        </section>
      )}
      <button
        class="play-btn wide"
        data-hit
        type="button"
        onClick={() => {
          if (all) go({ name: "trio" });
          else if (next) openPuzzle(next);
          else go({ name: "home" });
        }}
      >
        {all ? "Today's garden" : next ? "Next" : "Home"}
      </button>
    </main>
  );
}

export function TrioScreen(): JSX.Element {
  const { save, view } = useSnap();
  const input = trioShare(save, view);
  const day = save.results[view.today];
  const seals = ORDER.map((id) => day?.[id]?.seals).filter((seal): seal is NonNullable<typeof seal> => Boolean(seal));
  const [remain, setRemain] = useState(() => formatRemain(nextRollover(new Date()).getTime() - Date.now()));
  useEffect(() => {
    const id = window.setInterval(() => setRemain(formatRemain(nextRollover(new Date()).getTime() - Date.now())), 30000);
    return () => window.clearInterval(id);
  }, []);
  const solved = seals.length === 3 && seals.every((seal) => seal.solved);
  return (
    <main class="screen" data-screen="trio">
      <TopBar title="Today" onBack={() => go({ name: "home" })} />
      <h1 class="greeting">{solved ? "Today's garden is lit" : "Today's set is closed"}</h1>
      {input && <ShareCard input={input} />}
      <div class="legend">
        <span><i class="moon-dot full" /> never changed</span>
        <span><i class="moon-dot half" /> changed once</span>
        <span><i class="moon-dot thin" /> changed 2+</span>
        <span>💡 reveal-locked</span>
      </div>
      <section class="panel">
        <div class="seal-row">
          <Seal k="Solved" v={seals.every((seal) => seal.solved)} />
          <Seal k="Clean" v={seals.every((seal) => seal.clean)} />
          <Seal k="Swift" v={seals.every((seal) => seal.swift)} />
        </div>
      </section>
      {input && (
        <div class="share-actions">
          <button class="play-btn" data-hit type="button" onClick={() => copyShare(shareText(input))}>Copy</button>
        </div>
      )}
      <p class="countdown">Next lamp in {remain}</p>
    </main>
  );
}

function Seal(props: { k: string; v: boolean }): JSX.Element {
  return (
    <div>
      <div class="stat-k">{props.k}</div>
      <div class="yes">{props.v ? "Yes" : "No"}</div>
    </div>
  );
}

async function copyShare(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    showToast("Copied, spoiler-free");
  } catch {
    showToast("Couldn't copy from here");
  }
}
