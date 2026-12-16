import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const THEMES = {
  light: {
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    muted: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    avatarEmpty: '#F1E2DD',
    avatarShades: ['#F7D2CC', '#F4ABA3', '#F08A80', '#E1141A', '#C41016', '#9A0B10', '#5C0408'],
    tileBg: '#F5E9E2',
    badgeBg: '#F1E2DD',
    streakGlow: '#9A0B10'
  },
  dark: {
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    muted: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    avatarEmpty: '#24100F',
    avatarShades: ['#420A0E', '#6E0F15', '#9A1218', '#C4141B', '#E1141A', '#FF5A5E', '#FFA8A6'],
    tileBg: '#1D0F10',
    badgeBg: '#24100F',
    streakGlow: '#FF5A5E'
  }
};

// 5x7 pixel font for header name (uppercase A-Z, 0-9, space, dash)
const FONT_5X7 = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  B: ['11110','10001','10001','11110','10001','10001','11110'],
  C: ['01110','10001','10000','10000','10000','10001','01110'],
  D: ['11110','10001','10001','10001','10001','10001','11110'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  F: ['11111','10000','10000','11110','10000','10000','10000'],
  G: ['01110','10001','10000','10111','10001','10001','01110'],
  H: ['10001','10001','10001','11111','10001','10001','10001'],
  I: ['01110','00100','00100','00100','00100','00100','01110'],
  J: ['00111','00010','00010','00010','10010','10010','01100'],
  K: ['10001','10010','10100','11000','10100','10010','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  Q: ['01110','10001','10001','10001','10101','10010','01101'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
  V: ['10001','10001','10001','10001','10001','01010','00100'],
  W: ['10001','10001','10001','10101','10101','11011','10001'],
  X: ['10001','10001','01010','00100','01010','10001','10001'],
  Y: ['10001','10001','01010','00100','00100','00100','00100'],
  Z: ['11111','00001','00010','00100','01000','10000','11111'],
  '0': ['01110','10011','10101','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00110','01000','10000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['01110','10000','10000','11110','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00001','01110'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000']
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function seededRand(seed) {
  let x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

function wrapText(text, maxChars) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length <= maxChars) {
      line = (line + ' ' + w).trim();
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function getSimpleIconPath(slug) {
  if (!slug) return null;
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  const icon = simpleIcons[key] || Object.values(simpleIcons).find(i => i?.slug === slug);
  return icon?.path || null;
}

function renderIconSvg(slug, x, y, size, color) {
  const d = getSimpleIconPath(slug);
  if (d) {
    const scale = size / 24;
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${d}" fill="${color}"/></g>`;
  }
  // Simple line icon fallback
  return `<g transform="translate(${x}, ${y})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <rect x="2" y="2" width="${size - 4}" height="${size - 4}" rx="4"/>
    <path d="M${size * 0.35} ${size * 0.35} L${size * 0.65} ${size * 0.5} L${size * 0.35} ${size * 0.65}"/>
  </g>`;
}

async function loadFonts() {
  const fontDir = path.join(ROOT, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');
  const regular = await fs.readFile(path.join(fontDir, 'jetbrains-mono-latin-400-normal.woff2'));
  const bold = await fs.readFile(path.join(fontDir, 'jetbrains-mono-latin-700-normal.woff2'));
  return { regular, bold };
}

async function buildFontCss(fonts, textContent) {
  const uniqueChars = Array.from(new Set(textContent + ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:-_()[]/@+->')).join('');
  const [subReg, subBold] = await Promise.all([
    subsetFont(fonts.regular, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(fonts.bold, uniqueChars, { targetFormat: 'woff2' })
  ]);
  return `
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url('data:font/woff2;base64,${subReg.toString('base64')}') format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url('data:font/woff2;base64,${subBold.toString('base64')}') format('woff2');
    }
  `;
}

async function readAvatarGrid() {
  const avatarPath = path.join(ROOT, 'profile', 'avatar.jpg');
  const { data, info } = await sharp(avatarPath)
    .resize(40, 40, { fit: 'cover', position: 'attention' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const grid = [];
  for (let y = 0; y < info.height; y++) {
    const row = [];
    for (let x = 0; x < info.width; x++) {
      const lum = data[y * info.width + x];
      if (lum > 235) {
        row.push(0); // Plain light background -> empty square
      } else {
        // Map 0..235 into 1..7 shades (1 = lightest skin/shirt, 7 = darkest hair/suit)
        const darkness = 235 - lum;
        const shade = Math.min(7, Math.max(1, Math.ceil((darkness / 235) * 7)));
        row.push(shade);
      }
    }
    grid.push(row);
  }
  return grid;
}

function buildSampleData(config) {
  const now = new Date();
  const weeks = [];
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const idx = w * 7 + d;
      const date = new Date(now);
      date.setDate(now.getDate() - (52 * 7 + (6 - d) - w * 7));
      const iso = date.toISOString().slice(0, 10);
      const r = seededRand(idx * 17 + 3);
      let level = 'NONE';
      let count = 0;
      if (w >= 34 && w <= 36 && d >= 1 && d <= 5) {
        level = 'FOURTH_QUARTILE';
        count = 8;
      } else if (r > 0.68) {
        level = 'FIRST_QUARTILE';
        count = 2;
      } else if (r > 0.84) {
        level = 'SECOND_QUARTILE';
        count = 4;
      } else if (r > 0.93) {
        level = 'THIRD_QUARTILE';
        count = 6;
      }
      days.push({ date: iso, contributionCount: count, contributionLevel: level });
    }
    weeks.push({ contributionDays: days });
  }

  return {
    isSample: true,
    stats: {
      commits: 184,
      pullRequests: 14,
      issues: 9,
      stars: 12,
      repos: 5,
      followers: 8
    },
    calendar: {
      totalContributions: 312,
      weeks
    },
    languages: [
      { name: 'JavaScript', color: '#f1e05a', size: 37 },
      { name: 'HTML', color: '#e34c26', size: 21 },
      { name: 'CSS', color: '#563d7c', size: 17 },
      { name: 'C++', color: '#f34b7d', size: 8 },
      { name: 'Dart', color: '#00B4AB', size: 7 },
      { name: 'CMake', color: '#DA3434', size: 6 },
      { name: 'PowerShell', color: '#58a6ff', size: 4 }
    ]
  };
}

function wrapSvg({ width, height, theme, fontCss, extraCss, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <style>
    ${fontCss}
    svg {
      font-family: 'JetBrains Mono', monospace;
    }
    .card-bg {
      fill: ${theme.card};
      stroke: ${theme.border};
      stroke-width: 1.5;
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
    ${extraCss}
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14"/>
  ${body}
</svg>
`;
}

function sampleBadge(theme, x, y) {
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="96" height="22" rx="6" fill="${theme.badgeBg}" stroke="${theme.border}" stroke-width="1"/>
    <text x="48" y="15" text-anchor="middle" font-size="10.5" font-weight="700" fill="${theme.muted}">Sample data</text>
  </g>`;
}

function computeStreaks(weeks) {
  const days = [];
  for (const w of weeks) {
    for (const d of w.contributionDays) {
      days.push(d);
    }
  }
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let cur = 0;
  let curStart = null;

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (cur === 0) curStart = d.date;
      cur++;
      if (cur > longest) {
        longest = cur;
        longestStart = curStart;
        longestEnd = d.date;
      }
    } else {
      cur = 0;
      curStart = null;
    }
  }

  // Current streak (from end, allowing today to be 0 if yesterday was active)
  let current = 0;
  let currentStart = null;
  let currentEnd = null;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) idx--;
  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (current === 0) currentEnd = days[idx].date;
    currentStart = days[idx].date;
    current++;
    idx--;
  }

  return {
    days,
    longest,
    longestStart: longestStart || '-',
    longestEnd: longestEnd || '-',
    current,
    currentStart: currentStart || '-',
    currentEnd: currentEnd || '-'
  };
}

// 1. HEADER CARD (1280x420)
async function renderHeader(config, avatarGrid, theme, fonts, isDark) {
  const width = 1280;
  const height = 420;
  const name = (config.name || 'DEV').toUpperCase().slice(0, 8);
  const role = config.role || '';
  const location = config.location || '';
  const textUsed = name + role + location + '@' + config.username;
  const fontCss = await buildFontCss(fonts, textUsed);

  // Left: 40x40 avatar grid (9px pitch, 7.5px square)
  const avX = 48;
  const avY = 30;
  const avPitch = 9;
  const avSize = 7.4;
  let avatarRects = '';
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const shade = avatarGrid[y][x];
      const fill = shade === 0
        ? theme.avatarEmpty
        : theme.avatarShades[isDark ? 7 - shade : shade - 1];
      const delay = ((x + y) * 0.018).toFixed(3);
      avatarRects += `<rect class="av-sq" x="${avX + x * avPitch}" y="${avY + y * avPitch}" width="${avSize}" height="${avSize}" rx="1.6" fill="${fill}" style="animation-delay:${delay}s"/>`;
    }
  }

  // Right: 5x7 pixel font name on a contribution graph grid
  const cols = Math.max(41, name.length * 6 + 3);
  const rows = 11;
  const pitch = 15;
  const sq = 12;
  const gridW = cols * pitch;
  const gridX = 456 + Math.max(0, Math.floor((776 - gridW) / 2));
  const gridY = 64;

  // Compute which cells belong to the name
  const nameMask = Array.from({ length: rows }, () => Array(cols).fill(false));
  const nameWidthCols = name.length * 6 - 1;
  const offsetCol = Math.floor((cols - nameWidthCols) / 2);
  const offsetRow = 2;

  for (let ci = 0; ci < name.length; ci++) {
    const ch = FONT_5X7[name[ci]] || FONT_5X7[' '];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (ch[r][c] === '1') {
          const gx = offsetCol + ci * 6 + c;
          const gy = offsetRow + r;
          if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) {
            nameMask[gy][gx] = true;
          }
        }
      }
    }
  }

  let nameGridRects = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isLit = nameMask[r][c];
      const randLevel = Math.floor(seededRand(r * 101 + c * 37) * 4) + 1;
      const randColor = theme.squares[randLevel];
      const finalColor = isLit ? theme.squares[4] : theme.squares[0];
      const delay = (c * 0.032 + r * 0.012).toFixed(3);
      const cls = isLit ? 'ng-lit' : 'ng-bg';
      nameGridRects += `<rect class="${cls}" x="${gridX + c * pitch}" y="${gridY + r * pitch}" width="${sq}" height="${sq}" rx="2.5" fill="${finalColor}" style="--rand:${randColor};--final:${finalColor};animation-delay:${delay}s"/>`;
    }
  }

  const extraCss = `
    .av-sq {
      animation: avPop 12s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes avPop {
      0%, 100% { opacity: 1; transform: scale(1); }
      3% { opacity: 0.15; transform: scale(0.4); }
      14%, 90% { opacity: 1; transform: scale(1); }
      96% { opacity: 0.15; transform: scale(0.4); }
    }
    .ng-bg {
      animation: ngBg 12s ease-in-out infinite;
    }
    @keyframes ngBg {
      0%, 100% { fill: var(--final); opacity: 1; }
      3%, 10% { fill: var(--rand); opacity: 0.85; }
      20%, 90% { fill: var(--final); opacity: 0.55; }
      96% { fill: var(--rand); opacity: 0.85; }
    }
    .ng-lit {
      animation: ngLit 12s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes ngLit {
      0%, 100% { fill: var(--final); opacity: 1; transform: scale(1); }
      3%, 9% { fill: var(--rand); opacity: 0.85; transform: scale(0.92); }
      18% { fill: var(--final); opacity: 1; transform: scale(1.12); }
      24%, 44% { fill: var(--final); opacity: 1; transform: scale(1); }
      48% { fill: #FFFFFF; opacity: 1; transform: scale(1.08); }
      54%, 90% { fill: var(--final); opacity: 1; transform: scale(1); }
      96% { fill: var(--rand); opacity: 0.85; transform: scale(0.92); }
    }
  `;

  const body = `
    ${avatarRects}
    ${nameGridRects}
    <text x="844" y="278" text-anchor="middle" font-size="18" font-weight="700" fill="${theme.text}">${esc(role)}</text>
    <text x="844" y="316" text-anchor="middle" font-size="16" fill="${theme.muted}">${esc(location)}  ·  @${esc(config.username)}</text>
    <g transform="translate(768, 344)">
      <rect x="0" y="0" width="12" height="12" rx="2.5" fill="${theme.squares[0]}"/>
      <rect x="18" y="0" width="12" height="12" rx="2.5" fill="${theme.squares[1]}"/>
      <rect x="36" y="0" width="12" height="12" rx="2.5" fill="${theme.squares[2]}"/>
      <rect x="54" y="0" width="12" height="12" rx="2.5" fill="${theme.squares[3]}"/>
      <rect x="72" y="0" width="12" height="12" rx="2.5" fill="${theme.squares[4]}"/>
      <text x="96" y="10" font-size="12" fill="${theme.muted}">Less → More</text>
    </g>
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body });
}

// 2. ABOUT CARD (1280x290)
async function renderAbout(config, theme, fonts) {
  const width = 1280;
  const commits = config.about || [];
  const rowH = 46;
  const height = 96 + commits.length * rowH;

  let textUsed = '$ git log --graph --oneline (HEAD -> main)';
  const rows = commits.map((c, i) => {
    const hash = shortHash(`${c.date}-${c.message}-${i}`);
    const head = i === 0 ? ' (HEAD -> main)' : '';
    textUsed += hash + c.message + c.date + head;
    return { ...c, hash, head };
  });

  const fontCss = await buildFontCss(fonts, textUsed);
  const lineStartY = 88;
  const lineEndY = lineStartY + (rows.length - 1) * rowH;
  const lineLen = Math.max(10, lineEndY - lineStartY);

  let itemsSvg = '';
  rows.forEach((c, i) => {
    const y = lineStartY + i * rowH;
    const delay = (i * 0.28).toFixed(2);
    const nodeColor = i === 0 ? theme.squares[4] : theme.squares[3];
    itemsSvg += `
      <g class="commit-row" style="animation-delay:${delay}s">
        <rect x="52" y="${y - 7}" width="14" height="14" rx="3.5" fill="${nodeColor}" stroke="${theme.card}" stroke-width="2"/>
        <text x="86" y="${y + 5}" font-size="15" font-weight="700" fill="${theme.squares[3]}">${esc(c.hash)}</text>
        ${c.head ? `<text x="160" y="${y + 5}" font-size="14" font-weight="700" fill="${theme.squares[4]}">${esc(c.head)}</text>` : ''}
        <text x="${c.head ? 304 : 168}" y="${y + 5}" font-size="15.5" fill="${theme.text}">${esc(c.message)}</text>
        <text x="${width - 48}" y="${y + 5}" text-anchor="end" font-size="14" fill="${theme.muted}">${esc(c.date)}</text>
      </g>
    `;
  });

  const extraCss = `
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch 12s ease-in-out infinite;
    }
    @keyframes drawBranch {
      0%, 100% { stroke-dashoffset: 0; }
      3% { stroke-dashoffset: ${lineLen}; }
      18%, 90% { stroke-dashoffset: 0; }
      96% { stroke-dashoffset: ${lineLen}; }
    }
    .commit-row {
      animation: commitIn 12s ease-in-out infinite;
    }
    @keyframes commitIn {
      0%, 100% { opacity: 1; transform: translateX(0); }
      3% { opacity: 0; transform: translateX(-10px); }
      12%, 90% { opacity: 1; transform: translateX(0); }
      96% { opacity: 0; transform: translateX(-10px); }
    }
  `;

  const body = `
    <text x="48" y="44" font-size="15" font-weight="700" fill="${theme.muted}">$ git log --graph --oneline</text>
    <line class="branch-line" x1="59" y1="${lineStartY}" x2="59" y2="${lineEndY}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${itemsSvg}
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body });
}

