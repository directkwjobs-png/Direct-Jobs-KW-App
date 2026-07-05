/**
 * sync-design-system.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Figma → Expo Design Token & Asset Pipeline
 *
 * Reads FIGMA_ACCESS_TOKEN and FIGMA_FILE_KEY from .env (root),
 * then does two passes against the Figma REST API:
 *
 *   Pass 1 → Extract design tokens (colors, gradients, typography,
 *             shadows, border radii) → writes src/theme/designTokens.ts
 *
 *   Pass 2 → Discover icon components → download SVGs via Image API
 *             → write to src/assets/icons/<name>.svg
 *             → write src/assets/icons/index.ts barrel
 *
 * Usage:
 *   node scripts/sync-design-system.js           # full sync
 *   node scripts/sync-design-system.js --tokens  # tokens only
 *   node scripts/sync-design-system.js --icons   # icons only
 *   node scripts/sync-design-system.js --dry-run # print, don't write
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */

'use strict';

const fs   = require('fs');
const path = require('path');

// ─── 0. Load .env / .env.local (no dotenv dep — read manually) ───────────────

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return false;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
  return true;
}

function loadEnv() {
  const ROOT_DIR = path.resolve(__dirname, '..');
  // Priority: .env.local overrides .env
  const loaded = [
    path.join(ROOT_DIR, '.env.local'),
    path.join(ROOT_DIR, '.env'),
  ].map(loadEnvFile);

  if (!loaded.some(Boolean)) {
    throw new Error(`[sync-design-system] No .env or .env.local found in ${ROOT_DIR}`);
  }
}

loadEnv();

const FIGMA_TOKEN    = process.env.FIGMA_ACCESS_TOKEN;
const FIGMA_FILE_KEY = process.env.FIGMA_FILE_KEY;

if (!FIGMA_TOKEN || !FIGMA_FILE_KEY) {
  console.error('[sync-design-system] ERROR: FIGMA_ACCESS_TOKEN and FIGMA_FILE_KEY must be set in .env');
  process.exit(1);
}

// ─── 1. CLI flags ────────────────────────────────────────────────────────────

const args      = process.argv.slice(2);
const DRY_RUN   = args.includes('--dry-run');
const OFFLINE   = args.includes('--offline');   // skip API, use cache only
const DO_TOKENS = !args.includes('--icons')  || args.includes('--tokens');
const DO_ICONS  = !args.includes('--tokens') || args.includes('--icons');

// ─── 2. Output paths ─────────────────────────────────────────────────────────

const ROOT          = path.resolve(__dirname, '..');
const THEME_DIR     = path.join(ROOT, 'src', 'theme');
const TOKENS_FILE   = path.join(THEME_DIR, 'designTokens.ts');
const ICONS_DIR     = path.join(ROOT, 'src', 'assets', 'icons');
const ICONS_INDEX   = path.join(ICONS_DIR, 'index.ts');

// ─── 3. Figma API helpers ─────────────────────────────────────────────────────

const FIGMA_BASE = 'https://api.figma.com';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function figmaGet(endpoint, maxRetries = 3) {
  const url = `${FIGMA_BASE}${endpoint}`;
  let attempts = 0;
  let delay = 5000; // Start with 5s

  while (attempts < maxRetries) {
    attempts++;
    try {
      const response = await fetch(url, {
        headers: { 'X-Figma-Token': FIGMA_TOKEN },
      });

      if (response.ok) {
        return response.json();
      }

      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        let parsed = retryAfter ? parseInt(retryAfter, 10) : NaN;
        let waitMs = delay;
        if (!isNaN(parsed)) {
          waitMs = parsed > 10000 ? parsed : parsed * 1000;
        }
        // Cap retry delay to 20 seconds max
        waitMs = Math.min(waitMs, 20000);
        console.warn(`  ⚠️  Rate limited (429) — attempt ${attempts}/${maxRetries}. Waiting ${waitMs / 1000}s…`);
        await sleep(waitMs);
        delay = Math.min(delay * 2, 20000);
        continue;
      }

      const body = await response.text();
      throw new Error(`Figma API ${response.status}: ${body}`);
    } catch (err) {
      if (attempts >= maxRetries) throw err;
      console.warn(`  ⚠️  Network error (attempt ${attempts}/${maxRetries}): ${err.message}. Retrying in ${delay / 1000}s…`);
      await sleep(delay);
      delay = Math.min(delay * 2, 20000);
    }
  }
  throw new Error(`Figma API unavailable. All ${maxRetries} attempts failed.`);
}


