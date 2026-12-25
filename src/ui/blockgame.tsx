import type { JSX } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { puzzleNumber } from "../core/time";
import { go, openPaywall, showToast, updateSave, useSnap } from "../game/store";
import { isAdFree } from "../hub/account";
import {
  CONTINUE_COST,
  DAILY_TARGET,
  Game,
  PIECES,
  SWAP_COST,
  TIER_NAMES,
  TIER_SCORES,
  boardRows,
  dailyTier,
  fits,
} from "../games/blockgame/engine";
import {
  beginRun,
  currentRun,
  playContinue,
  playPlace,
  playSwap,
  resumeOrBegin,
  retryDaily,
  shareCard,
} from "../games/blockgame/session";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const GLYPH = ["◆", "●", "▲", "■"] as const;

export function BlockgameScreen(props: { mode: "daily" | "endless" }): JSX.Element {
  const { save, view } = useSnap();
  const [slot, setSlot] = useState<number | null>(null);
  const [hover, setHover] = useState<{ row: number; col: number } | null>(null);
  const today = view.today;

  useEffect(() => {
    updateSave((draft) => {
      const next = resumeOrBegin({ account: draft.account, hub: draft.hub }, props.mode, today);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  }, [props.mode, today]);

  const run = currentRun(save.hub, props.mode);
  const game = run ? Game.fromState(run) : null;
  const rows = game ? boardRows(game.board, game.dew) : [];
  const over = game?.over() ?? false;
  const piece = slot != null && game ? game.tray[slot] : null;

  const preview = useMemo(() => {
    if (piece == null || !hover || !game) return null;
    const ok = fits(game.board, piece, hover.row, hover.col);
    const cells = new Set(PIECES[piece]!.cells.map(([dr, dc]) => `${hover.row + dr},${hover.col + dc}`));
    return { ok, cells };
  }, [piece, hover, game]);

  function placeAt(row: number, col: number): void {
    if (slot == null) return;
    const current = currentRun(save.hub, props.mode);
    const live = current ? Game.fromState(current) : null;
    const pieceIndex = live?.tray[slot];
    if (!live || pieceIndex == null || !fits(live.board, pieceIndex, row, col)) return;
    updateSave((draft) => {
      const next = playPlace({ account: draft.account, hub: draft.hub }, props.mode, slot, row, col, new Date().toISOString(), new Set());
      draft.account = next.account;
      draft.hub = next.hub;
    });
    setSlot(null);
    setHover(null);
  }

  if (!run || !game) {
    return (
      <main class="screen" data-screen="blockgame">
        <TopBar title={AVENUE_NAME.blockgame} onBack={() => go({ name: "home" })} />
      </main>
    );
  }

  const best = props.mode === "endless" ? save.hub.blockgame.endlessBestScore : save.hub.blockgame.dailyBestScore;
  const tier = dailyTier(run.score);
  const capFull = (save.hub.coinDay?.earned ?? 0) >= 30;

  return (
    <main class="screen blockgame" data-screen="blockgame" data-mode={props.mode}>
      <TopBar title={AVENUE_NAME.blockgame} onBack={() => go({ name: "home" })} />
      <p class="bg-score">
        <span>Score {run.score}</span>
        {props.mode === "daily" ? <span>Target {DAILY_TARGET}</span> : <span>Best {best}</span>}
        <span>{run.combo >= 2 ? `Smoldering combo ×${run.combo}` : `Combo ${run.combo}`}</span>
      </p>
      {props.mode === "daily" && (
        <div class="bg-meter" aria-label={`Score ${run.score} of ${DAILY_TARGET}`}>
          <span style={{ width: `${Math.min(100, (run.score / DAILY_TARGET) * 100)}%` }} />
        </div>
      )}
      {props.mode === "daily" && run.targetReached && !over && (
        <p class="bg-banner" data-banner="kindled">Kindled · Daily complete</p>
      )}
      <div
        class="bg-board"
        role="grid"
        aria-label="Hearth"
        onPointerLeave={() => setHover(null)}
      >
        {rows.map((line, row) =>
          [...line].map((cell, col) => {
            const key = `${row},${col}`;
            const mark = preview?.cells.has(key) ? (preview.ok ? "ghost" : "blocked") : "";
            return (
              <button
                key={key}
                type="button"
                class={`bg-cell ${cell === "#" || cell === "*" ? "filled" : ""} ${cell === "o" || cell === "*" ? "dew" : ""} ${mark}`}
                data-cell={cell}
                aria-label={`Row ${row + 1}, column ${col + 1}`}
                onPointerEnter={() => setHover({ row, col })}
                onClick={() => placeAt(row, col)}
              />
            );
          }),
        )}
      </div>
      <div class="bg-tray" aria-label="Tray">
        {game.tray.map((pieceIndex, index) => (
          <button
            key={index}
            type="button"
            class={`bg-slot ${slot === index ? "on" : ""}`}
            data-slot={index}
            disabled={pieceIndex == null}
            aria-pressed={slot === index}
            aria-label={pieceIndex == null ? "Empty slot" : PIECES[pieceIndex]!.id}
            onClick={() => setSlot(index)}
          >
            {pieceIndex != null && <PieceMark piece={pieceIndex} />}
          </button>
        ))}
      </div>
      {props.mode === "endless" && slot != null && game.tray[slot] != null && (
        <button
          class="play-btn"
          type="button"
          data-hit
          onClick={() => {
            updateSave((draft) => {
              const result = playSwap({ account: draft.account, hub: draft.hub }, slot, new Date().toISOString(), `swap-${run.swapsUsed}-${slot}`);
              draft.account = result.books.account;
              draft.hub = result.books.hub;
              if (!result.ok) showToast("Not enough Coins");
            });
          }}
        >
          Swap · {SWAP_COST} Coins
        </button>
      )}
      {props.mode === "daily" && (
        <button class="play-btn ghost" type="button" data-hit onClick={() => go({ name: "blockgame", mode: "endless" })}>
          Endless
        </button>
      )}
      <button
        class="play-btn ghost"
        type="button"
        data-hit
        onClick={() => openPaywall("no-ads")}
      >
        No Ads · $2.99
      </button>
      {isAdFree(save.account, "blockgame") && <p class="help">No Ads is on for this game.</p>}
      {over && props.mode === "daily" && (
        <section class="panel" data-sheet="no-room">
          <p>No more room</p>
          <ol class="bg-flames" aria-label="Daily flame stages">
            {TIER_SCORES.map((score, index) => {
              const stage = index + 1;
              const lit = tier >= stage;
              return (
                <li key={score} data-stage={lit ? "lit" : "outline"} data-flame={TIER_NAMES[stage]}>
                  <span class={`bg-flame shape-${stage}`} aria-hidden="true" />
                  <span>{TIER_NAMES[stage]} · {score}</span>
                </li>
              );
            })}
          </ol>
          {tier < 3 && <p class="help">{TIER_NAMES[tier + 1]} starts at {TIER_SCORES[tier as 0 | 1 | 2]}.</p>}
          {capFull && <p class="help">Today's daily Coins are complete.</p>}
          <p class="help">{shareCard(run, puzzleNumber(today))}</p>
          <button class="play-btn" type="button" data-hit onClick={() => updateSave((draft) => {
            const next = retryDaily({ account: draft.account, hub: draft.hub }, today);
            draft.account = next.account;
            draft.hub = next.hub;
          })}>Try again</button>
          <button class="play-btn ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
        </section>
      )}
      {over && props.mode === "endless" && (
        <section class="panel" data-sheet="no-room">
          <p>No more room</p>
          <p class="help">{shareCard(run, puzzleNumber(today))}</p>
          {run.continuesUsed < 1 && (
            <button class="play-btn" type="button" data-hit onClick={() => updateSave((draft) => {
              const result = playContinue({ account: draft.account, hub: draft.hub }, new Date().toISOString(), `continue-${run.runSeed}`);
              draft.account = result.books.account;
              draft.hub = result.books.hub;
              if (!result.ok) showToast("Not enough Coins");
            })}>Rekindle · {CONTINUE_COST} Coins</button>
          )}
          <button class="play-btn" type="button" data-hit onClick={() => updateSave((draft) => {
            const next = beginRun({ account: draft.account, hub: draft.hub }, "endless", today);
            draft.account = next.account;
            draft.hub = next.hub;
          })}>New run</button>
          <button class="play-btn ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
        </section>
      )}
    </main>
  );
}

function PieceMark(props: { piece: number }): JSX.Element {
  const piece = PIECES[props.piece]!;
  const tone = props.piece % 4;
  return (
    <span class="bg-piece" data-tone={tone} aria-hidden="true">
      {piece.cells.map(([r, c]) => (
        <span key={`${r}-${c}`} style={{ gridRow: r + 1, gridColumn: c + 1 }}>{GLYPH[tone]}</span>
      ))}
    </span>
  );
}
