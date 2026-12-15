# HORIZON — Quiet Infinity

Maintenance notes for the profile identity of **KanzuXHorizon** (Nguyễn Thái Hảo).

## Concept

Cinematic celestial editorial. Obsidian Dark and Celestial Ivory Light are two separate art directions, not an inverted pair. All artwork is original vector geometry: solar eclipse, orbital rings, sparse deterministic star fields, an animated Shinryu astral dragon seal (ouroboros dragon around a solar eclipse and eight-pointed star) and a contribution constellation. No AI-generated images, no third-party image services at view time, no badges.

Portfolio: [hzi.io.vn](https://hzi.io.vn/).

## Pipeline

```
public GitHub GraphQL data
  -> scripts/lib/profile-data.mjs      (fetch, normalize, metrics)
  -> scripts/lib/featured-repositories.mjs (positive allowlist)
  -> scripts/lib/design-tokens.mjs     (two palettes)
  -> scripts/lib/render-assets.mjs     (procedural SVG)
  -> assets/horizon-*.svg + README selected-work block
  -> scripts/validate-profile.py       (structure, privacy, budgets)
```

Run locally with an authenticated `gh` CLI:

```bash
npm run check
npm run generate:profile
npm run validate
```

`npm run check` runs syntax checks and Node tests. `generate:profile` refreshes all 16 SVGs and the README block between the `HORIZON:SELECTED-WORK` markers. Set `PROFILE_ASSETS_DIR`, `PROFILE_README_OUTPUT=none`, `PROFILE_NOW` or `PROFILE_FEATURED_REPOSITORIES` to override paths or time for previews.

## Identity and content rules

- Primary name: **Nguyễn Thái Hảo**. Secondary aliases: Shinryu Kanzu · KanzuWakazaki. Hero contains no tagline, focus list or promotional copy.
- Public data uses `privacy:PUBLIC`. Private repositories contribute only to aggregate totals and language sizes through a separate query that requests no names, descriptions, URLs or dates. If the token cannot read private repositories, generation falls back to public-only aggregates and labels them as such. Set the optional `PROFILE_AGGREGATE_TOKEN` secret with private read access to enable private aggregates in Actions; `PROFILE_INCLUDE_PRIVATE=0` disables them locally.
- Featured work comes from an explicit positive allowlist in `scripts/lib/featured-repositories.mjs`. Public allowlisted entries that are missing or forks are dropped. Empty slots are never filled automatically.
- A private allowlisted entry is owner-authored plain text only: it gets no API request, no link and no metrics. No other private repository names, details or exclusion rationale are published.
- Public selected-work lines show visibility, language, stars, forks and a short factual blurb.

## Metric definitions

| Metric | Definition |
| --- | --- |
| Contributions · 365 days | GitHub contribution calendar total for the rolling 12-month window ending at generation time. |
| Public contributions | Total minus GitHub's aggregate restricted (private) contribution count. |
| Stars earned | Sum of `stargazerCount` over owned public non-fork repositories (archived repositories included). Repositories starred by the owner are never counted. |
| Repositories | Owned non-fork repositories, public plus private (private included when the aggregate query succeeds). Only the combined total is rendered. |
| Contribution calendar | Chronological daily counts from the same window. Intensity thresholds: 0, 1–3, 4–9, 10–19, 20+. |
| Language spectrum | Language sizes summed across all owned non-fork repositories, public and private (private included when the aggregate query succeeds). Clearly labeled as aggregate only. No private names or per-repository data are requested or stored. |

## Assets

| Asset | File pattern | Size |
| --- | --- | --- |
| Hero | `assets/horizon-hero-{desktop,mobile}-{dark,light}.svg` | 1200×420 / 440×620 |
| Telemetry | `assets/horizon-telemetry-{desktop,mobile}-{dark,light}.svg` | 1200×620 / 420×~780 |
| Celestial Chronicle | `assets/horizon-chronicle-{desktop,mobile}-{dark,light}.svg` | 1200×280 / 420×230 |
| Dragon seal signature | `assets/horizon-signature-{desktop,mobile}-{dark,light}.svg` | 1200×230 / 420×230 |

Language spectrum rows include an original vector badge with a short language monogram, colored by the language color. No external icon files or network requests are used.

README uses `<picture>` with `prefers-color-scheme` and a mobile `max-width: 600px` source. Text links remain usable if images fail.

## Motion

- CSS `@keyframes` inside self-contained SVG (no JavaScript, no SMIL, no external fonts or images).
- Ambient cycles: 9–170 s, seamless linear loops and slow opacity breathing. Text stays at full opacity from first paint; only the corona has a 2.8 s entrance.
- Hero: corona breathing, orbital rings with counter-rotating planets, twinkling stars, shimmering horizon.
- Telemetry: twinkling header star, shimmering hairlines, slow opacity wave over the highest-intensity calendar cells.
- Celestial Chronicle replaces the old snake. Each day is one node, left to right, with size and palette level mapped from the daily count. Gaps stay gaps. Private totals stay aggregate. Nodes twinkle in chronological phase and a slow shooting star crosses the field.
- Dragon seal: energy flows along the dragon body with an animated stroke dash, outer tick rings rotate in opposite directions, two small stars orbit the seal, the eclipse star and eye breathe, and the star field twinkles.
- Every asset has `@media (prefers-reduced-motion: reduce)` which disables animation.

Compatibility basis: GitHub serves README SVG through an `<img>` context in secure animated mode. Scripts and external fetches do not run, but internal `<style>` keyframes and `prefers-reduced-motion` do. `<picture>` + `prefers-color-scheme` is supported on GitHub. Direct viewing of an SVG file also works.

## Automation

- `profile-metrics.yml`: daily at 02:17 UTC and on manual dispatch. Runs tests, regenerates assets and the README block, validates, then commits only real changes. The old snake workflow was removed; nothing on the `output` branch is referenced.
- `profile-quality.yml`: runs on pull requests and relevant pushes with read-only permissions; generates into a temp directory and validates without writing the repository.
- Actions stay pinned to full commit SHAs; Dependabot keeps them current. Permissions are least-privilege and jobs have timeouts.

## Verification and limitations

- `npm test` covers allowlist enforcement, empty/missing data, untrusted text escaping, determinism, theme variants, motion presence and reduced-motion fallbacks, dragon seal metadata and payload budgets.
- `scripts/validate-profile.py` covers README references, selected-work allowlist, word budget, XML validity, accessibility metadata, absence of scripts/external resources, workflows and required files.
- Local previews in `docs/previews/` are Chromium approximations at GitHub content widths. Live GitHub rendering could not be verified without publishing; after approval, check the profile in light and dark mode, desktop and mobile, and confirm the animated SVG loads through the GitHub image proxy.

## Rollback

All changes live on this branch. To roll back, delete the branch or revert its commits. The previous README, old assets and `contribution-snake.yml` remain in Git history; restore them with `git checkout main -- README.md assets .github/workflows`.

## Owner action

GitHub's native pinned repositories are separate from this README and were not changed. Review them from the owner account before publishing.
