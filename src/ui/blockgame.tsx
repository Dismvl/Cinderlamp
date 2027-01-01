import type { JSX } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { HUB_V1_EPOCH, puzzleNumber } from "../core/time";
import { go, showToast, updateSave, useSnap } from "../game/store";
import { motionReduced } from "../feel/flight";
import { activeEntry } from "../hub/account";
import { playDay } from "../hub/archive";
import { coverageDates, earliestCleared, hubSnapshot } from "../hub/light";
import { KeepsakeArt, lanternProgressLine, ResultsLayout } from "./keepsake";
import {
  CONTINUE_COST,
  DAILY_TARGET,
  Game,
  N,
  PIECES,
  SWAP_COST,
  TIER_NAMES,
  TIER_SCORES,
  boardRows,
  comboLabel,
  comboMult,
  dailyCoinsEarned,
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
import { FyrnShareCard } from "./fyrnshare";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const TONE = ["rose", "iris", "marigold", "seafoam"] as const;
const GLYPH = ["diamond", "circle", "triangle", "square"] as const;
const STAGE_FILE = ["kindled", "glowing", "blazing"] as const;

export function BlockgameScreen(props: { mode: "daily" | "endless" }): JSX.Element {
  const { save, view } = useSnap();
  const [slot, setSlot] = useState<number | null>(null);
  const [hover, setHover] = useState<{ row: number; col: number } | null>(null);
  const [banner, setBanner] = useState(false);
  const [clearing, setClearing] = useState<{ cells: Set<string>; lines: number; bloom: number; paint: number[] } | null>(null);
  const today = playDay(save, view.today, "blockgame");
  const reduced = motionReduced(save.settings.reducedMotion);
  const pieceStyle = activeEntry(save.account, "blockgame", "piece-style")?.id ?? "";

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
  const paint = run?.paint ?? [];

  const preview = useMemo(() => {
    if (piece == null || !hover || !game) return null;
    const ok = fits(game.board, piece, hover.row, hover.col);
    const cells = new Set(PIECES[piece]!.cells.map(([dr, dc]) => `${hover.row + dr},${hover.col + dc}`));
    return { ok, cells };
  }, [piece, hover, game]);

  useEffect(() => {
    if (!run?.targetReached || over || props.mode !== "daily") return;
    setBanner(true);
    const hold = reduced ? 2000 : 2400;
    const fade = window.setTimeout(() => setBanner(false), hold);
    return () => window.clearTimeout(fade);
  }, [run?.targetReached, over, props.mode, reduced]);

  function placeAt(row: number, col: number): void {
    if (slot == null || !game || !run) return;
    const pieceIndex = game.tray[slot];
    if (pieceIndex == null || !fits(game.board, pieceIndex, row, col)) return;
    const probe = Game.fromState(run);
    const beforePaint = paint.slice();
    const result = probe.place(slot, row, col);
    if (result && result.lines > 0) {
      const cells = new Set<string>();
      for (const rr of result.rows) for (let cc = 0; cc < N; cc++) cells.add(`${rr},${cc}`);
      for (const cc of result.cols) for (let rr = 0; rr < N; rr++) cells.add(`${rr},${cc}`);
      const shown = beforePaint.slice();
      for (const [dr, dc] of PIECES[pieceIndex]!.cells) shown[(row + dr) * N + col + dc] = pieceIndex % 4;
      setClearing({ cells, lines: result.lines, bloom: result.bloom, paint: shown });
      window.setTimeout(() => setClearing(null), reduced ? 200 : 420);
    }
    updateSave((draft) => {
      const next = playPlace({ account: draft.account, hub: draft.hub }, props.mode, slot, row, col, new Date().toISOString(), new Set());
      draft.account = next.account;
      draft.hub = next.hub;
    });
    setSlot(null);
    setHover(null);
  }

  const header = (
    <TopBar
      title={AVENUE_NAME.blockgame}
      mark={<img class="fyrn-wordmark" src="/art/v1/wordmark/wordmark-fyrn-transparent.svg" alt={AVENUE_NAME.blockgame} />}
      onBack={() => go({ name: "home" })}
      trailing={
        <button class="icon-btn" data-hit type="button" aria-label="Settings" onClick={() => go({ name: "settings" })}>
          ⚙
        </button>
      }
    />
  );

  if (!run || !game) {
    return (
      <main class="screen" data-screen="blockgame">
        {header}
      </main>
    );
  }

  if (over) return <FyrnResults mode={props.mode} run={run} header={header} />;

  const best = props.mode === "endless" ? save.hub.blockgame.endlessBestScore : save.hub.blockgame.dailyBestScore;
  const fill = Math.min(100, (run.score / 1200) * 100);
  const moteCount = clearing ? Math.min(16, 10 + (clearing.bloom > 0 ? 3 : 0)) : 0;

  return (
    <main class="screen blockgame" data-screen="blockgame" data-mode={props.mode} data-theme-skin={pieceStyle.endsWith("kindled_coal_bed") ? "coal" : "default"}>
      {header}
      <p class="bg-kicker">{props.mode === "daily" ? "DAILY · TARGET 200" : "ENDLESS"}</p>
      <div class="bg-stats">
        <div>
          <p class="bg-stat-label">SCORE</p>
          <p class="bg-stat-value">{run.score}</p>
        </div>
        <div class="bg-stat-right">
          {props.mode === "daily" ? (
            <>
              <p class="bg-stat-label">Daily clear 200</p>
              <p class="bg-stat-side">{run.score >= DAILY_TARGET ? `${TIER_NAMES[dailyTier(run.score)] ?? "Kindled"} · Daily complete` : `${run.score} / 200`}</p>
            </>
          ) : (
            <>
              <p class="bg-stat-label">BEST</p>
              <p class="bg-stat-side">{best}</p>
            </>
          )}
        </div>
      </div>
      {props.mode === "daily" && (
        <>
          <div class="bg-meter" aria-label={`Score ${run.score} of 1200`}>
            <span class="bg-meter-fill" style={{ width: `${fill}%` }} />
            {TIER_SCORES.map((mark) => (
              <i key={mark} class={`bg-mark ${run.score >= mark ? "on" : ""}`} style={{ left: `${(mark / 1200) * 100}%` }} data-mark={mark} />
            ))}
          </div>
          {best > 0 && (
            <div class="pb-bar" data-pb="fyrn" aria-label={`Personal best ${run.score} of ${best}`}>
              <span style={{ width: `${Math.min(100, (run.score / best) * 100)}%` }} />
            </div>
          )}
        </>
      )}
      {props.mode === "endless" && best > 0 && (
        <div class="pb-bar" data-pb="fyrn" aria-label={`Personal best ${run.score} of ${best}`}>
          <span style={{ width: `${Math.min(100, (run.score / best) * 100)}%` }} />
        </div>
      )}
      <div class="bg-combo">
        <span data-combo={run.combo}>{comboLabel(run.combo)}</span>
        <span class="bg-embers" aria-hidden="true">
          {Array.from({ length: 7 }, (_, index) => <i key={index} class={index < Math.min(7, run.combo) ? "on" : ""} />)}
        </span>
      </div>
      <div class="bg-well">
        {banner && props.mode === "daily" && (
          <p class={`bg-banner ${reduced ? "reduced" : ""}`} data-banner="kindled">
            <img src="/art/v2/flame-stages/flame-kindled-lit.svg" alt="" width="22" height="22" />
            Kindled · Daily complete
          </p>
        )}
        {clearing && !reduced && (
          <span class="bg-motes" aria-hidden="true">
            {Array.from({ length: moteCount }, (_, index) => <i key={index} style={{ ["--i" as string]: String(index) }} />)}
          </span>
        )}
        {clearing && (
          <p class="bg-clear-label">
            {clearing.lines === 1 ? "Kindled" : `${clearing.lines} lines kindled`}
            {clearing.bloom > 0 ? ` · ${clearing.bloom === 1 ? "Dewdrop kindled · +25" : `${clearing.bloom} dewdrops kindled · +${clearing.bloom * 25}`}` : ""}
          </p>
        )}
        <div class="bg-board" role="grid" aria-label="Hearth" onPointerLeave={() => setHover(null)}>
          {rows.map((line, row) =>
            [...line].map((cell, col) => {
              const key = `${row},${col}`;
              const idx = row * N + col;
              const mark = preview?.cells.has(key) ? (preview.ok ? "ghost" : "blocked") : "";
              const lit = clearing?.cells.has(key) ?? false;
              const toneIndex = lit ? (clearing?.paint[idx] ?? 0) : (paint[idx] ?? 0);
              const filled = lit || cell === "#" || cell === "*";
              const dew = cell === "o" || cell === "*" || (lit && (cell === "o" || cell === "*"));
              const covered = filled && (cell === "*" || (lit && cell === "*"));
              return (
                <button
                  key={key}
                  type="button"
                  class={`bg-cell ${filled ? "filled" : ""} ${dew && !filled ? "dew" : ""} ${covered ? "covered" : ""} ${lit ? "kindling" : ""} ${mark}`}
                  data-cell={cell}
                  data-tone={filled ? TONE[toneIndex] ?? "rose" : undefined}
                  aria-label={`Row ${row + 1}, column ${col + 1}`}
                  onPointerEnter={() => setHover({ row, col })}
                  onClick={() => placeAt(row, col)}
                >
                  {filled && <Coal tone={TONE[toneIndex] ?? "rose"} glyph={GLYPH[toneIndex] ?? "diamond"} />}
                  {dew && !filled && <Dew kind="unlit" />}
                  {covered && <Dew kind="covered" />}
                  {lit && cell === "*" && <Dew kind="kindled" />}
                </button>
              );
            }),
          )}
        </div>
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
      <div class="bg-actions">
        {props.mode === "endless" && (
          <button
            class="play-btn ghost"
            type="button"
            data-hit
            disabled={slot == null}
            onClick={() => {
              if (slot == null) return;
              updateSave((draft) => {
                const result = playSwap({ account: draft.account, hub: draft.hub }, slot, new Date().toISOString(), `swap-${run.swapsUsed}-${slot}`);
                draft.account = result.books.account;
                draft.hub = result.books.hub;
                if (!result.ok) showToast("Not enough Coins");
              });
            }}
          >
            Swap · {SWAP_COST}
          </button>
        )}
        {props.mode === "daily" && (
          <button class="play-btn ghost" type="button" data-hit onClick={() => go({ name: "blockgame", mode: "endless" })}>Endless</button>
        )}
        <button class="play-btn ghost" type="button" data-hit onClick={() => go({ name: "settings" })}>Settings</button>
        <button class="play-btn ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
      </div>
    </main>
  );
}

function FyrnResults(props: { mode: "daily" | "endless"; run: NonNullable<ReturnType<typeof currentRun>>; header: JSX.Element }): JSX.Element {
  const { save, view } = useSnap();
  const run = props.run;
  const tier = dailyTier(run.score);
  const share = shareCard(run, puzzleNumber(view.today, HUB_V1_EPOCH));
  const coins = dailyCoinsEarned(tier);
  const earned = save.hub.coinDay?.earned ?? coins;
  const best = save.hub.blockgame.endlessBestScore;
  const from = earliestCleared(save.hub.cleared) ?? view.today;
  const trioResults = Object.entries(save.results).map(([date, day]) => ({
    date,
    panes: day.panes?.status === "solved" ? "solved" : "miss",
    lanterns: day.lanterns?.status === "solved" ? "solved" : "miss",
    candles: day.candles?.status === "solved" ? "solved" : "miss",
  }));
  const covered = coverageDates({ today: view.today, from, cleared: save.hub.cleared, opens: save.opens, trioResults });
  const streak = hubSnapshot({ today: view.today, cleared: save.hub.cleared, covered }).streaks.blockgame.current;
  const headline = tier === 3 ? "Blazing!" : tier === 2 ? "Glowing!" : tier === 1 ? "Kindled" : "The coals cooled";
  return (
    <ResultsLayout
      screen="blockgame"
      title={AVENUE_NAME.blockgame}
      headline={headline}
      subline="Board filled"
      keepsake={<KeepsakeArt src="/art/v1/cards/card-fyrn@2x.webp" alt="" />}
      stats={[
        { label: props.mode === "daily" ? "Score" : "Score", value: run.score.toLocaleString("en-US") },
        { label: "Combo", value: `×${comboMult(run.maxCombo).toFixed(1)}` },
        { label: props.mode === "daily" ? "Lines" : "Best", value: props.mode === "daily" ? String(run.linesTotal) : best.toLocaleString("en-US") },
      ]}
      lantern={lanternProgressLine(save, view.today)}
      streak={streak}
      coins={props.mode === "daily" && coins > 0 ? `+${coins} Coins · ${Math.min(30, earned)} of 30 today` : undefined}
      share={share}
      mode={props.mode}
      header={props.header}
    >
      <div class="results-keepsake" data-keepsake="mini"><Keepsake run={run} /></div>
      {props.mode === "daily" && (
        <ol class="bg-flames" aria-label="Daily flame stages">
          {TIER_SCORES.map((score, index) => {
            const stage = index + 1;
            const lit = tier >= stage;
            const name = TIER_NAMES[stage]!;
            const file = STAGE_FILE[index]!;
            return (
              <li key={score} data-stage={lit ? "lit" : "outline"} data-flame={name}>
                <img src={`/art/v2/flame-stages/flame-${file}-${lit ? "lit" : "unreached"}.svg`} alt="" width="64" height="64" />
                <span>{name}</span>
                <span class="help">{lit ? "Reached" : `${name} starts at ${score}`}</span>
              </li>
            );
          })}
        </ol>
      )}
      {props.mode === "endless" && run.score >= best && <p class="bg-new-best">New best</p>}
      {props.mode === "daily" && <p class="help">{run.blooms} dewdrops kindled</p>}
      {props.mode === "daily" && <FyrnShareCard run={run} dailyNumber={puzzleNumber(view.today, HUB_V1_EPOCH)} />}
      {props.mode === "endless" && run.continuesUsed < 1 && (
        <>
          <button class="play-btn" type="button" data-hit onClick={() => updateSave((draft) => {
            const result = playContinue({ account: draft.account, hub: draft.hub }, new Date().toISOString(), `continue-${run.runSeed}`);
            draft.account = result.books.account;
            draft.hub = result.books.hub;
            if (!result.ok) showToast("Not enough Coins");
          })}>Rekindle · {CONTINUE_COST} Coins</button>
          <p class="help">Continue once per run: clears the 3 fullest rows.</p>
        </>
      )}
      <button class="play-btn wide" type="button" data-hit onClick={() => { void navigator.clipboard?.writeText(share); }}>Share</button>
      {props.mode === "daily" ? (
        <button class="play-btn wide ghost" type="button" data-hit onClick={() => updateSave((draft) => {
          const next = retryDaily({ account: draft.account, hub: draft.hub }, view.today);
          draft.account = next.account;
          draft.hub = next.hub;
        })}>Try again</button>
      ) : (
        <button class="play-btn wide ghost" type="button" data-hit onClick={() => updateSave((draft) => {
          const next = beginRun({ account: draft.account, hub: draft.hub }, "endless", view.today);
          draft.account = next.account;
          draft.hub = next.hub;
        })}>New run</button>
      )}
      <button class="play-btn wide ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
    </ResultsLayout>
  );
}

function Keepsake(props: { run: NonNullable<ReturnType<typeof currentRun>> }): JSX.Element {
  const rows = boardRows(props.run.board, props.run.dew);
  return (
    <span class="bg-keepsake" aria-hidden="true">
      {rows.map((line, row) => [...line].map((cell, col) => {
        const filled = cell === "#" || cell === "*";
        const kindled = cell === "*" || cell === "o";
        return <i key={`${row}-${col}`} data-cell={cell} data-tone={kindled ? "kindled" : filled ? "coal" : "ash"} />;
      }))}
    </span>
  );
}

function PieceMark(props: { piece: number }): JSX.Element {
  const piece = PIECES[props.piece]!;
  const tone = props.piece % 4;
  return (
    <span class="bg-piece" data-tone={TONE[tone]} aria-hidden="true">
      {piece.cells.map(([r, c]) => (
        <span key={`${r}-${c}`} style={{ gridRow: r + 1, gridColumn: c + 1 }}><Coal tone={TONE[tone] ?? "rose"} glyph={GLYPH[tone] ?? "diamond"} mini /></span>
      ))}
    </span>
  );
}

function Coal(props: { tone: string; glyph: string; mini?: boolean }): JSX.Element {
  return (
    <span class={`bg-coal ${props.mini ? "mini" : ""}`} data-tone={props.tone}>
      <svg class="bg-crack" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M8 12c3 1 4 4 3 7" fill="none" stroke="#3B281E" stroke-width="1.5" stroke-linecap="round" opacity="0.38" />
        <path d="M30 28c-2 2-5 2-7 0" fill="none" stroke="#3B281E" stroke-width="1.5" stroke-linecap="round" opacity="0.38" />
      </svg>
      <WaxGlyph name={props.glyph} />
    </span>
  );
}

function WaxGlyph(props: { name: string }): JSX.Element {
  const stroke = { fill: "none", stroke: "#17111F", "stroke-width": "2.25" };
  if (props.name === "circle") return <svg class="bg-glyph" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="5.2" {...stroke} /></svg>;
  if (props.name === "triangle") return <svg class="bg-glyph" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M9 3.4 15 14.2H3Z" {...stroke} /></svg>;
  if (props.name === "square") return <svg class="bg-glyph" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><rect x="4" y="4" width="10" height="10" {...stroke} /></svg>;
  return <svg class="bg-glyph" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M9 2.8 15.2 9 9 15.2 2.8 9Z" {...stroke} /></svg>;
}

function Dew(props: { kind: "unlit" | "covered" | "kindled" }): JSX.Element {
  if (props.kind === "unlit") {
    return (
      <svg class="bg-dew unlit" viewBox="0 0 12 16" width="12" height="16" aria-hidden="true">
        <path d="M6 1.4 C6 1.4 1.6 7.2 1.6 10.2 A4.4 4.4 0 0 0 10.4 10.2 C10.4 7.2 6 1.4 6 1.4 Z" fill="none" stroke="#FFE3CE" stroke-width="2" />
      </svg>
    );
  }
  if (props.kind === "covered") {
    return (
      <svg class="bg-dew covered" viewBox="0 0 12 16" width="9" height="12" aria-hidden="true">
        <path d="M6 1.4 C6 1.4 1.6 7.2 1.6 10.2 A4.4 4.4 0 0 0 10.4 10.2 C10.4 7.2 6 1.4 6 1.4 Z" fill="#17111F" stroke="#FFE3CE" stroke-width="1.6" />
      </svg>
    );
  }
  return (
    <svg class="bg-dew kindled" viewBox="0 0 14 20" width="14" height="20" aria-hidden="true">
      <path d="M7 1.2 C8.4 3.4 11.4 5.2 11.4 8.2" fill="none" stroke="#FFF3E0" stroke-width="1.4" />
      <path d="M7 3.2 C7 3.2 2 9.2 2 12.4 A5 5 0 0 0 12 12.4 C12 9.2 7 3.2 7 3.2 Z" fill="#F3A97A" stroke="#FFF3E0" stroke-width="1.2" />
    </svg>
  );
}