// ─── 4. Colour / Paint helpers ───────────────────────────────────────────────

function rgbaToHex({ r, g, b, a = 1 }) {
  const toHex = (n) => Math.round(n * 255).toString(16).padStart(2, '0');
  const hex   = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  // Only append alpha channel if it's not fully opaque
  if (Math.round(a * 255) < 255) {
    return `${hex}${toHex(a)}`;
  }
  return hex;
}

function rgbaToString({ r, g, b, a = 1 }) {
  if (a < 1) {
    return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${parseFloat(a.toFixed(3))})`;
  }
  return rgbaToHex({ r, g, b, a });
}

function parseSolidFill(fill) {
  if (fill.type !== 'SOLID') return null;
  const c = fill.color;
  const a = fill.opacity !== undefined ? fill.opacity : (c.a ?? 1);
  return rgbaToString({ r: c.r, g: c.g, b: c.b, a });
}

function parseGradientFill(fill) {
  if (!fill.type.startsWith('GRADIENT_')) return null;
  const stops = (fill.gradientStops || []).map((s) => ({
    position: parseFloat(s.position.toFixed(3)),
    color: rgbaToString(s.color),
  }));
  return {
    type: fill.type,
    stops,
    colors: stops.map((s) => s.color),
  };
}

// ─── 5. Node tree walker ──────────────────────────────────────────────────────

/**
 * Walk the Figma document tree depth-first, calling visitor for every node.
 */
function walkTree(node, visitor, depth = 0) {
  visitor(node, depth);
  if (node.children) {
    for (const child of node.children) {
      walkTree(child, visitor, depth + 1);
    }
  }
}

// ─── 6. Token extraction ──────────────────────────────────────────────────────

function extractTokens(figmaData) {
  const paintStyles = figmaData.styles || {};

  // --- Build a map from styleId → style metadata
  const styleMap = {};
  for (const [id, meta] of Object.entries(paintStyles)) {
    styleMap[id] = meta; // { key, name, styleType, description }
  }

  // Accumulation buckets
  const colors      = {};   // name → hex/rgba string
  const gradients   = {};   // name → { type, colors, stops }
  const typography  = {};   // name → { fontFamily, fontSize, ... }
  const shadows     = {};   // name → { shadowColor, offset, opacity, radius, elevation }
  const radii       = {};   // name → number

  // We'll also collect from inline node fills/styles as a fallback
  const seenColorNames = new Set();

  function sanitizeKey(name) {
    return name
      .replace(/\//g, '_')
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .replace(/^(\d)/, '_$1'); // can't start with digit
  }

  // Helper: pick best color name from figma style name
  function makeColorKey(rawName) {
    const key = sanitizeKey(rawName || '');
    if (!key || key.replace(/_/g, '').length === 0) return null; // skip empty keys
    let finalKey = key;
    let counter = 2;
    while (seenColorNames.has(finalKey)) {
      finalKey = `${key}_${counter++}`;
    }
    seenColorNames.add(finalKey);
    return finalKey;
  }

  // Walk every node and collect tokens
  walkTree(figmaData.document, (node) => {
    // ── Colors & Gradients from fills ──
    if (node.fills && Array.isArray(node.fills)) {
      for (const fill of node.fills) {
        if (fill.visible === false) continue;

        // Try to get the style name for this fill
        let styleName = null;
        if (node.styles && node.styles.fill) {
          const styleId = node.styles.fill;
          const meta = styleMap[styleId];
          if (meta) styleName = meta.name;
        }

        if (fill.type === 'SOLID') {
          const hex = parseSolidFill(fill);
          if (hex && styleName) {
            const key = makeColorKey(styleName);
            if (key) colors[key] = hex;
          }
        } else if (fill.type.startsWith('GRADIENT_')) {
          const grad = parseGradientFill(fill);
          if (grad && styleName) {
            const key = sanitizeKey(styleName);
            if (key && key.replace(/_/g, '').length > 0) gradients[key] = grad;
          }
        }
      }
    }

    // ── Typography from text style nodes ──
    if (node.type === 'TEXT' && node.style) {
      let styleName = null;
      if (node.styles && node.styles.text) {
        const meta = styleMap[node.styles.text];
        if (meta) styleName = meta.name;
      }
      // Also use the node name if no style ref
      if (!styleName) styleName = node.name;

      if (styleName) {
        const s = node.style;
        const key = sanitizeKey(styleName);
        if (!key || key.replace(/_/g, '').length === 0) return; // skip empty keys
        if (!typography[key]) {
          const entry = {
            fontFamily: s.fontFamily || 'Inter',
            fontSize:   s.fontSize   || 14,
            fontWeight: String(s.fontWeight || '400'),
            lineHeight: s.lineHeightPx ? parseFloat(s.lineHeightPx.toFixed(2)) : undefined,
            letterSpacing: s.letterSpacing ? parseFloat(s.letterSpacing.toFixed(3)) : undefined,
            textTransform: s.textCase === 'UPPER' ? 'uppercase' : s.textCase === 'LOWER' ? 'lowercase' : undefined,
          };
          // Remove undefined keys
          Object.keys(entry).forEach((k) => entry[k] === undefined && delete entry[k]);
          typography[key] = entry;
        }
      }
    }

    // ── Shadows from effects ──
    if (node.effects && Array.isArray(node.effects)) {
      let styleName = null;
      if (node.styles && node.styles.effect) {
        const meta = styleMap[node.styles.effect];
        if (meta) styleName = meta.name;
      }
      if (!styleName) styleName = node.name;

      for (const effect of node.effects) {
        if (effect.visible === false) continue;
        if (effect.type === 'DROP_SHADOW' || effect.type === 'INNER_SHADOW') {
          const rawKey = `${styleName}_${effect.type === 'INNER_SHADOW' ? 'inner' : 'drop'}`;
          const key = sanitizeKey(rawKey);
          if (!key || key.replace(/_/g, '').length === 0) continue;
          if (!shadows[key]) {
            shadows[key] = {
              shadowColor: rgbaToHex(effect.color || { r: 0, g: 0, b: 0 }),
              shadowOffset: {
                width:  parseFloat((effect.offset?.x || 0).toFixed(1)),
                height: parseFloat((effect.offset?.y || 0).toFixed(1)),
              },
              shadowOpacity: parseFloat((effect.color?.a ?? 0.15).toFixed(3)),
              shadowRadius:  parseFloat((effect.radius || 0).toFixed(1)),
              elevation: Math.round((effect.radius || 0) / 2) + 2,
            };
          }
        }
      }
    }

    // ── Border radii from shape nodes ──
    if (
      (node.type === 'FRAME' || node.type === 'RECTANGLE' || node.type === 'COMPONENT' || node.type === 'INSTANCE') &&
      node.cornerRadius !== undefined &&
      node.cornerRadius > 0
    ) {
      const key = sanitizeKey(node.name || '');
      if (key && key.replace(/_/g, '').length > 0 && !radii[key]) {
        radii[key] = parseFloat(node.cornerRadius.toFixed(1));
      }
    }
  });

  // ── Fallback: also extract from the global style map paint data ──
  // (Figma REST API v1 doesn't include paint data in the styles map directly;
  //  the above node walk already handles this by correlating styleId on nodes)

  return { colors, gradients, typography, shadows, radii };
}

// ─── 7. Icon component discovery ─────────────────────────────────────────────

const ICON_HINTS = /icon|ic[_/]|glyph|symbol|arrow|chevron|check|close|menu|search|bell|star|heart|plus|minus|edit|delete|share|upload|download|home|user|lock|mail|phone|camera|image|file|folder|settings|filter|sort|list|grid|map|pin|tag|badge|alert|info|success|warning|error/i;

function findIconComponents(figmaData) {
  const icons = []; // { id, name }

  // First check the top-level components map
  const components = figmaData.components || {};
  for (const [id, meta] of Object.entries(components)) {
    if (ICON_HINTS.test(meta.name)) {
      icons.push({ id, name: meta.name });
    }
  }

  // Also walk the tree looking for COMPONENT nodes inside frames named "Icons"
  walkTree(figmaData.document, (node) => {
    if (node.type === 'COMPONENT') {
      // Check if the component name itself matches
      if (ICON_HINTS.test(node.name)) {
        if (!icons.find((i) => i.id === node.id)) {
          icons.push({ id: node.id, name: node.name });
        }
      }
    }
    // Check if this is a frame/group named "Icons", "Icons/" etc.
    if (
      (node.type === 'FRAME' || node.type === 'GROUP' || node.type === 'SECTION') &&
      /^icons?$/i.test(node.name.trim()) &&
      node.children
    ) {
      for (const child of node.children) {
        if (child.type === 'COMPONENT' || child.type === 'INSTANCE') {
          if (!icons.find((i) => i.id === child.id)) {
            icons.push({ id: child.id, name: child.name });
          }
        }
      }
    }
  });

  return icons;
}

// ─── 8. SVG download helpers ──────────────────────────────────────────────────

async function downloadSvg(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download SVG: ${res.status}`);
  return res.text();
}

