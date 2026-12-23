# Visual charter and styles

> Read before creating or changing a page, a component or a style. Mockups: "Alteram mockups" canvas, page
> "V3 redesign, round 8" (direction **M2b**), chosen on 18/12/2026 after eight rounds (F21). It replaces the
> "editorial" direction (cream paper, Newsreader, one blue accent).

## Direction: blocks cut at the true coverage

A white page, near-black ink, one typeface (Schibsted Grotesk) in heavy weights, and large blocks of colour.
**Solid colour is what is covered; a pale tint of the same colour is what is missing.** Every block is cut at the
real proportion: 31 outlets of 46 fill 67 % of the width. Never round or fake a proportion to make a layout fit:
change the layout instead.

- **One colour per category** (`$categories` in `styles.scss`). Put `data-category` on an element, then use
  `t.$color-category` and `t.$color-category-tint`. An event takes its `main_category` (computed in SQL,
  migration 005); `none` is a neutral grey.
- **When a part is too thin for text** (`core/coverage.ts`): under half covered, the solid part becomes a band
  across the top and the title is in ink on the tint; when few outlets are missing, their count is left out (tile)
  or their names go under the cut (lead).
- Large blocks use `m.cut` (lead story, event page), smaller ones `m.band`; absent outlets use `m.names`, and are
  named with `absentName`, which says when a feed is failing.
- On the event page, outlets that **ran a close story** stay on the tint, since they are absent from this event, but under
  their own title and in text size, each with the headline that leads to the other event. The lead of the list only gives
  their number, and tiles say "absent", which covers both.
- **My bubble** uses yellow (`$color-mark`) for what the reader opened and pale grey for the rest; categories keep
  their colour. Its titles are computed (`bubble-summary.ts`) and draw no conclusion on topics under 20 readings.
- **Two versions of a story** (mockup R1, round 10, `features/bubble/other-sides`) face each other in two **equal** halves,
  yellow for what was read, the category for the other: not a cut, since nothing is measured. On a phone they stack, so
  texts never say "left" or "right". **What is hardly read** (`blind-spots`) is a giant figure on the topic's colour, or on
  pale grey for a place; how far the next answer is, a yellow cut at its true share.
- **Sources** keeps its categories in display order, never by size: a change must not move what is being edited.
  Failing feeds are in white on ink, with the reason in words (`feedProblem`). A whole cut between its parts
  (outlets of My bubble, countries of Sources) is `shared/share-blocks`.
- **The welcome page** (mockup Q3, round 9) asks three giant questions (`$question`), each on its own colour: the story of the
  moment in its category, the missing outlets on its tint, the reader in yellow. Its colour changes with the news.
- **The reader's name** in the menu is on yellow, like everything that is theirs; the sign-in page says why.
- **The online demo** says what it is in one plain sentence on a pale strip under the menu, and on My bubble that the
  readings are made up.
- **Buttons inside a block** ("Read later") are plain underlined text in the block's colour (`m.text-button`); what
  the reader kept is marked in yellow (`m.marked`), their colour. The title's link covers the block (`m.block-link`)
  and the buttons sit above it (`m.above-link`): never a button inside a link.
- **Read later** opens with the last story saved, in giant type (`coverage-tile` with `large`). An article is ink on the
  pale tint under a band cut at the coverage of its story, never a solid block: it is one outlet, not the story. What
  was read sits on yellow. With fewer than four items left, the page suggests the most covered stories.
- **Scale contrast**: giant figures and titles (`m.giant`), then plain text. No list of same-size headlines alone.
- Absence is information, not an alarm: never a warning colour. `--color-error` only for real errors.
- Always a text equivalent of a proportion ("31 of 46 outlets").
- **Rejected, do not bring back**: tables and hairline lists as the main layout, pages with large empty areas,
  ordering by time of day, playful or light looks (news can be grim), dark pages, the cream and serif newspaper.
- No clichés: no gradients, no rounded cards, no coloured left border, no emoji as icons, no small capitals, no
  "eyebrow" text above titles, no middle dots between metadata.
- **Look at every page rendered**, at 1280 and 375 px, with real data, before calling it done.

Dropped on 18/12/2026: the front-page band "Only one outlet ran these". Of 2,988 such events in 48 h, most are
podcasts, quizzes and live pages, and some are stories the grouping failed to merge; no simple rule sorted them.

## Rules

- Every value (colour, size, space, font, width) comes from `web/src/styles/_tokens.scss`. **No raw value in a
  component** (`#fff`, `12px`…).
- Patterns come from `web/src/styles/_mixins.scss` (`@use 'mixins' as m;`). A pattern used by two components
  becomes a mixin there, with a `///` comment.
- Colours are CSS variables (`--color-…` in `styles.scss`), so a theme can change without touching components.
- **Languages**: the page is in English, so each headline shown carries `[attr.lang]`, or a screen reader reads French with an
  English voice. A label that quotes a headline ("Read later: …") cannot: an attribute has only one language.
- **Keyboard**: the first stop of every page is "Skip to the content", and the focus moves to `main` when the page changes
  (`app.ts`), not when a filter does.
- Base elements (links, focus ring, reduced motion) are styled once in `styles.scss`; components do not add their
  own `prefers-reduced-motion` rule.
- **4 kB of style per component at most** (build budget).
- Fonts are self-hosted in `web/src/fonts/` (relative path: the demo lives in a sub-folder), OFL licences in
  `web/public/fonts/`; no npm font package, no Google Fonts. Schibsted Grotesk is the variable font from the Google
  Fonts repository, converted to woff2 and subset to Latin (56 kB, 18/12/2026).
- Titles go through the `headline` pipe, which keeps French punctuation on the line of its word.
- Phone first: every page works at 375 px wide; touch targets ≥ 44 px.
