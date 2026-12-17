import type { JSX } from "preact";
import { useState } from "preact/hooks";
import type { SaveV2 } from "../core/persist";
import { formatLongDate, greetingFor, puzzleNumber } from "../core/time";
import { go, updateSave, useSnap } from "../game/store";
import { AVENUES, type AvenueId } from "../hub/avenues";
import { coverageDates, earliestCleared, hubSnapshot, type HubSnapshot } from "../hub/light";
import { AVENUE_NAME, PRODUCT } from "./names";
import { TopBar } from "./shell";

function homeModel(save: SaveV2, today: string): HubSnapshot {
  const from = earliestCleared(save.hub.cleared) ?? today;
  const trioResults = Object.entries(save.results).map(([date, day]) => ({
    date,
    panes: day.panes?.status === "solved" ? "solved" : "miss",
    lanterns: day.lanterns?.status === "solved" ? "solved" : "miss",
    candles: day.candles?.status === "solved" ? "solved" : "miss",
  }));
  const covered = coverageDates({ today, from, cleared: save.hub.cleared, opens: save.opens, trioResults });
  return hubSnapshot({ today, cleared: save.hub.cleared, covered });
}

function openAvenue(id: AvenueId): void {
  if (id === "almanac") {
    go({ name: "soon", avenue: id });
    return;
  }
  if (id === "starpeaks") {
    go({ name: "starpeaks", mode: "daily" });
    return;
  }
  if (id === "ember") {
    go({ name: "ember", mode: "daily" });
    return;
  }
  go({ name: "mirrorwick", mode: "daily" });
}

export function Home(): JSX.Element {
  const { save, view } = useSnap();
  const model = homeModel(save, view.today);
  const hour = new Date().getHours();
  const done = new Set(save.hub.cleared[view.today] ?? []);
  const readyLeft = AVENUES.filter((avenue) => avenue.ready && !done.has(avenue.id));
  const showHandoff = done.size === 1 && readyLeft.length > 0 && save.hub.handoffDismissedOn !== view.today;
  const next = readyLeft[0];
  return (
    <main class="screen hub" data-screen="home">
      <TopBar
        trailing={
          <span class="top-actions">
            <button class="chip credit-chip" type="button" data-hit onClick={() => go({ name: "achievements" })}>
              <img src="/art/v1/glyphs/glyph-coins.svg" alt="" width="16" height="16" />
              {save.account.coins}
            </button>
            <button class="icon-btn" data-hit type="button" aria-label="Settings" onClick={() => go({ name: "settings" })}>
              <Gear />
            </button>
          </span>
        }
      />
      <p class="date-line">
        #{puzzleNumber(view.today)} · {formatLongDate(view.today)}
      </p>
      <h1 class="greeting">{greetingFor(hour)}</h1>
      <section class="hub-pills" aria-label="Hub progress">
        <span class="pill">Hub Light · {model.light.litToday ? "Lit today" : "Not yet"}</span>
        {model.streaks[model.primary].best > 0 && (
          <span class="pill">{model.streaks[model.primary].current}-day streak</span>
        )}
      </section>
      {showHandoff && next && (
        <section class="panel handoff">
          <p>
            {model.light.fullDates.length > 0
              ? `One more daily lights the Full Lantern: ${AVENUE_NAME[next.id]}'s daily is ready.`
              : `Another daily is ready: ${AVENUE_NAME[next.id]}.`}
          </p>
          <div class="row-actions">
            <button class="play-btn" type="button" data-hit onClick={() => openAvenue(next.id)}>
              Open
            </button>
            <button
              class="play-btn ghost"
              type="button"
              data-hit
              onClick={() => updateSave((draft) => {
                draft.hub.handoffDismissedOn = view.today;
              })}
            >
              Not now
            </button>
          </div>
        </section>
      )}
      <div class="kicker-row">
        <p class="kicker">Today's games</p>
        <span>{Math.min(model.light.todayCount, 2)} of 2 for Full Lantern</span>
      </div>
      {model.light.fullToday && <p class="full-note">Full Lantern · every light is on. Any two dailies today.</p>}
      <div class="avenue-grid">
        {AVENUES.map((avenue) => {
          const lit = done.has(avenue.id);
          const played = model.streaks[avenue.id].best > 0;
          const status = !avenue.ready ? "Coming soon" : lit ? "Cleared" : "Play";
          return (
            <button key={avenue.id} type="button" class="avenue" data-avenue={avenue.id} onClick={() => openAvenue(avenue.id)}>
              <SlotArt art={avenue.art} glyph={avenue.glyph} fallback={avenue.fallback} />
              <span class="avenue-copy">
                <span class="avenue-name">{AVENUE_NAME[avenue.id]}</span>
                <span class="avenue-hook">{avenue.hook}</span>
                <span class="avenue-meta">
                  <span class={avenue.ready ? "status" : "status soon"}>{status}</span>
                  {played && <span class="streak-mini">{model.streaks[avenue.id].current}-day streak</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p class="soon-row">Glade Search · Coming soon</p>
      <nav class="quiet-links">
        <button type="button" onClick={() => go({ name: "stats" })}>Seal ledger</button>
        <button type="button" onClick={() => go({ name: "achievements" })}>Achievements</button>
        <button type="button" onClick={() => go({ name: "customize" })}>Wardrobe</button>
        <button type="button" onClick={() => go({ name: "paywall", reason: "all-access" })}>Plans</button>
      </nav>
      <p class="sr">{PRODUCT}</p>
    </main>
  );
}

export function SlotArt(props: { art: { file: string; alt: string; focal: { x: number; y: number } }; glyph: string; fallback: string }): JSX.Element {
  const [failed, setFailed] = useState(false);
  const base = `/art/v1/cards/${props.art.file}`;
  if (!failed) {
    return (
      <span class={`avenue-art ${props.fallback}`}>
        <picture>
          <source type="image/avif" srcSet={`${base}@1x.avif 1x, ${base}@2x.avif 2x, ${base}@3x.avif 3x`} />
          <source type="image/webp" srcSet={`${base}@1x.webp 1x, ${base}@2x.webp 2x, ${base}@3x.webp 3x`} />
          <img
            src={`${base}@2x.webp`}
            alt={props.art.alt}
            style={{ objectPosition: `${props.art.focal.x * 100}% ${props.art.focal.y * 100}%` }}
            onError={() => setFailed(true)}
          />
        </picture>
      </span>
    );
  }
  return (
    <span class={`avenue-art ${props.fallback}`}>
      <img class="glyph" src={props.glyph} alt="" />
    </span>
  );
}

export function Soon(props: { avenue: "almanac" }): JSX.Element {
  const avenue = AVENUES.find((item) => item.id === props.avenue)!;
  return (
    <main class="screen" data-screen="soon">
      <TopBar title={AVENUE_NAME[props.avenue]} onBack={() => go({ name: "home" })} />
      <SlotArt art={avenue.art} glyph={avenue.glyph} fallback={avenue.fallback} />
      <article class="prose">
        <p>{avenue.hook}</p>
        <p>Coming soon. The daily will count toward Hub Light once it opens. It won't be charged separately from the plans already on the table.</p>
      </article>
    </main>
  );
}

function Gear(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22">
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6" />
      <path d="M12 3.2v2.2M12 18.6v2.2M3.2 12h2.2M18.6 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
    </svg>
  );
}
