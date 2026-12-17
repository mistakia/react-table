# react-table Style Guide

## Stance

react-table is a neutral component library. It ships sensible defaults and never
hardcodes a consumer's brand colors. Any chromatic accent comes from the consumer
overriding the documented CSS custom properties below — not from the lib itself.

## Visual Identity

Derived from the existing column and filter controls
(`src/table-column-controls/table-column-controls.styl`,
`src/table-filter-controls/table-filter-controls.styl`):

- **Resting state**: `border 1px solid transparent`, transparent or `#fafafa` background.
- **Hover / expanded / active**: `border 1px solid rgba(0, 0, 0, 0.23)`,
  background `rgba(0, 0, 0, 0.05)` or `#e5e5e5`.
- **Hairlines**: `1px solid #e0e0e0` for dividers and table-internal separators.
- **Radius**: `4px` for inputs and small buttons, `6px` for larger surfaces.
- **No chromatic accent**. Emphasis is conveyed by border opacity and background
  shifts only.
- **Transitions**: `150ms ease` on color, background, and border.

This is the look the lib already presents through column controls, filter
controls, the column-select menu, and the misc menu. New components must match
it.

## Token Contract

The public theming API is a small set of CSS custom properties prefixed `--rt-`.
Defaults are declared from `src/styles/tokens.styl` and mirrored as Stylus
variables for component sources.

**The default block is `:where(:root)`, not `:root`, and that is load-bearing.**
This lib ships its CSS through style-loader, so its stylesheet is injected into
`<head>` at runtime and its position relative to the host's stylesheet is an
accident of module evaluation order. A bare `:root` ties a consumer's `:root` on
specificity (`0,1,0` each), which leaves that accident to pick the winner —
measured, a consumer setting `--rt-z-base: 1500` got `1005` whenever this lib
was injected last, with nothing reporting that the override had been discarded.
`:where()` drops the block to zero specificity, so a consumer's declaration wins
outright in either order. `yarn test` fails if the `:where()` is removed.

