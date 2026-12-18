# Cinderlamp hub v1 decisions

This note replaces the earlier decisions file. It matches the Hub v1 Art & Layout page.

## Lineup

Four games ship: Mirrorwick, Starpeaks, Ember 2048, and Almanac. Glade Search is a card marked Coming soon, with no button. Pondstones, Wispfind, Lily Lights, and Wingplots stay parked.

## Coins and plans

Coins are the only spend currency. A daily clear pays 10 Coins, capped at 30 a day. There is no Daily Trio. Payments and ads are placeholders: the same store hook, with no charge and no playback.

All-Access, monthly and annual alike, is ad-free across every game and includes the whole Wardrobe, Cathedral Glass included. `isAdFree()` is true for members and for per-game No Ads owners. All-Access is $4.99 a month, or $39.99 a year with a 7-day trial, then $39.99 a year. Founding is $24.99 for the first year, then $39.99 a year.

Lamplit Cabinet and Dusk Almanac are $1.99 each. Cathedral Glass is $2.99 and shows "Included with All-Access" for any member. Ember Endless undo is 3 free, then a 4th for 60 Coins. Almanac hints cost 40 Coins. Both keep a rewarded-ad hook beside the spend. Mirrorwick's paid rewind is Buy 3 & rewind for 150 Coins. There is no 50-Coin rewind.

The Mirrorwick daily is generated on the device. The whole hub rolls at 03:00 local, one clock. The Full Lantern line shows "0 of 2" before the first earn.

Hub Light is any one daily. Full Lantern is any two. The hub shows "n of 2" before the first Full Lantern day.

## Colourblind gate

A release build shows a default, and anything else only when `cvd_safe_verified` is true. A slot with nothing else signed off shows one quiet line, "More styles are on the way". Unsigned items stay in the catalog for a debug wardrobe flag.

Signed off: Mistlit Garden, Lamplit Cabinet, Cathedral Glass, Almanac Page, Gilded Herbarium, Night-Sky Ledger, the Mirrorwick default, and all four Starpeaks card backs. Dusk Almanac is false. Astral Brass, Pressed Fern and Silver Crescent stay true. Quiet House and the other unsigned styles stay false. The 2 tile stays #F8F4EC.

## Notes kept open

R2-24: Daily Trio is already gone from the app. The Prism checklist, Polish page, and design-system docs are not in this repo, so those copies were not edited.

R2-27: The hero masters are not in the repo, only the graded AVIF and WebP. The wisps were not retouched in those derivatives.

R2-29: Pondstones brush labels (Q-01) stay open only if Pondstones returns. The parked trio does not show them.

`TOKENS-UPDATE.md` is not in this repo. Treat any older token note outside the repo as out of date for hub v1.
