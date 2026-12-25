# Cinderlamp UI & Style v2 · notes for implementation (v2.2)

Tokens: `style-v2-tokens.json`. Palette: Mistlit Garden. Type: Fraunces (display) and Figtree (UI). Ground #12202A.
Block game rules: `/workspace/hub-v1-specs/blockgame.md` v1.1 (locked). Mock boards are replays of the reference engine `reference/blockgame_sim.py` (casual bot), so boards, trays, scores, combos and dewdrops are consistent and reachable.

## Hard rules
No screen shake. No red or full-screen flashes. At most 16 particles on screen. Every animation has a reduced-motion fallback. Text contrast at least 4.5:1. Tap targets at least 44 px. No colour-only states. No bell or "toll" wording. No agent or internal names in player-facing copy.

## Name
The block game is named **Fyrn** (named by Alley). "Fyrn" is used everywhere: headers, hub card, card sheet, theme preview and swatch, share card, results and share text, sheets and the Page. The title sits in `<g id="title-layer" data-swappable="game-name">` so it can still be swapped in one step. The ember flavour stays.

**Fyrn wordmark** (`src/wordmark_v2.py`): Fraunces 560, fog #EEF4EF, matching the hub and game card titles, on a 480 × 160 canvas. Optional small calm ember accent: a rounded ember drop #F3A97A with a #FFE3CE core and a soft #F3A97A glow, no flame tongue, in its own group `<g id="ember-accent" data-optional="true">`. Files: `wordmark/wordmark-fyrn-dark` and `wordmark/wordmark-fyrn-transparent` (SVG, PNG 1x, PNG 2x), plus `-no-accent` versions of each, and `wordmark/wordmark-fyrn-160-check.png` (160 px wide, on ground #12202A and card surface #1B2F3B). Contrast: #EEF4EF on #12202A 14.87:1, on #1B2F3B 12.41:1. The wordmark is drawn for dark grounds. Earlier placeholder and alternate wordmarks and the pre-rules frames are kept in `archive/`, outside the main set.

## 1. Block game · hearth look, locked rules
- **Look:** a hearth / coal bed of placed blocks. Empty cells are warm ash #2B2622 with speckles, in a well #1A1614 with a #4A3A30 rim. Placed blocks are smouldering coals: wax-colour body, darker coal crust, thin warm crack seams, soft inner glow. No numbers and no spark/ember/flame/lantern tier motifs, so it doesn't read as Ember 2048. Pieces keep the four wax identities (glyph + pattern); colour = piece_index mod 4, cosmetic only. `check_palette.py`: PASS, lowest pair 24.2.
- **Board:** 8 × 8, 44 px cells, tray of 3 (tray cells 28 px), 53 fixed orientations, no rotation. Full rows and columns kindle together; no gravity.
- **Dewdrops:** 4 markers, one per quadrant.
  - Unlit (on ash): hollow teardrop outline, 2 px #FFE3CE, 12.21:1 on ash.
  - Covered (a coal sits on it): solid teardrop, #17111F fill with a #FFE3CE rim, in the upper-right corner of the coal. Dark fill on wax: rose 5.40, iris 4.82, marigold 13.56, seafoam 12.52.
  - Kindled moment: solid warm drop with a small flame tip and glow, 3 motes, label "Dewdrop kindled · +25" / "2 dewdrops kindled · +50".
  - Shape-coded: outline vs solid vs solid with flame tip.
- **Daily play** (`block/block-daily-play-390`): score, "Daily clear 200", progress bar scaled to 660 with markers at 200 / 480 / 660 (reached = filled dot with check, not reached = hollow dot), combo label, ember row. A V5_2 piece is dragged over row 3 with the ghost and the row previewed as kindling. Buttons: Back to Hub, Settings. Header: back chevron and settings gear.
- **Endless play** (`block/block-endless-play-390`): score and BEST with the thin best marker, "Smoldering combo ×1.5" (combo 2) with 2 filled embers. Buttons: Swap · 40, Settings, Back to Hub.
- **Combo label:** shows the multiplier: "Combo ×1.0" at combo 0–1, "Smoldering combo ×N.N" from combo 2 (combo 3 = ×2.0, cap ×4.0). The ember row gains one filled dot per combo level, capped at 7.
- **Line clear:** Daily `block/block-line-clear-390` shows move 23: columns 0 and 1 kindle together and kindle 2 dewdrops, score 349. Label "2 lines kindled" + "2 dewdrops kindled · +50". 10 + 3 = 13 motes (cap 16). Reduced motion `block/block-line-clear-reduced-390`: crossfade 200 ms to ash, no motes. Endless `block/block-endless-line-clear-390`: move 41, row 2 kindled at combo 3, "Smoldering combo ×2.0", score 937.
- **Kindled banner** (`block/block-daily-kindled-banner-390`, reduced `...-reduced-390`): after the placement that reaches 200 (score 200), a small pill "Kindled · Daily complete" with the small Kindled flame sits over the top of the board. Non-blocking. Entrance: fade + 6 px rise, 320 ms; holds about 2.4 s; fades 240 ms. Reduced motion: crossfade 200 ms, no rise. No full-screen flash.
- **Daily results** (`block/block-daily-results-390`): final score 642 → Glowing. Kindled and Glowing lit with "Reached"; Blazing as an outline with "Blazing starts at 660". Coins +13 (Daily clear +10, Glowing +3), 13 of 30 today. Share text preview, Share, Try again, Back to Hub. No Swap or Continue.
- **Endless results** (`block/block-endless-results-390`): score 2,196, New best, keepsake, "Rekindle · 75 Coins" (once per run), Share, New run, Back to Hub.
- **Covered day:** "Your embers rest", second line "It will warm again whenever you return."
- The old pre-rules frames (Undo/Hint/Pause, earlier name in the header, earlier placeholder-title variants) were moved to `archive/superseded/`.

