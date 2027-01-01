import type { ComponentChildren, JSX } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { weekdayOf } from "../core/time";
import { THEMES } from "../core/themes";
import { accessLabel, themeIdOf, visibleItems } from "../hub/catalog";
import { heldDayFor } from "../hub/hold";
import { coverageDates, earliestCleared, hubSnapshot } from "../hub/light";
import { litDaysThisWeek } from "../hub/weekly";
import { usd } from "../hub/pricing";
import { chooseCustomization, closeHelp, dismissToast, go, markHowToSeen, openPaywall, patchSettings, updateSave, useSnap } from "../game/store";
import { AVENUE_NAME, PRODUCT, PUZZLE_NAME } from "./names";

function Lockup(): JSX.Element {
  const { save } = useSnap();
  const light = THEMES[save.settings.theme].kind === "light";
  const src = light ? "/brand/lockup-horizontal-on-light.svg" : "/brand/lockup-horizontal-on-dark.svg";
  return <img class="lockup" src={src} alt={PRODUCT} />;
}

export function TopBar(props: { onBack?: () => void; title?: string; mark?: ComponentChildren; trailing?: ComponentChildren }): JSX.Element {
  return (
    <header class="topbar">
      {props.onBack ? (
        <button class="icon-btn" data-hit type="button" onClick={props.onBack} aria-label="Back">
          <Chevron />
        </button>
      ) : (
        <Lockup />
      )}
      {props.mark ? <h1 class="top-title top-mark">{props.mark}</h1> : props.title ? <h1 class="top-title">{props.title}</h1> : <span />}
      {props.trailing ?? <span class="icon-spacer" />}
    </header>
  );
}