| Token                         | Default                                                                | Usage                                                            |
| ----------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `--rt-ground`                 | `var(--rt-bg)`                                                         | What the rows sit on; a host sets its page                       |
| `--rt-frame-rule`             | `var(--rt-border-subtle)`                                              | Edge of the table chrome; a host's rule                          |
| `--rt-frame-shadow`           | `var(--rt-shadow-overlay)`                                             | Floating surfaces; a host's shadow                               |
| `--rt-border`                 | `rgba(15, 23, 42, 0.14)`                                               | Primary border (hover, active, expanded)                         |
| `--rt-border-subtle`          | `#e6e8eb`                                                              | Hairline dividers                                                |
| `--rt-divider`                | `#eef0f2`                                                              | Row and section separators                                       |
| `--rt-bg`                     | `#ffffff`                                                              | Component surface                                                |
| `--rt-bg-subtle`              | `#f7f8f9`                                                              | Resting subtle surface (filter rows, etc.)                       |
| `--rt-bg-hover`               | `rgba(15, 23, 42, 0.04)`                                               | Neutral hover background                                         |
| `--rt-bg-hover-strong`        | `#eceff2`                                                              | Strong hover (add-button, primary actions)                       |
| `--rt-bg-selected`            | `rgba(15, 23, 42, 0.06)`                                               | Selected row or item                                             |
| `--rt-bg-overlay`             | `rgba(15, 23, 42, 0.45)`                                               | Modal / overlay scrim                                            |
| `--rt-text`                   | `#1f2328`                                                              | Primary text                                                     |
| `--rt-text-muted`             | `#57606a`                                                              | Secondary text, labels                                           |
| `--rt-text-subtle`            | `#6e7781`                                                              | Tertiary text, hints                                             |
| `--rt-text-disabled`          | `#9aa0a6`                                                              | Placeholder, disabled                                            |
| `--rt-accent`                 | `#1f6feb`                                                              | Primary action fill                                              |
| `--rt-accent-strong`          | `#1158c7`                                                              | Primary action hover                                             |
| `--rt-accent-subtle`          | `rgba(31, 111, 235, 0.10)`                                             | Accent wash                                                      |
| `--rt-accent-text`            | `#0a59c9`                                                              | Accent-coloured text                                             |
| `--rt-success`                | `#1f883d`                                                              | Save action fill                                                 |
| `--rt-success-strong`         | `#186a2e`                                                              | Save action hover                                                |
| `--rt-success-bg`             | `#2da44e`                                                              | Success badge fill                                               |
| `--rt-active-bg`              | `rgba(31, 111, 235, 0.08)`                                             | Active control wash                                              |
| `--rt-active-bar`             | `#1f6feb`                                                              | Active control bar                                               |
| `--rt-destructive`            | `#d1242f`                                                              | Destructive action                                               |
| `--rt-destructive-subtle`     | `rgba(209, 36, 47, 0.10)`                                              | Destructive wash                                                 |
| `--rt-destructive-strong`     | `#b51e26`                                                              | Destructive text on its wash                                     |
| `--rt-contrast-pole`          | `#000000`                                                              | Black-ink washes and shadows (`rt_fade`); a dark host inverts it |
| `--rt-shade`                  | `#0f172a`                                                              | Slate washes and borders (`rt_fade`)                             |
| `--rt-on-fill`                | `#ffffff`                                                              | Text and icons on a solid accent, success or destructive fill    |
| `--rt-selection`              | `#1976d2`                                                              | View controller selection                                        |
| `--rt-caution`                | `#d99100`                                                              | View controller caution                                          |
| `--rt-caution-strong`         | `#b87600`                                                              | Caution hover                                                    |
| `--rt-remove`                 | `#c0392b`                                                              | Remove control hover                                             |
| `--rt-menu-ink`               | `#37352f`                                                              | Table menu ink and its washes                                    |
| `--rt-sorted-bg`              | `rgba(255, 255, 204, 0.6)`                                             | Sorted column wash                                               |
| `--rt-cell-hover`             | `#b9d4ff`                                                              | Hovered cell                                                     |
| `--rt-resizer-hover`          | `#8ecae6`                                                              | Hovered column resizer                                           |
| `--rt-button-bg`              | `#f6f8fa`                                                              | Discard button                                                   |
| `--rt-button-border`          | `#d0d7e0`                                                              | Discard button border                                            |
| `--rt-info-bg`                | `#e6f7ff`                                                              | Show-plot button                                                 |
| `--rt-info-text`              | `#0e67b2`                                                              | Show-plot ink                                                    |
| `--rt-info-border`            | `#90caf9`                                                              | Show-plot border                                                 |
| `--rt-control-bg`             | `#f0f0f0`                                                              | Column-param filter control                                      |
| `--rt-control-border`         | `#e0e0e0`                                                              | Column-param filter rules                                        |
| `--rt-chip-border`            | `#d0d7de`                                                              | Preset chip border                                               |
| `--rt-chip-selected`          | `#2563eb`                                                              | Selected preset chip                                             |
| `--rt-label-text`             | `#4b5563`                                                              | Preset field label                                               |
| `--rt-heat-low`               | `#fda291`                                                              | Percentile wash, low values                                      |
| `--rt-heat-high`              | `#2ea3dd`                                                              | Percentile wash, high values                                     |
| `--rt-chart-ink`              | `rt_soften($rt_contrast_pole, 20)`                                     | Bar chart average line and label                                 |
| `--rt-chart-baseline`         | `rt_soften($rt_contrast_pole, 40)`                                     | Bar chart zero line                                              |
| `--rt-chart-grid`             | `rt_soften($rt_contrast_pole, 91)`                                     | Chart gridlines                                                  |
| `--rt-chart-tier-band`        | `rt_fade($rt_contrast_pole, 4.5)`                                      | Bar chart tier shading                                           |
| `--rt-chart-tier-label`       | `rt_soften($rt_contrast_pole, 33.3)`                                   | Bar chart tier labels                                            |
| `--rt-chart-tier-guide`       | `rt_soften($rt_contrast_pole, 23.5)`                                   | Scatter tier guides, at 70% and 85%                              |
| `--rt-chart-point-hover`      | `rt_soften($rt_contrast_pole, 39.2)`                                   | Hovered scatter point edge                                       |
| `--rt-chart-halo`             | `var(--rt-bg)`                                                         | Label halo and centroid edge                                     |
| `--rt-chart-label`            | `var(--rt-contrast-pole)`                                              | Cluster centroid names                                           |
| `--rt-chart-bar`              | `#4a5568`                                                              | A bar with no colour of its own                                  |
| `--rt-chart-mean`             | `#b43c3c`                                                              | Scatter mean lines, at 80% and 90%                               |
| `--rt-chart-point`            | `#2563eb`                                                              | Scatter points, at 50%                                           |
| `--rt-chart-point-edge`       | `#1e40af`                                                              | Edge of a scatter point with no logo                             |
| `--rt-chart-regression`       | `#ff0000`                                                              | Scatter trend line, at 50%                                       |
| `--rt-chart-cluster-1..8`     | `#4e79a7 … #9c755f`                                                    | Cluster identities (Tableau 10 subset)                           |
| `--rt-radius-sm`              | `4px`                                                                  | Inputs, small buttons                                            |
| `--rt-radius`                 | `6px`                                                                  | Larger buttons, panels                                           |
| `--rt-radius-lg`              | `8px`                                                                  | Modals                                                           |
| `--rt-font-size-sm`           | `12px`                                                                 | Table-header labels                                              |
| `--rt-font-size`              | `13px`                                                                 | Default body                                                     |
| `--rt-font-size-md`           | `14px`                                                                 | Modal body, primary action buttons                               |
| `--rt-space-xs`               | `4px`                                                                  | Tight gaps                                                       |
| `--rt-space-sm`               | `8px`                                                                  | Default gap                                                      |
| `--rt-space`                  | `12px`                                                                 | Section padding                                                  |
| `--rt-space-lg`               | `16px`                                                                 | Modal padding                                                    |
| `--rt-space-xl`               | `20px`                                                                 | Modal outer padding                                              |
| `--rt-focus-ring`             | `0 0 0 2px rgba(31, 111, 235, 0.25)`                                   | Focus ring                                                       |
| `--rt-shadow-overlay`         | `0 12px 32px rgba(15, 23, 42, 0.12), 0 2px 6px rgba(15, 23, 42, 0.08)` | Modal elevation only                                             |
| `--rt-modal-border`           | `rgba(0, 0, 0, 0.23)`                                                  | Modal border                                                     |
| `--rt-modal-shadow`           | `#D0D0D0 4px 4px 0px 0px`                                              | Modal offset shadow                                              |
| `--rt-button-hover-bg`        | `#f0f0f0`                                                              | Button hover                                                     |
| `--rt-button-hover-bg-strong` | `#b3b3b3`                                                              | Button hover, strong                                             |
| `--rt-transition`             | `150ms ease`                                                           | Color/background/border transitions                              |

