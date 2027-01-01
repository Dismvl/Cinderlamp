import type { JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import { addVialMw, beginMw, currentMw, isStuck, pourMw, restartMw, rewindMw, roomSorted, type MwRun } from "../games/mirrorwick/session";
import { TUTORIALS } from "../games/mirrorwick/daily";
import type { SaveV2 } from "../core/persist";
import { HUB_V1_EPOCH, puzzleNumber } from "../core/time";
import { planStuck, VIAL_COIN_COST, LIFE_REFILL_COST } from "../games/mirrorwick/stuck";
import { getSave, go, showToast, updateSave, useSnap } from "../game/store";
import { fly, motionReduced } from "../feel/flight";
import { graceResultLine } from "../feel/grace";
import { buzz } from "../feel/haptics";
import { activeEntry } from "../hub/account";
import { playDay } from "../hub/archive";
import { coverageDates, earliestCleared, hubSnapshot } from "../hub/light";
import { KeepsakeArt, lanternProgressLine, ResultsLayout } from "./keepsake";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const WAX = [
  { name: "Rose", fill: "#D66975" },
  { name: "Iris", fill: "#5C80D2" },
  { name: "Marigold", fill: "#F9DC58" },
  { name: "Seafoam", fill: "#94E2E1" },
];

export function MirrorwickScreen(props: { mode?: "daily" | "practice" | "story"; level?: number }): JSX.Element {
  const { save, view } = useSnap();
  const [mode, setMode] = useState<"daily" | "practice" | "story">(props.mode ?? "daily");
  const [tutorial, setTutorial] = useState(props.mode === "story" ? (props.level ?? 6) : 0);
  const [selected, setSelected] = useState<number | null>(null);
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  const [holdBoard, setHoldBoard] = useState(false);
  const today = mode === "daily" ? playDay(save, view.today, "mirrorwick") : view.today;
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
      buzz(save.settings.haptics !== false, "select");
      return;
    }
    if (selected === index) {
      setSelected(null);
      return;
    }
    const from = selected;
    setSelected(null);
    const source = document.querySelector(`[aria-label="The room vial ${from + 1}"]`);
    const target = document.querySelector(`[aria-label="The room vial ${index + 1}"]`);
    const mirrorSource = document.querySelector(`[aria-label="The reflection vial ${from + 1}"]`);
    const mirrorTarget = document.querySelector(`[aria-label="The reflection vial ${index + 1}"]`);
    const outcome = { legal: true };
    updateSave((draft) => {
      const next = pourMw({ account: draft.account, hub: draft.hub }, from, index, new Date().toISOString(), covered);
      outcome.legal = next.legal;
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (!outcome.legal) {
      showToast("That pour doesn't move either side.");
      buzz(save.settings.haptics !== false, "quietNudge");
    } else {
      const reduced = motionReduced(save.settings.reducedMotion);
      const wax = source instanceof HTMLElement ? getComputedStyle(source).getPropertyValue("--wax") || "#5C80D2" : "#5C80D2";
      const pourHtml = `<span class="mw-liquid" style="background:${wax}"></span><span class="mw-stream" style="background:${wax}"></span>`;
      if (source && target) fly({ from: source.getBoundingClientRect(), to: target.getBoundingClientRect(), className: "mw-pour-ghost", html: pourHtml, tiltDeg: 62, ms: 600, landMs: 300, reduced });
      if (mirrorSource && mirrorTarget) fly({ from: mirrorSource.getBoundingClientRect(), to: mirrorTarget.getBoundingClientRect(), className: "mw-pour-ghost upright", html: pourHtml, ms: 600, delay: 90, landMs: 300, reduced });
      buzz(save.settings.haptics !== false, "softLand");
      if (currentMw(getSave().hub)?.won) {
        buzz(save.settings.haptics !== false, "success");
        setHoldBoard(true);
        window.setTimeout(() => setHoldBoard(false), reduced ? 200 : 900);
      }
    }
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
  if (run.won && !holdBoard) {
    const streak = hubSnapshot({ today, cleared: save.hub.cleared, covered }).streaks.mirrorwick.current;
    return (
      <ResultsLayout
        screen="mirrorwick"
        title={AVENUE_NAME.mirrorwick}
        headline="Both sides sorted"
        subline="Both sides are sorted."
        keepsake={<KeepsakeArt src="/art/v1/cards/card-mirrorwick@2x.webp" alt="" />}
        stats={[
          { label: "Moves", value: String(run.moves) },
          { label: "Par", value: run.par != null ? String(run.par) : "–" },
          { label: "Streak", value: streak > 0 ? `${streak}-day` : "–" },
        ]}
        lantern={lanternProgressLine(save, today)}
        streak={streak}
        share={mirrorwickShare(run)}
        mode={mode}
        header={<TopBar title={AVENUE_NAME.mirrorwick} onBack={() => go({ name: "home" })} />}
      >
        {graceResultLine(run) && <p class="help" data-grace="yes">{graceResultLine(run)}</p>}
        <button class="play-btn wide" type="button" data-hit onClick={() => { void navigator.clipboard?.writeText(mirrorwickShare(run)); }}>Share</button>
        {run.mode === "story" && run.tutorial < 200 && (
          <button class="play-btn wide" type="button" data-hit onClick={() => go({ name: "mirrorwick", mode: "story", level: run.tutorial + 1 })}>Next level</button>
        )}
        <button class="play-btn wide ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
      </ResultsLayout>
    );
  }
  return (
    <main class="screen mw-play" data-theme-skin={skin.endsWith("willow_lanterns") ? "willow" : "default"} data-screen="mirrorwick" data-mode={mode} data-moves={run.moves} data-stuck={stuck ? "yes" : "no"}>
      <TopBar title={AVENUE_NAME.mirrorwick} onBack={() => go({ name: "home" })} trailing={<span class="moves-label">Moves {run.moves}</span>} />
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
        {run.par != null ? <span>{" "}Par&nbsp;{run.par}.</span> : null}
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
      {showSheet && (
        <Stuck
          run={run}
          coins={save.account.coins}
          onClose={() => {
            setSelected(null);
            setHiddenFor(boardKey);
            if (run.firstStuck) {
              updateSave((draft) => {
                const current = currentMw(draft.hub);
                if (current) draft.hub.mirrorwick.run = { ...current, firstStuck: false };
              });
            }
          }}
        />
      )}
    </main>
  );
}

function mirrorwickShare(run: MwRun): string {
  const number = run.date ? puzzleNumber(run.date, HUB_V1_EPOCH) : run.tutorial + 1;
  const par = run.par != null ? ` · par ${run.par}` : "";
  const pours = run.moves === 1 ? "1 pour" : `${run.moves} pours`;
  return [`Mirrorwick #${number} · Both sides sorted${par}`, pours, "cinderlamp.app/m"].join("\n");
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
      <div class="mw-vials board-well">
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
                  style={ink ? { background: "#F6EEE6", color: "#17111F", boxShadow: `inset 0 0 0 3px ${wax.fill}` } : { background: wax.fill }}
                >
                  <WaxUnit kind={color} />
                </span>
              );
            })}
          </button>
        ))}
      </div>
    </section>
  );
}

