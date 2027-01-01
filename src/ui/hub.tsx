import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SaveV2 } from "../core/persist";
import { addDays, formatLongDate, greetingFor, isoWeek, isoWeekDates, moodFor, moodLine } from "../core/time";
import { restoreArchiveHold } from "../hub/archive";
import { litDaysThisWeek } from "../hub/weekly";
import { currentRun as currentFyrn } from "../games/blockgame/session";
import { currentRun as currentEmber } from "../games/ember/session";
import { currentMw } from "../games/mirrorwick/session";
import { currentAlmanac } from "../games/almanac/session";
import { currentRun as currentPeaks } from "../games/starpeaks/session";
import { Game } from "../games/blockgame/engine";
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
            <span class="week-mark" aria-hidden="true" />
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

const REST_LINE: Record<AvenueId, string> = {
  mirrorwick: "Your reflection rests",
  starpeaks: "Your stars rest",
  ember: "Your ember rests",
  almanac: "Your almanac rests",
  blockgame: "Your embers rest",
};

function cardStatus(save: SaveV2, today: string, id: AvenueId, cleared: boolean): "Play" | "Continue" | "Cleared" {
  if (cleared) return "Cleared";
  if (id === "mirrorwick") {
    const run = currentMw(save.hub);
    if (run && !run.won && run.mode === "daily") return "Continue";
  }
  if (id === "starpeaks") {
    const run = currentPeaks(save.hub, "daily");
    if (run && !run.won && !run.over) return "Continue";
  }
  if (id === "ember") {
    const run = currentEmber(save.hub, "daily");
    if (run && run.date === today && !run.won && !run.over && run.moves > 0) return "Continue";
  }
  if (id === "almanac") {
    const run = currentAlmanac(save.hub);
    if (run && run.date === today && !run.finished && run.clueIndex + run.clues.filter((clue) => clue.pip).length > 0) return "Continue";
  }
  if (id === "blockgame") {
    const run = currentFyrn(save.hub, "daily");
    if (run && run.date === today && run.placements > 0 && !Game.fromState(run).over()) return "Continue";
  }
  return "Play";
}