// 3. STACK CARD (1280 wide, 8 tiles per row)
async function renderStack(config, theme, fonts) {
  const width = 1280;
  const tools = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(tools.length / cols));
  const tileW = 136;
  const tileH = 104;
  const gap = 14;
  const startX = 48;
  const startY = 66;
  const height = startY + rows * (tileH + gap) + 20;

  let textUsed = 'Tech Stack' + tools.map(t => t.name).join('');
  const fontCss = await buildFontCss(fonts, textUsed);

  let tilesSvg = '';
  tools.forEach((tool, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = startX + c * (tileW + gap);
    const y = startY + r * (tileH + gap);
    const delay = (idx * 0.09).toFixed(2);
    tilesSvg += `
      <g class="stack-tile" style="transform-origin:${x + tileW / 2}px ${y + tileH / 2}px;animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.2"/>
        ${renderIconSvg(tool.slug, x + tileW / 2 - 18, y + 18, 36, theme.squares[4])}
        <text x="${x + tileW / 2}" y="${y + 82}" text-anchor="middle" font-size="13" font-weight="700" fill="${theme.text}">${esc(tool.name)}</text>
      </g>
    `;
  });

  const extraCss = `
    .stack-tile {
      animation: tileFlip 12s ease-in-out infinite;
    }
    @keyframes tileFlip {
      0%, 100% { opacity: 1; transform: scaleX(1); }
      3% { opacity: 0; transform: scaleX(0); }
      10%, 90% { opacity: 1; transform: scaleX(1); }
      96% { opacity: 0; transform: scaleX(0); }
    }
  `;

  const body = `
    <text x="48" y="42" font-size="16" font-weight="700" fill="${theme.text}">Tech Stack</text>
    ${tilesSvg}
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body });
}

// 4. STATS CARD (630x310, half width)
async function renderStats(data, theme, fonts) {
  const width = 630;
  const height = 310;
  const s = data.stats;
  const metrics = [
    { label: 'Commits', value: s.commits },
    { label: 'PRs', value: s.pullRequests },
    { label: 'Issues', value: s.issues },
    { label: 'Stars', value: s.stars },
    { label: 'Repos', value: s.repos }
  ];

  let textUsed = 'GitHub Stats Sample data' + metrics.map(m => `${m.label}${m.value}`).join('');
  const fontCss = await buildFontCss(fonts, textUsed);

  const maxBlocks = 8;
  const colW = 104;
  const startX = 55;
  const baseY = 250;
  const blockW = 54;
  const blockH = 18;
  const blockGap = 4;

  let towersSvg = '';
  metrics.forEach((m, colIdx) => {
    const x = startX + colIdx * colW;
    // Log scale so small numbers still show clearly
    const blocks = m.value <= 0 ? 1 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(m.value + 1) * 2.7)));
    const topY = baseY - blocks * (blockH + blockGap);

    for (let b = 0; b < blocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
      const delay = (colIdx * 0.14 + b * 0.06).toFixed(2);
      towersSvg += `<rect class="drop-block" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`;
    }

    const numDelay = (colIdx * 0.14 + blocks * 0.06).toFixed(2);
    towersSvg += `
      <text class="drop-num" x="${x + blockW / 2}" y="${topY - 8}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}" style="animation-delay:${numDelay}s">${esc(m.value)}</text>
      <text x="${x + blockW / 2}" y="${baseY + 22}" text-anchor="middle" font-size="13" fill="${theme.muted}">${esc(m.label)}</text>
    `;
  });

  const extraCss = `
    .drop-block {
      animation: dropBlock 12s ease-in-out infinite;
    }
    @keyframes dropBlock {
      0%, 100% { opacity: 1; transform: translateY(0); }
      3% { opacity: 0; transform: translateY(-28px); }
      11%, 90% { opacity: 1; transform: translateY(0); }
      96% { opacity: 0; transform: translateY(-28px); }
    }
    .drop-num {
      animation: fadeNum 12s ease-in-out infinite;
    }
    @keyframes fadeNum {
      0%, 100% { opacity: 1; }
      3% { opacity: 0; }
      13%, 90% { opacity: 1; }
      96% { opacity: 0; }
    }
  `;

  const body = `
    <text x="34" y="40" font-size="16" font-weight="700" fill="${theme.text}">GitHub Stats</text>
    ${data.isSample ? sampleBadge(theme, width - 122, 22) : ''}
    ${towersSvg}
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body });
}

