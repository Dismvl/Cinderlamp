import type { JSX } from "preact";
import { useState } from "preact/hooks";
import type { SaveV2 } from "../core/persist";
import { addDays, formatLongDate, greetingFor, isoWeekDates } from "../core/time";
import { streakStage } from "../feel/tokens";
import { go, now, updateSave, useSnap } from "../game/store";
import { costFor } from "../hub/account";
import { AVENUES, type AvenueId } from "../hub/avenues";
import { heldDayFor } from "../hub/hold";
import { coverageDates, earliestCleared, hubSnapshot, type HubSnapshot } from "../hub/light";
import { BLOCKGAME_ENABLED } from "../games/blockgame/flag";
import { AVENUE_NAME, PRODUCT } from "./names";
import { TopBar } from "./shell";

function homeCovered(save: SaveV2, today: string): Set<string> {
  const from = earliestCleared(save.hub.cleared) ?? today;
  const trioResults = Object.entries(save.results).map(([date, day]) => ({
    date,
    panes: day.panes?.status === "solved" ? "solved" : "miss",
    lanterns: day.lanterns?.status === "solved" ? "solved" : "miss",
    candles: day.candles?.status === "solved" ? "solved" : "miss",
  }));
  return coverageDates({ today, from, cleared: save.hub.cleared, opens: save.opens, trioResults, heldDay: heldDayFor(save.hub) });
}

function WeekRow(props: { today: string; cleared: Record<string, readonly string[]>; covered: ReadonlySet<string>; heldDay: string | null }): JSX.Element {
  const days = isoWeekDates(props.today);
  return (
    <ol class="week-row" aria-label="This week">
      {days.map((date) => {
        const played = (props.cleared[date] ?? []).length > 0;
        const held = date === props.heldDay;
        const state = played ? "cleared" : date > props.today || held ? "later" : props.covered.has(date) ? "covered" : date < props.today ? "missed" : "open";
        const letter = ["M", "T", "W", "T", "F", "S", "S"][days.indexOf(date)] ?? "";
        return (
          <li key={date} data-day={state} data-today={date === props.today ? "yes" : "no"} aria-label={`${letter}, ${date}, ${state}`}>
            <span class="week-mark">{state === "missed" ? "–" : state === "covered" ? "leaf" : state === "cleared" ? "●" : ""}</span>
            <span class="week-letter">{letter}</span>
          </li>
        );
      })}
    </ol>
  );
}

function homeModel(save: SaveV2, today: string): HubSnapshot {
  const from = earliestCleared(save.hub.cleared) ?? today;
  const trioResults = Object.entries(save.results).map(([date, day]) => ({
    date,
    panes: day.panes?.status === "solved" ? "solved" : "miss",
    lanterns: day.lanterns?.status === "solved" ? "solved" : "miss",
    candles: day.candles?.status === "solved" ? "solved" : "miss",
  }));
  const heldDay = heldDayFor(save.hub);
  const covered = coverageDates({ today, from, cleared: save.hub.cleared, opens: save.opens, trioResults, heldDay });
  return hubSnapshot({ today, cleared: save.hub.cleared, covered, heldDay });
}

function Motes(props: { count: number }): JSX.Element {
  const n = Math.min(16, props.count);
  return (
    <span class="motes" aria-hidden="true">
      {Array.from({ length: n }, (_, index) => (
        <i
          key={index}
          style={{
            ["--i" as string]: String(index),
            ["--dx" as string]: `${((index * 5) % 17) - 8}px`,
            ["--rise" as string]: `${20 + (index % 9)}px`,
            ["--life" as string]: `${900 + (index % 6) * 80}ms`,
          }}
        />
      ))}
    </span>
  );
}

const REST_LINE: Record<AvenueId, string> = {
  mirrorwick: "Your reflection rests",
  starpeaks: "Your stars rest",
  ember: "Your ember rests",
  almanac: "Your almanac rests",
  blockgame: "Your embers rest",
};

