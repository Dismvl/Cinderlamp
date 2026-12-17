import type { ComponentChildren, JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import { HINT_CAPS } from "../core/seals";
import { formatLongDate, formatRemain, greetingFor, nextRollover, weekdayOf } from "../core/time";
import { THEMES, type ThemeId } from "../core/themes";
import { chooseTheme, closeHelp, dismissToast, go, markHowToSeen, openPuzzle, patchSettings, requestLiveCheck, useSnap } from "../game/store";
import { BLURB, PRODUCT, PUZZLE_NAME } from "./names";

function Lockup(): JSX.Element {
  const { save } = useSnap();
  const light = THEMES[save.settings.theme].kind === "light";
  const src = light ? "/brand/lockup-horizontal-on-light.svg" : "/brand/lockup-horizontal-on-dark.svg";
  return <img class="lockup" src={src} alt={PRODUCT} />;
}

export function TopBar(props: { onBack?: () => void; title?: string; trailing?: ComponentChildren }): JSX.Element {
  return (
    <header class="topbar">
      {props.onBack ? (
        <button class="icon-btn" data-hit type="button" onClick={props.onBack} aria-label="Back">
          <Chevron />
        </button>
      ) : (
        <Lockup />
      )}
      {props.title ? <h1 class="top-title">{props.title}</h1> : <span />}
      {props.trailing ?? <span class="icon-spacer" />}
    </header>
  );
}

export function Home(): JSX.Element {
  const { view, save } = useSnap();
  const hour = new Date().getHours();
  const [remain, setRemain] = useState(() => formatRemain(nextRollover(new Date()).getTime() - Date.now()));
  useEffect(() => {
    const id = window.setInterval(() => {
      setRemain(formatRemain(nextRollover(new Date()).getTime() - Date.now()));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);
  const cards = (["panes", "lanterns", "candles"] as const).map((id) => {
    const result = save.results[view.today]?.[id];
    const playing = save.progress[`${view.today}:${id}`]?.status === "in_progress";
    const label = result?.status === "solved" ? "Solved" : result?.status === "revealed" ? "Closed" : playing ? "Continue" : "Play";
    return { id, label };
  });
  return (
    <main class="screen" data-screen="home">
      <TopBar
        trailing={
          <button class="icon-btn" data-hit type="button" aria-label="Settings" onClick={() => go({ name: "settings" })}>
            <SunIcon />
          </button>
        }
      />
      <p class="date-line">{formatLongDate(view.today)}</p>
      <h1 class="greeting">{greetingFor(hour)}</h1>
      <section class="streak-card" aria-label="Streak">
        <div class="streak-main">
          <span class="streak-orb" aria-hidden="true" />
          <div>
            <div class="streak-num">{view.current.trio}</div>
            <div class="streak-unit">day streak</div>
          </div>
        </div>
        <div class="dots" aria-hidden="true">
          {view.week.map((day) => (
            <span key={day.date} class={`dot ${day.mark}`} />
          ))}
        </div>
        <div class="stat-row">
          <Stat k="Streak" v={view.current.trio} />
          <Stat k="Best" v={view.best.trio} />
          <Stat k="Solved" v={view.solvedBoards} />
        </div>
      </section>
      <p class="kicker">Today's set</p>
      <div class="set">
        {cards.map((card) => (
          <article class="puzzle-card" key={card.id}>
            <span class={`thumb thumb-${card.id}`} aria-hidden="true" />
            <div class="puzzle-copy">
              <h2>{PUZZLE_NAME[card.id]}</h2>
              <p>{BLURB[card.id]}</p>
            </div>
            <button
              class="play-btn"
              data-hit
              type="button"
              aria-label={`${card.label} ${PUZZLE_NAME[card.id]}`}
              onClick={() => {
                const status = save.results[view.today]?.[card.id]?.status;
                if (status === "solved" || status === "revealed") go({ name: "result", puzzle: card.id });
                else openPuzzle(card.id);
              }}
            >
              {card.label}
            </button>
          </article>
        ))}
        {view.offerDistricts.show && (
          <article class="puzzle-card">
            <span class="thumb thumb-districts" aria-hidden="true" />
            <div class="puzzle-copy">
              <h2>{PUZZLE_NAME.districts}</h2>
              <p>{view.offerDistricts.label}</p>
            </div>
            <button class="play-btn soon" data-hit type="button" onClick={() => go({ name: "districts" })}>
              Coming soon
            </button>
          </article>
        )}
      </div>
      <p class="rest-line">{view.rest}</p>
      <p class="countdown">Next lamp in {remain}</p>
      <p class="quiet-links">
        <button type="button" onClick={() => go({ name: "stats" })}>Stats</button>
        <span aria-hidden="true">·</span>
        <button type="button" onClick={() => go({ name: "howto" })}>How to play</button>
        <span aria-hidden="true">·</span>
        <button type="button" onClick={() => go({ name: "paywall", reason: "archive" })}>Archive</button>
      </p>
    </main>
  );
}

function Stat(props: { k: string; v: number }): JSX.Element {
  return (
    <div class="stat">
      <div class="stat-k">{props.k}</div>
      <div class="stat-v">{props.v}</div>
    </div>
  );
}

export function Settings(): JSX.Element {
  const { save } = useSnap();
  const s = save.settings;
  return (
    <main class="screen" data-screen="settings">
      <TopBar title="Settings" onBack={() => go({ name: "home" })} />
      <section class="panel">
        <h2 class="kicker">Theme</h2>
        {(Object.keys(THEMES) as ThemeId[]).map((id) => {
          const theme = THEMES[id];
          const on = s.theme === id;
          const chip = on ? "In use" : theme.entitlement === "pack" ? "Pack" : theme.entitlement === "members" ? "Members" : "In use";
          return (
            <button key={id} type="button" class={`theme-row ${on ? "on" : ""}`} data-hit onClick={() => chooseTheme(id)}>
              <span>{theme.name}{on ? " · In use" : ""}</span>
              {!on && <span class="chip">{chip}</span>}
            </button>
          );
        })}
      </section>
      <Toggle
        title="Live check"
        body="Show joint feedback as you play. Turning this on means today's board can't earn Clean."
        on={s.panesLiveCheck}
        onToggle={() => requestLiveCheck(!s.panesLiveCheck)}
      />
      <Toggle
        title="Show timer"
        body="Time is always recorded. This only shows it during play and on the share line."
        on={s.timerVisible}
        onToggle={() => patchSettings({ timerVisible: !s.timerVisible })}
      />
      <Toggle
        title="Colour marks"
        body="Glyph and texture on every pane, so colour is never the only signal."
        on={s.colourMarks}
        onToggle={() => patchSettings({ colourMarks: !s.colourMarks })}
      />
      <Toggle
        title="Symbol mode"
        body="Turn hue off. Panes become parchment and the marks carry the colour."
        on={s.symbolMode}
        onToggle={() => patchSettings({ symbolMode: !s.symbolMode })}
      />
      <Toggle
        title="High contrast"
        body="Stronger borders and text, on any theme."
        on={s.highContrast}
        onToggle={() => patchSettings({ highContrast: !s.highContrast })}
      />
      <section class="panel">
        <h2>Reduced motion</h2>
        <p class="help">System follows your device. On keeps toasts and seals still.</p>
        <div class="segmented" role="radiogroup" aria-label="Reduced motion">
          {(["system", "on", "off"] as const).map((value) => (
            <button key={value} type="button" role="radio" aria-checked={s.reducedMotion === value} data-hit class={s.reducedMotion === value ? "on" : ""} onClick={() => patchSettings({ reducedMotion: value })}>
              {value === "system" ? "System" : value === "on" ? "On" : "Off"}
            </button>
          ))}
        </div>
      </section>
      <Toggle
        title="Sound"
        body="Soft ticks. Off until the lamps have a voice."
        on={s.sound}
        onToggle={() => patchSettings({ sound: !s.sound })}
      />
      {import.meta.env.DEV && (
        <section class="panel dev">
          <h2 class="kicker">Dev</h2>
          <Toggle
            title="Preview locked themes"
            body="Opens member and pack themes on this build only."
            on={s.previewLockedThemes}
            onToggle={() => patchSettings({ previewLockedThemes: !s.previewLockedThemes })}
          />
          <Toggle
            title="Allow partial trio share"
            body="Share before all three are solved. Production builds ignore this."
            on={s.allowPartialTrioShare}
            onToggle={() => patchSettings({ allowPartialTrioShare: !s.allowPartialTrioShare })}
          />
        </section>
      )}
    </main>
  );
}

function Toggle(props: { title: string; body: string; on: boolean; onToggle: () => void }): JSX.Element {
  return (
    <section class="panel toggle-panel">
      <div class="toggle-copy">
        <h2>{props.title}</h2>
        <p>{props.body}</p>
      </div>
      <button type="button" class={`switch ${props.on ? "on" : ""}`} role="switch" aria-checked={props.on} aria-label={props.title} data-hit onClick={props.onToggle}>
        <span />
      </button>
    </section>
  );
}

export function HowTo(): JSX.Element {
  const { save } = useSnap();
  return (
    <main class="screen" data-screen="howto">
      <TopBar title="How to play" onBack={() => (save.howToSeen ? closeHelp() : markHowToSeen())} />
      <article class="prose">
        <p>Three puzzles share the day. Finish them in any order. The streak is the three of them, together.</p>
        <h2>{PUZZLE_NAME.panes}</h2>
        <p>Colour every pane. Each bead lists the colours among the panes that touch it, once each, in any arrangement. Order doesn't matter.</p>
        <h2>{PUZZLE_NAME.lanterns}</h2>
        <p>Place every wisp. A lantern's number is how many steps around the other lanterns to the nearest wisp. Lanterns are solid: you walk around them.</p>
        <h2>{PUZZLE_NAME.candles}</h2>
        <p>Each candle burns for its length, in consecutive hours. The top row is how many flames each hour needs. The lines tell you the order.</p>
        <h2>Seals</h2>
        <p>Clean means no hints and no mistakes. On {PUZZLE_NAME.panes}, live check has to stay off the whole time as well. Swift means you finished inside the par, without Reveal. The timer is recorded either way, and stays hidden unless you ask for it.</p>
        <p>The day rolls at 3:00 in the morning. A board you started still counts if you finish before then. One rest day covers a missed trio each month. It keeps the streak; it doesn't add to it.</p>
      </article>
      {!save.howToSeen && (
        <button class="play-btn wide" data-hit type="button" onClick={markHowToSeen}>
          Skip
        </button>
      )}
    </main>
  );
}

export function Stats(): JSX.Element {
  const { view } = useSnap();
  const rows = [
    ["Trio", view.current.trio, view.best.trio],
    [PUZZLE_NAME.panes, view.current.panes, view.best.panes],
    [PUZZLE_NAME.lanterns, view.current.lanterns, view.best.lanterns],
    [PUZZLE_NAME.candles, view.current.candles, view.best.candles],
    ["Weekend", view.current.districtsWeekend, view.best.districtsWeekend],
  ] as const;
  return (
    <main class="screen" data-screen="stats">
      <TopBar title="Stats" onBack={() => go({ name: "home" })} />
      <section class="panel">
        <div class="stat-row">
          <Stat k="Solved" v={view.solvedBoards} />
          <Stat k="Clean" v={view.clean} />
          <Stat k="Swift" v={view.swift} />
        </div>
      </section>
      <section class="panel">
        {rows.map(([name, current, best]) => (
          <div class="stat-line" key={name}>
            <span>{name}</span>
            <span>{current} now</span>
            <span>{best} best</span>
          </div>
        ))}
      </section>
      <p class="help">{view.rest}</p>
    </main>
  );
}

export function Paywall(props: { reason: "members" | "pack" | "archive" | "hints" }): JSX.Element {
  const title = props.reason === "pack" ? "Cathedral Glass" : props.reason === "archive" ? "Archive" : props.reason === "hints" ? "Hints" : "Membership";
  return (
    <main class="screen" data-screen="paywall">
      <TopBar title={title} onBack={() => go({ name: "settings" })} />
      <article class="prose">
        {props.reason === "pack" && <p>Cathedral Glass is its own pack. It is never part of membership, and it is never the default. Pricing isn't set, and it can't be bought yet.</p>}
        {props.reason === "archive" && <p>The archive isn't available yet. Today's three stay on this device.</p>}
        {props.reason === "hints" && (
          <p>
            No ad is available right now. A membership would include unlimited hints. That isn't open yet ({HINT_CAPS.freePerBoard} free hint on each board, and ads would be capped at {HINT_CAPS.adsPerBoard} a board).
          </p>
        )}
        {props.reason === "members" && (
          <p>Lamplit Cabinet and Dusk Almanac come with membership, along with a weekly rest day and unlimited hints. Membership isn't available yet. When it is, the plan is $3.99 a month or $34.99 a year.</p>
        )}
      </article>
      <button class="play-btn wide" data-hit type="button" onClick={() => go({ name: "home" })}>
        Not now
      </button>
    </main>
  );
}

export function DistrictsStub(): JSX.Element {
  const { view } = useSnap();
  const day = weekdayOf(view.today);
  return (
    <main class="screen" data-screen="districts">
      <TopBar title={PUZZLE_NAME.districts} onBack={() => go({ name: "home" })} />
      <article class="prose">
        <p>Weekend bonus. The district puzzle is still being drawn, so there's nothing to play yet.</p>
        <p>Saturday is the medium board and Sunday the hard one, free for everyone. On a weekday it will be members-only, and the card stays off the home screen for everyone else. Today is {day === "sat" || day === "sun" ? "a weekend" : "a weekday"}.</p>
      </article>
    </main>
  );
}

export function Toast(): JSX.Element | null {
  const { toast } = useSnap();
  if (!toast) return null;
  return (
    <div class="toast" role="status" onClick={dismissToast}>
      {toast}
    </div>
  );
}

function SunIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22">
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5 5l1.6 1.6M17.4 17.4L19 19M19 5l-1.6 1.6M6.6 17.4L5 19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
    </svg>
  );
}

function Chevron(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22">
      <path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}