// 5. LANGUAGES CARD (630x310, half width)
async function renderLanguages(data, theme, fonts) {
  const width = 630;
  const height = 310;
  const rawLangs = (data.languages || []).slice(0, 6);
  const totalSize = rawLangs.reduce((acc, l) => acc + l.size, 0) || 1;

  // Allocate exact 100 squares using largest remainder
  const exact = rawLangs.map(l => ({
    ...l,
    pctFloat: (l.size / totalSize) * 100,
    pct: Math.floor((l.size / totalSize) * 100)
  }));
  let remainder = 100 - exact.reduce((a, l) => a + l.pct, 0);
  const byFrac = [...exact].sort((a, b) => (b.pctFloat - b.pct) - (a.pctFloat - a.pct));
  for (let i = 0; i < remainder && i < byFrac.length; i++) {
    byFrac[i].pct++;
  }

  const squares = [];
  exact.forEach(l => {
    for (let i = 0; i < l.pct; i++) {
      squares.push(l.color || theme.squares[3]);
    }
  });
  while (squares.length < 100) squares.push(theme.squares[0]);

  let textUsed = 'Languages Sample data' + exact.map(l => `${l.name}${l.pct}%`).join('');
  const fontCss = await buildFontCss(fonts, textUsed);

  const gx = 36;
  const gy = 68;
  const pitch = 21;
  const sq = 17;
  let gridSvg = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const delay = (i * 0.018).toFixed(3);
    gridSvg += `<rect class="lang-sq" x="${gx + c * pitch}" y="${gy + r * pitch}" width="${sq}" height="${sq}" rx="3.5" fill="${squares[i]}" style="animation-delay:${delay}s"/>`;
  }

  let legendSvg = '';
  exact.forEach((l, i) => {
    const ly = 82 + i * 32;
    legendSvg += `
      <rect x="276" y="${ly - 11}" width="12" height="12" rx="3" fill="${l.color || theme.squares[3]}"/>
      <text x="298" y="${ly}" font-size="14" font-weight="700" fill="${theme.text}">${esc(l.name)}</text>
      <text x="588" y="${ly}" text-anchor="end" font-size="14" fill="${theme.muted}">${l.pct}%</text>
    `;
  });

  const extraCss = `
    .lang-sq {
      animation: langPop 12s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes langPop {
      0%, 100% { opacity: 1; transform: scale(1); }
      3% { opacity: 0.1; transform: scale(0.3); }
      10%, 90% { opacity: 1; transform: scale(1); }
      96% { opacity: 0.1; transform: scale(0.3); }
    }
  `;

  const body = `
    <text x="34" y="40" font-size="16" font-weight="700" fill="${theme.text}">Languages</text>
    ${data.isSample ? sampleBadge(theme, width - 122, 22) : ''}
    ${gridSvg}
    ${legendSvg}
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body });
}

// 6. STREAK CARD (1280x260)
async function renderStreak(data, theme, fonts) {
  const width = 1280;
  const height = 260;
  const weeks = data.calendar?.weeks || [];
  const streak = computeStreaks(weeks);
  const total = data.calendar?.totalContributions ?? 0;

  let textUsed = `Contributions Longest Streak Current Streak Total ${total} ${streak.longest} ${streak.current} ${streak.longestStart} ${streak.longestEnd} ${streak.currentStart} ${streak.currentEnd} Sample data days`;
  const fontCss = await buildFontCss(fonts, textUsed);

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4
  };

  const gx = 44;
  const gy = 78;
  const pitch = 15;
  const sq = 12;
  let graphSvg = '';
  let streakStep = 0;

  weeks.slice(0, 53).forEach((w, wi) => {
    w.contributionDays.forEach((d, di) => {
      const lvl = levelMap[d.contributionLevel] ?? 0;
      const inLongest = streak.longest > 0 && d.date >= streak.longestStart && d.date <= streak.longestEnd;
      const fill = theme.squares[lvl];
      if (inLongest) {
        const delay = (0.8 + streakStep * 0.08).toFixed(2);
        streakStep++;
        graphSvg += `<rect class="streak-day" x="${gx + wi * pitch}" y="${gy + di * pitch}" width="${sq}" height="${sq}" rx="2.5" fill="${theme.streakGlow}" style="--base:${fill};--glow:${theme.streakGlow};animation-delay:${delay}s"/>`;
      } else {
        graphSvg += `<rect x="${gx + wi * pitch}" y="${gy + di * pitch}" width="${sq}" height="${sq}" rx="2.5" fill="${fill}"/>`;
      }
    });
  });

  const extraCss = `
    .streak-day {
      animation: streakGlow 12s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    @keyframes streakGlow {
      0%, 100% { fill: var(--glow); transform: scale(1); }
      3%, 8% { fill: var(--base); transform: scale(0.95); }
      18% { fill: var(--glow); transform: scale(1.22); }
      24%, 90% { fill: var(--glow); transform: scale(1); }
      96% { fill: var(--base); transform: scale(0.95); }
    }
  `;

  const panelX = 876;
  const body = `
    <text x="44" y="42" font-size="16" font-weight="700" fill="${theme.text}">Contribution Streak</text>
    ${data.isSample ? sampleBadge(theme, 240, 24) : ''}
    ${graphSvg}
    <line x1="854" y1="36" x2="854" y2="${height - 36}" stroke="${theme.border}" stroke-width="1.5"/>

    <text x="${panelX}" y="66" font-size="13" fill="${theme.muted}">Total Contributions</text>
    <text x="${panelX}" y="94" font-size="24" font-weight="700" fill="${theme.text}">${esc(total)}</text>

    <text x="${panelX}" y="138" font-size="13" fill="${theme.muted}">Current Streak</text>
    <text x="${panelX}" y="166" font-size="22" font-weight="700" fill="${theme.text}">${esc(streak.current)} days</text>
    <text x="${panelX + 145}" y="164" font-size="12" fill="${theme.muted}">${esc(streak.currentStart)} → ${esc(streak.currentEnd)}</text>

    <text x="${panelX}" y="208" font-size="13" fill="${theme.muted}">Longest Streak</text>
    <text x="${panelX}" y="236" font-size="22" font-weight="700" fill="${theme.squares[4]}">${esc(streak.longest)} days</text>
    <text x="${panelX + 145}" y="234" font-size="12" fill="${theme.muted}">${esc(streak.longestStart)} → ${esc(streak.longestEnd)}</text>
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body });
}