`--rt-viewport-inset-left` (default `0px`) is the one layout input rather than a
colour: the width of a rail the host keeps along the window's left edge. The
expanded Filter, Columns and Row axes panels are `fixed` and centered on the
window, so a host with a side rail declares it on an ancestor of the table and
the panel never starts left of it, narrowing when it would otherwise run past
the right edge (`src/utils/use-expanding-control-anchor.js`). Declare it only
while the rail is actually shown.

The `--rt-chart-*` tokens colour the bar chart and scatter plot overlays.
Highcharts parses colours itself, so the overlays resolve them from script
(`src/utils/chart-colors.js`) and rebuild the chart when `data-theme` on
`<html>` changes. In the default theme the derived greys resolve, in table
order, to `#333333`, `#666666`, `#e8e8e8`, `rgba(0, 0, 0, 0.045)`, `#555555`,
`#3c3c3c` and `#646464`.

A colour mirror is a runtime value, so a stylus colour function cannot run on
it: `lighten($rt_bg, 4%)` is a build error. Derive with the two helpers in
`tokens.styl`, which emit `color-mix()` and so follow a host's override —
`rt_fade(token, opacity)` for the token at an opacity, `rt_soften(token,
amount)` toward `--rt-bg`. A black or slate wash is `rt_fade($rt_contrast_pole,
6)` or `rt_fade($rt_shade, 6)`, never `rgba(0, 0, 0, 0.06)`: the literal stays
black on a dark host.

## Layering

| Token            | Default                      | Usage                                  |
| ---------------- | ---------------------------- | -------------------------------------- |
| `--rt-z-base`    | `1000`                       | Band origin — the only one to override |
| `--rt-z-menu`    | `calc(var(--rt-z-base) + 1)` | Toolbar menus and dropdowns            |
| `--rt-z-control` | `calc(var(--rt-z-base) + 2)` | Expanded toolbar control               |
| `--rt-z-overlay` | `calc(var(--rt-z-base) + 3)` | Scatter-plot overlay                   |
| `--rt-z-panel`   | `calc(var(--rt-z-base) + 4)` | Settings panel over the overlay        |
| `--rt-z-modal`   | `calc(var(--rt-z-base) + 5)` | View modal                             |
| `--rt-z-popper`  | `calc(var(--rt-z-base) + 6)` | Poppers                                |

Every floating surface takes its z-index from one of these. A literal is the
lib squatting on the consumer's stacking space, and `yarn test` fails on one.

Three properties make this work, and each exists for a reason:

