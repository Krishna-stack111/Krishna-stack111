export function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncate(str = '', max = 28) {
  if (str.length <= max) return str;
  return `${str.slice(0, Math.max(0, max - 3)).trimEnd()}...`;
}

export function wrapText(text = '', maxChars = 72, maxLines = 4) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];

  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines - 1) {
        const rest = [w, ...words.slice(i + 1)].join(' ');
        lines.push(rest.length <= maxChars ? rest : truncate(rest, maxChars));
        return lines;
      }
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}
