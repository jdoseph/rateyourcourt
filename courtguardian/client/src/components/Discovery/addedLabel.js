const DAY_MS = 86400000;

/** "Added today" / "Added 3d ago" for courts created in the last 30 days, else null. Whole days, so 25h ago is 1d. */
export default function addedLabel(createdAt) {
  if (!createdAt) return null;
  const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / DAY_MS);
  if (!Number.isFinite(days) || days < 0 || days > 30) return null;
  return days === 0 ? 'Added today' : `Added ${days}d ago`;
}