**The band is six units wide.** This lib previously spread literals from `1000`
to `10000`, which left a host no room to interleave its own layers and forced it
to work around the lib. A tight band slots into any gap the host has spare.

**Every rung is an offset from `--rt-z-base`.** A host relocates the whole lib
with one declaration and keeps the internal ordering for free. Pinning a rung to
an absolute value opts it out of that, so the test rejects it.

**Poppers are the top rung, not a peer of the modal.** A surface that is only
ever opened FROM another surface belongs above everything that can open it. The
old scheme had poppers at `1299` and the view modal at `10000`, so a popper
opened inside the modal rendered behind its own host.

The default base of `1000` keeps the whole lib low, which is the safe default:
a host's own dialogs cover the table rather than the reverse.

Every floating surface the lib renders is a house primitive portaled to
`document.body` on this scale: the popper, the combobox listbox and the tooltip
at `--rt-z-popper`, the modal at `--rt-z-modal`. A tooltip opened from inside a
popper shares its rung and paints over it because it is portaled later in the
document. Nothing floats on a third-party scale, so a host that rebases
`--rt-z-base` moves every popup with the surface that opened it.

### Escaping the consumer's overflow

An expanding control (column, filter, row-axes) opens to a viewport-sized panel
centered on the WINDOW, which only survives while every ancestor between the
panel and the viewport has visible overflow. That holds for a full-page table
container and for nothing else, so `position: absolute` clipped the managers to
a sliver in any smaller consumer container — measured in league's selected
player drawer, where the table lives inside a scrolling tab panel.

`use_expanding_control_anchor` (`src/utils/use-expanding-control-anchor.js`,
`test/use-expanding-control-anchor.spec.jsx`) therefore pins the panel `fixed`
while it is open, at the closed slot's viewport coordinates, and carries the
centering in `translateX` so the open animation is unchanged. It also caps the
panel's height to the space below the anchor and flips it upward when that
space is too small.

The standard caveat applies: an ancestor carrying `transform`, `filter`,
`contain` or `will-change` becomes the containing block and the escape stops
working. MUI's `Drawer` clears its slide transform once the sheet settles,
which is why the drawer case holds.

### Consumer override

```stylus
:root
  --rt-z-base 1450
```

Two caveats, both measured rather than assumed:

- **Override at `:root`, not on a descendant.** A `calc()` inside a custom
  property substitutes where it is DECLARED, so rebasing on a scoped ancestor
  computes against the lib's own `:root` value and silently does nothing.
- **Override the token, never the rule.** The lib's own selectors are compound
  (`.rt-popper.table-popper`, specificity `0,2,0`), so a host's
  single-class rule loses to them without any warning. That is what the tokens
  are for — do not fight the cascade.

## Stylus access

Components import `src/styles/tokens.styl` and read the Stylus mirror. **A
colour mirror resolves to its custom property** (`$rt_bg` is `var(--rt-bg)`), so
a consumer's override reaches every component and a host can theme the table,
dark mode included. That also means no stylus colour function may run on a
colour mirror -- `lighten(var(--rt-bg), 5%)` is a build error. Sizes, spacing
and layers stay build-time values.

**A stylesheet never names a host variable.** League compiles this lib's sources
with its own injected stylesheets, so a bare `$backgroundColor` silently took
the host's value there and this lib's value in a standalone build -- two
renderings from one source. The frame tokens above are the sanctioned version
of that: the lib names the slot, and the host fills it.

**The layer tokens are read as `var(--rt-z-*)`, never via the Stylus mirror.**
A layer mirror is substituted at build time, so a consumer's `--rt-z-base`
override cannot reach it and the relocation silently fails. The `$rt_z_*`
mirrors exist only for reference.

```stylus
@import '../styles/tokens'

.example
  border 1px solid transparent
  border-radius $rt_radius_sm
  background-color $rt_bg
  transition all $rt_transition

  &:hover
    border-color $rt_border
    background-color $rt_bg_hover
```

## Buttons

Three patterns, all neutral. The shared implementations live in
`src/styles/button.styl`, which `src/table/table.js` imports once — reach for a
class from there rather than restating padding, radius, border and hover in a
component styl.

- **Toolbar / ghost** — `.rt-button`, with `.rt-button-glyph` for a leading
  `+` / `×`: transparent background, `transparent` resting border; hover reveals
  `--rt-border` + `--rt-bg-hover`. `aria-pressed` / `.active` state uses the
  same border + background as hover. This is the treatment the column and filter
  triggers present, so a button carrying it reads as one of that set.
- **Subtle (modal cancel, add-row)**: subtle bg, `--rt-border` resting, hover
  `--rt-bg-hover-strong`.