function WalletIcon(props: { kind: "coin" | "token" | "life" }): JSX.Element {
  const ink = "#AFC4C4";
  if (props.kind === "coin") {
    return <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke={ink} stroke-width="1.6" /><circle cx="12" cy="12" r="3" fill="none" stroke={ink} stroke-width="1.4" /></svg>;
  }
  if (props.kind === "token") {
    return <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M14 7a5 5 0 1 0 1.5 7.5M8 6l1.2 4 4-1.2" fill="none" stroke={ink} stroke-width="1.6" stroke-linecap="round" /></svg>;
  }
  return <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 19s-6-3.6-6-7.6a3.2 3.2 0 0 1 6-1.4 3.2 3.2 0 0 1 6 1.4C18 15.4 12 19 12 19z" fill={ink} /></svg>;
}

function watchAd(): void {
  /* Ad playback stays in the store build. Player view stays quiet. */
}

function payPlaceholder(): void {
  showToast("The store build takes the payment.");
}

function Stuck(props: { run: MwRun; coins: number; onClose: () => void }): JSX.Element {
  const tokens = props.run.tokens ?? 0;
  const lives = props.run.lives ?? 4;
  const plan = planStuck({
    coins: props.coins,
    tokens,
    lives,
    freeRewinds: props.run.freeRewinds,
    added: props.run.added,
    firstStuck: props.run.firstStuck ?? false,
    nextLife: props.run.nextLife,
  });
  const buyVial = () => {
    if (!plan.vialAffordable) {
      showToast("Not enough Coins.");
      return;
    }
    updateSave((draft) => {
      const next = addVialMw({ account: draft.account, hub: draft.hub }, new Date().toISOString());
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    props.onClose();
  };
  const rewind = () => {
    if (plan.state === "C2") {
      watchAd();
      return;
    }
    if (!plan.rewindAffordable) {
      showToast("Not enough Coins to rewind.");
      return;
    }
    updateSave((draft) => {
      const next = rewindMw({ account: draft.account, hub: draft.hub }, new Date().toISOString());
      if (next.status === "broke") showToast("Not enough Coins to rewind.");
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    props.onClose();
  };
  const restart = () => {
    if (plan.restartDisabled) return;
    updateSave((draft) => {
      const next = restartMw({ account: draft.account, hub: draft.hub });
      const current = currentMw(next.hub);
      draft.account = next.account;
      draft.hub = current ? { ...next.hub, mirrorwick: { ...next.hub.mirrorwick, run: { ...current, lives: Math.max(0, lives - 1) } } } : next.hub;
    });
    props.onClose();
  };
  const refill = () => {
    if (props.coins < LIFE_REFILL_COST) {
      showToast("Not enough Coins.");
      return;
    }
    updateSave((draft) => {
      if (draft.account.coins < LIFE_REFILL_COST) return;
      draft.account = { ...draft.account, coins: draft.account.coins - LIFE_REFILL_COST };
      const current = currentMw(draft.hub);
      if (current) draft.hub.mirrorwick.run = { ...current, lives: (current.lives ?? 0) + 5 };
    });
    props.onClose();
  };
  return (
    <div class="scrim" role="presentation">
      <div class="sheet stuck-sheet" role="dialog" aria-labelledby="stuck-title" data-sheet="stuck" data-stuck-state={plan.state} data-primary={plan.primary}>
        <div class="stuck-top">
          <p class="stuck-wallet" aria-label={`You have ${props.coins} Coins, ${tokens} Step-Backs, ${lives} lives`}>
            <span><WalletIcon kind="coin" />{props.coins}</span>
            <span><WalletIcon kind="token" />{tokens}</span>
            <span><WalletIcon kind="life" />{lives}</span>
          </p>
          <button class="icon-btn stuck-close" type="button" data-hit aria-label="Close" onClick={props.onClose}>×</button>
        </div>
        <h2 id="stuck-title">The water went still</h2>
        <p class="help">No sequence of pours from here can sort both sides. The solver checked every path.</p>
        <p class="coin-line">You have {props.coins} Coins</p>
        {plan.vialNote && <p class="stuck-note">{plan.vialNote}</p>}
        {plan.primary !== "none" && (
          <div class="stuck-primary">
            <strong>+1 vial to both sides</strong>
            <span>once per level</span>
            <div class="stuck-pills">
              <button class="stuck-pill" type="button" data-hit data-hook="rewarded-ad" onClick={watchAd}>{plan.adLabel}</button>
              <button class={`stuck-pill ${plan.vialAffordable ? "" : "outline"}`} type="button" data-hit data-action="vial" onClick={buyVial}>{VIAL_COIN_COST} Coins</button>
            </div>
            {plan.showStarter && (
              <button class="stuck-starter-line" type="button" data-hook="payment" onClick={payPlaceholder}>Or Lamplighter's Starter · $1.99 · see contents below</button>
            )}
          </div>
        )}
        {plan.showStarter && (
          <div class="stuck-starter">
            <p>Lamplighter's Starter · first-time offer</p>
            <p>1,500 coins · 3 +1 Vial tokens</p>
            <p>5 Step-Backs · 3 Clear Glass</p>
            <p>1 hour unlimited lives · one-time</p>
            <button type="button" data-hook="payment" onClick={payPlaceholder}>$1.99</button>
          </div>
        )}
        <button class={`stuck-row ${plan.rewindLead ? "lead" : ""}`} type="button" data-hit data-action="rewind" onClick={rewind}>
          <span>{plan.rewindTitle}</span>
          <small>{plan.rewindSub}</small>
        </button>
        <button class="stuck-row" type="button" data-hit data-action="restart" disabled={plan.restartDisabled} onClick={restart}>
          <span>Restart level</span>
          <small>{plan.restartSub}</small>
        </button>
        {plan.showRefill && (
          <div class="stuck-refill">
            <button type="button" data-hit data-hook="rewarded-ad" onClick={watchAd}>Ad: +1 life</button>
            <button class={props.coins >= LIFE_REFILL_COST ? "" : "outline"} type="button" data-hit onClick={refill}>Refill 5 · 600</button>
          </div>
        )}
        <p class="stuck-foot">{plan.foot}</p>
      </div>
    </div>
  );
}

function WaxUnit(props: { kind: number }): JSX.Element {
  const stroke = { fill: "none", stroke: "#17111F", strokeWidth: 2.25, strokeLinejoin: "round" as const, vectorEffect: "non-scaling-stroke" as const };
  return (
    <span class="wax-unit">
      <svg class="wax-pattern" viewBox="0 0 42 42" aria-hidden="true"><WaxPattern kind={props.kind} /></svg>
      <svg class="wax-glyph" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
        {props.kind === 1 && <path d="M9 1.6 16.4 9 9 16.4 1.6 9Z" {...stroke} />}
        {props.kind === 2 && <circle cx="9" cy="9" r="6.6" {...stroke} />}
        {props.kind === 3 && <path d="M9 1.8 16.5 16.2H1.5Z" {...stroke} />}
        {props.kind === 4 && <path d="M3.2 4.2h11.6M3.2 13.8h11.6M4.6 2.8v12.4M13.4 2.8v12.4" {...stroke} />}
      </svg>
    </span>
  );
}

function WaxPattern(props: { kind: number }): JSX.Element {
  if (props.kind === 1) {
    const lines = [];
    for (let i = -42; i < 84; i += 6) lines.push(<line key={i} x1={i} y1="0" x2={i + 42} y2="42" stroke="#17111F" strokeWidth="1.5" />);
    return <g opacity="0.18">{lines}</g>;
  }
  if (props.kind === 2) {
    const waves = [];
    for (let y = 6; y < 42; y += 8) waves.push(<path key={y} d={`M0 ${y} q4 -3 8 0 t8 0 t8 0 t8 0 t8 0`} fill="none" stroke="#17111F" strokeWidth="1.5" />);
    return <g opacity="0.18">{waves}</g>;
  }
  if (props.kind === 3) {
    const dots = [];
    for (let y = 3.5; y < 42; y += 7) for (let x = 3.5; x < 42; x += 7) dots.push(<circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill="#17111F" />);
    return <g opacity="0.18">{dots}</g>;
  }
  const lines = [];
  for (let i = 3; i < 42; i += 6) {
    lines.push(<line key={`h${i}`} x1="0" y1={i} x2="42" y2={i} stroke="#17111F" strokeWidth="1.5" />);
    lines.push(<line key={`v${i}`} x1={i} y1="0" x2={i} y2="42" stroke="#17111F" strokeWidth="1.5" />);
  }
  return <g opacity="0.18">{lines}</g>;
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
