import { CONFIG } from './config.mjs';
import { escapeXml, truncate } from './svg-utils.mjs';

function describeWeather(code, isDay) {
  if (code >= 95) return { kind: 'storm', label: 'Storm' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { kind: 'rain', label: 'Rain' };
  if (code >= 2 && code <= 48) return { kind: 'cloudy', label: isDay ? 'Cloudy' : 'Overcast' };
  return { kind: isDay ? 'sunny' : 'clear-night', label: isDay ? 'Clear' : 'Clear Night' };
}

function renderWindowScene(weather) {
  const isDay = Boolean(weather?.is_day);
  const code = Number(weather?.weather_code ?? 0);
  const temp = weather?.temperature_2m != null ? `${Math.round(weather.temperature_2m)}°C` : '';
  const { kind, label } = describeWeather(code, isDay);

  const skyFill =
    kind === 'sunny'
      ? '#1d4ed8'
      : kind === 'cloudy' && isDay
      ? '#334155'
      : kind === 'rain' || kind === 'storm'
      ? '#0b1220'
      : '#091022';

  const parts = [];
  parts.push(`<rect x="52" y="48" width="166" height="132" fill="${skyFill}"/>`);

  if (!isDay && (kind === 'clear-night' || kind === 'cloudy')) {
    const stars = [
      [68, 66, '0s'],
      [112, 58, '0.7s'],
      [94, 92, '1.4s'],
      [196, 62, '0.4s'],
      [74, 134, '1.1s'],
      [120, 152, '0.2s'],
      [166, 138, '1.6s'],
      [200, 160, '0.9s'],
    ];
    for (let i = 0; i < stars.length; i++) {
      const [sx, sy] = stars[i];
      parts.push(
        `<rect x="${sx}" y="${sy}" width="3" height="3" fill="#cbd5e1" class="star d${(i % 4) + 1}"/>`
      );
    }
    // Crisp L-shaped / crescent pixel moon in top-right pane
    parts.push(`
      <g class="moon-glow">
        <rect x="158" y="66" width="8" height="24" fill="#f8fafc"/>
        <rect x="166" y="82" width="16" height="8" fill="#f8fafc"/>
        <rect x="184" y="88" width="4" height="4" fill="#e2e8f0"/>
      </g>
    `);
  } else if (kind === 'sunny') {
    parts.push(`
      <rect x="162" y="62" width="24" height="24" fill="#facc15"/>
      <rect x="158" y="66" width="32" height="16" fill="#fde047" opacity="0.85"/>
      <rect x="166" y="58" width="16" height="32" fill="#fde047" opacity="0.85"/>
      <g class="cloud-drift">
        <rect x="64" y="80" width="36" height="10" fill="#e2e8f0" opacity="0.9"/>
        <rect x="72" y="74" width="20" height="8" fill="#f8fafc" opacity="0.9"/>
      </g>
    `);
  }

  if (kind === 'cloudy' || kind === 'rain' || kind === 'storm') {
    const cloudColor = isDay ? '#cbd5e1' : '#334155';
    parts.push(`
      <g class="cloud-drift">
        <rect x="64" y="64" width="46" height="12" fill="${cloudColor}"/>
        <rect x="72" y="56" width="28" height="10" fill="${cloudColor}"/>
        <rect x="148" y="72" width="48" height="12" fill="${cloudColor}"/>
        <rect x="156" y="64" width="30" height="10" fill="${cloudColor}"/>
      </g>
    `);
  }

  if (kind === 'rain' || kind === 'storm') {
    const drops = [66, 84, 104, 122, 146, 168, 188, 204];
    drops.forEach((dx, i) => {
      const y0 = 92 + (i % 3) * 14;
      parts.push(
        `<rect x="${dx}" y="${y0}" width="2" height="10" fill="#60a5fa" class="rain-drop d${(i % 4) + 1}"/>`
      );
    });
    if (kind === 'storm') {
      parts.push(`<rect x="52" y="48" width="166" height="132" fill="#fef08a" class="lightning" opacity="0"/>`);
    }
  }

  // Subtle weather badge in bottom-left pane
  const badgeText = temp ? `${label} · ${temp}` : label;
  parts.push(`
    <rect x="56" y="160" width="${Math.min(110, badgeText.length * 5.6 + 12)}" height="14" rx="2" fill="#090d16" opacity="0.72"/>
    <text x="62" y="170" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="8.5" fill="#94a3b8">${escapeXml(badgeText)}</text>
  `);

  // Wooden window frame & 4-pane crossbars + sill
  parts.push(`
    <rect x="44" y="40" width="182" height="148" fill="none" stroke="#4b3222" stroke-width="8"/>
    <rect x="48" y="44" width="174" height="140" fill="none" stroke="#2c1d13" stroke-width="2"/>
    <rect x="132" y="46" width="6" height="136" fill="#4b3222"/>
    <rect x="50" y="111" width="170" height="6" fill="#4b3222"/>
    <rect x="38" y="186" width="194" height="10" rx="1" fill="#66442d"/>
    <rect x="38" y="194" width="194" height="3" fill="#3a2619"/>
  `);

  return parts.join('\n');
}

function renderMonitorScreen(commits) {
  const safeCommits =
    commits && commits.length > 0
      ? commits
      : [
          { repo: 'HAZOP-Analysis', msg: 'Update README.md' },
          { repo: 'HAZOP-Analysis', msg: 'Add files via upload' },
          { repo: 'Pharm-Calculation', msg: 'Refine molarity solver' },
          { repo: 'liquid-liquid-extraction', msg: 'Validate stage stepping' },
          { repo: 'Loreal-Sustainability', msg: 'Membrane reactor model' },
        ];

  const formatted = safeCommits.slice(0, 7).map((c) => {
    const shortRepo = c.repo.split('-').slice(0, 2).join('-');
    return truncate(`${shortRepo}: ${c.msg}`, 34);
  });

  // Duplicate lines so CSS translateY(-50%) loops seamlessly
  const doubled = [...formatted, ...formatted];
  const lineHeight = 14;
  const totalHeight = formatted.length * lineHeight;

  const linesSvg = doubled
    .map((line, idx) => {
      const y = 14 + idx * lineHeight;
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0) {
        const prefix = line.slice(0, colonIdx + 1);
        const rest = line.slice(colonIdx + 1);
        return `<text x="6" y="${y}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5"><tspan fill="#38bdf8">${escapeXml(prefix)}</tspan><tspan fill="#86efac">${escapeXml(rest)}</tspan></text>`;
      }
      return `<text x="6" y="${y}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5" fill="#86efac">${escapeXml(line)}</text>`;
    })
    .join('\n');

  return {
    totalHeight,
    svg: `
    <defs>
      <clipPath id="monitorScreenClip">
        <rect x="328" y="114" width="214" height="94"/>
      </clipPath>
    </defs>
    <!-- Monitor stand & bezel -->
    <rect x="422" y="238" width="26" height="16" fill="#2b3648"/>
    <rect x="398" y="250" width="74" height="5" fill="#3a475c"/>
    <rect x="318" y="104" width="234" height="136" rx="4" fill="#263142" stroke="#18202c" stroke-width="2"/>
    <rect x="326" y="112" width="218" height="114" rx="2" fill="#0b1118"/>
    <!-- Scrolling git log inside screen -->
    <g clip-path="url(#monitorScreenClip)">
      <g transform="translate(328, 114)">
        <g class="commit-scroll">
          ${linesSvg}
        </g>
      </g>
    </g>
    <!-- Pinned prompt bar -->
    <rect x="328" y="208" width="214" height="16" fill="#0f1722"/>
    <text x="334" y="219" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5" fill="#94a3b8">$ git log --oneline</text>
    <rect x="447" y="211" width="6" height="9" fill="#4ade80" class="cursor-blink"/>
  `,
  };
}

