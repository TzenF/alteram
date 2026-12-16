# Visual charter and styles

> Read before creating or changing a page, a component or a style. Mockups: "Alteram mockups" canvas, direction A
> (editorial), chosen on 16/12/2026 over a dark "radar" look (too close to Mixin) and a coverage-first look (its
> "covered / did not" block of source names lives on the event page instead).

## Direction: editorial

A newspaper, not a dashboard. Paper ground, near-black ink, **serif headlines** (Newsreader), Inter for text and
numbers. **One accent, deep blue**, for what covered a story, the active page and links on hover. A source that did
not cover a story is drawn **hollow in a light grey**, never in a warning colour: absence is information, not an
alarm (and a feed may simply not list it). Red-brown (`--color-error`) only for real errors (a broken feed).

- **Coverage strip**: one small square per followed source, filled blue if it covered the event, hollow otherwise.
  The signature element: it says "who covers, who doesn't" without a word. Always with a text equivalent
  (`aria-label` or a line under it).
- Lists **without frames**: rows separated by thin rules (`ruled-row`); the lead event is set like a front page.
- Big numbers in the serif; small grey labels under them.
- No clichés: no gradients, no cards with a coloured left border, no emoji as icons, no "eyebrow" text above every
  title, no glow, no middle dots between metadata.

## Rules

- Every value (colour, size, space, font, width) comes from `web/src/styles/_tokens.scss`. **No raw value in a
  component** (`#fff`, `12px`…).
- Patterns come from `web/src/styles/_mixins.scss` (`@use 'mixins' as m;`). A pattern used by two components
  becomes a mixin there, with a `///` comment.
- Colours are CSS variables (`--color-…` in `styles.scss`), so a theme can change without touching components.
- Base elements (links, focus ring, reduced motion) are styled once in `styles.scss`; components do not add their
  own `prefers-reduced-motion` rule.
- **4 kB of style per component at most** (build budget).
- Fonts are self-hosted in `web/src/fonts/` (relative path: the demo lives in a sub-folder), OFL licences in
  `web/public/fonts/`; no npm font package, no Google Fonts. Newsreader is the variable font from the Google Fonts
  repository, converted to woff2 and subset to Latin (164 kB, 16/12/2026); Inter comes from Mixin.
- Phone first: every page works at 375 px wide; touch targets ≥ 44 px.
