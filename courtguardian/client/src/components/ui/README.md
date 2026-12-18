# Shared UI components

Import from `components/ui` (`import { RatingChip, Stars } from '../ui'`). Styles live in `src/styles/base.css`.

| Component | Props | Notes |
|-----------|-------|-------|
| `RatingChip` | `average` (number/string), `count` (review count), `size` = `'sm' \| 'md' \| 'lg'` | Plain mono number (`4.8`), no colour. Shows muted "New" when `count` is 0 or there is no rating. Has an accessible label ("Rated 4.2 out of 5 from 12 reviews"). |
| `Stars` | `value` (0-5), `max` = 5 | Small stars in `--fg`, court page only. Decorative with `aria-label="Rated X out of 5"`. Show the number beside it too. |
| `StateBlock` | `variant` = `'loading' \| 'empty' \| 'error'`, `title`, `message`, `action` (node), `headingLevel` = 2, `fuzz` (mood or `false`) | Centered card with Fuzz (empty sleepy, error sad, loading thinking). Loading adds 3 skeleton rows and uses `role="status"`, error uses `role="alert"`. Pass `headingLevel={1}` for a full-page state. |
| `Fuzz` | `mood` = happy/cheer/wink/thinking/sad/sleepy, `size` (px width), `ball`, `variant` = `'full' \| 'mark'`, `animate`, `title` | Mascot SVG. Decorative unless `title` is set. `mark` is the static head (logo). Motion stops under reduced motion. |
| `SkeletonCard` | none | One flat placeholder row for loading lists; render several. |

`CourtCard` lives in `components/Court/CourtCard.jsx`.

Shared classes (base.css): `.ryc-page`, `.ryc-btn` (+ `--ghost`, `--text`, `--danger`, `--icon`), `.ryc-input`, `.ryc-label`, `.ryc-meta`, `.ryc-num`, `.ryc-list`/`.ryc-row`, `.ryc-tabs`, `.ryc-table`, `.ryc-dot`, `.ryc-state`, `.ryc-mark`. `.ryc-card`, `.ryc-chip`, `.ryc-actions`. See SOFT.md.