function sanitizeFilename(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function downloadIcons(iconList) {
  if (iconList.length === 0) {
    console.log('  No icon components found matching heuristics.');
    return [];
  }

  console.log(`  Found ${iconList.length} icon component(s). Requesting SVG URLs…`);

  // Batch into chunks of 50 (Figma API limit)
  const BATCH = 50;
  const results = []; // { filename, svgContent }

  for (let i = 0; i < iconList.length; i += BATCH) {
    const batch   = iconList.slice(i, i + BATCH);
    const ids     = batch.map((ic) => ic.id).join(',');
    const imgData = await figmaGet(`/v1/images/${FIGMA_FILE_KEY}?ids=${encodeURIComponent(ids)}&format=svg&scale=1`);

    if (imgData.err) {
      console.warn(`  Figma image API warning: ${imgData.err}`);
    }

    const urlMap = imgData.images || {};

    for (const icon of batch) {
      const svgUrl = urlMap[icon.id];
      if (!svgUrl) {
        console.warn(`    ⚠ No SVG URL for "${icon.name}" (${icon.id})`);
        continue;
      }
      const filename = sanitizeFilename(icon.name) + '.svg';
      // Skip if we already downloaded an icon with this filename (dedup repeated instances)
      if (results.find((r) => r.filename === filename)) {
        console.log(`    ~ Skipped duplicate: ${filename}`);
        continue;
      }
      try {
        const content  = await downloadSvg(svgUrl);
        results.push({ filename, name: icon.name, content });
        console.log(`    ✓ ${filename}`);
      } catch (err) {
        console.warn(`    ✗ Failed to download "${icon.name}": ${err.message}`);
      }
    }
  }

  return results;
}

// ─── 9. Code generation ───────────────────────────────────────────────────────

function generateDesignTokensFile(tokens, timestamp) {
  const { colors, gradients, typography, shadows, radii } = tokens;

  const colorEntries = Object.entries(colors)
    .map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`)
    .join('\n') || '  // No named solid colors found in Figma file';

  const gradientEntries = Object.entries(gradients)
    .map(([k, v]) => `  ${k}: ${JSON.stringify(v.colors)},  // ${v.type}`)
    .join('\n') || '  // No gradients found in Figma file';

  const typographyEntries = Object.entries(typography)
    .map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`)
    .join('\n') || '  // No named text styles found in Figma file';

  const shadowEntries = Object.entries(shadows)
    .map(([k, v]) => {
      return (
        `  ${k}: {\n` +
        `    shadowColor: ${JSON.stringify(v.shadowColor)},\n` +
        `    shadowOffset: { width: ${v.shadowOffset.width}, height: ${v.shadowOffset.height} },\n` +
        `    shadowOpacity: ${v.shadowOpacity},\n` +
        `    shadowRadius: ${v.shadowRadius},\n` +
        `    elevation: ${v.elevation},\n` +
        `  },`
      );
    })
    .join('\n') || '  // No named shadow effects found in Figma file';

  // Radii: deduplicate by value, keep only unique meaningful ones
  const uniqueRadii = {};
  for (const [k, v] of Object.entries(radii)) {
    // Use the value as a secondary dedup key to avoid 50 "card" variants
    const existing = Object.values(uniqueRadii);
    if (!existing.includes(v)) {
      uniqueRadii[k] = v;
    } else {
      // Still include if the name is semantic (button, card, pill, etc.)
      if (/button|card|pill|modal|sheet|chip|badge|avatar|input/i.test(k)) {
        uniqueRadii[k] = v;
      }
    }
  }
  // Always include sensible fallbacks
  const radiiWithFallbacks = {
    none: 0,
    xs: 4,
    sm: 8,
    md: 12,
    lg: 18,
    xl: 24,
    pill: 999,
    ...uniqueRadii,
  };

  const radiiEntries = Object.entries(radiiWithFallbacks)
    .map(([k, v]) => `  ${k}: ${v},`)
    .join('\n');

  // Determine color key type
  const colorKeys    = Object.keys(colors).length > 0
    ? Object.keys(colors).map((k) => `'${k}'`).join(' | ')
    : 'string';
  const gradientKeys = Object.keys(gradients).length > 0
    ? Object.keys(gradients).map((k) => `'${k}'`).join(' | ')
    : 'string';
  const typographyKeys = Object.keys(typography).length > 0
    ? Object.keys(typography).map((k) => `'${k}'`).join(' | ')
    : 'string';
  const shadowKeys   = Object.keys(shadows).length > 0
    ? Object.keys(shadows).map((k) => `'${k}'`).join(' | ')
    : 'string';
  const radiiKeys    = Object.keys(radiiWithFallbacks)
    .map((k) => `'${k}'`).join(' | ');

  return `/**
 * designTokens.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * ⚠️  AUTO-GENERATED — DO NOT EDIT MANUALLY
 *
 * Source  : Figma file ${FIGMA_FILE_KEY}
 * Synced  : ${timestamp}
 * Script  : node scripts/sync-design-system.js
 *
 * Re-sync : npm run sync:figma
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ── Solid Colors ─────────────────────────────────────────────────────────────
export const Colors = {
${colorEntries}
} as const;

export type ColorKey = ${colorKeys};

// ── Gradient Definitions (stop color arrays) ──────────────────────────────────
// Use with expo-linear-gradient: <LinearGradient colors={Gradients.premium} />
export const Gradients = {
${gradientEntries}
} as const;

export type GradientKey = ${gradientKeys};

// ── Typography Scale ──────────────────────────────────────────────────────────
export const Typography = {
${typographyEntries}
} as const;

export type TypographyStyle = (typeof Typography)[keyof typeof Typography];
export type TypographyKey = ${typographyKeys};

// ── Shadow Presets ────────────────────────────────────────────────────────────
// Spread directly into StyleSheet: { ...Shadows.card }
export const Shadows = {
${shadowEntries}
} as const;

export type ShadowKey = ${shadowKeys};

// ── Border Radii ──────────────────────────────────────────────────────────────
export const Radii = {
${radiiEntries}
} as const;

export type RadiusKey = ${radiiKeys};

// ── Convenience Palette (brand values inferred/overridden) ────────────────────
// These are always available regardless of Figma sync results
export const Brand = {
  primary:     (Colors as Record<string, string>)['primary']     ?? '#f57c00',
  primaryDark: (Colors as Record<string, string>)['primaryDark'] ?? '#e65100',
  accent:      (Colors as Record<string, string>)['accent']      ?? '#ff9800',
  surface:     (Colors as Record<string, string>)['surface']     ?? '#1a1a2e',
  background:  (Colors as Record<string, string>)['background']  ?? '#0d0d1a',
  card:        (Colors as Record<string, string>)['card']        ?? '#16213e',
  text:        (Colors as Record<string, string>)['text']        ?? '#ffffff',
  textMuted:   (Colors as Record<string, string>)['textMuted']   ?? 'rgba(255,255,255,0.55)',
  border:      (Colors as Record<string, string>)['border']      ?? 'rgba(255,255,255,0.08)',
  success:     (Colors as Record<string, string>)['success']     ?? '#4caf50',
  error:       (Colors as Record<string, string>)['error']       ?? '#ef5350',
  warning:     (Colors as Record<string, string>)['warning']     ?? '#ff9800',
} as const;
`;
}

function generateIconsIndex(iconFiles) {
  const imports = iconFiles
    .map(({ filename }) => {
      const name = filename.replace('.svg', '');
      const camel = name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      return `// ${camel}: require('./${filename}')`;
    })
    .join('\n');

  const mapEntries = iconFiles
    .map(({ filename, name }) => {
      const key = sanitizeFilename(name);
      return `  '${key}': require('./${filename}'),`;
    })
    .join('\n');

  const namesList = iconFiles
    .map(({ name }) => `  | '${sanitizeFilename(name)}'`)
    .join('\n');

  return `/**
 * src/assets/icons/index.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * ⚠️  AUTO-GENERATED — DO NOT EDIT MANUALLY
 * Script: node scripts/sync-design-system.js --icons
 * ─────────────────────────────────────────────────────────────────────────────
 */

// Icon name type — all available Figma-sourced SVG icons
export type IconName =
${namesList || "  | string"};

// Require map — used by SvgIcon component
export const iconRequireMap: Record<string, unknown> = {
${mapEntries || '  // No icons synced yet'}
};

export default iconRequireMap;
`;
}

// ─── 10. File writing ─────────────────────────────────────────────────────────

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`  Created directory: ${dirPath}`);
  }
}

function writeFile(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf8');
  const kb = (Buffer.byteLength(content, 'utf8') / 1024).toFixed(1);
  console.log(`  ✓ Written: ${path.relative(ROOT, filePath)} (${kb} KB)`);
}

// ─── 11. Main orchestrator ────────────────────────────────────────────────────

async function main() {
  console.log('\n╔═══════════════════════════════════════════════════════╗');
  console.log('║     Figma → Expo Design Token & Asset Sync            ║');
  console.log('╚═══════════════════════════════════════════════════════╝\n');
  console.log(`  File Key : ${FIGMA_FILE_KEY}`);
  console.log(`  Token    : ${FIGMA_TOKEN.slice(0, 10)}…`);
  console.log(`  Dry Run  : ${DRY_RUN}`);
  console.log(`  Offline  : ${OFFLINE}`);
  console.log(`  Tokens   : ${DO_TOKENS}`);
  console.log(`  Icons    : ${DO_ICONS}`);
  console.log('');

  const CACHE_FILE = path.join(ROOT, '.figma-cache.json');
  let figmaData;

  if (OFFLINE) {
    // ── Offline mode: load from cache, never hit the API ─────────────────────
    console.log('▶ Offline mode — loading Figma document from cache…');
    if (!fs.existsSync(CACHE_FILE)) {
      console.error(`  ❌ No cache found at ${CACHE_FILE}.`);
      console.error('     Run without --offline once to populate the cache.');
      process.exit(1);
    }
    figmaData = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    console.log(`  ✓ Loaded from cache: ${path.relative(ROOT, CACHE_FILE)}`);
  } else {
    // ── Live fetch from Figma API ─────────────────────────────────────────────
    console.log('▶ Fetching Figma document…');
    console.log(`  → GET https://api.figma.com/v1/files/${FIGMA_FILE_KEY}`);
    try {
      figmaData = await figmaGet(`/v1/files/${FIGMA_FILE_KEY}`);
      if (!DRY_RUN) {
        fs.writeFileSync(CACHE_FILE, JSON.stringify(figmaData, null, 2), 'utf8');
        console.log(`  ✓ Response cached locally: ${path.relative(ROOT, CACHE_FILE)}`);
      }
    } catch (err) {
      console.warn(`\n  ⚠️  Figma API call failed: ${err.message}`);
      if (fs.existsSync(CACHE_FILE)) {
        console.log(`  ▶ Falling back to local cache: ${path.relative(ROOT, CACHE_FILE)}…`);
        figmaData = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      } else {
        console.error(`\n  ❌ No local cache found. Cannot proceed.`);
        console.error('     Tip: Run with a fresh Figma token when not rate-limited.');
        throw err;
      }
    }
  }

  console.log(`  Document name: "${figmaData.name}"`);
  console.log(`  Last modified: ${figmaData.lastModified}`);

  const timestamp = new Date().toISOString();

  // ── Pass 1: Design Tokens ─────────────────────────────────────────────────
  if (DO_TOKENS) {
    console.log('\n▶ Extracting design tokens…');
    const tokens = extractTokens(figmaData);

    console.log(`  Colors     : ${Object.keys(tokens.colors).length} found`);
    console.log(`  Gradients  : ${Object.keys(tokens.gradients).length} found`);
    console.log(`  Typography : ${Object.keys(tokens.typography).length} found`);
    console.log(`  Shadows    : ${Object.keys(tokens.shadows).length} found`);
    console.log(`  Radii      : ${Object.keys(tokens.radii).length} found`);

    if (DRY_RUN) {
      console.log('\n  [DRY RUN] Parsed tokens:');
      console.log(JSON.stringify(tokens, null, 2));
    } else {
      console.log('\n▶ Writing designTokens.ts…');
      const tsContent = generateDesignTokensFile(tokens, timestamp);
      writeFile(TOKENS_FILE, tsContent);
    }
  }

  // ── Pass 2: SVG Icons ─────────────────────────────────────────────────────
  if (DO_ICONS) {
    console.log('\n▶ Discovering icon components…');
    const iconList = findIconComponents(figmaData);
    console.log(`  Found ${iconList.length} candidate(s) matching icon heuristics`);

    if (iconList.length > 0 && DRY_RUN) {
      console.log('\n  [DRY RUN] Icon candidates:');
      iconList.forEach((ic) => console.log(`    ${ic.id}  "${ic.name}"`));
    }

    if (iconList.length > 0 && !DRY_RUN) {
      console.log('\n▶ Downloading SVGs…');
      const downloaded = await downloadIcons(iconList);

      console.log('\n▶ Writing SVG files and index…');
      ensureDir(ICONS_DIR);

      // Write .gitkeep so empty dir is tracked
      const gitkeepPath = path.join(ICONS_DIR, '.gitkeep');
      if (!fs.existsSync(gitkeepPath)) {
        fs.writeFileSync(gitkeepPath, '', 'utf8');
      }

      for (const { filename, content } of downloaded) {
        writeFile(path.join(ICONS_DIR, filename), content);
      }

      writeFile(ICONS_INDEX, generateIconsIndex(downloaded));
    } else if (iconList.length === 0 && !DRY_RUN) {
      // Write empty index so barrel import doesn't break
      ensureDir(ICONS_DIR);
      const gitkeepPath = path.join(ICONS_DIR, '.gitkeep');
      if (!fs.existsSync(gitkeepPath)) {
        fs.writeFileSync(gitkeepPath, '', 'utf8');
      }
      writeFile(ICONS_INDEX, generateIconsIndex([]));
    }
  }

  console.log('\n✅ Sync complete.\n');
}

main().catch((err) => {
  console.error('\n❌ Sync failed:', err.message);
  if (process.env.DEBUG) console.error(err.stack);
  process.exit(1);
});
