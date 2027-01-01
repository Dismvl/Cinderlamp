import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SaveV2 } from "../core/persist";
import { HUB_V1_EPOCH, puzzleNumber } from "../core/time";
import { layoutByKey, type LayoutCard } from "../games/starpeaks/generate";
import {
  armStarpeaks,
  beginStarpeaks,
  continueEndless,
  currentRun,
  hintStarpeaks,
  legalPlays,
  playStarpeaks,
  rescueStarpeaks,
  resumeOrBegin,
  retryStarpeaks,
  uncovered,
  undoStarpeaks,
  type SpRun,
} from "../games/starpeaks/session";
import { fly, motionReduced } from "../feel/flight";
import { graceResultLine } from "../feel/grace";
import { buzz } from "../feel/haptics";
import { getSave, go, showToast, updateSave, useSnap } from "../game/store";
import { activeEntry, isAdFree } from "../hub/account";
import { playDay } from "../hub/archive";
import { coverageDates, earliestCleared, hubSnapshot } from "../hub/light";
import { KeepsakeArt, lanternProgressLine, ResultsLayout } from "./keepsake";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const RANKS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUIT = ["★", "☀", "☾", "☄"];
const CLASSIC = ["♠", "♥", "♦", "♣"];
const INK = ["#1F2A44", "#B3361E", "#B3361E", "#1F2A44"];
const BACK: Record<string, string> = {
  "starpeaks_card_back.starlit_default": "back-starlit",
  "starpeaks_card_back.astral_brass": "back-brass",
  "starpeaks_card_back.pressed_fern": "back-fern",
  "starpeaks_card_back.silver_crescent": "back-crescent",
  "starpeaks_card_back.snowberry_night": "back-snowberry",
};