function renderBookshelves(languages) {
  const langs = languages && languages.length > 0 ? languages : ['Python', 'Jupyter Notebook', 'HTML', 'CSS'];
  const palette = CONFIG.languageColors;

  const renderShelfRow = (yShelf, slice) => {
    let bx = 650;
    const books = slice.map((lang, idx) => {
      const col = palette[lang]?.book || palette.Default.book;
      const bw = 11 + (idx % 2) * 3;
      const bh = 28 + ((idx * 5) % 9);
      const by = yShelf - bh;
      const item = `
        <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${col}"/>
        <rect x="${bx + 2}" y="${by + 4}" width="${bw - 4}" height="3" fill="#f8fafc" opacity="0.45"/>
        <rect x="${bx + bw - 2}" y="${by}" width="2" height="${bh}" fill="#000000" opacity="0.22"/>
      `;
      bx += bw + 4;
      return item;
    });

    return `
      ${books.join('')}
      <rect x="640" y="${yShelf}" width="142" height="8" rx="1" fill="#6b462d"/>
      <rect x="640" y="${yShelf + 6}" width="142" height="3" fill="#422a1b"/>
    `;
  };

  const topLangs = langs.slice(0, 6);
  const bottomLangs = langs.length > 6 ? langs.slice(6, 12) : [...langs].reverse().slice(0, 4);

  return `
    ${renderShelfRow(166, topLangs)}
    ${renderShelfRow(232, bottomLangs)}
  `;
}