## Daily flame stages (results and share card)
| Stage | Score | Silhouette |
|---|---|---|
| Kindled | 200 (the Daily clear) | one small upright flame |
| Glowing | 480 | flame on three glowing coals |
| Blazing | 660 | three-tongue flame inside a halo ring |

Each stage has its own silhouette and a text label. Reached stages are filled warm flames; stages not reached yet are outlines of the same silhouette with neutral copy ("Blazing starts at 660"). Colours: amber #F3A97A, peach #FFD2A8, pale #FFE3CE, core #FFF3E0, coals #4A3A30 with #B89A80 outline, outline #CDBFB2. No red. Marks on the results card #17130F: amber 9.47:1, peach 13.23:1, outline 10.29:1, coal outline 7.01:1. Labels ≥ 9:1.
Files: `flame-stages/flame-{kindled,glowing,blazing}-{lit,unreached}.svg`, `.png` (64 px) and `@2x.png` (128 px); set sheet `flame-stages/flame-stages-set.png`.
Stage-up: the mark fills and scales 0.92 → 1.0 over 360 ms with a soft glow; reduced motion crossfade 200 ms; no flash.
Share card: `share/share-block-daily-glowing-1080x1080.png` (1080 × 1080, as requested). Existing sizes for comparison: shipped chat/brand card 1080 × 1350 (`sharecard.tsx`), story 1080 × 1920, OG 1200 × 630, QA r5 game share snapshots 736 × 1040.

## 2. Hub home polish
Unchanged from v2.0 except the block card: title "Fyrn" (Fraunces 560, 18 px) and sub "Kindle rows and columns." Streak fix kept: a game cleared today shows its streak counted up (Ember 2048 14 at 1 and 2 of 2, Mirrorwick 17 at 2 of 2).

## 3. Signature themes (Wardrobe proposals, no prices)
| Game | Theme | check_palette.py | cvd_safe_verified |
|---|---|---|---|
| Mirrorwick | Willow Lanterns | PASS, lowest 24.2 | true |
| Starpeaks | Snowberry Night | PASS, lowest 20.1 (moon/star, tritanopia) | true |
| Ember 2048 | Paper Lantern Row | 2048-adjacent rule PASS (general every-pair gate FAIL, expected for a 12-tile ladder); lowest adjacent pair 21.4 normal, 20.7 deut, 20.8 prot, 20.6 trit | true |
| Almanac | Fern Ink | PASS, stone vs slot 87.5 | true |
| Fyrn | Kindled Coal Bed (was "Warm Stone Basin") | PASS, lowest 24.2 | true |

Snowberry Night suits recoloured: sun #B44818 (4.69:1 on face), moon #3C3C78 (8.64:1), star #24786C (4.58:1). Shapes unchanged.
Paper Lantern Row is now **cvd_safe_verified: true** under the 2048-adjacent rule. Studio lead ruling: in 2048 the numbers are the primary code, so numbers plus tier motifs count as the colourblind coding. Check: `python3 checks/theme_checks.py 2048-adjacent`. Criteria: (a) adjacent tiers n/2n ≥ 20 CIEDE2000 under normal, deut, prot and trit; (b) numeral ink ≥ 4.5:1 on its own tile (min 4.61, tile 32); (c) tier motifs spark 2–64, ember 128, flame 256–512, lantern 1024+, all present and distinct; 1.5 px #E0C99C brass rim on 128+ (rim vs board 10.27:1) covers the dark tiles; tiles 2–64 ≥ 3.41:1 vs board; (d) no red fills, no colour-only states. Fills recoloured within the paper-lantern gamut (light/deeper alternation, since a monotonic 12-step ramp cannot fit 11 steps of 20): 2 #F8F4EC→#F9F4EC, 4 #EED9B8→#DBB070, 8 #F0C38E→#FEF2E7, 16 #EFA66A→#EFAD6C, 32 #E5884E→#B25900 (ink #1E140D→#FFF8EE), 64 #D4683A→#F89A72, 128 #B9502F→#B4552D, 256 #9A3D2C→#571A00, 512 #7A2F33→#92634F, 1024 #592843→#521E34, 2048 #33204A→#654790, 4096 #1C1830→#1E1830. Trade-off: non-adjacent tiles can look alike (2 and 8 are both pale paper); the number and corner motif tell them apart.

## Open questions
1. Combo wording: blockgame.md §10/§16.4 says "Smoldering combo ×N" with N = combo count, multiplier shown separately. The mocks label the multiplier, as asked later. Which ships?
2. Resolved: Alley named the block game Fyrn.
3. Share card: 1080 × 1080 as requested, but the shipped chat card is 1080 × 1350. Should a 1080 × 1350 version be added?
4. Resolved: studio lead ruling accepts numbers plus tier motifs for 2048; Paper Lantern Row passes the 2048-adjacent rule.
5. Should the block game get its own Wardrobe slot (`block_piece_style`)?
6. Should the hearth card get a painterly pass to match the shipped cards?
