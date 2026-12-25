import type { JSX } from "preact";
import { useState } from "preact/hooks";
import { applyTheme, THEMES } from "../core/themes";
import { tierFor } from "../games/ember/skins";
import { chooseCustomization, go, useSnap } from "../game/store";
import { accessLabel, activeId, QUIET_SLOT, slotNeedsQuietLine, themeIdOf, visibleItems, type Customization, type CustomizationKind } from "../hub/catalog";
import { usd } from "../hub/pricing";
import { TopBar } from "./shell";

const GROUPS: { kind: CustomizationKind; title: string; gameId: string }[] = [
  { kind: "theme", title: "Hub themes", gameId: "hub" },
  { kind: "card-back", title: "Card backs", gameId: "starpeaks" },
  { kind: "tile-skin", title: "Tile skins", gameId: "ember" },
  { kind: "vial-style", title: "Vial styles", gameId: "mirrorwick" },
  { kind: "book-skin", title: "Book skins", gameId: "almanac" },
  { kind: "piece-style", title: "Fyrn hearth", gameId: "blockgame" },
];

export function Customize(): JSX.Element {
  const { save } = useSnap();
  const debug = save.settings.debugWardrobe;
  const [trying, setTrying] = useState<Customization | null>(null);
  const exit = () => {
    setTrying(null);
    applyTheme(document.documentElement, save.settings.theme, {
      highContrast: save.settings.highContrast,
      symbol: save.settings.symbolMode,
      reducedMotion: save.settings.reducedMotion === "on",
      marks: save.settings.colourMarks,
    });
  };
  const tryOn = (item: Customization) => {
    setTrying(item);
    const theme = themeIdOf(item.id);
    if (theme) {
      applyTheme(document.documentElement, theme, {
        highContrast: save.settings.highContrast,
        symbol: save.settings.symbolMode,
        reducedMotion: save.settings.reducedMotion === "on",
        marks: save.settings.colourMarks,
      });
    }
  };
  return (
    <main class="screen" data-screen="customize" data-debug-wardrobe={debug ? "yes" : "no"}>
      <TopBar title="Wardrobe" onBack={() => { exit(); go({ name: "home" }); }} />
      {trying && (
        <p class="preview-banner" role="status">
          Previewing {trying.name} · not applied. Leaving returns to Mistlit Garden.
          <button type="button" class="try-link" onClick={exit}>Exit preview</button>
        </p>
      )}
      <p class="help">Defaults are yours. A signed-off style can be tried before you buy it.</p>
      {GROUPS.map((group) => {
        const items = visibleItems(group.kind, group.gameId, debug);
        return (
          <section class="panel" key={group.kind} data-slot={group.kind}>
            <h2 class="kicker">{group.title}</h2>
            {items.map((item) => {
              const on = activeId(save.account.active, item.gameId, item.kind) === item.id;
              const label = accessLabel(save.account, item.id);
              const quietHouse = item.id.endsWith("quiet_house");
              const member = save.account.isAllAccessMember;
              return (
                <article key={item.id} class="wardrobe-row" data-item={item.id}>
                  <Preview item={item} />
                  <span class="wardrobe-copy">
                    <strong>{item.name}</strong>
                    {item.priceUsd != null && !item.default && <span class="lantern-line">Included with All-Access</span>}
                  </span>
                  {!on && <button type="button" class="try-link" data-hit onClick={() => tryOn(item)}>Try</button>}
                  <StatusChip on={on} label={label} price={item.priceUsd} quietHouse={quietHouse} cathedral={item.id === "hub_theme.cathedral_glass" && member} />
                  {!on && label !== "locked" && (item.default || label === "yours" || label === "included") && (
                    <button type="button" class="equip-link" data-hit onClick={() => chooseCustomization(item.id)}>Equip</button>
                  )}
                  {on && !item.default && (
                    <button type="button" class="equip-link" data-hit onClick={() => {
                      const fallback = items.find((row) => row.default);
                      if (fallback) chooseCustomization(fallback.id);
                    }}>Unequip</button>
                  )}
                  {!on && (label === "pack" || label === "members") && item.priceUsd != null && (
                    <button type="button" class="equip-link" data-hit disabled>Buy</button>
                  )}
                </article>
              );
            })}
            {slotNeedsQuietLine(group.kind, group.gameId) && <p class="more-styles">{QUIET_SLOT}</p>}
          </section>
        );
      })}
    </main>
  );
}

