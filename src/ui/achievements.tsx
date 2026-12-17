import type { JSX } from "preact";
import { go, useSnap } from "../game/store";
import { progressOf, visibleAchievements } from "../hub/account";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const SCOPE_NAME: Record<string, string> = {
  hub: "Hub",
  mirrorwick: AVENUE_NAME.mirrorwick,
  starpeaks: AVENUE_NAME.starpeaks,
  ember2048: AVENUE_NAME.ember,
  almanac: AVENUE_NAME.almanac,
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
      <section class="panel">
        {rows.map((def) => {
          const state = progressOf(save.account, def.id);
          const game = SCOPE_NAME[def.scope] ?? def.scope;
          return (
            <article key={def.id} class="achieve" data-achievement={def.id} data-status={state.status}>
              <div>
                <h2>{def.title}</h2>
                <p>{def.description}</p>
                <p class="meta">
                  {game} · {Math.min(state.progress, def.target)} / {def.target} · {def.reward} Coins
                </p>
              </div>
              {state.status === "claimed" && <span class="chip">Unlocked</span>}
              {state.status === "locked" && <span class="chip">Locked</span>}
            </article>
          );
        })}
      </section>
    </main>
  );
}
