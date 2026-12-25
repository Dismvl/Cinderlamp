import type { JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { PuzzleId } from "../core/daily";
import { boardWidthFor } from "../core/layout";
import { formatClock } from "../core/share";
import { puzzleDateFrom } from "../core/time";
import { runCheck, runGiveUp, runHint, runRedo, runUndo } from "../game/commands";
import { addActive, confirmLive, flushActive, getSave, go, now, openHelp, requestLiveCheck, setSheet, timerHold, useSnap } from "../game/store";
import { REVEAL_BOARD_AFTER_MS } from "../core/seals";
import { CandlesBoard, LanternsBoard, PanesBoard } from "./boards";
import { INSTRUCTION, PUZZLE_NAME } from "./names";
import { TopBar } from "./shell";

export function PlayScreen(props: { puzzle: PuzzleId }): JSX.Element {
  const { save, view, sheet } = useSnap();
  const daily = save.dailies[view.today];
  const prog = save.progress[`${view.today}:${props.puzzle}`];
  const [width, setWidth] = useState(() => boardWidthFor(window.innerWidth));
  const [elapsed, setElapsed] = useState(prog?.activeMs ?? 0);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector(".sheet")) return;
      if (event.key === "z") runUndo(props.puzzle);
      else if (event.key === "y") runRedo(props.puzzle);
      else if (event.key === "h") setSheet("hint");
      else if (event.key === "c") runCheck(props.puzzle);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props.puzzle]);
  useEffect(() => {
    const onResize = () => setWidth(boardWidthFor(window.innerWidth));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  useEffect(() => {
    let last = performance.now();
    const timer = window.setInterval(() => {
      const t = performance.now();
      const delta = t - last;
      last = t;
      const current = getSave().progress[`${puzzleDateFrom(now())}:${props.puzzle}`];
      if (!current || current.status !== "in_progress") return;
      if (!document.hidden && !timerHold() && delta > 0 && delta < 2000) addActive(props.puzzle, delta);
      setElapsed(current.activeMs);
    }, 250);
    const flush = () => flushActive();
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.clearInterval(timer);
      flushActive();
      document.removeEventListener("visibilitychange", flush);
    };
  }, [props.puzzle]);

  const title = `${PUZZLE_NAME[props.puzzle]} #${daily?.number ?? "…"}`;
  const trail = (
    <span class="trail">
      {save.settings.timerVisible && <span class="timer">{formatClock(elapsed)}</span>}
      <button class="icon-btn" data-hit type="button" aria-label="How to play" onClick={openHelp}>?</button>
    </span>
  );

  if (!daily || !prog) {
    return (
      <main class="screen" data-screen="play" data-puzzle={props.puzzle}>
        <TopBar title={title} onBack={() => go({ name: "home" })} trailing={trail} />
        <p class="instruction" role="status">Lighting the lamp…</p>
      </main>
    );
  }

  const left = Math.max(0, 1 - prog.hints);
  return (
    <main class="screen play-layout" data-screen="play" data-puzzle={props.puzzle}>
      <TopBar title={title} onBack={() => go({ name: "home" })} trailing={trail} />
      <div>
        <p class="instruction">{INSTRUCTION[props.puzzle]}</p>
        {props.puzzle === "panes" && "fills" in prog && (
          <PanesBoard board={daily.panes} prog={prog} live={save.settings.panesLiveCheck} width={width} />
        )}
        {props.puzzle === "lanterns" && "cells" in prog && <LanternsBoard board={daily.lanterns} prog={prog} width={width} />}
        {props.puzzle === "candles" && "placed" in prog && <CandlesBoard board={daily.candles} prog={prog} width={width} />}
        {prog.hintText && <p class="help" role="status">{prog.hintText}</p>}
      </div>
      <div class="control-col">
        <button class="bar-btn" data-hit type="button" onClick={() => runUndo(props.puzzle)} disabled={!prog.past.length}>Undo</button>
        <button class="bar-btn" data-hit type="button" onClick={() => runRedo(props.puzzle)} disabled={!prog.future.length}>Redo</button>
        <div class="tool-row">
          <button class="tool hint-btn" data-hit type="button" onClick={() => setSheet("hint")}>
            Hint
            <span class="badge">{left}</span>
          </button>
          <button class="tool" data-hit type="button" onClick={() => runCheck(props.puzzle)}>Check</button>
        </div>
        <button class="bar-btn" data-hit type="button" onClick={() => setSheet("more")}>More</button>
      </div>
      {sheet === "hint" && (
        <div class="scrim" onClick={() => setSheet(null)}>
          <div class="sheet" role="dialog" aria-label="Hint" onClick={(event) => event.stopPropagation()}>
            <h2>Hint</h2>
            {left > 0 ? (
              <p>{left} hint left on this board. Peek keeps Swift. Reveal locks one step and the share shows a bulb.</p>
            ) : (
              <p>No ad is available right now. A membership would include unlimited hints. That isn't open yet.</p>
            )}
            <div class="stack">
              <button class="ghost" data-hit type="button" disabled={left <= 0} onClick={() => runHint(props.puzzle, "peek")}>Peek. Show the next step, place nothing.</button>
              <button class="ghost" data-hit type="button" disabled={left <= 0} onClick={() => runHint(props.puzzle, "reveal")}>Reveal. Place that one step and lock it.</button>
              {left <= 0 && (
                <button class="ghost" data-hit type="button" onClick={() => go({ name: "paywall", reason: "hints" })}>Unlimited hints with membership</button>
              )}
              <button class="ghost" data-hit type="button" onClick={() => setSheet(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
      {sheet === "more" && (
        <div class="scrim" onClick={() => setSheet(null)}>
          <div class="sheet" role="dialog" aria-label="More" onClick={(event) => event.stopPropagation()}>
            <h2>More</h2>
            <div class="stack">
              {props.puzzle === "panes" && (
                <button class="ghost" data-hit type="button" onClick={() => requestLiveCheck(!save.settings.panesLiveCheck)}>
                  Live check is {save.settings.panesLiveCheck ? "on" : "off"}
                </button>
              )}
              <button class="ghost" data-hit type="button" onClick={() => runGiveUp(props.puzzle)}>
                Reveal the board{prog.activeMs < REVEAL_BOARD_AFTER_MS ? ". Available after 3 minutes" : ""}
              </button>
              <button class="ghost" data-hit type="button" onClick={() => setSheet(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
      {sheet === "confirm-live" && <LiveConfirm />}
    </main>
  );
}

export function LiveConfirm(): JSX.Element {
  return (
    <div class="scrim">
      <div class="sheet" role="dialog" aria-label="Live check">
        <h2>Turn on live check?</h2>
        <p>Today's board won't be able to earn a Clean seal. You can turn it off again, but Clean is only awarded if it stayed off the whole time.</p>
        <div class="stack">
          <button class="play-btn" data-hit type="button" onClick={() => confirmLive(true)}>Turn on</button>
          <button class="bar-btn" data-hit type="button" onClick={() => confirmLive(false)}>Not now</button>
        </div>
      </div>
    </div>
  );
}
