# Cinderlamp

Cosy garden-at-night daily puzzle hub with five games (Mirrorwick, Starpeaks, Ember 2048, Almanac, Fyrn).

## Current state (secure baseline)
- Full production build recovered from Netlify source zip and committed here.
- Private GitHub repository is now the source of truth.
- Minified Preact + Vite bundle (`assets/index-B42aNkU7.js`).
- Ready for continuous deployment once the Netlify site is linked to this repo.

## Next steps for long-term security & development
1. In Netlify dashboard: Site configuration → Build & deploy → Continuous deployment → Link this GitHub repository.
2. Future changes are made via Git commits (history, rollbacks, collaboration).
3. Optionally rebuild a clean source project (Preact/Vite) and replace the minified bundle.

## Known issues from analysis
- Some achievements never update
- Mirrorwick "Buy 3 & rewind" only gives 1
- Starpeaks undo issues
- Placeholder payment/ad buttons
