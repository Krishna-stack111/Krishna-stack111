import { CONFIG } from './config.mjs';
import { escapeXml, truncate, wrapText } from './svg-utils.mjs';

function renderClearPortrait(avatarDataUri, cardHeight) {
  const size = 114;
  const x = 716;
  const y = Math.round((cardHeight - size) / 2);

  const frame = `<rect x="${x - 4}" y="${y - 4}" width="${size + 8}" height="${size + 8}" rx="14" fill="#090d14" stroke="#334155" stroke-width="1.5"/>`;

  if (!avatarDataUri) {
    return `${frame}
      <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="10" fill="#131924"/>
      <circle cx="${x + size / 2}" cy="${y + 42}" r="18" fill="#64748b"/>
      <path d="M${x + 24} ${y + 98}c4-18 18-28 33-28s29 10 33 28" fill="#475569"/>
    `;
  }

  return `
    <defs>
      <clipPath id="avatarClip">
        <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="10"/>
      </clipPath>
    </defs>
    ${frame}
    <image href="${avatarDataUri}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarClip)"/>
  `;
}

function renderRealLifeProjectIcon(project, palette) {
  const key = `${project.name} ${project.description || ''}`.toLowerCase();
  const c1 = palette.primary;
  const c2 = palette.secondary;

  // Center of 62x62 badge at (18, 31) is (49, 62)
  if (/extract|liquid|distill|acetone|solvent|chem/.test(key)) {
    // Erlenmeyer flask with two-phase liquid-liquid separation
    return `
      <g stroke-linecap="round" stroke-linejoin="round">
        <path d="M43 43h12M45 43v8l-9 16a4 4 0 0 0 3.5 6h19a4 4 0 0 0 3.5-6l-9-16v-8" fill="none" stroke="${c1}" stroke-width="2.2"/>
        <path d="M39.5 63h19l2.2 4a2.4 2.4 0 0 1-2.1 3.6H39.4a2.4 2.4 0 0 1-2.1-3.6l2.2-4z" fill="${c1}" fill-opacity="0.32"/>
        <path d="M42.2 58c2.2 1.2 4.5-1.2 6.8 0s4.5-1.2 6.8 0" fill="none" stroke="${c1}" stroke-width="1.8"/>
        <circle cx="47" cy="66.5" r="1.4" fill="${c1}"/>
        <circle cx="52.5" cy="65" r="1.1" fill="${c1}"/>
      </g>
    `;
  }

  if (/hazop|volatile|safety|hazard|risk|pressure/.test(key)) {
    // Process safety shield with hazard flame/alert triangle
    return `
      <g stroke-linecap="round" stroke-linejoin="round">
        <path d="M49 41l13 5v10c0 9.5-5.6 17-13 20.5C41.6 73 36 65.5 36 56V46l13-5z" fill="${c1}" fill-opacity="0.14" stroke="${c1}" stroke-width="2.2"/>
        <path d="M49 49.5l8 14H41l8-14z" fill="${c2}" fill-opacity="0.28" stroke="${c1}" stroke-width="1.8"/>
        <line x1="49" y1="54.5" x2="49" y2="58.5" stroke="${c1}" stroke-width="2"/>
        <circle cx="49" cy="61.2" r="1.1" fill="${c1}"/>
      </g>
    `;
  }

  if (/pharm|drug|med|molar|molal|dilution|capsule/.test(key)) {
    // Pharmaceutical capsule pill + graduated cylinder/measurement accents
    return `
      <g stroke-linecap="round" stroke-linejoin="round">
        <g transform="rotate(-38 49 62)">
          <rect x="42" y="45" width="14" height="34" rx="7" fill="${c1}" fill-opacity="0.16" stroke="${c1}" stroke-width="2.2"/>
          <path d="M42 62h14v10a7 7 0 0 1-14 0V62z" fill="${c1}" fill-opacity="0.55"/>
          <line x1="45.5" y1="50" x2="45.5" y2="57" stroke="#f8fafc" stroke-opacity="0.6" stroke-width="1.6"/>
        </g>
        <circle cx="62" cy="48" r="2" fill="${c1}" fill-opacity="0.7"/>
        <circle cx="36" cy="74" r="1.6" fill="${c1}" fill-opacity="0.6"/>
      </g>
    `;
  }

  if (/sustain|loreal|membrane|reactor|green|eco|bio/.test(key)) {
    // Sustainability eco leaf + semi-permeable membrane wave
    return `
      <g stroke-linecap="round" stroke-linejoin="round">
        <path d="M62 44c-11 0-20 6.5-22 17.5a11.5 11.5 0 0 0 11.5 13C61 74.5 64 62 62 44z" fill="${c1}" fill-opacity="0.22" stroke="${c1}" stroke-width="2.2"/>
        <path d="M38 75c4-7 10-14 19-21" fill="none" stroke="${c1}" stroke-width="2"/>
        <path d="M45 62c3-1 6 1 9 0" fill="none" stroke="#f8fafc" stroke-opacity="0.7" stroke-width="1.6" stroke-dasharray="2.2 2.2"/>
      </g>
    `;
  }

  // General engineering gear + code icon fallback
  return `
    <g stroke-linecap="round" stroke-linejoin="round">
      <circle cx="49" cy="62" r="9" fill="${c1}" fill-opacity="0.18" stroke="${c1}" stroke-width="2.2"/>
      <circle cx="49" cy="62" r="3.5" fill="none" stroke="${c1}" stroke-width="2"/>
      <path d="M49 48v4M49 72v4M35 62h4M59 62h4M39.1 52.1l2.8 2.8M56.1 69.1l2.8 2.8M58.9 52.1l-2.8 2.8M41.9 69.1l-2.8 2.8" stroke="${c1}" stroke-width="2.2"/>
    </g>
  `;
}