function StatusChip(props: { on: boolean; label: string; price: number | null; quietHouse: boolean; cathedral?: boolean }): JSX.Element {
  if (props.quietHouse) return <span class="status-chip perk">Mirrorwick No Ads</span>;
  if (props.cathedral) return <span class="status-chip included">Included with All-Access</span>;
  if (props.on) return <span class="status-chip equipped">✓ Equipped</span>;
  if (props.label === "yours" || props.label === "included") return <span class="status-chip owned">✓ Owned</span>;
  if (props.price != null) return <span class="status-chip price">{usd(props.price)}</span>;
  return <span class="status-chip owned">✓ Owned</span>;
}

const BACKS: Record<string, { fill: string; ink: string; mark: string }> = {
  "starpeaks_card_back.starlit_default": { fill: "#23305C", ink: "#8FA0D8", mark: "★" },
  "starpeaks_card_back.astral_brass": { fill: "#6E4B24", ink: "#E6CFA0", mark: "✦" },
  "starpeaks_card_back.pressed_fern": { fill: "#1E3A2F", ink: "#9BD3A5", mark: "❧" },
  "starpeaks_card_back.silver_crescent": { fill: "#243044", ink: "#E7EEF6", mark: "☾" },
  "starpeaks_card_back.snowberry_night": { fill: "#3A2A4A", ink: "#D9C3E6", mark: "❄" },
};

function Preview(props: { item: Customization }): JSX.Element | null {
  const { item } = props;
  if (item.kind === "theme") {
    const theme = themeIdOf(item.id);
    if (!theme) return null;
    const colors = THEMES[theme];
    return (
      <span class="wardrobe-swatch theme-swatch" aria-hidden="true" style={{ background: colors.bg }}>
        <i style={{ background: colors.surface1 }} />
        <i style={{ background: colors.primary }} />
        <svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 3c1.4 2.6 1.2 4-.2 6 2-.6 3.6.6 3.6 2.8A3.4 3.4 0 0 1 12 15.2 3.4 3.4 0 0 1 8.6 11.8c0-2.2 1.6-3.4 3.6-2.8C10.8 7 10.6 5.6 12 3z" fill={colors.primary} /></svg>
      </span>
    );
  }
  if (item.kind === "card-back") {
    const back = BACKS[item.id];
    if (!back) return null;
    return (
      <span class="wardrobe-swatch card-preview" aria-hidden="true" style={{ background: back.fill, color: back.ink }}>
        <b>{back.mark}</b>
      </span>
    );
  }
  if (item.kind === "tile-skin") {
    const low = tierFor(item.id, 2);
    const high = tierFor(item.id, 64);
    return (
      <span class="wardrobe-swatch tile-preview" aria-hidden="true">
        <i style={{ background: low.fill, color: low.ink }}>2</i>
        <i style={{ background: high.fill, color: high.ink }}>64</i>
      </span>
    );
  }
  if (item.kind === "vial-style") {
    const willow = item.id.endsWith("willow_lanterns");
    return (
      <span class="wardrobe-swatch vial-preview" aria-hidden="true" style={willow ? { background: "#0F1F1B" } : undefined}>
        <i style={{ background: "#D66975" }} />
        <i style={{ background: "#5C80D2" }} />
        <i style={{ background: "#F9DC58" }} />
      </span>
    );
  }
  if (item.kind === "piece-style") {
    const coal = item.id.endsWith("kindled_coal_bed");
    return <span class="wardrobe-swatch" aria-hidden="true" style={{ background: coal ? "#221C18" : "#1A1614", color: "#F3A97A" }}>◆</span>;
  }
  if (item.kind === "book-skin") {
    const book = item.id.endsWith("gilded_herbarium")
      ? { fill: "#C4A574", ink: "#2B2118", letter: "A" }
      : item.id.endsWith("night_sky_ledger")
        ? { fill: "#1B2440", ink: "#F6F0E4", letter: "N" }
        : item.id.endsWith("linen_folio")
          ? { fill: "#E7DCC8", ink: "#3A2E24", letter: "L" }
            : item.id.endsWith("almanac_default")
            ? { fill: "#F3EBDD", ink: "#2B2118", letter: "A" }
            : item.id.endsWith("fern_ink")
              ? { fill: "#182A22", ink: "#EEF1E4", letter: "F" }
              : null;
    if (!book) return null;
    return (
      <span class="wardrobe-swatch book-preview" aria-hidden="true" style={{ background: book.fill, color: book.ink }}>{book.letter}</span>
    );
  }
  return null;
}
