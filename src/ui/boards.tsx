import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { candlesMetrics, lanternsMetrics, linePos, panesMetrics } from "../core/layout";
import { runBrush, runCandleNote, runClearPanes, runFillPanes, runLanternMode, runMoveCandle, runPaintPanes, runTapLantern, runTapPanes } from "../game/commands";
import type { CandlesProgress, LanternsProgress, PanesProgress } from "../core/persist";
import type { CandlesBoard } from "../mechanics/candles";
import { lanternBfs, type LanternsBoard } from "../mechanics/lanterns";
import { jointState, type PanesBoard } from "../mechanics/panes";
import { colorName, Glyph } from "./glyphs";

export function PanesBoard(props: { board: PanesBoard; prog: PanesProgress; live: boolean; width: number }): JSX.Element {
  const { board, prog, live, width } = props;
  const m = panesMetrics(width, board.n);
  const [pinned, setPinned] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ r: number; c: number } | null>(null);
  const pos = useRef({ r: 0, c: 0 });
  const suppress = useRef(false);
  const hold = useRef<number | null>(null);
  const size = m.pad * 2 + board.n * m.cell + (board.n - 1) * m.gap;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (prog.status !== "in_progress" || document.querySelector(".sheet")) return;
      const target = event.target as HTMLElement | null;
      if (target && target.closest("input, textarea")) return;
      let { r, c } = pos.current;
      if (event.key === "ArrowUp") r = Math.max(0, r - 1);
      else if (event.key === "ArrowDown") r = Math.min(board.n - 1, r + 1);
      else if (event.key === "ArrowLeft") c = Math.max(0, c - 1);
      else if (event.key === "ArrowRight") c = Math.min(board.n - 1, c + 1);
      else if (event.key === "Backspace") runClearPanes(pos.current.r, pos.current.c);
      else if (/^[1-4]$/.test(event.key)) {
        const color = Number(event.key) - 1;
        if (color < board.k) runPaintPanes(pos.current.r, pos.current.c, color);
      } else return;
      if (event.key.startsWith("Arrow")) pos.current = { r, c };
      setCursor({ ...pos.current });
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [board.k, board.n, prog.status]);

  return (
    <div>
      <div
        class="stage"
        data-live={live ? "on" : "off"}
        style={{ width: size, height: size, background: "var(--panes-grout)", borderRadius: 18 }}
      >
        {Array.from({ length: board.n }, (_, r) =>
          Array.from({ length: board.n }, (_, c) => {
            const value = prog.fills[r]?.[c] ?? null;
            const id = `${r},${c}`;
            const cracked = prog.cracks.includes(id);
            const locked = prog.locked[r]?.[c];
            const focused = cursor?.r === r && cursor?.c === c;
            const hit = Math.max(m.cell, 44);
            return (
              <button
                key={id}
                type="button"
                class={`tile${cracked ? " crack" : ""}${locked ? " locked" : ""}${prog.highlight === id ? " hint-target" : ""}`}
                data-hit
                data-cell={id}
                data-color={value == null ? undefined : ["rose", "iris", "marigold", "seafoam"][value]}
                aria-label={`Row ${r + 1}, column ${c + 1}, ${value == null ? "empty" : colorName(value)}`}
                style={{
                  width: hit,
                  height: hit,
                  left: m.pad + c * (m.cell + m.gap) + m.cell / 2,
                  top: m.pad + r * (m.cell + m.gap) + m.cell / 2,
                  transform: "translate(-50%, -50%)",
                  outline: focused ? "2px solid var(--c-hint)" : undefined,
                  zIndex: focused ? 1 : 0,
                }}
                onPointerDown={() => {
                  if (hold.current) window.clearTimeout(hold.current);
                  hold.current = window.setTimeout(() => {
                    suppress.current = true;
                    runClearPanes(r, c);
                  }, 400);
                }}
                onPointerUp={() => {
                  if (hold.current) window.clearTimeout(hold.current);
                }}
                onPointerEnter={(event) => {
                  if (event.buttons === 1 && prog.brush != null && prog.status === "in_progress") {
                    if (hold.current) window.clearTimeout(hold.current);
                    runFillPanes(r, c, prog.brush);
                  }
                }}
                onClick={() => {
                  pos.current = { r, c };
                  setCursor(null);
                  if (suppress.current) {
                    suppress.current = false;
                    return;
                  }
                  runTapPanes(r, c);
                }}
              >
                {value != null && <Glyph color={value} />}
              </button>
            );
          }),
        )}
        {board.clues.map((clue) => {
          const id = `${clue.r},${clue.c}`;
          const state = live ? jointState(board.n, clue, prog.fills) : "open";
          const names = clue.set.map((color) => colorName(color).toLowerCase());
          return (
            <button
              key={`b${id}`}
              type="button"
              class="bead-hit"
              data-hit
              data-bead={id}
              aria-label={`Joint, colours ${names.join(", ")}`}
              style={{ left: linePos(clue.c, board.n, m.cell, m.gap, m.pad), top: linePos(clue.r, board.n, m.cell, m.gap, m.pad), transform: "translate(-50%, -50%)" }}
              onClick={() => setPinned(pinned === id ? null : id)}
            >
              <span
                class={`bead${pinned === id || prog.highlight === `joint:${id}` ? " pinned" : ""}${state === "satisfied" ? " halo" : ""}${state === "broken" ? " crack" : ""}`}
                style={{ width: m.bead, height: m.bead }}
              >
                {clue.set.map((color) => (
                  <Glyph key={color} color={color} class="mini" />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div class="palette" role="listbox" aria-label="Colours">
        {Array.from({ length: board.k }, (_, color) => (
          <button
            key={color}
            type="button"
            class={`swatch${prog.brush === color ? " on" : ""}`}
            data-hit
            data-color={["rose", "iris", "marigold", "seafoam"][color]}
            aria-pressed={prog.brush === color}
            onClick={() => runBrush(color)}
          >
            <Glyph color={color} class="mini" />
            {colorName(color)}
          </button>
        ))}
      </div>
      <p class="sr">{live ? "Live check is on." : "Live check is off."}</p>
    </div>
  );
}

export function LanternsBoard(props: { board: LanternsBoard; prog: LanternsProgress; width: number }): JSX.Element {
  const { board, prog, width } = props;
  const m = lanternsMetrics(width, board.n);
  const [on, setOn] = useState<string[]>([]);
  const lanternAt = new Map(board.lanterns.map((lantern) => [`${lantern.r},${lantern.c}`, lantern.d]));
  const blocked = new Set(lanternAt.keys());
  const veil = new Set<string>();
  const ring = new Set<string>();
  for (const id of on) {
    const dist = lanternBfs(board.n, blocked, id);
    const need = lanternAt.get(id) ?? 0;
    for (const [cell, d] of dist) {
      if (d === need) ring.add(cell);
      else if (d < need) veil.add(cell);
    }
  }
  const size = m.pad * 2 + board.n * m.cell + (board.n - 1) * m.gap;
  const placed = prog.cells.flat().filter((cell) => cell === "w").length;
  return (
    <div>
      <p class="help">{placed} of {board.k} wisps</p>
      <div class="modes" role="radiogroup" aria-label="Tool">
        <button type="button" data-hit class={prog.mode === "place" ? "on" : ""} aria-checked={prog.mode === "place"} role="radio" onClick={() => runLanternMode("place")}>Place</button>
        <button type="button" data-hit class={prog.mode === "mark" ? "on" : ""} aria-checked={prog.mode === "mark"} role="radio" onClick={() => runLanternMode("mark")}>Mark</button>
      </div>
      <div class="stage" data-live="off" style={{ width: size, height: size, marginTop: 10 }}>
        {Array.from({ length: board.n }, (_, r) =>
          Array.from({ length: board.n }, (_, c) => {
            const id = `${r},${c}`;
            const lantern = lanternAt.get(id);
            const value = prog.cells[r]?.[c] ?? null;
            const hit = Math.max(m.cell - 1, 44);
            const classes = ["lantern-cell"];
            if (lantern != null) classes.push("lantern");
            if (value === "w") classes.push("wisp");
            if (value === "x") classes.push("mark");
            if (veil.has(id)) classes.push("veil");
            if (ring.has(id)) classes.push("ring");
            if (prog.cracks.includes(id)) classes.push("crack");
            if (prog.locked[r]?.[c]) classes.push("locked");
            if (prog.highlight === id) classes.push("hint-target");
            return (
              <button
                key={id}
                type="button"
                class={classes.join(" ")}
                data-hit
                data-cell={id}
                data-lantern={lantern != null ? "yes" : undefined}
                aria-label={lantern != null ? `Lantern, ${lantern} steps` : `Row ${r + 1}, column ${c + 1}, ${value === "w" ? "wisp" : value === "x" ? "marked" : "empty"}`}
                style={{
                  width: hit,
                  height: hit,
                  left: m.pad + c * (m.cell + m.gap) + m.cell / 2,
                  top: m.pad + r * (m.cell + m.gap) + m.cell / 2,
                  transform: "translate(-50%, -50%)",
                }}
                onClick={() => {
                  if (lantern != null) setOn(on.includes(id) ? on.filter((item) => item !== id) : [...on, id]);
                  else runTapLantern(r, c);
                }}
              >
                {lantern != null ? lantern : value === "x" ? "✕" : ""}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}

export function clueLabel(clue: CandlesBoard["clues"][number]): string {
  if (clue.t === "litBefore") return `${clue.a} is lit before ${clue.b}`;
  if (clue.t === "outBefore") return `${clue.a} burns out before ${clue.b} is lit`;
  if (clue.t === "litAt") return `${clue.a} is burning at hour ${(clue.h ?? 0) + 1}`;
  return `${clue.a} is dark at hour ${(clue.h ?? 0) + 1}`;
}

export function CandlesBoard(props: { board: CandlesBoard; prog: CandlesProgress; width: number }): JSX.Element {
  const { board, prog, width } = props;
  const m = candlesMetrics(width, board.hours);
  const [notesOn, setNotesOn] = useState(false);
  const counts = board.profile.map((_, hour) =>
    board.candles.reduce((n, candle) => {
      const start = prog.placed[candle.id];
      return start != null && start <= hour && hour < start + candle.len ? n + 1 : n;
    }, 0),
  );
  return (
    <div>
      <div class="modes">
        <button type="button" data-hit class={!notesOn ? "on" : ""} onClick={() => setNotesOn(false)}>Place</button>
        <button type="button" data-hit class={notesOn ? "on" : ""} onClick={() => setNotesOn(true)}>Note</button>
      </div>
      <div class="clue-row">
        {board.clues.map((clue, index) => (
          <span key={index} class={`clue-chip${prog.highlight === clue.a ? " hint-target" : ""}`}>{clueLabel(clue)}</span>
        ))}
      </div>
      <div class="stage" data-live="off" style={{ width, height: 28 + board.candles.length * m.row + 8, marginTop: 8 }}>
        {board.profile.map((need, hour) => {
          const got = counts[hour] ?? 0;
          const mark = got === need ? "ok" : got < need ? "warn" : "over";
          return (
            <div key={hour} class={`flame-row ${mark}`} style={{ position: "absolute", left: m.name + hour * m.slot, width: m.slot, top: 0, textAlign: "center" }}>
              {need} {got === need ? "✓" : got < need ? "–" : "✕"}
            </div>
          );
        })}
        {board.candles.map((candle, row) => {
          const start = prog.placed[candle.id];
          return (
            <div key={candle.id}>
              <div class={`candle-name${prog.cracks.includes(candle.id) ? " over" : ""}`} style={{ position: "absolute", left: 0, top: 28 + row * m.row, width: m.name, height: m.row, display: "grid", alignContent: "center" }}>
                {candle.id}
                <br />
                {candle.len}
              </div>
              {start != null && (
                <div
                  class={`candle-bar${prog.locked[candle.id] ? " locked" : ""}`}
                  style={{ left: m.name + start * m.slot + 3, width: candle.len * m.slot - 6, top: 28 + row * m.row + 10, height: m.row - 20 }}
                />
              )}
              {Array.from({ length: board.hours }, (_, hour) => {
                const hitW = Math.max(m.slot, 44);
                return (
                  <button
                    key={hour}
                    type="button"
                    class="slot"
                    data-hit
                    data-candle={candle.id}
                    data-hour={String(hour)}
                    aria-label={`Candle ${candle.id}, hour ${hour + 1}`}
                    style={{
                      left: m.name + hour * m.slot + m.slot / 2,
                      top: 28 + row * m.row + m.row / 2,
                      width: hitW,
                      height: Math.max(m.row - 4, 44),
                      transform: "translate(-50%, -50%)",
                      background: "transparent",
                      borderColor: "var(--c-border-subtle)",
                      zIndex: 1,
                    }}
                    onClick={() => (notesOn ? runCandleNote(candle.id, hour) : runMoveCandle(candle.id, hour, true))}
                  >
                    {(prog.notes[candle.id] ?? []).includes(hour) ? "✕" : ""}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