export function buildAboutCardSvg(data) {
  const { theme } = CONFIG;
  const bioLines = wrapText(data.bio, 70, 5);
  const lineSpacing = 20;
  const bioStartY = 96;
  const bioEndY = bioStartY + (bioLines.length - 1) * lineSpacing;
  const metaY = Math.max(156, bioEndY + 30);
  const aboutHeight = metaY + 24;
  const statsY = aboutHeight + 16;
  const totalHeight = statsY + 78;

  const bioSvg = bioLines
    .map(
      (line, idx) =>
        `<text x="28" y="${bioStartY + idx * lineSpacing}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="13.5" fill="${theme.textSecondary}">${escapeXml(line)}</text>`
    )
    .join('\n');

  const meta = `${data.location}  ·  ${data.followers} followers  ·  ${data.repoCount} repositories  ·  ★ ${data.totalStars} stars`;

  const stats = [
    { value: String(data.totalCommits), label: 'COMMITS' },
    { value: String(data.pullRequests), label: 'PULL REQS' },
    { value: String(data.totalStars), label: 'STARS' },
    { value: `${data.bestStreak}D`, label: 'BEST STREAK' },
  ];

  const statsSvg = stats
    .map((st, idx) => {
      const sx = 32 + idx * 212;
      return `
        <text x="${sx}" y="${statsY + 35}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-weight="700" font-size="24" fill="${theme.textPrimary}">${escapeXml(st.value)}</text>
        <text x="${sx}" y="${statsY + 56}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11" letter-spacing="1.2" fill="${theme.textMuted}">${escapeXml(st.label)}</text>
      `;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="${totalHeight}" viewBox="0 0 860 ${totalHeight}" role="img" aria-label="About ${escapeXml(data.name)}">
  <!-- About card -->
  <rect x="0.5" y="0.5" width="859" height="${aboutHeight - 1}" rx="12" fill="${theme.bgCard}" stroke="${theme.border}"/>
  <text x="28" y="34" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12" letter-spacing="1" fill="${theme.accentGreen}">&gt; ABOUT</text>
  <text x="28" y="68" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-weight="700" font-size="22" fill="${theme.textPrimary}">${escapeXml(data.name)}</text>
  ${bioSvg}
  <text x="28" y="${metaY}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="11.5" fill="${theme.textMuted}">${escapeXml(meta)}</text>

  <!-- Clear high-resolution centered portrait -->
  ${renderClearPortrait(data.avatarDataUri, aboutHeight)}

  <!-- Stats bar card -->
  <rect x="0.5" y="${statsY + 0.5}" width="859" height="77" rx="12" fill="${theme.bgCard}" stroke="${theme.border}"/>
  ${statsSvg}
</svg>`;
}

export function buildProjectsHeaderSvg() {
  const { theme } = CONFIG;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="32" viewBox="0 0 860 32" role="img" aria-label="Projects">
  <text x="4" y="22" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="14" letter-spacing="1.2" fill="${theme.accentGreen}">&gt; PROJECTS</text>
</svg>`;
}

export function buildProjectCardSvg(project) {
  const { theme, languageColors } = CONFIG;
  const lang = project.language || 'Default';
  const palette = languageColors[lang] || languageColors.Default;
  const iconSvg = renderRealLifeProjectIcon(project, palette);

  const title = truncate(project.name, 26);
  const descLines = wrapText(project.description || 'A project in progress.', 40, 2);
  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="98" y="${54 + idx * 17}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="12" fill="${theme.textSecondary}">${escapeXml(line)}</text>`
    )
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="422" height="124" viewBox="0 0 422 124" role="img" aria-label="${escapeXml(project.name)}">
  <rect x="0.5" y="0.5" width="421" height="123" rx="10" fill="${theme.bgCard}" stroke="${theme.border}"/>
  <!-- Real-life vector icon badge -->
  <rect x="18" y="31" width="62" height="62" rx="12" fill="${palette.bg}" stroke="${palette.secondary}" stroke-opacity="0.45"/>
  ${iconSvg}

  <!-- Repo title & description -->
  <text x="98" y="32" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-weight="700" font-size="13.5" fill="${theme.textPrimary}">${escapeXml(title)}</text>
  ${descSvg}

  <!-- Stars & primary language -->
  <text x="98" y="104" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12" fill="${theme.accentGreen}">★ ${escapeXml(String(project.stars ?? 0))}</text>
  <circle cx="${400 - Math.min(130, lang.length * 6.5 + 14)}" cy="100" r="4.5" fill="${palette.primary}"/>
  <text x="402" y="104" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="11.5" fill="${theme.textSecondary}">${escapeXml(lang)}</text>
</svg>`;
}

export function buildActivityCardSvg(data) {
  const { theme } = CONFIG;
  const levelColors = ['#161e2b', '#0e4429', '#006d32', '#26a641', '#39d353'];

  const days = data.calendarDays || [];
  const cols = 28;
  const rows = 7;
  const cellSize = 12;
  const gap = 4;
  const startX = 28;
  const startY = 58;

  const padded = [...Array(Math.max(0, cols * rows - days.length)).fill({ level: 0 }), ...days].slice(
    -(cols * rows)
  );

  const cells = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const idx = c * rows + r;
      const day = padded[idx] || { level: 0 };
      const fill = levelColors[day.level] || levelColors[0];
      const cx = startX + c * (cellSize + gap);
      const cy = startY + r * (cellSize + gap);
      cells.push(`<rect x="${cx}" y="${cy}" width="${cellSize}" height="${cellSize}" rx="2" fill="${fill}"/>`);
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="214" viewBox="0 0 860 214" role="img" aria-label="GitHub Activity for ${escapeXml(data.username)}">
  <rect x="0.5" y="0.5" width="859" height="213" rx="12" fill="${theme.bgCard}" stroke="${theme.border}"/>
  <text x="28" y="36" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12" letter-spacing="1" fill="${theme.accentGreen}">&gt; ACTIVITY</text>

  <!-- 28-week contribution heatmap -->
  ${cells.join('')}

  <!-- Streak & yearly totals -->
  <text x="530" y="68" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" letter-spacing="1.2" fill="${theme.textMuted}">CURRENT STREAK</text>
  <text x="530" y="92" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-weight="700" font-size="21" fill="${theme.textPrimary}">${escapeXml(String(data.currentStreak))} days</text>

  <text x="530" y="122" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" letter-spacing="1.2" fill="${theme.textMuted}">BEST STREAK</text>
  <text x="530" y="146" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-weight="700" font-size="21" fill="${theme.textPrimary}">${escapeXml(String(data.bestStreak))} days</text>

  <text x="530" y="176" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.5" letter-spacing="1.2" fill="${theme.textMuted}">THIS YEAR</text>
  <text x="530" y="200" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-weight="700" font-size="21" fill="${theme.textPrimary}">${escapeXml(String(data.thisYear))}</text>
</svg>`;
}
