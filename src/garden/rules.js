// Rules (coding layer) — Milestone M6, not built yet.
// Planned grammar (vHedy-style, one rule per line):
//   when rain: flowers play faster
//   every 4 beats: mushrooms play
//   when night: crystals sparkle
// parseRule() is a placeholder so the garden file's `rules` array has somewhere to go.

export function parseRule(text) {
  const m = /^\s*(when|every)\s+([^:]+):\s*(.+)$/i.exec(String(text));
  if (!m) return null;
  return { kind: m[1].toLowerCase(), condition: m[2].trim(), action: m[3].trim(), source: text };
}