// 7a. PROJECTS HEADING CARD (1280x68)
async function renderProjectsHeader(theme, fonts) {
  const width = 1280;
  const height = 68;
  const fontCss = await buildFontCss(fonts, 'Featured Projects');
  const body = `
    <rect x="34" y="25" width="16" height="16" rx="4" fill="${theme.squares[4]}"/>
    <text x="64" y="40" font-size="18" font-weight="700" fill="${theme.text}">Featured Projects</text>
  `;
  return wrapSvg({ width, height, theme, fontCss, extraCss: '', body });
}

// 7b. PROJECT CARD (630x195, half width)
async function renderProjectCard(project, index, theme, fonts) {
  const width = 630;
  const height = 195;
  const tags = (project.tags || []).slice(0, 3);
  const descLines = wrapText(project.description || '', 54).slice(0, 2);
  const textUsed = project.name + descLines.join('') + (project.language || '') + tags.join('');
  const fontCss = await buildFontCss(fonts, textUsed);

  let tagsSvg = '';
  let tx = 34;
  tags.forEach(t => {
    const w = t.length * 8.5 + 22;
    tagsSvg += `
      <rect x="${tx}" y="142" width="${w}" height="24" rx="6" fill="${theme.badgeBg}" stroke="${theme.border}" stroke-width="1"/>
      <text x="${tx + w / 2}" y="158" text-anchor="middle" font-size="12" fill="${theme.muted}">${esc(t)}</text>
    `;
    tx += w + 10;
  });

  const delay = (index * 0.15).toFixed(2);
  const extraCss = `
    .proj-dot {
      animation: pulseDot 12s ease-in-out infinite;
    }
    @keyframes pulseDot {
      0%, 100% { opacity: 1; transform: scale(1); }
      3% { opacity: 0.2; transform: scale(0.5); }
      12%, 90% { opacity: 1; transform: scale(1); }
      96% { opacity: 0.2; transform: scale(0.5); }
    }
  `;

  const body = `
    <rect class="proj-dot" x="34" y="34" width="12" height="12" rx="3" fill="${theme.squares[4]}" style="transform-origin:40px 40px;animation-delay:${delay}s"/>
    <text x="58" y="45" font-size="18" font-weight="700" fill="${theme.text}">${esc(project.name)}</text>
    ${descLines.map((line, i) => `<text x="34" y="${80 + i * 22}" font-size="14" fill="${theme.muted}">${esc(line)}</text>`).join('')}
    ${tagsSvg}
    <circle cx="${width - 132}" cy="154" r="6" fill="${project.languageColor || theme.squares[3]}"/>
    <text x="${width - 118}" y="159" font-size="13" font-weight="700" fill="${theme.text}">${esc(project.language || 'Code')}</text>
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body });
}

// 8. LINK BUTTON CARD (295x76, 23% width)
async function renderLinkCard(link, index, theme, fonts) {
  const width = 295;
  const height = 76;
  const textUsed = link.label + link.handle;
  const fontCss = await buildFontCss(fonts, textUsed);
  const delay = (index * 0.12).toFixed(2);

  const extraCss = `
    .link-sq {
      animation: linkPop 12s ease-in-out infinite;
    }
    @keyframes linkPop {
      0%, 100% { opacity: 1; }
      3% { opacity: 0.25; }
      12%, 90% { opacity: 1; }
      96% { opacity: 0.25; }
    }
  `;

  const body = `
    <g class="link-sq" style="animation-delay:${delay}s">
      <rect x="18" y="18" width="40" height="40" rx="9" fill="${theme.badgeBg}"/>
      ${renderIconSvg(link.slug, 27, 27, 22, theme.squares[4])}
    </g>
    <text x="72" y="34" font-size="15" font-weight="700" fill="${theme.text}">${esc(link.label)}</text>
    <text x="72" y="54" font-size="12.5" fill="${theme.muted}">${esc(link.handle)}</text>
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body });
}