export function StarpeaksScreen(props: { mode: "daily" | "journey" | "endless" }): JSX.Element {
  const { save, view } = useSnap();
  const today = playDay(save, view.today, "starpeaks");
  const run = currentRun(save.hub, props.mode);
  const [classic, setClassic] = useState(false);
  const [shake, setShake] = useState<number | null>(null);
  const [holdBoard, setHoldBoard] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const [desktop, setDesktop] = useState(false);
  const backId = activeEntry(save.account, "starpeaks", "card-back")?.id ?? "";
  const back = BACK[backId] ?? "back-starlit";
  const snowberry = backId.endsWith("snowberry_night");

  useEffect(() => {
    updateSave((draft) => {
      const next = resumeOrBegin({ account: draft.account, hub: draft.hub }, props.mode, today);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  }, [props.mode, today]);

  const layout = run ? layoutByKey(run.layout) : null;
  useEffect(() => {
    const node = frameRef.current;
    if (!node || !layout) return;
    const width = layout.board_w_px;
    const measure = () => {
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      setDesktop(wide);
      const raw = Math.max(0.5, (node.clientWidth - 12) / width);
      setFit(wide ? 64 / layout.card_w_px : raw);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [layout]);

  useEffect(() => {
    if (!run || run.won || run.over) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "z" || event.key === "Z") {
        event.preventDefault();
        undo();
        return;
      }
      if (event.key === "h" || event.key === "H") {
        event.preventDefault();
        hint();
        return;
      }
      if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        moon();
        return;
      }
      if (event.key === " " || event.key === "Enter" && event.target === document.body) {
        event.preventDefault();
        act({ kind: "draw" });
        return;
      }
      const digit = Number(event.key);
      if (digit >= 1 && digit <= 9 && run) {
        const id = legalPlays(run)[digit - 1];
        if (id != null) act(run.armed ? { kind: "wild", id } : { kind: "play", id });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const act = (action: { kind: "play" | "wild" | "draw"; id?: number }) => {
    const outcome = { status: "ok" as "ok" | "illegal" };
    const cardNode = action.id != null ? document.querySelector(`[data-card="${action.id}"]`) : null;
    const discard = document.querySelector(".sp-discard");
    updateSave((draft) => {
      const next = playStarpeaks(
        { account: draft.account, hub: draft.hub },
        props.mode,
        action.kind === "draw" ? { kind: "draw" } : { kind: action.kind, id: action.id ?? -1 },
        new Date().toISOString(),
        cover(save, today),
      );
      outcome.status = next.status;
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (outcome.status === "ok") {
      buzz(save.settings.haptics !== false, action.kind === "draw" ? "select" : "softLand");
      if (action.kind !== "draw" && cardNode && discard) {
        fly({
          from: cardNode.getBoundingClientRect(),
          to: discard.getBoundingClientRect(),
          className: "sp-flight",
          html: cardNode.innerHTML,
          rotateDeg: 6,
          ms: 220,
          landMs: 160,
          reduced: motionReduced(save.settings.reducedMotion),
        });
      }
      if (currentRun(getSave().hub, props.mode)?.won) {
        setHoldBoard(true);
        window.setTimeout(() => setHoldBoard(false), motionReduced(save.settings.reducedMotion) ? 200 : 380);
      }
    }
    if (outcome.status === "illegal" && action.kind !== "draw" && action.id != null) {
      setShake(action.id);
      window.setTimeout(() => setShake(null), 140);
    }
  };

  const undo = () => {
    const outcome = { status: "none" as "free" | "paid" | "broke" | "none" };
    updateSave((draft) => {
      const next = undoStarpeaks({ account: draft.account, hub: draft.hub }, props.mode, new Date().toISOString());
      outcome.status = next.status;
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (outcome.status === "broke") showToast("Not enough Coins for another undo.");
  };

  const hint = () => {
    const outcome = { status: "none" as "free" | "paid" | "broke" | "none" };
    updateSave((draft) => {
      const next = hintStarpeaks({ account: draft.account, hub: draft.hub }, props.mode, new Date().toISOString());
      outcome.status = next.status;
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (outcome.status === "broke") showToast("Not enough Coins for a hint.");
  };

  const moon = () => {
    updateSave((draft) => {
      const next = armStarpeaks({ account: draft.account, hub: draft.hub }, props.mode);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  };

  const carry = () => {
    updateSave((draft) => {
      const next = continueEndless({ account: draft.account, hub: draft.hub });
      draft.account = next.account;
      draft.hub = next.hub;
    });
  };

  const rescue = () => {
    const outcome = { status: "none" as "paid" | "broke" | "none" };
    updateSave((draft) => {
      const next = rescueStarpeaks({ account: draft.account, hub: draft.hub }, props.mode, new Date().toISOString());
      outcome.status = next.status;
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (outcome.status === "broke") showToast("Not enough Coins for three more stars.");
  };

  const restart = () => {
    updateSave((draft) => {
      const next = props.mode === "endless"
        ? beginStarpeaks({ account: draft.account, hub: draft.hub }, "endless", today)
        : retryStarpeaks({ account: draft.account, hub: draft.hub }, props.mode, today);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  };

  if (!run || !layout) {
    return (
      <main class="screen" data-screen="starpeaks">
        <TopBar title={AVENUE_NAME.starpeaks} onBack={() => go({ name: "home" })} />
        <p class="help">This date is outside the shipped year of constellations.</p>
      </main>
    );
  }

  const open = new Set(uncovered(run, layout!));
  const legal = new Set(legalPlays(run, layout));
  const gone = new Set(run.removed);
  const stars = run.stock.length - run.drawn;
  const share = shareText(run, layout.name);
  const perk = isAdFree(save.account, "starpeaks");
  const freeUndo = props.mode === "daily" ? 1 : perk ? 3 : 1;
  if (run.won && !holdBoard) {
    const streak = hubSnapshot({ today, cleared: save.hub.cleared, covered: cover(save, today) }).streaks.starpeaks.current;
    return (
      <ResultsLayout
        screen="starpeaks"
        title={AVENUE_NAME.starpeaks}
        headline="Peak cleared"
        subline={`${run.starsLeft ?? 0} stars left`}
        keepsake={<KeepsakeArt src="/art/v1/cards/card-starpeaks@2x.webp" alt="" />}
        stats={[
          { label: "Stars left", value: String(run.starsLeft ?? 0) },
          { label: "Par", value: String(run.par) },
          { label: "Best streak", value: String(run.maxStreak) },
        ]}
        lantern={lanternProgressLine(save, today)}
        streak={streak}
        share={share}
        mode={props.mode}
        attrs={{ "data-won": "yes", "data-result": "win" }}
        header={<TopBar title={AVENUE_NAME.starpeaks} onBack={() => go({ name: "home" })} />}
      >
        {graceResultLine(run) && <p class="help" data-grace="yes">{graceResultLine(run)}</p>}
        <button class="play-btn wide" type="button" data-hit onClick={() => { void navigator.clipboard?.writeText(share); }}>Share</button>
        {props.mode === "endless" && <button class="play-btn wide" type="button" data-hit onClick={carry}>Next constellation</button>}
        <button class="play-btn wide ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
      </ResultsLayout>
    );
  }
  return (
    <main class="screen sp-play" data-theme-skin={snowberry ? "snowberry" : "default"} data-screen="starpeaks" data-mode={props.mode} data-layout={run.layout} data-top={run.topRank} data-stars={stars} data-removed={run.removed.join(",")} data-won={run.won ? "yes" : "no"}>
      <TopBar title={AVENUE_NAME.starpeaks} onBack={() => go({ name: "home" })} />
      <div class="segmented" role="radiogroup" aria-label="Starpeaks mode">
        <button type="button" role="radio" data-hit aria-checked={props.mode === "daily"} class={props.mode === "daily" ? "on" : ""} onClick={() => go({ name: "starpeaks", mode: "daily" })}>Daily</button>
        <button type="button" role="radio" data-hit aria-checked={props.mode === "journey"} class={props.mode === "journey" ? "on" : ""} onClick={() => go({ name: "starpeaks", mode: "journey" })}>Journey</button>
        <button type="button" role="radio" data-hit aria-checked={props.mode === "endless"} class={props.mode === "endless" ? "on" : ""} onClick={() => go({ name: "starpeaks", mode: "endless" })}>Endless</button>
      </div>
      {props.mode === "endless" && (
        <div class="pb-bar" data-pb="starpeaks" aria-label={`Personal best ${run.maxStreak} of ${Math.max(save.hub.starpeaks.best, run.maxStreak, 1)}`}>
          <span style={{ width: `${Math.min(100, (run.maxStreak / Math.max(1, save.hub.starpeaks.best, run.maxStreak)) * 100)}%` }} />
        </div>
      )}
      <div class="sp-title-row">
        <p class="sp-name">Tonight: {layout!.name}{props.mode === "journey" && run.level ? ` · Level ${run.level}` : ""}</p>
        <button class="pip-chip" type="button" onClick={() => setClassic((value) => !value)}>{classic ? "Celestial" : "Classic pips"}</button>
      </div>
      <div class="ember-stats">
        <div><span>Stars left</span><strong>{stars}</strong></div>
        <div><span>Par</span><strong>✦{run.par}</strong></div>
        <div><span>Streak</span><strong>{run.streak >= 2 ? run.streak : "–"}</strong></div>
      </div>
      <div class="sp-board-wrap board-well" ref={frameRef}>
        <div class="sp-scale" style={{ width: layout!.board_w_px * fit, height: layout!.board_h_px * fit }}>
        <div class="sp-board" data-fit={fit.toFixed(3)} style={{ width: layout!.board_w_px, height: layout!.board_h_px, transform: `scale(${fit})`, transformOrigin: "top left" }}>
          <svg class="sp-lines" width={layout.board_w_px} height={layout.board_h_px} aria-hidden="true">
            {layout.starlight_lines.map(([parent, child]) => {
              const a = layout.cards[parent]!;
              const b = layout.cards[child]!;
              const lit = gone.has(parent) && gone.has(child);
              const segment = starlightGap(a, b, layout.pitch_px, layout.card_w_px, layout.card_h_px);
              if (!segment) return null;
              return (
                <line
                  key={`${parent}-${child}`}
                  x1={segment.x1}
                  y1={segment.y1}
                  x2={segment.x2}
                  y2={segment.y2}
                  class={lit ? "lit" : ""}
                />
              );
            })}
          </svg>
          {layout.cards.map((card) => (
            <CardFace
              key={card.id}
              card={card}
              run={run}
              layoutPitch={layout.pitch_px}
              width={desktop ? 64 / fit : layout.card_w_px}
              height={desktop ? 90 / fit : layout.card_h_px}
              open={open.has(card.id)}
              playable={legal.has(card.id) || (run.armed && open.has(card.id))}
              gone={gone.has(card.id)}
              classic={classic}
              back={back}
              shake={shake === card.id}
              pulse={run.pulse === card.id}
              onPlay={() => act(run.armed ? { kind: "wild", id: card.id } : { kind: "play", id: card.id })}
            />
          ))}
        </div>
        </div>
      </div>
      {(!(run.won || run.over) || holdBoard) && <div class="sp-tray">
        <button class={`sp-pile ${run.pulse === "stock" ? "pulse" : ""}`} type="button" data-hit aria-label="Draw" disabled={run.drawn >= run.stock.length || run.won} onClick={() => act({ kind: "draw" })}>
          <span class={`sp-mini ${back}`} />
          <span class="sp-count">{stars}</span>
        </button>
        <div class="sp-discard" aria-label={`Discard ${RANKS[run.topRank]}`}>
          <MiniCard rank={run.topRank} suit={run.topSuit} classic={classic} snowberry={snowberry} />
        </div>
        <button class={`sp-moon ${run.wild ? "ready" : ""} ${run.armed ? "armed" : ""}`} type="button" data-hit aria-label={run.wild ? "Moon Wild" : `Moon gauge ${run.gauge}`} style={{ ["--gauge" as string]: `${(run.gauge / 5) * 100}%` }} disabled={!run.wild} onClick={moon}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 3.2a8 8 0 1 0 5.6 12.4A7 7 0 0 1 15 3.2z" fill="#F3A97A" /></svg>
          <span>Moon</span>
        </button>
        <button class="play-btn ghost" type="button" data-hit disabled={!run.undo || run.over} onClick={undo}>{run.undosUsed < freeUndo ? "Undo" : "Undo · 50"}</button>
        <button class="play-btn ghost" type="button" data-hit onClick={hint}>Hint</button>
        {props.mode !== "daily" && <button class="play-btn ghost" type="button" data-hit disabled={run.won} onClick={rescue}>+3 stars · 75</button>}
      </div>}
      {run.over && !run.won && !holdBoard && (
        <div class="scrim solid" role="presentation">
          <div class="sheet result-enter" role="dialog" aria-labelledby="sp-end" data-result="loss">
            <h2 id="sp-end" data-headline>The sky goes quiet</h2>
            <p class="help">{layout.n - run.removed.length} cards to go.</p>
            <div class="result-actions" data-actions>
              {run.undo && <button class="play-btn wide ghost" type="button" data-hit onClick={undo}>Undo</button>}
              {props.mode !== "daily" && <button class="play-btn wide" type="button" data-hit onClick={rescue}>+3 stars · 75</button>}
              <button class="play-btn wide ghost" type="button" data-hit onClick={restart}>{props.mode === "endless" ? "New run" : "Try again"}</button>
              <button class="play-btn wide ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

/** The gap between two card faces, inset so the stroke never sits on a bottom edge. */
function starlightGap(
  a: { x: number; y: number },
  b: { x: number; y: number },
  pitch: number,
  cardW: number,
  cardH: number,
): { x1: number; y1: number; x2: number; y2: number } | null {
  const x1 = a.x * pitch + cardW / 2;
  const y1 = a.y * pitch + cardH / 2;
  const x2 = b.x * pitch + cardW / 2;
  const y2 = b.y * pitch + cardH / 2;
  const rects = [
    { x: a.x * pitch, y: a.y * pitch, w: cardW, h: cardH },
    { x: b.x * pitch, y: b.y * pitch, w: cardW, h: cardH },
  ];
  const steps = 20;
  let start = -1;
  let end = -1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    const inside = rects.some((rect) => x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h);
    if (!inside) {
      if (start < 0) start = t;
      end = t;
    }
  }
  if (start < 0 || end - start < 0.12) return null;
  const inset = 0.08;
  const from = Math.min(0.9, start + inset);
  const to = Math.max(0.1, end - inset);
  if (to - from < 0.05) return null;
  return {
    x1: x1 + (x2 - x1) * from,
    y1: y1 + (y2 - y1) * from,
    x2: x1 + (x2 - x1) * to,
    y2: y1 + (y2 - y1) * to,
  };
}

function CardFace(props: {
  card: LayoutCard;
  run: SpRun;
  layoutPitch: number;
  width: number;
  height: number;
  open: boolean;
  playable: boolean;
  gone: boolean;
  classic: boolean;
  back: string;
  shake: boolean;
  pulse: boolean;
  onPlay: () => void;
}): JSX.Element | null {
  if (props.gone) return null;
  const face = props.run.tableau[props.card.id]!;
  const label = `${RANKS[face[0]]} of ${["Stars", "Suns", "Crescents", "Comets"][face[1]]}`;
  return (
    <button
      type="button"
      class={`sp-card ${props.open ? "" : props.back} ${props.shake ? "shake" : ""} ${props.pulse ? "pulse" : ""}`}
      data-card={props.card.id}
      data-open={props.open ? "yes" : "no"}
      data-playable={props.playable ? "yes" : "no"}
      aria-label={props.open ? `${label}, ${props.playable ? "playable" : "not playable"}` : "Covered card"}
      style={{
        left: props.card.x * props.layoutPitch,
        top: props.card.y * props.layoutPitch,
        width: props.width,
        height: props.height,
        zIndex: props.card.layer + 1,
      }}
      onClick={() => {
        if (props.open) props.onPlay();
      }}
    >
      {props.open && <MiniCard rank={face[0]} suit={face[1]} classic={props.classic} snowberry={props.back === "back-snowberry"} />}
    </button>
  );
}

function MiniCard(props: { rank: number; suit: number; classic: boolean; snowberry?: boolean }): JSX.Element {
  const snow = ["#1F2A44", "#B44818", "#3C3C78", "#24786C"];
  const ink = (props.snowberry ? snow[props.suit] : INK[props.suit]) ?? INK[0];
  const pip = props.classic ? CLASSIC[props.suit] : SUIT[props.suit];
  return (
    <span class="sp-face" style={{ color: ink }}>
      <span class="sp-rank">{RANKS[props.rank]}<small>{pip}</small></span>
      <span class="sp-pip" aria-hidden="true">{pip}</span>
    </span>
  );
}

function shareText(run: SpRun, name: string): string {
  const number = run.date ? puzzleNumber(run.date, HUB_V1_EPOCH) : run.level ?? 1;
  if (!run.won) return `Starpeaks #${number} · the sky went quiet · ${layoutByKey(run.layout).n - run.removed.length} cards to go`;
  const left = run.starsLeft ?? 0;
  const clean = run.seals === 3 ? " · Clean" : "";
  const retry = run.attempt > 1 ? ` · try ${run.attempt}` : "";
  return [`Starpeaks #${number} · Tonight: ${name}`, `${left} stars left (par ${run.par}) · best streak ${run.maxStreak}${retry}${clean}`, `${run.seals} seals`, "cinderlamp.app/s"].join("\n");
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
