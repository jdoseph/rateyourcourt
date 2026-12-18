// Condition report values, shared by the route and its tests. Keep in sync with 0003_court_conditions.sql.
const CONDITIONS = ['busy', 'quiet', 'nets_down', 'wet', 'lights_on', 'lights_out', 'closed'];
const MAX_NOTE = 140;

// Returns { conditions, note } or { error }.
function parseConditionReport(body) {
  const raw = body?.conditions;
  if (!Array.isArray(raw) || raw.length === 0 || !raw.every((c) => CONDITIONS.includes(c))) {
    return { error: `conditions must be a non-empty list of: ${CONDITIONS.join(', ')}` };
  }
  const conditions = CONDITIONS.filter((c) => raw.includes(c)); // dedupe, stable order
  if (conditions.includes('busy') && conditions.includes('quiet')) return { error: 'A court cannot be busy and quiet at once' };
  if (conditions.includes('lights_on') && conditions.includes('lights_out')) return { error: 'Lights cannot be on and out at once' };
  const note = body.note == null ? '' : body.note;
  if (typeof note !== 'string') return { error: 'Note must be text' };
  const trimmed = note.trim();
  if (trimmed.length > MAX_NOTE) return { error: `Note must be ${MAX_NOTE} characters or fewer` };
  return { conditions, note: trimmed || null };
}

// "just now", "20 min ago", "3 h ago" for ages under the 6 h expiry.
function relativeTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return `${Math.floor(s / 3600)} h ago`;
}

module.exports = { CONDITIONS, MAX_NOTE, parseConditionReport, relativeTime };