// 9. FOOTER CARD (1280x120)
async function renderFooter(theme, fonts) {
  const width = 1280;
  const height = 120;
  const cmd = '$ git push origin main';
  const done = 'Everything up-to-date';
  const fontCss = await buildFontCss(fonts, cmd + done);

  const barCount = 44;
  const pitch = 26;
  const startX = 48;
  let barSvg = '';
  for (let i = 0; i < barCount; i++) {
    const delay = (0.04 * i).toFixed(2);
    const shade = theme.squares[Math.min(4, 1 + Math.floor((i / barCount) * 4))];
    barSvg += `<rect class="prog-sq" x="${startX + i * pitch}" y="58" width="20" height="18" rx="4" fill="${shade}" style="--empty:${theme.squares[0]};--full:${shade};animation-delay:${delay}s"/>`;
  }

  const extraCss = `
    .prog-sq {
      animation: progFill 12s ease-in-out infinite;
    }
    @keyframes progFill {
      0%, 100% { fill: var(--full); }
      3% { fill: var(--empty); }
      18%, 90% { fill: var(--full); }
      96% { fill: var(--empty); }
    }
    .done-msg {
      animation: doneShow 12s ease-in-out infinite;
    }
    @keyframes doneShow {
      0%, 100% { opacity: 1; }
      3%, 17% { opacity: 0; }
      22%, 90% { opacity: 1; }
      96% { opacity: 0; }
    }
  `;

  const body = `
    <text x="48" y="40" font-size="15" font-weight="700" fill="${theme.text}">${esc(cmd)}</text>
    ${barSvg}
    <text class="done-msg" x="48" y="100" font-size="14" font-weight="700" fill="${theme.squares[4]}">${esc(done)}</text>
  `;

  return wrapSvg({ width, height, theme, fontCss, extraCss, body });
}

