# SystemLab — Unified Design System (`DESIGN.md`)

## 1. Product Identity

**SystemLab** is an interactive distributed-systems engineering learning platform. Across every route (`Overview`, `Learn`, `Builder`, `Case Studies`, `Challenges`), it shares one cohesive **Soft Bento Engineering** aesthetic:
- **Default Light Theme**: Soft off-white outer canvas (`#ECEDEF`), warm shell (`#F6F7F8`), crisp white content surfaces (`#FFFFFF`), neutral secondary surfaces (`#F1F3F5`), clean black typography (`#111827`), and restrained green/lime accents (`#1F8A4C`, `#B8F23C`).
- **Optional Dark Theme**: Triggered from the floating rail's Sun/Moon toggle and persisted in `localStorage` (`systemlab-theme`), using `#080A0C` outer canvas, `#0E1012` shell, `#16191C` cards, and `#F3F4F6` text.

---

## 2. Reusable Design Tokens

Defined in `src/app/globals.css`:

| Token | Light Value | Dark Value | Usage |
|---|---|---|---|
| `--bento-outer` | `#ECEDEF` | `#080A0C` | Outer viewport frame |
| `--bento-shell` | `#F6F7F8` | `#0E1012` | Main `32px` rounded app shell & React Flow canvas |
| `--bento-card` | `#FFFFFF` | `#16191C` | Primary cards, inspector, panels (`24px` radius) |
| `--bento-surface` | `#F1F3F5` | `#1F2328` | Secondary tiles, inputs, table headers, chips |
| `--bento-text` | `#111827` | `#F3F4F6` | Headings, labels, primary values |
| `--bento-muted` | `#525866` | `#9CA3AF` | Subtitles, descriptions (WCAG AA compliant) |
| `--bento-lime` | `#B8F23C` | `#B8F23C` | Primary action pills, chart served series |
| `--bento-green` | `#1F8A4C` | `#1F8A4C` | Hero metric tile gradient, progress bar fill |
| `--bento-dark-pill` | `#1A1A1A` | `#272C33` | Active navigation pill, dark featured cards |
| `--bento-border` | `rgba(17,24,39,0.07)` | `rgba(255,255,255,0.08)` | Subtle hairline borders |
| `--bento-shadow` | `0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.04)` | `0 1px 2px rgba(0,0,0,.3), 0 8px 24px rgba(0,0,0,.25)` | Soft elevation |

### Typography & Shapes
- **Sans (`--font-sans`)**: `"IBM Plex Sans", "Segoe UI", ui-sans-serif, system-ui, sans-serif` for headings, buttons, and body prose.
- **Mono (`--font-mono`)**: `"JetBrains Mono", "Cascadia Code", ui-monospace, monospace` with `tabular-nums` strictly for IDs (`RUN_000076`), numbers, and small uppercase labels.
- **Radii**: `32px` outer shell, `24px` cards, `9999px` pill buttons/nav/badges/inputs.

---

## 3. Global Shell & Responsive Rules

- **Desktop (`>=1280px`)**: Top pill navigation bar + floating left icon rail + spacious multi-column Bento grids / 3-panel Architecture Builder.
- **Tablet (`768px–1279px`)**: Left icon rail stays, grids adapt to 2 columns, Builder panels collapse cleanly.
- **Mobile (`<768px`)**: Top pill nav collapses into a menu button, left icon rail becomes a fixed bottom tab bar, content stacks to 1 column, tables render as cards, and Builder uses a slide-over Component Library drawer.
