import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { emberCell, emberOffset, emberSpan } from "../core/layout";
import { HUB_V1_EPOCH, puzzleNumber } from "../core/time";
import { EMBER } from "../games/ember/config";
import { maxTile, sealCount, valuesOf, type Dir } from "../games/ember/engine";
import { beginRun, currentRun, keepGlowing, playDir, playUndo, practiceDaily, resumeOrBegin, type EmberRun } from "../games/ember/session";
import { tierFor } from "../games/ember/skins";
import type { SaveV2 } from "../core/persist";
import { graceResultLine } from "../feel/grace";
import { buzz } from "../feel/haptics";
import { go, showToast, updateSave, useSnap } from "../game/store";
import { activeEntry, isAdFree } from "../hub/account";
import { playDay } from "../hub/archive";
import { coverageDates, earliestCleared, hubSnapshot } from "../hub/light";
import { KeepsakeArt, lanternProgressLine, ResultsLayout } from "./keepsake";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const KEYS: Record<string, Dir> = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
  a: "left", d: "right", w: "up", s: "down", A: "left", D: "right", W: "up", S: "down",
};

interface ViewTile {
  id: number;
  value: number;
  r: number;
  c: number;
  merged: boolean;
  spawned: boolean;
}

export function EmberScreen(props: { mode: "daily" | "endless"; result?: boolean }): JSX.Element {
  const { save, view } = useSnap();
  const today = playDay(save, view.today, "ember");
  const run = currentRun(save.hub, props.mode);
  const skin = activeEntry(save.account, "ember", "tile-skin")?.id ?? "ember2048_tile_skin.ember_default";
  const covered = cover(save, today);
  const boardRef = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState(79);
  const [desktop, setDesktop] = useState(false);
  const tilesRef = useRef<ViewTile[]>([]);
  const idRef = useRef(1);
  const dirRef = useRef<Dir | null>(null);
  const [tiles, setTiles] = useState<ViewTile[]>([]);
  const [milestone, setMilestone] = useState<number | null>(null);
  const seenMilestone = useRef(new Set<number>());

  useEffect(() => {
    updateSave((draft) => {
      const next = resumeOrBegin({ account: draft.account, hub: draft.hub }, props.mode, today);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  }, [props.mode, today]);

  useEffect(() => {
    if (!props.result && run?.over && run.won) go({ name: "ember-result", mode: props.mode });
  }, [props.result, props.mode, run?.over, run?.won]);

  useEffect(() => {
    const node = boardRef.current;
    if (!node) return;
    const measure = () => {
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      setDesktop(wide);
      setCell(emberCell(node.clientWidth, wide));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [run?.mode]);

  useEffect(() => {
    if (!run) return;
    const signature = run.board.join(",");
    const previous = tilesRef.current;
    const dir = dirRef.current;
    dirRef.current = null;
    const next = dir && previous.length ? projectTiles(previous, dir, run.board, idRef) : placeTiles(run.board, idRef);
    tilesRef.current = next;
    setTiles(next);
    void signature;
  }, [run?.board.join(",")]);

  const keyRef = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    if (props.result) return;
    const onKey = (event: KeyboardEvent) => keyRef.current(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props.result]);

  const act = (dir: Dir) => {
    dirRef.current = dir;
    const beforeScore = run?.score ?? 0;
    const beforeTile = run ? maxTile(run.board) : 0;
    let afterScore = beforeScore;
    let afterTile = beforeTile;
    updateSave((draft) => {
      const next = playDir({ account: draft.account, hub: draft.hub }, props.mode, dir, new Date().toISOString(), covered);
      draft.account = next.account;
      draft.hub = next.hub;
      const current = currentRun(next.hub, props.mode);
      afterScore = current?.score ?? beforeScore;
      afterTile = current ? maxTile(current.board) : beforeTile;
      if (current?.won && current.over && !current.afterglow) go({ name: "ember-result", mode: props.mode });
    });
    if (afterScore > beforeScore) buzz(save.settings.haptics !== false, "softLand");
    if (afterTile > beforeTile && afterTile >= 128 && !seenMilestone.current.has(afterTile)) {
      seenMilestone.current.add(afterTile);
      setMilestone(afterTile);
      buzz(save.settings.haptics !== false, "light");
      window.setTimeout(() => setMilestone(null), 520);
    }
  };

  const undo = () => {
    const outcome = { status: "none" as "free" | "paid" | "broke" | "none" };
    updateSave((draft) => {
      const next = playUndo({ account: draft.account, hub: draft.hub }, props.mode, new Date().toISOString());
      outcome.status = next.status;
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (outcome.status === "broke") showToast("Not enough Coins for another undo.");
  };
  keyRef.current = (event) => {
    if (!run || run.over) return;
    if (event.key === "z" || event.key === "Z" || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z")) {
      event.preventDefault();
      undo();
      return;
    }
    const dir = KEYS[event.key];
    if (!dir) return;
    event.preventDefault();
    act(dir);
  };

  const restart = () => {
    updateSave((draft) => {
      const next = beginRun({ account: draft.account, hub: draft.hub }, props.mode, today);
      draft.account = next.account;
      draft.hub = next.hub;
    });
    go({ name: "ember", mode: props.mode });
  };

  if (!run) {
    return (
      <main class="screen" data-screen="ember">
        <TopBar title={AVENUE_NAME.ember} onBack={() => go({ name: "home" })} />
      </main>
    );
  }

  if (props.result) return <EmberResult run={run} best={save.hub.ember.best} onNew={restart} />;

  const grid = valuesOf(run.board).join(",");
  const perk = isAdFree(save.account, "ember");
  const freeLeft = props.mode === "daily" ? Math.max(0, 1 - run.undosUsed) : Math.max(0, 3 - run.undosUsed);
  const undoLabel = !run.undo ? "Undo" : freeLeft > 0 ? `Undo · ${freeLeft}` : perk ? "Undo" : "Undo · 60 Coins";
  return (
    <main class="screen ember-play" data-screen="ember" data-mode={props.mode} data-date={run.date ?? ""} data-grid={grid} data-moves={run.moves} data-skin={skin} data-locked={run.won && !run.afterglow && !run.over ? "yes" : "no"}>
      <TopBar title={AVENUE_NAME.ember} onBack={() => go({ name: "home" })} />
      <div class="segmented" role="radiogroup" aria-label="Ember mode">
        <button type="button" role="radio" data-hit aria-checked={props.mode === "daily"} class={props.mode === "daily" ? "on" : ""} onClick={() => go({ name: "ember", mode: "daily" })}>Daily</button>
        <button type="button" role="radio" data-hit aria-checked={props.mode === "endless"} class={props.mode === "endless" ? "on" : ""} onClick={() => go({ name: "ember", mode: "endless" })}>Endless</button>
      </div>
      {milestone != null && (
        <p class="milestone-label milestone-moment" data-milestone={milestone}>
          {milestoneLabel(milestone)}
          <span class="motes" aria-hidden="true">{Array.from({ length: 10 }, (_, index) => <i key={index} style={{ ["--i" as string]: String(index) }} />)}</span>
        </p>
      )}
      {props.mode === "daily" ? (
        <div class="ember-stats" style={desktop ? { width: emberSpan(cell) } : undefined}>
          <div>
            <span>Target</span>
            <strong class="target-line">{run.target}</strong>
          </div>
          <div><span>Moves</span><strong>{run.moves}</strong></div>
          <div><span>Par</span><strong>{run.par}</strong></div>
        </div>
      ) : (
        <div class="ember-stats" style={desktop ? { width: emberSpan(cell) } : undefined}>
          <div><span>Score</span><strong>{run.score}</strong></div>
          <div><span>Best</span><strong>{Math.max(save.hub.ember.best, run.score)}</strong></div>
          <div><span>Highest</span><strong>{maxTile(run.board)}</strong></div>
        </div>
      )}
      <div
        class="ember-board board-well"
        ref={boardRef}
        data-desktop={desktop ? "yes" : "no"}
        style={{ width: desktop ? emberSpan(cell) : undefined, height: emberSpan(cell) }}
        onPointerDown={(event) => startSwipe(event, act)}
      >
        {Array.from({ length: 16 }, (_, index) => {
          const col = index % 4;
          const row = Math.floor(index / 4);
          return (
            <span
              key={`well-${index}`}
              class="ember-well"
              data-col={col}
              data-row={row}
              style={{ width: cell, height: cell, left: emberOffset(col, cell), top: emberOffset(row, cell) }}
            />
          );
        })}
        {tiles.map((tile) => {
          const tier = tierFor(skin, tile.value);
          const digits = String(tile.value).length;
          const font = Math.round(([36, 36, 32, 26, 21][Math.min(digits, 4)] ?? 21) * (cell / 76));
          return (
            <span key={tile.id} class="ember-tile" data-col={tile.c} data-row={tile.r} style={{ width: cell, height: cell, left: emberOffset(tile.c, cell), top: emberOffset(tile.r, cell) }}>
              <span
                class={`ember-face${tile.merged ? " merge" : ""}${tile.spawned ? " spawn" : ""}`}
                data-digits={digits}
                style={{ background: tier.fill, color: tier.ink, fontSize: font, boxShadow: tier.rim ? `inset 0 0 0 1.5px ${tier.rim}` : undefined }}
                data-rim={tier.rim ? "brass" : undefined}
                data-motif={tile.value <= 64 ? "spark" : tile.value === 128 ? "ember" : tile.value <= 512 ? "flame" : "lantern"}
              >
                <TileMotif value={tile.value} />
                {tile.value}
              </span>
            </span>
          );
        })}
      </div>
      <div class="ember-actions" style={desktop ? { width: emberSpan(cell) } : undefined}>
        <button class="play-btn ghost" type="button" data-hit disabled={!run.undo} onClick={undo}>{undoLabel}</button>
      </div>
      {props.mode === "endless" && <PbBar label="Personal best" value={run.score} best={Math.max(save.hub.ember.best, 1)} />}
      {run.won && !run.afterglow && !run.over && (
        <div class="scrim solid" role="presentation" data-sheet="target">
          <div class="sheet result-enter" role="dialog" aria-labelledby="ember-clear">
            <h2 id="ember-clear" data-headline>Target reached</h2>
            <p class="help" data-headline>{run.clearMoves} moves · par {run.par}. The daily result is locked.</p>
            {!reducedMotion(save) && <Particles />}
            <div class="result-actions" data-actions>
              <button class="play-btn wide" type="button" data-hit onClick={() => go({ name: "ember-result", mode: props.mode })}>Finish</button>
              <button class="play-btn wide ghost" type="button" data-hit onClick={() => updateSave((draft) => {
                const next = keepGlowing({ account: draft.account, hub: draft.hub }, props.mode);
                draft.account = next.account;
                draft.hub = next.hub;
              })}>Keep glowing</button>
            </div>
          </div>
        </div>
      )}
      {run.over && !run.won && (
        <div class="scrim" role="presentation">
          <div class="sheet" role="dialog" aria-labelledby="ember-dim" data-loss="yes">
            <h2 id="ember-dim">The lamps dim</h2>
            <p class="help" data-near-miss="yes">{nearMiss(run)}</p>
            <EmberChip value={maxTile(run.board)} skin={skin} />
            <div class="pb-bar" data-pb="ember" aria-label={`Best tile ${maxTile(run.board)} of target ${run.target ?? maxTile(run.board)}`}>
              <span style={{ width: `${Math.min(100, (maxTile(run.board) / Math.max(1, run.target ?? maxTile(run.board))) * 100)}%` }} />
            </div>
            {props.mode === "daily" && run.date && (
              <button class="play-btn wide" type="button" data-hit onClick={() => updateSave((draft) => {
                const next = practiceDaily({ account: draft.account, hub: draft.hub }, run.date!);
                draft.account = next.account;
                draft.hub = next.hub;
              })}>Practice</button>
            )}
            <button class="play-btn wide ghost" type="button" data-hit onClick={restart}>Try again</button>
            {run.undo && <button class="play-btn wide ghost" type="button" data-hit onClick={undo}>{undoLabel}</button>}
            <button class="play-btn wide ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
          </div>
        </div>
      )}
    </main>
  );
}

function EmberResult(props: { run: EmberRun; best: number; onNew: () => void }): JSX.Element {
  const { save, view } = useSnap();
  const daily = props.run.mode === "daily";
  const moves = props.run.clearMoves ?? props.run.moves;
  const undos = props.run.clearUndos ?? props.run.undosUsed;
  const seals = sealCount(moves, props.run.par, undos, props.run.attempt);
  const share = shareText(props.run, moves, seals);
  const streak = hubSnapshot({ today: view.today, cleared: save.hub.cleared, covered: cover(save, view.today) }).streaks.ember.current;
  return (
    <ResultsLayout
      screen="ember-result"
      title={AVENUE_NAME.ember}
      headline={daily ? "Daily cleared" : "Run complete"}
      subline={daily ? `${moves} moves · par ${props.run.par}` : `Score ${props.run.score}`}
      keepsake={<KeepsakeArt src="/art/v1/cards/card-ember2048@2x.webp" alt="" />}
      stats={daily ? [
        { label: "Moves", value: String(moves), class: "ember-result-score" },
        { label: "Par", value: String(props.run.par ?? "–") },
        { label: "Best tile", value: String(maxTile(props.run.board)) },
      ] : [
        { label: "Score", value: String(props.run.score), class: "ember-result-score" },
        { label: "Best", value: String(Math.max(props.best, props.run.score)) },
        { label: "Best tile", value: String(maxTile(props.run.board)) },
      ]}
      lantern={lanternProgressLine(save, view.today)}
      streak={streak}
      share={share}
      mode={props.run.mode}
      header={<TopBar title={AVENUE_NAME.ember} onBack={() => go({ name: "home" })} />}
    >
      {props.run.pure && props.run.won && <PureRun tile={maxTile(props.run.board)} haptics={save.settings.haptics !== false} />}
      {graceResultLine(props.run) && <p class="help" data-grace="yes">{graceResultLine(props.run)}</p>}
      <CoinCount credited={props.run.credited} />
      {!props.run.pure && props.run.undosUsed > 0 && <p class="help">{props.run.clearUndos || props.run.undosUsed} undo</p>}
      {seals > 0 && <p class="seal-row celebrate" aria-label={`${seals} seals`}><SealMarks count={seals} /></p>}
      {!(props.run.pure && props.run.won) && <Celebration />}
      <button class="play-btn wide" type="button" data-hit onClick={() => { void navigator.clipboard?.writeText(share); }}>Share</button>
      <button class="play-btn wide ghost" type="button" data-hit onClick={props.onNew}>{daily ? "Try again" : "New run"}</button>
      <button class="play-btn wide ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
    </ResultsLayout>
  );
}

function PureRun(props: { tile: number; haptics: boolean }): JSX.Element {
  const [skip, setSkip] = useState(false);
  useEffect(() => {
    buzz(props.haptics, "success");
  }, [props.haptics]);
  return (
    <section class={`pure-run ${skip ? "settled" : ""}`} data-pure-run="yes" onClick={() => setSkip(true)}>
      <span class="best-lantern-tile pure-rise" data-rim={props.tile >= 128 ? "brass" : undefined}>{props.tile}</span>
      <span class="motes ember-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, index) => <i key={index} style={{ ["--i" as string]: String(index) }} />)}</span>
      <span class="pure-marks" aria-hidden="true"><i /><i /><i /></span>
      <p class="pure-badge pure-ring" data-pure="yes">Pure run</p>
      <p class="help">Cleared with no undo.</p>
    </section>
  );
}

function milestoneLabel(tile: number): string {
  if (tile >= 1024) return `Lantern lit · ${tile}`;
  if (tile >= 256) return `Flame lit · ${tile}`;
  return `Ember lit · ${tile}`;
}

function shareText(run: EmberRun, moves: number, seals = sealCount(moves, run.par, run.clearUndos ?? run.undosUsed, run.attempt)): string {
  if (run.mode === "endless") {
    return `Ember 2048 · Endless · ${run.score.toLocaleString("en-GB")} · best tile ${maxTile(run.board)} · ${run.pure ? "Pure" : `${run.undosUsed} Undo`}`;
  }
  const number = run.date ? puzzleNumber(run.date, HUB_V1_EPOCH) : 1;
  const pure = run.pure ? "Pure" : `${run.clearUndos || 1} Undo`;
  const lines = [0, 1, 2, 3].map((row) => valuesOf(run.board).slice(row * 4, row * 4 + 4).map(glyph).join(""));
  return [`Ember 2048 #${number} · target ${run.target}`, `${moves} moves (par ${run.par}) · ${pure}`, `${seals} seals`, ...lines, "cinderlamp.app/e"].join("\n");
}

function reducedMotion(save: { settings: { reducedMotion: "system" | "on" | "off" } }): boolean {
  if (save.settings.reducedMotion === "on") return true;
  if (save.settings.reducedMotion === "off") return false;
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Particles(): JSX.Element {
  return (
    <div class="particles" aria-hidden="true">
      {Array.from({ length: 14 }, (_, index) => <i key={index} style={{ ["--i" as string]: String(index) }} />)}
    </div>
  );
}

function CoinCount(props: { credited: boolean }): JSX.Element {
  const { save } = useSnap();
  const earned = save.hub.coinDay?.earned ?? 0;
  const pay = props.credited ? Math.min(10, Math.max(0, 30 - Math.max(0, earned - 10))) : 0;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (pay <= 0) return;
    if (reducedMotion(save)) {
      setShown(pay);
      return;
    }
    const id = window.setInterval(() => setShown((value) => Math.min(pay, value + 1)), 40);
    return () => window.clearInterval(id);
  }, [pay, save]);
  return <p class="coin-count" data-coins={pay}>+{shown} Coins</p>;
}

function Celebration(): JSX.Element {
  const { save } = useSnap();
  if (reducedMotion(save)) return <></>;
  return <Particles />;
}

function TileMotif(props: { value: number }): JSX.Element {
  const ink = "currentColor";
  return (
    <svg class="tile-motif" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
      {props.value <= 2 && <circle cx="6" cy="6" r="1.4" fill={ink} />}
      {props.value === 4 && <><circle cx="4" cy="6" r="1.2" fill={ink} /><circle cx="8" cy="6" r="1.2" fill={ink} /></>}
      {props.value === 8 && <path d="M2 8h8" stroke={ink} strokeWidth="1.4" />}
      {props.value === 16 && <path d="M6 2c2 3 2 4 0 8" fill="none" stroke={ink} strokeWidth="1.3" />}
      {props.value === 32 && <><path d="M2 4h8" stroke={ink} strokeWidth="1.3" /><path d="M2 8h8" stroke={ink} strokeWidth="1.3" /></>}
      {props.value === 64 && <path d="M3 2h6v3H5v2h4v3H3" fill="none" stroke={ink} strokeWidth="1.2" />}
      {props.value === 128 && <path d="M6 2 10.5 10H1.5Z" fill="none" stroke={ink} strokeWidth="1.2" />}
      {props.value === 256 && <path d="M6 1.2 7.2 4.6H10.8L7.9 6.7 9 10.2 6 8.1 3 10.2 4.1 6.7 1.2 4.6H4.8Z" fill={ink} />}
      {props.value === 512 && <path d="M2 9c0-4 2-7 4-7s4 3 4 7" fill="none" stroke={ink} strokeWidth="1.2" />}
      {props.value === 1024 && <circle cx="6" cy="6" r="3.2" fill="none" stroke={ink} strokeWidth="1.2" />}
      {props.value >= 2048 && <path d="M6 1v10M1 6h10M2.4 2.4l7.2 7.2M9.6 2.4 2.4 9.6" stroke={ink} strokeWidth="1" />}
    </svg>
  );
}

function SealMarks(props: { count: number }): JSX.Element {
  return (
    <>
      {Array.from({ length: props.count }, (_, index) => (
        <svg key={index} viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M12 3c2 3 2 4 0 7 2-1 4 0 4 3a4 4 0 0 1-8 0c0-3 2-4 4-3-2-3-2-4 0-7z" fill="#F3A97A" />
        </svg>
      ))}
    </>
  );
}

function nearMiss(run: EmberRun): string {
  const best = maxTile(run.board);
  const target = run.target ?? best;
  if (best * 2 === target) return `One merge from ${target}.`;
  if (best >= target) return `The board filled after ${target}.`;
  return `${target - best} short of ${target}.`;
}

function EmberChip(props: { value: number; skin: string }): JSX.Element {
  const tier = tierFor(props.skin, props.value);
  return (
    <span
      class="ember-loss-chip"
      data-best-tile={props.value}
      style={{ background: tier.fill, color: tier.ink, boxShadow: tier.rim ? `inset 0 0 0 1.5px ${tier.rim}` : undefined }}
    >
      {props.value}
    </span>
  );
}

function PbBar(props: { label: string; value: number; best: number }): JSX.Element {
  const width = Math.min(100, (props.value / Math.max(1, props.best)) * 100);
  return (
    <div class="pb-bar" data-pb="yes" aria-label={`${props.label} ${props.value} of ${props.best}`}>
      <span style={{ width: `${width}%` }} />
    </div>
  );
}

function glyph(value: number): string {
  if (!value) return ".";
  return String(value);
}

function placeTiles(board: readonly number[], ids: { current: number }): ViewTile[] {
  const tiles: ViewTile[] = [];
  board.forEach((exp, index) => {
    if (!exp) return;
    tiles.push({ id: ids.current++, value: 1 << exp, r: Math.floor(index / 4), c: index % 4, merged: false, spawned: false });
  });
  return tiles;
}

const LINE_INDEX: Record<Dir, number[][]> = {
  left: [0, 1, 2, 3].map((row) => [0, 1, 2, 3].map((col) => row * 4 + col)),
  right: [0, 1, 2, 3].map((row) => [3, 2, 1, 0].map((col) => row * 4 + col)),
  up: [0, 1, 2, 3].map((col) => [0, 1, 2, 3].map((row) => row * 4 + col)),
  down: [0, 1, 2, 3].map((col) => [3, 2, 1, 0].map((row) => row * 4 + col)),
};

function projectTiles(previous: ViewTile[], dir: Dir, board: readonly number[], ids: { current: number }): ViewTile[] {
  const byCell = new Map(previous.map((tile) => [tile.r * 4 + tile.c, tile]));
  const slid: ViewTile[] = [];
  for (const line of LINE_INDEX[dir]) {
    const row = line.map((index) => byCell.get(index)).filter((tile): tile is ViewTile => Boolean(tile));
    const out: ViewTile[] = [];
    for (let i = 0; i < row.length; i++) {
      const tile = row[i]!;
      const next = row[i + 1];
      if (next && next.value === tile.value) {
        out.push({ ...tile, value: tile.value * 2, merged: true, spawned: false });
        i += 1;
      } else {
        out.push({ ...tile, merged: false, spawned: false });
      }
    }
    out.forEach((tile, place) => {
      const index = line[place]!;
      slid.push({ ...tile, r: Math.floor(index / 4), c: index % 4 });
    });
  }
  const occupied = new Set(slid.map((tile) => tile.r * 4 + tile.c));
  board.forEach((exp, index) => {
    if (!exp || occupied.has(index)) return;
    slid.push({
      id: ids.current++,
      value: 1 << exp,
      r: Math.floor(index / 4),
      c: index % 4,
      merged: false,
      spawned: true,
    });
  });
  return slid;
}

function startSwipe(event: PointerEvent, act: (dir: Dir) => void): void {
  const startX = event.clientX;
  const startY = event.clientY;
  const start = performance.now();
  const move = (next: PointerEvent) => {
    const dx = next.clientX - startX;
    const dy = next.clientY - startY;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    const elapsed = Math.max(1, performance.now() - start);
    const dominant = Math.max(adx, ady);
    const minor = Math.min(adx, ady);
    const flick = dominant >= 12 && dominant / elapsed >= 0.5;
    const committed = dominant >= EMBER.swipePx && dominant >= minor * EMBER.axisRatio;
    if (!committed && !flick) return;
    if (!committed && minor > 0 && dominant < minor * EMBER.axisRatio) return;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    act(adx > ady ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");
  };
  const up = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
}

function cover(save: SaveV2, today: string): Set<string> {
  const from = earliestCleared(save.hub.cleared) ?? today;
  const trioResults = Object.entries(save.results).map(([date, day]) => ({
    date,
    panes: day.panes?.status === "solved" ? "solved" : "miss",
    lanterns: day.lanterns?.status === "solved" ? "solved" : "miss",
    candles: day.candles?.status === "solved" ? "solved" : "miss",
  }));
  return coverageDates({ today, from, cleared: save.hub.cleared, opens: save.opens, trioResults });
}