function buildReadme(config) {
  const pic = (name, alt, width) => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
  <img src="profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${width}" />
</picture>`;

  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, idx) =>
      `<a href="${esc(p.url)}">${pic(`project-${i + idx + 1}`, `${p.name} repository`, '49%')}</a>`
    ).join('\n');
    projectRows.push(`<p align="center">\n${pair}\n</p>`);
  }

  const linkRow = `<p align="center">\n${links.map(l =>
    `<a href="${esc(l.url)}">${pic(`link-${l.id}`, `${l.label} link`, '23%')}</a>`
  ).join('\n')}\n</p>`;

  return `${pic('header', `${config.name} GitHub profile header`, '100%')}

${pic('about', `About ${config.name} git log`, '100%')}

${pic('stack', 'Tech stack', '100%')}

<p align="center">
${pic('stats', 'GitHub stats', '49%')}
${pic('languages', 'Most used languages', '49%')}
</p>

${pic('streak', 'Contribution streak', '100%')}

${pic('projects-header', 'Featured projects', '100%')}

${projectRows.join('\n\n')}

${linkRow}

${pic('footer', 'git push origin main', '100%')}
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(path.join(ROOT, 'profile', 'config.json'), 'utf8'));
  let data;
  try {
    const raw = await fs.readFile(path.join(ROOT, 'profile', 'data', 'github.json'), 'utf8');
    data = { ...JSON.parse(raw), isSample: false };
    console.log('Loaded real GitHub data from profile/data/github.json');
  } catch {
    data = buildSampleData(config);
    console.log('No profile/data/github.json found. Using clearly labeled Sample data.');
  }

  const [fonts, avatarGrid] = await Promise.all([loadFonts(), readAvatarGrid()]);
  const cardsDir = path.join(ROOT, 'profile', 'cards');
  await fs.mkdir(cardsDir, { recursive: true });

  const writeCard = async (name, svg) => {
    await fs.writeFile(path.join(cardsDir, `${name}.svg`), svg, 'utf8');
  };

  for (const mode of ['light', 'dark']) {
    const theme = THEMES[mode];
    const isDark = mode === 'dark';

    await writeCard(`header-${mode}`, await renderHeader(config, avatarGrid, theme, fonts, isDark));
    await writeCard(`about-${mode}`, await renderAbout(config, theme, fonts));
    await writeCard(`stack-${mode}`, await renderStack(config, theme, fonts));
    await writeCard(`stats-${mode}`, await renderStats(data, theme, fonts));
    await writeCard(`languages-${mode}`, await renderLanguages(data, theme, fonts));
    await writeCard(`streak-${mode}`, await renderStreak(data, theme, fonts));
    await writeCard(`projects-header-${mode}`, await renderProjectsHeader(theme, fonts));

    const projects = (config.projects || []).slice(0, 4);
    for (let i = 0; i < projects.length; i++) {
      await writeCard(`project-${i + 1}-${mode}`, await renderProjectCard(projects[i], i, theme, fonts));
    }

    const links = (config.links || []).slice(0, 4);
    for (let i = 0; i < links.length; i++) {
      await writeCard(`link-${links[i].id}-${mode}`, await renderLinkCard(links[i], i, theme, fonts));
    }

    await writeCard(`footer-${mode}`, await renderFooter(theme, fonts));
  }

  await fs.writeFile(path.join(ROOT, 'README.md'), buildReadme(config), 'utf8');
  console.log('Rendered all light and dark SVG cards to profile/cards/ and wrote README.md.');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
