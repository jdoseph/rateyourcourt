// Logs the real error server-side and sends only a generic message.
function sendError(res, err, message = 'Server error') {
  if (err && err.code === '22P02') return res.status(400).json({ error: 'Invalid id' });
  console.error(`${message}:`, err);
  return res.status(500).json({ error: message });
}

module.exports = { sendError };