function openAvenue(id: AvenueId): void {
  if (id === "blockgame") {
    go({ name: "blockgame", mode: "daily" });
    return;
  }
  if (id === "almanac") {
    go({ name: "almanac" });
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
  const [momentClosed, setMomentClosed] = useState(false);
  const model = homeModel(save, view.today);
  const hour = now().getHours();
  const done = new Set(save.hub.cleared[view.today] ?? []);
  const lineup = AVENUES.filter((avenue) => avenue.id !== "blockgame" || BLOCKGAME_ENABLED);
  const readyLeft = lineup.filter((avenue) => avenue.ready && !done.has(avenue.id));
  const showHandoff = done.size === 1 && readyLeft.length > 0 && save.hub.handoffDismissedOn !== view.today;
  const next = readyLeft[0];
  return (
    <main class="screen hub" data-screen="home">
      <TopBar
        trailing={
          <span class="header-cluster">
            <nav class="header-nav" aria-label="Hub">
              <button type="button" data-hit onClick={() => go({ name: "home" })}>Hub</button>
              <button type="button" data-hit onClick={() => go({ name: "customize" })}>Wardrobe</button>
              <button type="button" data-hit onClick={() => go({ name: "stats" })}>Ledger</button>
              <button type="button" data-hit onClick={() => go({ name: "settings" })}>Settings</button>
            </nav>
            <button class="chip credit-chip" type="button" data-hit aria-label={`Coins, ${save.account.coins}`} onClick={() => go({ name: "coins" })}>
              <img src="/art/v1/glyphs/glyph-coins.svg" alt="" width="18" height="18" />
              {save.account.coins}
            </button>
            <button class={`icon-btn hub-light ${model.light.litToday ? "lit" : ""}`} data-hit type="button" aria-label={model.light.litToday ? "Hub Light, lit" : "Hub Light"} onClick={() => go({ name: "stats" })}>
              <span class="light-ring" />
            </button>
            <button class="icon-btn" data-hit type="button" aria-label="Profile" onClick={() => go({ name: "achievements" })}>
              <img src="/art/v1/glyphs/glyph-profile.svg" alt="" width="24" height="24" />
            </button>
          </span>
        }
      />
      <Hero date={formatLongDate(view.today)} greeting={greetingFor(hour)} />
      <section class="hub-pills" aria-label="Hub progress">
        <span class="pill">{model.light.fullToday ? "Full Lantern · Every light is on" : `Hub Light · ${model.light.litToday ? "Lit today" : "Not yet"}`}</span>
        {model.streaks[model.primary].best > 0 && (
          <span class="pill" data-flame={streakStage(model.streaks[model.primary].current).id}>{model.streaks[model.primary].current}-day streak · {streakStage(model.streaks[model.primary].current).name}</span>
        )}
      </section>
      {model.light.fullToday && !momentClosed && (
        <section class="hub-moment hub-moment-compact" data-moment="full">
          <p>Full Lantern</p>
          <Motes count={8} />
          <div class="row-actions">
            <button class="play-btn" type="button" data-hit onClick={() => { void navigator.clipboard?.writeText("Cinderlamp · Full Lantern · every light is on."); }}>Share</button>
            <button class="play-btn ghost" type="button" data-hit onClick={() => { setMomentClosed(true); updateSave((draft) => { draft.hub.handoffDismissedOn = view.today; }); }}>Close</button>
          </div>
        </section>
      )}
      {model.light.litToday && !model.light.fullToday && (
        <section class="panel hub-moment" data-moment="light">
          <p>Today is lit</p>
          <p class="help">One daily activity done. 1 of 2 for Full Lantern.</p>
          <Motes count={6} />
        </section>
      )}
      <WeekRow today={view.today} cleared={save.hub.cleared} covered={homeCovered(save, view.today)} heldDay={heldDayFor(save.hub)} />
      {(() => {
        const yesterday = addDays(view.today, -1);
        const avenue = model.primary;
        const had = Object.entries(save.hub.cleared).some(([date, list]) => date < yesterday && list.includes(avenue));
        const missed = !(save.hub.cleared[yesterday] ?? []).includes(avenue);
        if (!had || !missed || yesterday >= view.today || heldDayFor(save.hub) === yesterday) return null;
        const covered = homeCovered(save, view.today).has(yesterday);
        return covered ? (
          <section class="panel" data-ember-rest="yes" data-rest={avenue}>
            <p>{REST_LINE[avenue]}</p>
            <p class="help">It will warm again whenever you return.</p>
          </section>
        ) : (
          <section class="panel" data-fresh-start="yes">
            <p>A fresh start</p>
            <p class="help">Every streak begins with one quiet day.</p>
          </section>
        );
      })()}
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
        {lineup.map((avenue) => {
          const lit = done.has(avenue.id);
          const played = model.streaks[avenue.id].best > 0;
          const status = !avenue.ready ? "Coming soon" : lit ? "Cleared" : "Play";
          if (avenue.id === "blockgame") {
            return (
              <button key={avenue.id} type="button" class="avenue avenue-wide" data-avenue={avenue.id} onClick={() => openAvenue(avenue.id)}>
                <SlotArt art={avenue.art} glyph={avenue.glyph} fallback={avenue.fallback} />
                <span class="avenue-copy">
                  <span class="avenue-name">{AVENUE_NAME[avenue.id]}</span>
                  <span class="avenue-hook">{avenue.hook}</span>
                  <span class="status">{status} ›</span>
                </span>
                {played && <span class="streak-pill">{model.streaks[avenue.id].current}</span>}
              </button>
            );
          }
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
      <div class="hub-cards">
        <article class="hub-card" data-card="glade">
          <img src="/art/v1/glyphs/glyph-glade.svg" alt="" width="24" height="24" />
          <span>
            <strong>Glade Search</strong>
            <span class="help">A search through the garden, later.</span>
          </span>
          <span class="status soon">Coming soon</span>
        </article>
        <button type="button" class="hub-card" data-card="wardrobe" onClick={() => go({ name: "customize" })}>
          <img src="/art/v1/glyphs/glyph-wardrobe.svg" alt="" width="24" height="24" />
          <span><strong>Wardrobe</strong><span class="help">Themes, backs and skins.</span></span>
        </button>
        <button type="button" class="hub-card" data-card="story" onClick={() => go({ name: "story" })}>
          <img src="/art/v1/glyphs/glyph-mirrorwick.svg" alt="" width="24" height="24" />
          <span><strong>Mirrorwick Story</strong><span class="help">How the mirror was lit.</span></span>
        </button>
      </div>
      <nav class="quiet-links">
        <button type="button" onClick={() => go({ name: "stats" })}>Ledger</button>
        <button type="button" onClick={() => go({ name: "paywall", reason: "all-access" })}>Plans</button>
      </nav>
      <BottomNav />
      <p class="sr">{PRODUCT}</p>
    </main>
  );
}

export function CoinsScreen(): JSX.Element {
  const { save } = useSnap();
  return (
    <main class="screen" data-screen="coins">
      <TopBar title="Coins" onBack={() => go({ name: "home" })} />
      <p class="ember-result-score">{save.account.coins}</p>
      <p class="help">Coins are the only currency. A daily clear pays 10, up to 30 a day. Nothing here is an ad.</p>
      <ul class="price-list">
        <li>Mirrorwick extra vial {costFor("mirrorwick", "life")}</li>
        <li>Mirrorwick buy 3 and rewind {costFor("mirrorwick", "rewind")}</li>
        <li>Mirrorwick hint {costFor("mirrorwick", "hint")}</li>
        <li>Starpeaks extra stars {costFor("starpeaks", "life")}</li>
        <li>Starpeaks undo {costFor("starpeaks", "rewind")}</li>
        <li>Starpeaks hint {costFor("starpeaks", "hint")}</li>
        <li>Ember extra undo {costFor("ember", "rewind")}</li>
        <li>Almanac hint {costFor("almanac", "hint")}</li>
      </ul>
    </main>
  );
}

export function StoryScreen(): JSX.Element {
  return (
    <main class="screen" data-screen="story">
      <TopBar title="Mirrorwick Story" onBack={() => go({ name: "home" })} />
      <p>The cabinet kept two rooms that had to agree. Pour a colour until a vial is one wax, and the mirror pours the same shape back.</p>
      <p class="help">Story levels follow the gentle ramp. Seafoam arrives at level 56.</p>
      <button class="play-btn" type="button" data-hit onClick={() => go({ name: "mirrorwick", mode: "story", level: 6 })}>Open level 6</button>
      <button class="play-btn ghost" type="button" data-hit onClick={() => go({ name: "mirrorwick", mode: "story", level: 7 })}>Open level 7</button>
    </main>
  );
}

export function BottomNav(): JSX.Element {
  return (
    <nav class="bottom-nav" aria-label="Hub" data-actions>
      <button type="button" data-hit onClick={() => go({ name: "home" })}>Hub</button>
      <button type="button" data-hit onClick={() => go({ name: "customize" })}>Wardrobe</button>
      <button type="button" data-hit onClick={() => go({ name: "stats" })}>Ledger</button>
      <button type="button" data-hit onClick={() => go({ name: "settings" })}>Settings</button>
    </nav>
  );
}

export function SlotArt(props: { art: { file: string; alt: string; focal: { x: number; y: number } }; glyph: string; fallback: string }): JSX.Element {
  const [failed, setFailed] = useState(false);
  const base = `/art/v1/cards/${props.art.file}`;
  if (!failed) {
    return (
      <span class={`avenue-art ${props.fallback}`}>
        <img class="avenue-blur" src={`${base}@1x.webp`} alt="" aria-hidden="true" />
        <picture>
          <source type="image/avif" srcSet={`${base}@1x.avif 1x, ${base}@2x.avif 2x, ${base}@3x.avif 3x`} />
          <source type="image/webp" srcSet={`${base}@1x.webp 1x, ${base}@2x.webp 2x, ${base}@3x.webp 3x`} />
          {props.art.file === "card-fyrn" && <source type="image/jpeg" srcSet={`${base}@1x.jpg 1x, ${base}@2x.jpg 2x, ${base}@3x.jpg 3x`} />}
          <img
            src={props.art.file === "card-fyrn" ? `${base}@2x.jpg` : `${base}@2x.webp`}
            alt={props.art.alt}
            class="avenue-photo"
            style={{ objectPosition: `${props.art.focal.x * 100}% ${props.art.focal.y * 100}%` }}
            onLoad={(event) => event.currentTarget.classList.add("in")}
            ref={(img) => {
              if (img?.complete && img.naturalWidth > 0) img.classList.add("in");
            }}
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

function Hero(props: { date: string; greeting: string }): JSX.Element {
  return (
    <header class="hero">
      <picture class="hero-shot hero-mobile">
        <source type="image/avif" srcSet="/art/v1/hero/hero-mobile-1170x1100@1x.avif 1x, /art/v1/hero/hero-mobile-1170x1100@2x.avif 2x, /art/v1/hero/hero-mobile-1170x1100@3x.avif 3x" />
        <source type="image/webp" srcSet="/art/v1/hero/hero-mobile-1170x1100@1x.webp 1x, /art/v1/hero/hero-mobile-1170x1100@2x.webp 2x, /art/v1/hero/hero-mobile-1170x1100@3x.webp 3x" />
        <img src="/art/v1/hero/hero-mobile-1170x1100@2x.jpg" alt="A glowing lantern on a lily pad in a misty moonlit garden pond, with the night sky and wisps above." style={{ objectPosition: "68% 62%" }} />
      </picture>
      <picture class="hero-shot hero-desktop">
        <source type="image/avif" srcSet="/art/v1/hero/hero-desktop-2400x900@1x.avif 1x, /art/v1/hero/hero-desktop-2400x900@2x.avif 2x" />
        <source type="image/webp" srcSet="/art/v1/hero/hero-desktop-2400x900@1x.webp 1x, /art/v1/hero/hero-desktop-2400x900@2x.webp 2x" />
        <img src="/art/v1/hero/hero-desktop-2400x900@2x.jpg" alt="A glowing lantern on a lily pad in a misty moonlit garden pond, with soft wisps of light drifting above the water." style={{ objectPosition: "72% 58%" }} />
      </picture>
      <div class="hero-scrim" />
      <div class="hero-copy">
        <p class="date-line">{props.date}</p>
        <h1 class="greeting">{props.greeting}</h1>
      </div>
    </header>
  );
}

