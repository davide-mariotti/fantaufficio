// Builds the app icons from the dm. template: 512 rounded square (rx 112), the app colour,
// one white Lucide glyph (id-card-lanyard, Lucide 1.74.0, ISC), the dm. dot in the corner.
// Maskable and Apple icons are full squares (the launcher rounds them). Needs Chrome. Run: node scripts/make-icons.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = new URL('../public/', import.meta.url);
const BG = '#a21caf';
const GLYPH = '<path d="M13.5 8h-3"/><path d="m15 2-1 2h3a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2h3"/>'
  + '<path d="M16 22a4 4 0 00-8 0"/><path d="m9 2 3 6"/><circle cx="12" cy="15" r="3"/>';

function svg({ round = true, small = false, box = small ? 448 : 300 } = {}) {
  const off = (512 - box) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512"${round ? ' rx="112"' : ''} fill="${BG}"/>`
    + `<g transform="translate(${off} ${off}) scale(${box / 24})" fill="none" stroke="#fff" stroke-width="${small ? 2.6 : 2.3}" stroke-linecap="round" stroke-linejoin="round">${GLYPH}</g>`
    + `${small ? '' : '<circle cx="432" cy="432" r="20" fill="#020402"/>'}</svg>`;
}

function png(source, size, file) {
  const dir = mkdtempSync(join(tmpdir(), 'icon-'));
  const page = join(dir, 'p.html');
  writeFileSync(page, `<body style="margin:0;background:transparent"><img style="width:${size}px;height:${size}px;display:block" src="data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}">`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000',
    `--user-data-dir=${join(dir, 'profile')}`, `--window-size=${size},${size}`, `--screenshot=${join(dir, 's.png')}`, `file:///${page.replace(/\\/g, '/')}`], { stdio: 'ignore' });
  copyFileSync(join(dir, 's.png'), new URL(file, OUT));
  rmSync(dir, { recursive: true, force: true });
}

writeFileSync(new URL('icon.svg', OUT), svg());
writeFileSync(new URL('favicon.svg', OUT), svg({ small: true }));
png(svg(), 192, 'icon-192.png');
png(svg(), 512, 'icon-512.png');
png(svg({ round: false, box: 260 }), 512, 'icon-maskable.png');
png(svg({ round: false }), 180, 'apple-touch-icon.png');
console.log('icons ok');