- **Primary action (modal save)**: `--rt-bg-subtle` background, full
  `--rt-border`, hover `--rt-bg-hover-strong`. **No** colored fill.

If a consumer wants a branded primary action, they redefine `--rt-bg-primary` /
`--rt-text-primary` etc. — but the lib does not ship those tokens because no
component needs them by default.

## Inputs

The `text-field`, `select` and `date-field` primitives carry this treatment;
use them rather than a bare element.

`<input>`, `<select>`, `<textarea>`: `1px solid var(--rt-border)`,
`var(--rt-radius-sm)`, `8px 10px` padding, font size `var(--rt-font-size)`.
Focus: `border-color: var(--rt-border)` (intentionally no chromatic ring; rely
on the browser default outline for accessibility).

## Modals / Overlays

- Scrim: `var(--rt-bg-overlay)`.
- Container: `var(--rt-bg)`, `var(--rt-radius-lg)`, `var(--rt-shadow-overlay)`.
- Header / footer separated by `1px solid var(--rt-border-subtle)`.
- Close button: the `icon-button` primitive with the `close` glyph.
- The `modal` primitive is the frame; the caller draws the header and footer.

## Primitives

Every control the lib renders is a house primitive in `src/primitives/<name>/`,
painted only from the `--rt-*` tokens. There is no MUI or emotion dependency,
and `eslint.config.mjs` bans importing either. Reach for a primitive before
writing a control, and extend one rather than forking it.

| Primitive                        | What it is                                                                                                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `icon`                           | `<Icon name small />`: inline SVG from one glyph map (`glyphs.js`); an unknown name renders nothing, and `test/primitives/icon.spec.jsx` checks every literal name in `src` |
| `button`, `icon-button`          | native `<button type='button'>` on the Buttons classes above; an icon button requires `aria-label`                                                                          |
| `text-field`                     | input with a caption label, helper text and adornments; its ref is the root, `input_ref` the input                                                                          |
| `checkbox`, `switch`             | native checkbox with a drawn box or track; on and checked fill with `--rt-text`                                                                                             |
| `select`                         | native `<select>`; `on_change` receives the option's typed value                                                                                                            |
| `popper`                         | portaled floating surface with flip and viewport clamp, plus `useClickAway`, `MenuList` and `MenuItem`                                                                      |
| `tooltip`                        | single-child clone, hover and focus, Escape; an empty title renders the child alone                                                                                         |
| `modal`                          | portal, scrim, focus trap and restore, Escape, scroll lock; a frame only, so the caller draws its header                                                                    |
| `combobox`                       | WAI-ARIA combobox over a listbox popper, single or `multiple`                                                                                                               |
| `range-slider`                   | one or two overlaid native range inputs                                                                                                                                     |
| `date-field`                     | native `<input type='date'>` on the stored `YYYY-MM-DD` string; `disable_future` caps it at today                                                                           |
| `badge`, `alert`, `progress-bar` | small presentational pieces                                                                                                                                                 |

Two behaviours every caller inherits:

- **A click inside is decided by the React tree, not the DOM.** `useClickAway`
  marks a press inside through a capture handler, and a synthetic event bubbles
  through a portal along the React tree, so a popper a consumer portals inside a
  lib popper (league's week-selector year popper inside `FilterBase`) counts as
  inside.
- **Escape closes the topmost open popper only.** Tab closes a menu, but not a
  panel of fields, so Tab still moves between a filter's inputs.

Class names carry an `rt-` prefix, because a host's global stylesheet may
already define `.popper`, `.tooltip` or `.checkbox` in the same document.

## Anti-patterns

1. **No colour literal** in component styl files — no hex, `rgb()`/`rgba()` or
   colour name. Use the `--rt-*` tokens or their Stylus mirrors, derived with
   `rt_fade()`/`rt_soften()`.
2. **No chromatic accent** in the lib's defaults. Active / hover states use
   border + background only.
3. **No `box-shadow` for elevation** outside of modals/overlays.
4. **No third-party UI kit** in component sources. Use a primitive.
5. **No per-component theme props**. Theming flows through CSS variables only.
6. **No bare `z-index` at or above 100** in component styl files. Use a
   `--rt-z-*` token. Below 100 is local sibling ordering and is fine.

## Consumer Override Example

A consumer can rebrand the entire lib at the document root:

```stylus
:root
  --rt-border #cfd4da
  --rt-bg-hover #f1f3f5
  --rt-radius-sm 2px
```

No prop changes, no rebuild of react-table.