function renderClock(istTime) {
  const cx = 736;
  const cy = 68;
  const hour = (istTime?.hour ?? 21) % 12;
  const min = istTime?.minute ?? 45;
  const hourAngle = ((hour + min / 60) * 30 - 90) * (Math.PI / 180);
  const minAngle = (min * 6 - 90) * (Math.PI / 180);

  const hx = (cx + Math.cos(hourAngle) * 10).toFixed(1);
  const hy = (cy + Math.sin(hourAngle) * 10).toFixed(1);
  const mx = (cx + Math.cos(minAngle) * 14).toFixed(1);
  const my = (cy + Math.sin(minAngle) * 14).toFixed(1);

  return `
    <circle cx="${cx}" cy="${cy}" r="22" fill="#e8e2d5" stroke="#27272a" stroke-width="3"/>
    <rect x="${cx - 1}" y="${cy - 18}" width="2" height="3" fill="#52525b"/>
    <rect x="${cx + 15}" y="${cy - 1}" width="3" height="2" fill="#52525b"/>
    <rect x="${cx - 1}" y="${cy + 15}" width="2" height="3" fill="#52525b"/>
    <rect x="${cx - 18}" y="${cy - 1}" width="3" height="2" fill="#52525b"/>
    <line x1="${cx}" y1="${cy}" x2="${hx}" y2="${hy}" stroke="#18181b" stroke-width="2.5" stroke-linecap="square"/>
    <line x1="${cx}" y1="${cy}" x2="${mx}" y2="${my}" stroke="#3f3f46" stroke-width="2" stroke-linecap="square"/>
    <circle cx="${cx}" cy="${cy}" r="2" fill="#18181b"/>
  `;
}