export function Settings(): JSX.Element {
  const { save } = useSnap();
  const s = save.settings;
  const preview = import.meta.env.DEV && s.previewLockedThemes;
  return (
    <main class="screen" data-screen="settings">
      <TopBar title="Settings" onBack={() => go({ name: "home" })} />
      <section class="panel">
        <h2 class="kicker">Theme</h2>
        {visibleItems("theme", "hub", s.debugWardrobe).map((item) => {
          const on = themeIdOf(item.id) === s.theme;
          const label = accessLabel(save.account, item.id, { previewLocked: preview });
          const chip = label === "yours" ? "Yours" : label === "included" ? "Included" : label === "members" ? "Members" : label === "pack" ? "Pack" : item.priceUsd != null ? usd(item.priceUsd) : "Locked";
          return (
            <button key={item.id} type="button" class={`theme-row ${on ? "on" : ""}`} data-hit onClick={() => chooseCustomization(item.id)}>
              <span>{item.name}{on ? " · In use" : ""}</span>
              {!on && <span class="chip">{chip}</span>}
            </button>
          );
        })}
        <button class="theme-row" type="button" data-hit onClick={() => go({ name: "customize" })}>
          <span>All skins</span>
          <span class="chip">Open</span>
        </button>
      </section>
      <Toggle
        title="Show timer"
        body="Time is always recorded. This only shows it during play and on the share line."
        on={s.timerVisible}
        onToggle={() => patchSettings({ timerVisible: !s.timerVisible })}
      />
      <Toggle
        title="High contrast"
        body="Stronger borders and text, on any theme."
        on={s.highContrast}
        onToggle={() => patchSettings({ highContrast: !s.highContrast })}
      />
      <section class="panel">
        <h2>Reduced motion</h2>
        <p class="help">System follows your device. On keeps motion still.</p>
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
      <Toggle
        title="Preview All-Access"
        body="Private-beta stub. Turns the archive on without a payment."
        on={save.account.isAllAccessMember}
        onToggle={() => updateSave((draft) => {
          draft.account.isAllAccessMember = !draft.account.isAllAccessMember;
        })}
      />
      <Toggle
        title="Haptics"
        body="A light tap on supported phones. Off leaves the phone still."
        on={s.haptics !== false}
        onToggle={() => patchSettings({ haptics: s.haptics === false })}
      />
      <section class="panel">
        <button class="theme-row" type="button" data-hit onClick={() => go({ name: "achievements" })}>
          <span>Achievements</span>
          <span class="chip">{save.account.coins} Coins</span>
        </button>
        <button class="theme-row" type="button" data-hit onClick={() => openPaywall("all-access")}>
          <span>Plans</span>
          <span class="chip">Prices</span>
        </button>
      </section>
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
            title="Debug wardrobe"
            body="Shows styles that have not passed the colourblind gate."
            on={s.debugWardrobe}
            onToggle={() => patchSettings({ debugWardrobe: !s.debugWardrobe })}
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
        <p>Four games share the garden. Finish any one daily and the hub lights. Finish any two and the lantern is full. Each game keeps a streak of its own.</p>
        <h2>{AVENUE_NAME.mirrorwick}</h2>
        <p>One pour moves both the room and the reflection. A pour that only one side can take still counts.</p>
        <h2>{AVENUE_NAME.starpeaks}</h2>
        <p>Tap a card one higher or one lower than the glowing card. Clear the constellation before the stars run out.</p>
        <h2>{AVENUE_NAME.ember}</h2>
        <p>Slide the lanterns. Matching numbers merge into the next. The daily asks for a target tile. Endless keeps a high score.</p>
        <h2>{AVENUE_NAME.almanac}</h2>
        <p>Read the clue, tap letter stones into the blanks, and press Light. Five clues share one theme.</p>
        <p>The day rolls at 3:00 in the morning. A daily you started still counts if you finish before then. Skipping one game never breaks another game's streak.</p>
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
  const { save, view } = useSnap();
  const from = earliestCleared(save.hub.cleared) ?? view.today;
  const trioResults = Object.entries(save.results).map(([date, day]) => ({
    date,
    panes: day.panes?.status === "solved" ? "solved" : "miss",
    lanterns: day.lanterns?.status === "solved" ? "solved" : "miss",
    candles: day.candles?.status === "solved" ? "solved" : "miss",
  }));
  const heldDay = heldDayFor(save.hub);
  const covered = coverageDates({ today: view.today, from, cleared: save.hub.cleared, opens: save.opens, trioResults, heldDay });
  const model = hubSnapshot({ today: view.today, cleared: save.hub.cleared, covered, heldDay });
  const full = model.light.fullDates.length;
  return (
    <main class="screen" data-screen="stats">
      <TopBar title="Ledger" onBack={() => go({ name: "home" })} />
      <section class="panel">
        <div class="stat-row">
          <Stat k="Hub Light" v={model.light.current} />
          <Stat k="Full days" v={full} />
          <Stat k="Coins" v={save.account.coins} />
        </div>
      </section>
      <section class="panel">
        {(["mirrorwick", "starpeaks", "ember", "almanac", "blockgame"] as const).map((id) => (
          <div class="stat-line" key={id}>
            <span>{AVENUE_NAME[id]}</span>
            <span>{model.streaks[id].current} now</span>
            <span>{model.streaks[id].best} best</span>
          </div>
        ))}
      </section>
      <button class="play-btn wide" type="button" data-hit onClick={() => go({ name: "archive" })}>Past dailies</button>
      {save.account.isAllAccessMember ? (
        <section class="panel" data-insights="yes">
          <h2>Insights</h2>
          <div class="stat-row">
            <Stat k="Lit this week" v={litDaysThisWeek(save.hub.cleared, view.today).length} />
            <Stat k="Full Lanterns" v={full} />
            <Stat k="Best streak" v={Math.max(...Object.values(model.streaks).map((streak) => streak.best))} />
          </div>
          <p class="help">Archive replays stay practice. These counts use daily clears only.</p>
        </section>
      ) : (
        <button class="play-btn wide ghost" type="button" data-hit onClick={() => openPaywall("all-access")}>Insights with All-Access</button>
      )}
      <p class="help">Streaks on the hub are counted from each game's own dailies. Endless scores stay on that game.</p>
    </main>
  );
}

function Stat(props: { k: string; v: number }): JSX.Element {
  return (
    <div>
      <div class="stat-k">{props.k}</div>
      <div class="stat-v">{props.v}</div>
    </div>
  );
}

export function DistrictsStub(): JSX.Element {
  const { view } = useSnap();
  const day = weekdayOf(view.today);
  return (
    <main class="screen" data-screen="districts">
      <TopBar title={PUZZLE_NAME.districts} onBack={() => go({ name: "home" })} />
      <article class="prose">
        <p>This weekend puzzle is parked. It isn't on the hub.</p>
        <p>Today is {day === "sat" || day === "sun" ? "a weekend" : "a weekday"}.</p>
      </article>
    </main>
  );
}

export function Toast(): JSX.Element | null {
  const { toast } = useSnap();
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!toast) return;
    const place = () => {
      const node = host.current;
      if (!node) return;
      const toastBox = node.getBoundingClientRect();
      const height = Math.max(48, Math.round(toastBox.height));
      document.documentElement.style.setProperty("--toast-slot", `${height + 12}px`);
      node.style.setProperty("--toast-lift", "12px");
    };
    place();
    const frame = window.requestAnimationFrame(place);
    const pulse = window.setInterval(place, 80);
    window.addEventListener("resize", place);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(pulse);
      window.removeEventListener("resize", place);
      document.documentElement.style.removeProperty("--toast-slot");
    };
  }, [toast]);
  if (!toast) return null;
  return (
    <div class="toast-host" ref={host}>
      <div class="toast" role="status" onClick={dismissToast}>
        {toast}
      </div>
    </div>
  );
}

function Chevron(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22">
      <path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}
