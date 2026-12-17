import type { JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import { addVialMw, beginMw, currentMw, isStuck, pourMw, restartMw, rewindMw, roomSorted, type MwRun } from "../games/mirrorwick/session";
import { TUTORIALS } from "../games/mirrorwick/daily";
import type { SaveV2 } from "../core/persist";
import { HUB_V1_EPOCH, puzzleNumber } from "../core/time";
import { go, openPaywall, showToast, updateSave, useSnap } from "../game/store";
import { activeEntry, costFor } from "../hub/account";
import { coverageDates, earliestCleared } from "../hub/light";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const WAX = [
  { name: "Rose", fill: "#D66975" },
  { name: "Iris", fill: "#5C80D2" },
  { name: "Marigold", fill: "#F9DC58" },
  { name: "Seafoam", fill: "#94E2E1" },
];

export function MirrorwickScreen(): JSX.Element {
  const { save, view } = useSnap();
  const [mode, setMode] = useState<"daily" | "practice">("daily");
  const [tutorial, setTutorial] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  const today = view.today;
  const run = currentMw(save.hub);
  const skin = activeEntry(save.account, "mirrorwick", "vial-style")?.id ?? "mirrorwick_vial_style.mirrorwick_default";
  const covered = cover(save, today);

  useEffect(() => {
    updateSave((draft) => {
      const existing = currentMw(draft.hub);
      const same = existing && existing.mode === mode && (mode === "daily" ? existing.date === today : existing.tutorial === tutorial);
      if (same) return;
      const next = beginMw({ account: draft.account, hub: draft.hub }, mode, today, tutorial);
      draft.account = next.account;
      draft.hub = next.hub;
    });
    setSelected(null);
  }, [mode, tutorial, today]);

  const pour = (index: number) => {
    if (selected == null) {
      setSelected(index);
      return;
    }
    if (selected === index) {
      setSelected(null);
      return;
    }
    const from = selected;
    setSelected(null);
    const outcome = { legal: true };
    updateSave((draft) => {
      const next = pourMw({ account: draft.account, hub: draft.hub }, from, index, new Date().toISOString(), covered);
      outcome.legal = next.legal;
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (!outcome.legal) showToast("That pour doesn't move either side.");
  };

  if (!run || run.mode !== mode) {
    return (
      <main class="screen" data-screen="mirrorwick">
        <TopBar title={AVENUE_NAME.mirrorwick} onBack={() => go({ name: "home" })} />
      </main>
    );
  }

  const counts = roomSorted(run);
  const stuck = isStuck(run);
  const boardKey = `${JSON.stringify(run.room)}|${JSON.stringify(run.mirror)}`;
  const showSheet = stuck && hiddenFor !== boardKey;
  const actTool = (kind: "rewind" | "restart") => {
    if (kind === "restart") {
      updateSave((draft) => {
        const next = restartMw({ account: draft.account, hub: draft.hub });
        draft.account = next.account;
        draft.hub = next.hub;
      });
      setSelected(null);
      return;
    }
    const outcome = { broke: false };
    updateSave((draft) => {
      const next = rewindMw({ account: draft.account, hub: draft.hub }, new Date().toISOString());
      outcome.broke = next.status === "broke";
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (outcome.broke) showToast("Not enough Coins to rewind.");
    setSelected(null);
  };
  return (
    <main class="screen mw-play" data-screen="mirrorwick" data-mode={mode} data-moves={run.moves} data-stuck={stuck ? "yes" : "no"}>
      <TopBar title={AVENUE_NAME.mirrorwick} onBack={() => go({ name: "home" })} trailing={<span class="ember-score">{run.moves}</span>} />
      <div class="segmented" role="radiogroup" aria-label="Mirrorwick mode">
        <button type="button" role="radio" data-hit aria-checked={mode === "daily"} class={mode === "daily" ? "on" : ""} onClick={() => setMode("daily")}>
          Daily
        </button>
        <button type="button" role="radio" data-hit aria-checked={mode === "practice"} class={mode === "practice" ? "on" : ""} onClick={() => setMode("practice")}>
          Practice
        </button>
      </div>
      {mode === "practice" && (
        <div class="level-row">
          {TUTORIALS.map((_, index) => (
            <button key={index} type="button" data-hit class={tutorial === index ? "on" : ""} onClick={() => setTutorial(index)}>
              {index + 1}
            </button>
          ))}
        </div>
      )}
      <p class="help">
        {selected != null
          ? `Vial ${selected + 1} is lifted on both sides. Tap another to pour.`
          : run.won
            ? "Both sides are sorted."
            : "One pour moves the room and the reflection."}
        {run.par != null ? ` Par ${run.par}.` : ""}
      </p>
      <Board title="The room" board={run.room} capacity={run.C} sorted={counts.room} total={counts.total} skin={skin} selected={selected} onPick={pour} side="room" />
      <Board title="The reflection" board={run.mirror} capacity={run.C} sorted={counts.mirror} total={counts.total} skin={skin} selected={selected} onPick={pour} side="mirror" />
      <div class="mw-tools">
        <button class="play-btn ghost" type="button" data-hit onClick={() => actTool("rewind")}>
          {run.freeRewinds > 0 ? `Rewind · ${run.freeRewinds}` : "Rewind"}
        </button>
        <button class="play-btn ghost" type="button" data-hit onClick={() => actTool("restart")}>
          Restart
        </button>
      </div>
      {run.won && (
        <>
          <pre class="share-card" aria-label={mirrorwickFallback(run)}>{mirrorwickShare(run)}</pre>
          <button class="play-btn wide" type="button" data-hit onClick={() => { void navigator.clipboard?.writeText(mirrorwickShare(run)); }}>Share</button>
          <button class="play-btn wide ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Home</button>
        </>
      )}
      {showSheet && <Stuck run={run} onClose={() => { setSelected(null); setHiddenFor(boardKey); }} />}
    </main>
  );
}

function mirrorwickShare(run: MwRun): string {
  const number = run.date ? puzzleNumber(run.date, HUB_V1_EPOCH) : run.tutorial + 1;
  const par = run.par != null ? ` · par ${run.par}` : "";
  return [`Mirrorwick #${number} · Both sides sorted${par}`, `${run.moves} pours`, "cinderlamp.app/m"].join("\n");
}

function mirrorwickFallback(run: MwRun): string {
  const number = run.date ? puzzleNumber(run.date, HUB_V1_EPOCH) : run.tutorial + 1;
  return `Cinderlamp Mirrorwick #${number}: both sides sorted in ${run.moves} pours`;
}

function Board(props: {
  title: string;
  board: number[][];
  capacity: number;
  sorted: number;
  total: number;
  skin: string;
  selected: number | null;
  side: string;
  onPick: (index: number) => void;
}): JSX.Element {
  return (
    <section class="mw-side" aria-label={props.title}>
      <div class="mw-side-head">
        <h2>{props.title}</h2>
        <span>Sorted {props.sorted} of {props.total}</span>
      </div>
      <div class="mw-vials">
        {props.board.map((vial, index) => (
          <button
            key={`${props.side}-${index}`}
            type="button"
            class={`vial ${props.selected === index ? "selected" : ""}`}
            data-hit
            aria-label={`${props.title} vial ${index + 1}`}
            aria-pressed={props.selected === index}
            onClick={() => props.onPick(index)}
          >
            {Array.from({ length: props.capacity }, (_, slot) => {
              const color = vial[slot];
              if (!color) return <span key={slot} class="segment empty" />;
              const wax = WAX[color - 1] ?? WAX[0]!;
              const ink = props.skin !== "mirrorwick_vial_style.mirrorwick_default";
              return (
                <span
                  key={slot}
                  class="segment"
                  style={ink ? { background: "#F6EEE6", color: "#17111F", boxShadow: `inset 0 0 0 3px ${wax.fill}` } : { background: wax.fill, color: "#17111F" }}
                >
                  <Glyph kind={color} />
                </span>
              );
            })}
          </button>
        ))}
      </div>
    </section>
  );
}

function Stuck(props: { run: MwRun; onClose: () => void }): JSX.Element {
  const cost = costFor("mirrorwick", "life") ?? 0;
  const rewindCost = costFor("mirrorwick", "rewind") ?? 0;
  const act = (kind: "vial" | "rewind" | "restart") => {
    if (kind === "restart") {
      updateSave((draft) => {
        const next = restartMw({ account: draft.account, hub: draft.hub });
        draft.account = next.account;
        draft.hub = next.hub;
      });
      props.onClose();
      return;
    }
    if (kind === "rewind") {
      const outcome = { broke: false };
      updateSave((draft) => {
        const next = rewindMw({ account: draft.account, hub: draft.hub }, new Date().toISOString());
        outcome.broke = next.status === "broke";
        draft.account = next.books.account;
        draft.hub = next.books.hub;
      });
      if (outcome.broke) showToast("Not enough Coins to rewind.");
      props.onClose();
      return;
    }
    const outcome = { pay: false };
    updateSave((draft) => {
      const next = addVialMw({ account: draft.account, hub: draft.hub }, new Date().toISOString());
      outcome.pay = next.status === "pay";
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (outcome.pay) openPaywall("mirrorwick-iap");
    props.onClose();
  };
  return (
    <div class="scrim" role="presentation">
      <div class="sheet stuck-sheet" role="dialog" aria-labelledby="stuck-title" data-sheet="stuck">
        <h2 id="stuck-title">The water went still</h2>
        <p class="help">No pour from here sorts both sides. A new vial is added to both, once.</p>
        <button class="play-btn wide" type="button" data-hit disabled={props.run.added} onClick={() => act("vial")}>
          {props.run.added ? "Vial already added" : `+1 vial to both sides · ${cost} Coins`}
        </button>
        <button class="play-btn wide ghost" type="button" data-hit onClick={() => act("rewind")}>
          {props.run.freeRewinds > 0 ? `Rewind · ${props.run.freeRewinds} free` : `Rewind · ${rewindCost} Coins`}
        </button>
        <button class="play-btn wide ghost" type="button" data-hit onClick={() => act("restart")}>
          Restart
        </button>
      </div>
    </div>
  );
}

function Glyph(props: { kind: number }): JSX.Element {
  const common = { fill: "none", stroke: "#17111F", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      {props.kind === 1 && <circle cx="12" cy="12" r="5" {...common} />}
      {props.kind === 2 && <path d="M12 4.5 18 12 12 19.5 6 12Z" {...common} />}
      {props.kind === 3 && <path d="M12 5.5 19 18.5H5Z" {...common} />}
      {props.kind === 4 && <path d="M4 14c2.2-3 4-3 6.2 0s4 3 6.2 0 4-3 3.6 0" {...common} />}
    </svg>
  );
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