export function buildHeroSvg(data) {
  const stripes = [];
  for (let sx = 0; sx < 860; sx += 36) {
    stripes.push(`<rect x="${sx}" y="0" width="18" height="320" fill="#1d273d"/>`);
  }

  const displayNameUpper = escapeXml((data.name || CONFIG.displayName).toUpperCase());
  const monitor = renderMonitorScreen(data.commits);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="380" viewBox="0 0 860 380" role="img" aria-label="Pixel Studio developer room for ${escapeXml(data.name)}">
  <defs>
    <clipPath id="roomClip">
      <rect x="0" y="0" width="860" height="380" rx="12"/>
    </clipPath>
    <radialGradient id="lampGlow" cx="0.5" cy="0.2" r="0.7">
      <stop offset="0%" stop-color="#facc15" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#facc15" stop-opacity="0"/>
    </radialGradient>
    <style>
      .star { animation: twinkle 3.2s ease-in-out infinite; }
      .d1 { animation-delay: 0s; }
      .d2 { animation-delay: 0.55s; }
      .d3 { animation-delay: 1.1s; }
      .d4 { animation-delay: 1.65s; }
      .rain-drop { animation: rainFall 0.9s linear infinite; }
      .lightning { animation: flash 7s infinite; }
      .cloud-drift { animation: drift 9s ease-in-out infinite alternate; }
      .commit-scroll { animation: scrollLog 14s linear infinite; }
      .cursor-blink { animation: blink 1s steps(2, start) infinite; }
      .leaf-sway { transform-origin: 125px 298px; animation: sway 4.5s ease-in-out infinite; }
      .steam-1 { animation: steamUp 2.6s ease-out infinite; }
      .steam-2 { animation: steamUp 2.6s ease-out 1.2s infinite; }
      .z-float-1 { animation: zUp 2.8s ease-in-out infinite; }
      .z-float-2 { animation: zUp 2.8s ease-in-out 1.4s infinite; }

      @keyframes twinkle { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
      @keyframes rainFall { 0% { transform: translateY(0); opacity: 0.9; } 100% { transform: translateY(64px); opacity: 0; } }
      @keyframes flash { 0%, 92%, 100% { opacity: 0; } 94% { opacity: 0.35; } 96% { opacity: 0.1; } }
      @keyframes drift { 0% { transform: translateX(-4px); } 100% { transform: translateX(6px); } }
      @keyframes scrollLog { 0% { transform: translateY(0); } 100% { transform: translateY(-${monitor.totalHeight}px); } }
      @keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
      @keyframes sway { 0%, 100% { transform: rotate(-1.5deg); } 50% { transform: rotate(1.5deg); } }
      @keyframes steamUp { 0% { transform: translateY(0); opacity: 0.85; } 100% { transform: translateY(-16px); opacity: 0; } }
      @keyframes zUp { 0% { transform: translate(0, 0); opacity: 0.2; } 50% { opacity: 1; } 100% { transform: translate(6px, -16px); opacity: 0; } }
    </style>
  </defs>

  <g clip-path="url(#roomClip)">
    <!-- Striped indigo room wall -->
    <rect x="0" y="0" width="860" height="320" fill="#172033"/>
    ${stripes.join('')}

    <!-- Hardwood floor -->
    <rect x="0" y="316" width="860" height="6" fill="#4f3320"/>
    <rect x="0" y="322" width="860" height="58" fill="#382214"/>
    <rect x="0" y="340" width="860" height="2" fill="#29180d"/>
    <rect x="0" y="360" width="860" height="2" fill="#29180d"/>
    <rect x="150" y="322" width="2" height="18" fill="#29180d"/>
    <rect x="430" y="322" width="2" height="18" fill="#29180d"/>
    <rect x="700" y="322" width="2" height="18" fill="#29180d"/>
    <rect x="290" y="342" width="2" height="18" fill="#29180d"/>
    <rect x="570" y="342" width="2" height="18" fill="#29180d"/>

    <!-- Window with live India weather -->
    ${renderWindowScene(data.weather)}

    <!-- Potted pixel plant grounded on floor -->
    <ellipse cx="125" cy="335" rx="24" ry="4" fill="#180e07" opacity="0.55"/>
    <g class="leaf-sway">
      <rect x="122" y="246" width="6" height="56" fill="#16a34a"/>
      <rect x="104" y="254" width="18" height="8" fill="#22c55e"/>
      <rect x="128" y="248" width="20" height="8" fill="#4ade80"/>
      <rect x="100" y="272" width="22" height="8" fill="#4ade80"/>
      <rect x="128" y="266" width="18" height="8" fill="#22c55e"/>
      <rect x="108" y="286" width="14" height="7" fill="#15803d"/>
      <rect x="128" y="284" width="14" height="7" fill="#22c55e"/>
    </g>
    <rect x="104" y="298" width="42" height="8" fill="#9c522b"/>
    <rect x="108" y="306" width="34" height="28" fill="#7c3f20"/>
    <rect x="108" y="306" width="34" height="3" fill="#4b2512"/>
    <rect x="110" y="331" width="30" height="3" fill="#5c2e16"/>

    <!-- Nameplate sign -->
    <rect x="278" y="38" width="314" height="46" rx="3" fill="#ebe5d8" stroke="#28221d" stroke-width="3"/>
    <rect x="282" y="42" width="306" height="38" fill="none" stroke="#d4cdc0" stroke-width="2"/>
    <text x="435" y="68" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-weight="800" font-size="22" letter-spacing="3" fill="#1c1917">${displayNameUpper}</text>

    <!-- Desk lamp glow -->
    <polygon points="274,186 330,186 346,254 252,254" fill="url(#lampGlow)"/>

    <!-- Wooden desk -->
    <ellipse cx="268" cy="336" rx="14" ry="3.5" fill="#180e07" opacity="0.5"/>
    <ellipse cx="602" cy="336" rx="14" ry="3.5" fill="#180e07" opacity="0.5"/>
    <rect x="242" y="254" width="386" height="15" rx="1" fill="#6b442b"/>
    <rect x="242" y="269" width="386" height="4" fill="#452b1b"/>
    <rect x="260" y="273" width="16" height="62" fill="#4d311f"/>
    <rect x="594" y="273" width="16" height="62" fill="#4d311f"/>

    <!-- Desk lamp -->
    <rect x="278" y="246" width="24" height="8" fill="#3f3f46"/>
    <rect x="287" y="186" width="6" height="60" fill="#52525b"/>
    <rect x="270" y="172" width="38" height="16" rx="2" fill="#eab308"/>
    <rect x="274" y="184" width="30" height="4" fill="#fef08a"/>

    <!-- Monitor with scrolling live commits -->
    ${monitor.svg}

    <!-- Coffee mug with animated steam -->
    <rect x="580" y="210" width="3" height="6" fill="#e2e8f0" class="steam-1"/>
    <rect x="588" y="206" width="3" height="7" fill="#cbd5e1" class="steam-2"/>
    <rect x="576" y="226" width="20" height="28" rx="1" fill="#f1f5f9"/>
    <rect x="596" y="232" width="6" height="14" fill="none" stroke="#e2e8f0" stroke-width="3"/>
    <rect x="578" y="226" width="16" height="3" fill="#78350f"/>

    <!-- Side-tilted ergonomic office chair (screen kept 100% clear) -->
    <ellipse cx="520" cy="335" rx="28" ry="4" fill="#180e07" opacity="0.55"/>
    <g>
      <!-- Caster base & gas lift on floor -->
      <rect x="516" y="286" width="8" height="38" fill="#334155"/>
      <rect x="496" y="324" width="48" height="5" rx="2" fill="#1e293b"/>
      <rect x="494" y="329" width="6" height="5" rx="1" fill="#475569"/>
      <rect x="517" y="329" width="6" height="5" rx="1" fill="#475569"/>
      <rect x="540" y="329" width="6" height="5" rx="1" fill="#475569"/>
      <!-- Angled seat facing left toward monitor -->
      <polygon points="486,276 538,278 544,288 488,286" fill="#334155" stroke="#1b2330" stroke-width="1.5"/>
      <!-- Side-tilted backrest (below screen y=226 so screen stays visible) -->
      <polygon points="536,240 554,242 544,282 528,280" fill="#2c3748" stroke="#1b2330" stroke-width="2"/>
      <polygon points="539,245 549,246 542,276 533,275" fill="#3b475c" opacity="0.55"/>
      <!-- Armrest -->
      <rect x="502" y="264" width="24" height="5" rx="2" fill="#475569"/>
      <rect x="520" y="268" width="5" height="10" fill="#1e293b"/>
    </g>

    <!-- Analog IST clock & language bookshelves -->
    ${renderClock(data.istTime)}
    ${renderBookshelves(data.languages)}

    <!-- Sleeping orange pixel cat -->
    <ellipse cx="688" cy="327" rx="30" ry="3.5" fill="#180e07" opacity="0.5"/>
    <g transform="translate(658, 304)">
      <rect x="0" y="12" width="12" height="6" fill="#ea580c"/>
      <rect x="12" y="8" width="32" height="14" rx="2" fill="#f97316"/>
      <rect x="18" y="8" width="4" height="7" fill="#c2410c"/>
      <rect x="28" y="8" width="4" height="7" fill="#c2410c"/>
      <rect x="42" y="4" width="16" height="16" rx="2" fill="#fb923c"/>
      <rect x="42" y="0" width="4" height="4" fill="#ea580c"/>
      <rect x="54" y="0" width="4" height="4" fill="#ea580c"/>
      <rect x="46" y="11" width="4" height="2" fill="#431407"/>
      <rect x="52" y="11" width="4" height="2" fill="#431407"/>
      <text x="56" y="-6" font-family="ui-monospace, monospace" font-weight="700" font-size="11" fill="#94a3b8" class="z-float-1">Z</text>
      <text x="64" y="-14" font-family="ui-monospace, monospace" font-weight="700" font-size="9" fill="#64748b" class="z-float-2">z</text>
    </g>

    <!-- Subtle footer watermark -->
    <text x="844" y="368" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="9.5" fill="#64748b">Pixel Studio · ${escapeXml(data.username)}</text>
  </g>

  <rect x="0.5" y="0.5" width="859" height="379" rx="12" fill="none" stroke="#1f2937"/>
</svg>`;
}
