import type { JSX } from "preact";
import { useState } from "preact/hooks";
import { addDays, formatLongDate } from "../core/time";
import { closePaywall, showToast, useSnap, type PaywallReason } from "../game/store";
import { PRICING, usd } from "../hub/pricing";
import { BLOCKGAME_ENABLED } from "../games/blockgame/flag";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const TITLES: Record<PaywallReason, string> = {
  members: "All-Access",
  pack: "Cathedral Glass",
  archive: "Archive",
  hints: "Hints",
  "all-access": "All-Access",
  "no-ads": "No Ads",
  theme: "Themes",
  skin: "Skins",
  "mirrorwick-iap": "All-Access",
};

export function Paywall(props: { reason: PaywallReason }): JSX.Element {
  const { view } = useSnap();
  const [plan, setPlan] = useState<"year" | "founding" | "month">("year");
  const firstCharge = formatLongDate(addDays(view.today, PRICING.trialDays));
  const month = (PRICING.allAccessYearly / 12).toFixed(2);
  return (
    <main class="screen paywall" data-screen="paywall" data-reason={props.reason}>
      <TopBar title={TITLES[props.reason]} onBack={closePaywall} />
      <ul class="pay-benefits">
        <li>
          <img src="/art/v1/glyphs/glyph-all.svg" alt="" width="20" height="20" />
          Ad-free play across every game
        </li>
        <li>
          <img src="/art/v1/glyphs/glyph-wardrobe.svg" alt="" width="20" height="20" />
          Every Wardrobe theme, including Cathedral Glass
        </li>
        <li>
          <img src="/art/v1/glyphs/glyph-stonebook.svg" alt="" width="20" height="20" />
          Past dailies for every game
        </li>
      </ul>
      <section class="plan-cards" aria-label="All-Access plan">
        <button type="button" class={`plan-card ${plan === "year" ? "on" : ""}`} aria-pressed={plan === "year"} onClick={() => setPlan("year")}>
          <span class={`plan-radio ${plan === "year" ? "on" : ""}`} aria-hidden="true" />
          {plan === "year" && <span class="sr">Selected</span>}
          <span class="plan-copy">
            <strong>{usd(PRICING.allAccessYearly)}/year</strong>
            <span class="plan-price">about ${month}/month</span>
            <span class="plan-trial">7-day free trial, then {usd(PRICING.allAccessYearly)} a year. First charge {firstCharge}. Cancel anytime in Settings.</span>
          </span>
        </button>
        <button type="button" class={`plan-card ${plan === "founding" ? "on" : ""}`} aria-pressed={plan === "founding"} onClick={() => setPlan("founding")}>
          <span class={`plan-radio ${plan === "founding" ? "on" : ""}`} aria-hidden="true" />
          {plan === "founding" && <span class="sr">Selected</span>}
          <span class="plan-copy">
            <strong>{usd(PRICING.foundingYear)} for your first year</strong>
            <span class="plan-trial">then {usd(PRICING.allAccessYearly)} a year.</span>
          </span>
        </button>
        <button type="button" class={`plan-card ${plan === "month" ? "on" : ""}`} aria-pressed={plan === "month"} onClick={() => setPlan("month")}>
          <span class={`plan-radio ${plan === "month" ? "on" : ""}`} aria-hidden="true" />
          {plan === "month" && <span class="sr">Selected</span>}
          <span class="plan-copy">
            <strong>{usd(PRICING.allAccessMonthly)}/month</strong>
            <span class="plan-trial">no trial.</span>
          </span>
        </button>
      </section>
      <p>All-Access unlocks every theme and skin in the catalog, including ones added later. Cathedral Glass is included with All-Access.</p>
      <section class="panel">
        <h2>No Ads, per game</h2>
        <ul class="price-list">
          <li>{AVENUE_NAME.mirrorwick} {usd(PRICING.noAds.mirrorwick)}</li>
          <li>{AVENUE_NAME.starpeaks} {usd(PRICING.noAds.starpeaks)}</li>
          <li>{AVENUE_NAME.ember} {usd(PRICING.noAds.ember)}</li>
          <li>{AVENUE_NAME.almanac} {usd(PRICING.noAds.almanac)}</li>
          {BLOCKGAME_ENABLED && <li>{AVENUE_NAME.blockgame} {usd(PRICING.noAds.blockgame)} · included in All-Access</li>}
        </ul>
      </section>
      <section class="panel">
        <h2>Themes and skins</h2>
        <p>Lamplit Cabinet, Cathedral Glass &amp; more, included in All-Access.</p>
      </section>
      <p class="free-path">Free forever: every daily game, streaks, sharing and every accessibility setting.</p>
      <div class="pay-actions">
        <button class="play-btn wide" data-hit type="button" onClick={() => showToast("The store build takes the payment.")}>
          {plan === "month" ? "Subscribe monthly" : plan === "founding" ? "Start founding year" : `Start ${PRICING.trialDays}-day trial`}
        </button>
        <button class="play-btn wide ghost" data-hit type="button" onClick={closePaywall}>
          Keep playing free
        </button>
      </div>
    </main>
  );
}