function openAvenue(id: AvenueId): void {
  updateSave((draft) => restoreArchiveHold(draft));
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
  useEffect(() => {
    if (!save.hub.archiveHold && !save.hub.archivePlay) return;
    updateSave((draft) => restoreArchiveHold(draft));
  }, [save.hub.archiveHold, save.hub.archivePlay]);
  const model = homeModel(save, view.today);
  const hour = now().getHours();
  const done = new Set(save.hub.cleared[view.today] ?? []);
  const lineup = AVENUES.filter((avenue) => avenue.id !== "blockgame" || BLOCKGAME_ENABLED);
  const readyLeft = lineup.filter((avenue) => avenue.ready && !done.has(avenue.id));
  const showHandoff = done.size === 1 && readyLeft.length > 0 && save.hub.handoffDismissedOn !== view.today;
  const next = readyLeft[0];
  return (
    <main class="screen hub" data-screen="home" data-mood={moodFor(hour)}>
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
      <Hero date={formatLongDate(view.today)} greeting={greetingFor(hour)} mood={moodLine(moodFor(hour), model.light.litToday, model.light.fullToday)} />
      <section class="lantern-card" data-lantern="today" aria-label="Today's lantern">
        <p class="kicker">Today's lantern</p>
        <p class="lantern-title">{model.light.fullToday ? "Full Lantern" : model.light.litToday ? "Hub Light" : "Not yet lit"}</p>
        <div class="lantern-pips" data-progress="pips" aria-label={model.light.fullToday ? "Full Lantern" : model.light.litToday ? "Hub Light" : "Not yet lit"}>
          <span class={`lantern-pip ${model.light.todayCount >= 1 ? "on" : ""}`} data-pip="light">
            <img src="/art/v1/glyphs/glyph-lanternskin.svg" alt="" width="22" height="22" />
            Hub Light
          </span>
          <span class={`lantern-pip ${model.light.todayCount >= 2 ? "on" : ""}`} data-pip="full">
            <img src="/art/v1/glyphs/glyph-lanternskin.svg" alt="" width="22" height="22" />
            Full Lantern
          </span>
        </div>
        {model.streaks[model.primary].best > 0 && (
          <span class="pill" data-flame={streakStage(model.streaks[model.primary].current).id}>{model.streaks[model.primary].current}-day streak · {streakStage(model.streaks[model.primary].current).name}</span>
        )}
        <WeekRow today={view.today} cleared={save.hub.cleared} covered={homeCovered(save, view.today)} heldDay={heldDayFor(save.hub)} />
        <div class="weekly-goal" data-weekly="yes">
          <p>Light 5 days this week</p>
          <ol class="stamp-row" aria-label="Weekly keepsake stamps">
            {Array.from({ length: 5 }, (_, index) => (
              <li key={index} data-stamp={litDaysThisWeek(save.hub.cleared, view.today).length > index ? "yes" : "no"}>
                <img src="/art/v1/cards/card-ember2048@1x.webp" alt="" />
              </li>
            ))}
          </ol>
          <p class="help">{save.hub.weeklyStamps.includes(isoWeek(view.today)) ? "Keepsake stamp earned. No Coins." : `${Math.min(5, litDaysThisWeek(save.hub.cleared, view.today).length)} of 5 days lit`}</p>
        </div>
      </section>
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
          const status = !avenue.ready ? "Coming soon" : cardStatus(save, view.today, avenue.id, lit);
          if (avenue.id === "blockgame") {
            return (
              <button key={avenue.id} type="button" class="avenue avenue-wide" data-avenue={avenue.id} onClick={() => openAvenue(avenue.id)}>
                <SlotArt art={avenue.art} glyph={avenue.glyph} fallback={avenue.fallback} wide />
                <span class="avenue-copy">
                  <span class="avenue-name">{AVENUE_NAME[avenue.id]}</span>
                  <span class="avenue-hook">{avenue.hook}</span>
                  <span class="status" data-status={status}>{status}</span>
                </span>
                {played && <span class="streak-pill" data-streak-badge={avenue.id}>{model.streaks[avenue.id].current}-day</span>}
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
                  <span class={avenue.ready ? "status" : "status soon"} data-status={status}>{status}</span>
                  {played && <span class="streak-mini" data-streak-badge={avenue.id}>{model.streaks[avenue.id].current}-day</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div class="hub-cards">
        <button type="button" class="hub-card" data-card="story" onClick={() => go({ name: "story" })}>
          <img src="/art/v1/glyphs/glyph-mirrorwick.svg" alt="" width="28" height="28" />
          <span>
            <strong>Mirrorwick Story</strong>
            <span class="help">{save.hub.mirrorwick.storyCleared >= 200 ? "All 200 lit" : `Level ${save.hub.mirrorwick.storyCleared + 1} next`}</span>
          </span>
        </button>
        <button type="button" class="hub-card" data-card="sprint" onClick={() => go({ name: "sprint" })}>
          <img src="/art/v1/glyphs/glyph-stonebook.svg" alt="" width="28" height="28" />
          <span>
            <strong>Theme Sprint</strong>
            <span class="help">{save.account.isAllAccessMember ? "All-Access sets ready" : save.hub.almanac.sprintDay === view.today && save.hub.almanac.sprintsToday >= 1 ? "Used today" : "Free set ready"}</span>
          </span>
        </button>
      </div>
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
  const { save } = useSnap();
  const cleared = save.hub.mirrorwick.storyCleared;
  const current = Math.min(200, cleared + 1);
  const openThrough = Math.min(200, Math.max(16, cleared + 6));
  const currentRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "center", inline: "nearest" });
  }, [current]);
  return (
    <main class="screen story-screen" data-screen="story">
      <TopBar title="Mirrorwick Story" onBack={() => go({ name: "home" })} />
      <p class="help" data-story-progress="yes">{cleared} of 200 levels lit. Seafoam arrives at level 56.</p>
      <ol class="level-map" data-level-map="yes">
        {Array.from({ length: openThrough }, (_, index) => {
          const level = index + 1;
          const state = level <= cleared ? "lit" : level === current ? "current" : "locked";
          return (
            <li key={level} data-side={level % 2 === 0 ? "right" : "left"}>
              <button
                ref={state === "current" ? currentRef : undefined}
                type="button"
                data-hit
                data-level={level}
                data-state={state}
                disabled={state === "locked"}
                onClick={() => go({ name: "mirrorwick", mode: "story", level })}
              >
                {level}
              </button>
            </li>
          );
        })}
      </ol>
      <div class="story-sticky">
        <button class="play-btn wide" type="button" data-hit onClick={() => go({ name: "mirrorwick", mode: "story", level: current })}>
          {cleared > 0 ? `Play level ${current}` : "Play level 1"}
        </button>
      </div>
    </main>
  );
}

