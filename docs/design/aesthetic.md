# LISTIC Intelligence — Design system

Frontend (`frontend/`). Direction: flat, editorial, institutional, green. Two modes share one system: an editorial public mode (landing) and a research-app mode (lists, records, dashboards, network).

Source of truth: [index.css](../../frontend/src/index.css) (tokens and component classes), [tailwind.config.js](../../frontend/tailwind.config.js), [index.html](../../frontend/index.html).

## 1. Principles

1. Evidence first: every chart or figure states its question, source, period and unit.
2. Flat surfaces: solid fills, 1px rules. No routine shadows, glass, glow, gradients, 3D or spring entrances.
3. Green is the only hue family; neutrals are green-tinted.
4. Typography carries hierarchy (serif headlines, sans body).
5. Colour is never the only cue: types are written, states use text and shape.
6. No performance scoring of researchers: lists sort by name or category only; "not a ranking" notes are shown where lists look ordered.
7. Missing data is never shown as zero.

## 2. Tokens

RGB triplets in CSS variables, exposed through Tailwind as `bg-surface`, `text-ink`, etc. (alpha works: `bg-action/10`). Light is the default; `html.dark` overrides every token.

| Token | Light | Dark | Role |
|---|---|---|---|
| `canvas` | 244 247 241 | 12 20 15 | Page |
| `surface` | 255 255 255 | 17 28 21 | Panels, cards |
| `subtle` | 233 238 231 | 24 36 27 | Hover, wells |
| `selected` | 223 233 222 | 34 53 40 | Selected row |
| `ink` / `ink-2` / `muted` | 23 32 25 / 70 81 73 / 101 112 102 | 241 244 239 / 195 205 196 / 152 164 155 | Text levels |
| `action` / `action-hover` / `on-action` | 31 90 55 / 24 72 44 / white | 116 184 137 / 145 201 161 / 12 20 15 | Buttons, links |
| `rule` / `control` | 205 215 203 / 120 134 122 | 45 60 49 / 103 131 112 | Dividers / control borders |
| `focus` | 47 122 74 | 157 214 174 | Focus ring |
| `danger` / `warning` | 160 38 30 / 133 77 14 | 242 161 155 / 240 196 120 | Status text |
| `--c1…--c6` | 6-colour chart palette, green/teal/olive family, with a lighter dark-mode variant | | Charts and category markers |

## 3. Typography and shape

- Source Serif 4 (headlines, figures in titles), Source Sans 3 (UI and body), `lang="fr"`. Chosen over Inter for sturdier French accents; glyphs and tabular numerals were confirmed in both fonts by a DOM test, a visual side-by-side was not possible.
- Body 16px minimum; smallest text `0.8125rem` (13px) in `.meta` and `.kicker`.
- Radii: 0 (rules), 4px (controls), 8px (panels). No `rounded-2xl/3xl` surfaces.
- Component classes: `.surface-card`, `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-text`, `.field`, `.field-label`, `.kicker`, `.meta`, `.rule-row`, `.tabular`. Buttons and fields are at least 44px high.
- Motion: `MotionConfig reducedMotion="user"` plus a `prefers-reduced-motion` block. Remaining motion is functional only (spinners, short fades).

## 4. Navigation and pages

One model: a solid sticky header, skip link to `#contenu`, and below the md breakpoint a "Menu" disclosure dialog (focus trap, Escape closes, focus returns to the button, scroll locked).

| Route | Pattern |
|---|---|
| `/` | Landing as a presentation: full-screen photo under a transparent white header and a uniform black scrim (0.62 rising to 0.85 on scroll); counts from `/researchers` and `/projects` (em dash if unavailable, never zero); word-by-word scroll statement; five full-height panels with a progress rail; closing call to action. Motion is fade and translate only, once, and static under `prefers-reduced-motion` |
| `/chercheurs` | Labelled search, category filter, sort by name/category, list or cards, result count in a live region, filters kept in the URL, decks ("groupes") with a keyboard alternative to dragging: per-card "Déplacer vers…" select, bulk move, undo |
| `/researcher/:id` | Research record: stats, filter form, four `ChartBlock`s, co-author list, recent publications, PhD students |
| `/projects` | Ruled searchable list plus detail article; HAL-derived data labelled with source |
| `/global-stats` | Six questions, one `ChartBlock` each |
| `/advanced` | Partly migrated (see gaps) |
| `/network` | 2D React Flow tree, flat nodes with a written type, legend text, side panel with selected-node detail and a searchable node list (activate = expand/collapse) |

`ChartBlock`: title phrased as a question, description, source, period, unit, a `role="img"` chart wrapper, "Afficher le tableau de données" toggle with a real table, and an empty state.

## 5. Accessibility evidence

Computed with a script using the WCAG formula on the real tokens (light and dark). All pairs pass:

- Text on surfaces: `ink`, `ink-2`, `muted` on `canvas`, `surface`, `subtle`, `selected`: 4.78 to 16.86 (need 4.5).
- `action` on `surface`/`canvas`/`selected`: 5.57 to 8.15; `on-action` on `action`: 7.98 to 8.15.
- `danger`, `warning` on `surface`: 6.85 to 10.72.
- Non-text: `control` on `surface` 3.83 / 4.21, `focus` on `surface`/`canvas` 4.85 to 11.28 (need 3).

Not verified: screen-reader behaviour, 320/390/768/1440 px screenshots, forced-colours mode, 200% zoom, touch target audit on legacy components. The embedded browser was too small for screenshots; checks were by DOM inspection and build.

## 6. Legacy

- `tailwind.config.js` still aliases old hues (`blue`, `indigo`, `violet`, `purple`, `fuchsia`, `pink`, `sky`, `cyan`, `slate`, `gray`, `zinc`, `neutral`) to the green family, and `index.css` keeps a dark remap for `bg-white`, `bg-slate-*`, `text-slate-*`, `border-slate-*`. They exist so unmigrated components stay on-palette; hazard: `bg-white` turns dark in dark mode, so use a literal such as `bg-[#ffffff]` where white is required (landing hero button); remove once the components below are migrated.
- Not yet migrated to tokens (still dark, glow or gradient): `Galaxy3D`, `DomainUniverse`, `WorldClassBubbleChart`, `ReportModal` internals, `OracleOmnibar` panel contents, `CollaborationHeatmap`, parts of `AdvancedDashboard` tabs (overview, collaborations, inconsistencies, clustering, data sources), `ClusterPanel`, `PersonPanel`, `UniverseSearch`, `lib/universeTheme.js`, `src/App.css` (unused Vite template file).
- Network: no 3D by default; "Vue 3D" is an optional exploratory overlay.
- Only one rights-cleared landing photo is available.
