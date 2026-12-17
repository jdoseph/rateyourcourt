# Shared UI components

Import from `components/ui` (`import { RatingChip, Stars } from '../ui'`). Styles live in `src/styles/base.css`.

| Component | Props | Notes |
|-----------|-------|-------|
| `RatingChip` | `average` (number/string), `count` (review count), `size` = `'sm' \| 'md' \| 'lg'` | Colour from `ratingTier()`. Shows "New" when `count` is 0 or there is no rating. Has an accessible label ("Rated 4.2 out of 5 from 12 reviews"). |
| `Stars` | `value` (0-5), `max` = 5 | Decorative stars with `aria-label="Rated X out of 5"`. Show the number beside it too. |
| `StateBlock` | `variant` = `'loading' \| 'empty' \| 'error'`, `title`, `message`, `action` (node) | Loading uses `role="status"`, error uses `role="alert"`. |
| `SkeletonCard` | none | Placeholder card for loading grids; render several. Shimmer stops under reduced motion. |

`CourtCard` lives in `components/Court/CourtCard.jsx`.