export function BottomNav(): JSX.Element {
  return (
    <nav class="bottom-nav" aria-label="Hub" data-actions>
      <button type="button" data-hit onClick={() => go({ name: "home" })}>
        <img src="/art/v1/glyphs/glyph-lanternskin.svg" alt="" width="22" height="22" />
        Hub
      </button>
      <button type="button" data-hit onClick={() => go({ name: "customize" })}>
        <img src="/art/v1/glyphs/glyph-wardrobe.svg" alt="" width="22" height="22" />
        Wardrobe
      </button>
      <button type="button" data-hit onClick={() => go({ name: "stats" })}>
        <img src="/art/v1/glyphs/glyph-stonebook.svg" alt="" width="22" height="22" />
        Ledger
      </button>
      <button type="button" data-hit onClick={() => go({ name: "settings" })}>
        <img src="/art/v1/glyphs/glyph-theme.svg" alt="" width="22" height="22" />
        Settings
      </button>
    </nav>
  );
}

export function SlotArt(props: { art: { file: string; alt: string; focal: { x: number; y: number } }; glyph: string; fallback: string; wide?: boolean }): JSX.Element {
  const [failed, setFailed] = useState(false);
  const base = `/art/v1/cards/${props.art.file}`;
  const fyrn = props.art.file.startsWith("card-fyrn");
  const max = props.wide ? "2x" : "3x";
  if (!failed) {
    return (
      <span class={`avenue-art ${props.fallback}`}>
        <img class="avenue-blur" src={`${base}@1x.webp`} alt="" aria-hidden="true" />
        <picture>
          <source type="image/avif" srcSet={props.wide ? `${base}@1x.avif 1x, ${base}@2x.avif 2x` : `${base}@1x.avif 1x, ${base}@2x.avif 2x, ${base}@3x.avif 3x`} />
          <source type="image/webp" srcSet={props.wide ? `${base}@1x.webp 1x, ${base}@2x.webp 2x` : `${base}@1x.webp 1x, ${base}@2x.webp 2x, ${base}@3x.webp 3x`} />
          {fyrn && <source type="image/jpeg" srcSet={props.wide ? `${base}@1x.jpg 1x, ${base}@2x.jpg 2x` : `${base}@1x.jpg 1x, ${base}@2x.jpg 2x, ${base}@3x.jpg 3x`} />}
          <img
            src={fyrn ? `${base}@${max}.jpg` : `${base}@2x.webp`}
            alt={props.art.alt}
            class="avenue-photo"
            style={{ objectPosition: props.wide ? "center bottom" : `${props.art.focal.x * 100}% ${props.art.focal.y * 100}%` }}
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

function Hero(props: { date: string; greeting: string; mood: string }): JSX.Element {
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
        <p class="mood-line">{props.mood}</p>
      </div>
    </header>
  );
}

