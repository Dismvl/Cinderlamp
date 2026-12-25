import type { JSX } from "preact";
import { go, useSnap } from "../game/store";
import { progressOf, visibleAchievements } from "../hub/account";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

function ProgressRing(props: { pct: number; locked: boolean }): JSX.Element {
  const sweep = (props.pct / 100) * 69;
  return (
    <span class="progress-ring" aria-label={props.locked ? "Locked" : `${props.pct} percent`}>
      <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
        <circle cx="14" cy="14" r="11" fill="none" stroke="#25404E" strokeWidth="3" />
        <circle cx="14" cy="14" r="11" fill="none" stroke="#F3A97A" strokeWidth="3" strokeDasharray={`${sweep} 69`} transform="rotate(-90 14 14)" />
        {props.locked
          ? <path d="M10 13V10.5a4 4 0 0 1 8 0V13h1v6H9v-6h1zm1.4 0h5.2v-2.2a2.6 2.6 0 0 0-5.2 0V13z" fill="#AFC4C4" />
          : <text x="14" y="16" textAnchor="middle" fontSize="8" fill="#F4EFE4">{props.pct}</text>}
      </svg>
    </span>
  );
}

const SCOPE_NAME: Record<string, string> = {
  hub: "Hub",
  mirrorwick: AVENUE_NAME.mirrorwick,
  starpeaks: AVENUE_NAME.starpeaks,
  ember2048: AVENUE_NAME.ember,
  almanac: AVENUE_NAME.almanac,
  blockgame: AVENUE_NAME.blockgame,
};

export function Achievements(): JSX.Element {
  const { save } = useSnap();
  const rows = visibleAchievements(save.account);
  return (
    <main class="screen" data-screen="achievements">
      <TopBar title="Achievements" onBack={() => go({ name: "home" })} />
      <p class="credit-line">
        <img src="/art/v1/glyphs/glyph-coins.svg" alt="" width="18" height="18" />
        {save.account.coins} Coins
      </p>
      <p class="help">Coins come from achievements and from finishing a daily. A daily pays 10, and the hub stops at 30 a day. They aren't bought.</p>
      {Object.keys(SCOPE_NAME).map((scope) => {
        const group = rows.filter((def) => def.scope === scope);
        if (group.length === 0) return null;
        const done = group.filter((def) => progressOf(save.account, def.id).status === "claimed").length;
        return (
          <section class="panel" key={scope}>
            <h2 class="kicker">{SCOPE_NAME[scope]} · {done} of {group.length}</h2>
            {group.map((def) => {
              const state = progressOf(save.account, def.id);
              const pct = Math.round((100 * Math.min(state.progress, def.target)) / Math.max(1, def.target));
              return (
                <article key={def.id} class="achieve" data-achievement={def.id} data-status={state.status}>
                  <ProgressRing pct={pct} locked={state.status !== "claimed"} />
                  <div>
                    <h3>{def.title}</h3>
                    <p>{def.description}</p>
                    <p class="meta">{Math.min(state.progress, def.target)} / {def.target} · {def.reward} Coins</p>
                  </div>
                </article>
              );
            })}
          </section>
        );
      })}
    </main>
  );
}
