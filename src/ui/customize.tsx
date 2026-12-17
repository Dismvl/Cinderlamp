import type { JSX } from "preact";
import { chooseCustomization, go, useSnap } from "../game/store";
import { accessLabel, activeId, CATALOG, type CustomizationKind } from "../hub/catalog";
import { usd } from "../hub/pricing";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const GROUPS: { kind: CustomizationKind; title: string; gameId?: string }[] = [
  { kind: "theme", title: "Hub theme", gameId: "hub" },
  { kind: "card-back", title: "Starpeaks card backs", gameId: "starpeaks" },
  { kind: "tile-skin", title: "Ember 2048 tiles", gameId: "ember" },
  { kind: "vial-style", title: "Mirrorwick vials", gameId: "mirrorwick" },
  { kind: "book-skin", title: "Almanac books", gameId: "almanac" },
];

export function Customize(): JSX.Element {
  const { save } = useSnap();
  const preview = import.meta.env.DEV && save.settings.previewLockedThemes;
  return (
    <main class="screen" data-screen="customize">
      <TopBar title="Wardrobe" onBack={() => go({ name: "home" })} />
      <p class="credit-line">{save.account.coins} Coins</p>
      <p class="help">Defaults are yours. All-Access equips the whole wardrobe while it is active. Each paid style is also a one-time purchase, and it stays if All-Access lapses.</p>
      {GROUPS.map((group) => (
        <section class="panel" key={group.kind}>
          <h2 class="kicker">{group.title}</h2>
          {CATALOG.filter((item) => item.kind === group.kind).map((item) => {
            const on = activeId(save.account.active, item.gameId, item.kind) === item.id;
            const label = accessLabel(save.account, item.id, { previewLocked: preview });
            const chip = on
              ? "Equipped"
              : label === "yours"
                ? "Owned"
                : label === "included"
                  ? "Included with All-Access"
                  : item.priceUsd != null
                    ? usd(item.priceUsd)
                    : "Locked";
            const game = item.gameId === "hub" ? "Hub" : AVENUE_NAME[item.gameId as keyof typeof AVENUE_NAME] ?? item.gameId;
            return (
              <button key={item.id} type="button" class={`theme-row ${on ? "on" : ""}`} data-hit data-item={item.id} onClick={() => chooseCustomization(item.id)}>
                <span>
                  {item.name}
                  <span class="meta"> {game}</span>
                </span>
                <span class="chip">{chip}</span>
              </button>
            );
          })}
        </section>
      ))}
    </main>
  );
}
