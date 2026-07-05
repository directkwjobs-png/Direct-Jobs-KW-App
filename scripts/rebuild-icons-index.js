'use strict';
const fs   = require('fs');
const path = require('path');

const dir   = path.resolve(__dirname, '..', 'src', 'assets', 'icons');
const files = fs.readdirSync(dir)
  .filter((f) => f.endsWith('.svg') && f.length > 4) // only .svg, no empty names
  .sort();

const mapEntries = files.map((f) => {
  const key = f.replace(/\.svg$/, '');
  return `  '${key}': require('./${f}'),`;
}).join('\n');

const namesList = files.map((f) => {
  const key = f.replace(/\.svg$/, '');
  return `  | '${key}'`;
}).join('\n');

const content = `/**
 * src/assets/icons/index.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * ⚠️  AUTO-GENERATED — DO NOT EDIT MANUALLY
 * Script: node scripts/rebuild-icons-index.js
 * Icons synced: ${files.length}
 * ─────────────────────────────────────────────────────────────────────────────
 */

// Icon name type — all available Figma-sourced SVG icons
export type IconName =
${namesList};

// Require map — used by SvgIcon component
export const iconRequireMap: Record<string, unknown> = {
${mapEntries}
};

export default iconRequireMap;
`;

fs.writeFileSync(path.join(dir, 'index.ts'), content, 'utf8');
console.log(`Written index.ts with ${files.length} icons`);
files.forEach((f) => console.log(`  ${f}`));
