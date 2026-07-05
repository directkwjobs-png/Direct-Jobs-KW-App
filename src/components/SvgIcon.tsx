/**
 * SvgIcon.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Dynamic SVG icon loader for the Direct Jobs app.
 *
 * Primary source: SVG files in src/assets/icons/ downloaded from Figma
 *   → uses react-native-svg's <SvgXml> to render inline SVG strings
 *   → icon name resolves to require() entries in src/assets/icons/index.ts
 *
 * Fallback: @expo/vector-icons (Feather) when no Figma SVG matches the name
 *
 * Features:
 *   • Accepts `color` prop — overrides fill AND stroke in SVG markup
 *   • Accepts `size` prop — overrides width/height attributes
 *   • Tree-shakeable: only the icons actually used are bundled
 *   • Type-safe: `name` prop is typed against IconName from the generated index
 *
 * Usage:
 *   <SvgIcon name="briefcase"  size={24} color="#f57c00" />
 *   <SvgIcon name="search"     size={20} color={Colors.textMuted} />
 *   <SvgIcon name="arrow-right" size={16} />
 *
 * After running `npm run sync:figma`, the icon index will be populated
 * with Figma-sourced SVGs and they will render automatically.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useMemo } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Feather } from '@expo/vector-icons';

import { iconRequireMap, type IconName } from '../assets/icons/index';
import { Brand } from '../theme/designTokens';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SvgIconProps {
  /**
   * Icon name — maps to a filename in src/assets/icons/ (without .svg).
   * After sync:figma, this is typed against generated IconName.
   * Before sync, accepts any string and falls back to Feather icons.
   */
  name: IconName | FeatherIconName;

  /** Icon size in dp — applied to width and height. Default: 24 */
  size?: number;

  /**
   * Icon color — replaces all `fill` and `stroke` values in the SVG markup.
   * Default: Brand.primary (#f57c00)
   */
  color?: string;

  /** Additional styles on the SVG container */
  style?: StyleProp<ViewStyle>;

  /** Accessibility label */
  accessibilityLabel?: string;
}

// ─── Feather icon name type (lightweight alias) ───────────────────────────────
// We re-export this from Feather's glyph map to enable the fallback.
type FeatherIconName = keyof typeof Feather.glyphMap;

// ─── SVG color injection ──────────────────────────────────────────────────────

/**
 * Inject a color into raw SVG markup by replacing fill and stroke attributes.
 * This handles the most common patterns in Figma-exported SVGs.
 */
function injectColor(svgString: string, color: string): string {
  // Replace fill="..." (excluding fill="none" and fill="transparent")
  let result = svgString
    .replace(/fill="(?!none|transparent)[^"]*"/gi, `fill="${color}"`)
    .replace(/stroke="(?!none|transparent)[^"]*"/gi, `stroke="${color}"`)
    // Also handle style="fill:..." pattern
    .replace(/fill:\s*(?!none|transparent)[^;"]+/gi, `fill:${color}`)
    .replace(/stroke:\s*(?!none|transparent)[^;"]+/gi, `stroke:${color}`);

  // If no fill attribute found, inject one on the root SVG element
  if (!result.includes('fill=') && !result.includes('fill:')) {
    result = result.replace('<svg', `<svg fill="${color}"`);
  }

  return result;
}

/**
 * Inject size (width/height) into raw SVG markup.
 */
function injectSize(svgString: string, size: number): string {
  return svgString
    .replace(/width="[^"]*"/gi,  `width="${size}"`)
    .replace(/height="[^"]*"/gi, `height="${size}"`);
}

// ─── SVG string loader ────────────────────────────────────────────────────────

/**
 * Attempt to load the raw SVG string from the icon require map.
 * React Native's asset system returns an object for `require()`;
 * the actual string needs to be read differently based on the bundler.
 *
 * For SVGs with react-native-svg-transformer, require() returns the
 * component directly — we handle both paths.
 */
function loadSvgString(iconName: string): string | null {
  const asset = iconRequireMap[iconName];
  if (!asset) return null;

  // If the asset is a plain string (raw SVG content)
  if (typeof asset === 'string') return asset;

  // If it's an object with a `default` export (ESM interop)
  if (typeof asset === 'object' && asset !== null) {
    const asAny = asset as Record<string, unknown>;
    if (typeof asAny.default === 'string') return asAny.default;
    // Some bundlers expose `uri` for binary assets
    if (typeof asAny.uri === 'string') return null; // can't use uri with SvgXml
  }

  return null;
}

// ─── Feather fallback name normalisation ──────────────────────────────────────

/**
 * Try to map a Figma-style icon name to a Feather icon name.
 * Examples: "ic/search" → "search", "icon-arrow-right" → "arrow-right"
 */
function toFeatherName(name: string): FeatherIconName | null {
  const cleaned = name
    .toLowerCase()
    .replace(/^ic[_/]/i, '')
    .replace(/^icon[-_]/i, '')
    .replace(/_/g, '-');

  if (cleaned in Feather.glyphMap) {
    return cleaned as FeatherIconName;
  }
  return null;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function SvgIcon({
  name,
  size              = 24,
  color             = Brand.primary,
  style,
  accessibilityLabel,
}: SvgIconProps) {

  const normalizedName = (name as string)
    .toLowerCase()
    .replace(/^ic[_/]/i, '')
    .replace(/^icon[-_]/i, '')
    .replace(/_/g, '-');

  // ── All hooks must be called unconditionally (Rules of Hooks) ─────────────
  const rawSvg = useMemo(
    () => loadSvgString(name as string) ?? loadSvgString(normalizedName),
    [name, normalizedName],
  );

  const coloredSvg = useMemo(() => {
    if (!rawSvg) return null;
    let svg = injectSize(rawSvg, size);
    svg     = injectColor(svg, color);
    return svg;
  }, [rawSvg, size, color]);

  // ── Render: prefer Figma SVG, fall back to Feather ────────────────────────
  if (coloredSvg) {
    return (
      <SvgXml
        xml={coloredSvg}
        width={size}
        height={size}
        style={style}
        accessibilityLabel={accessibilityLabel ?? String(name)}
        accessibilityRole="image"
      />
    );
  }

  // ── Feather fallback ───────────────────────────────────────────────────────
  const featherName = toFeatherName(name as string) ?? 'help-circle';

  return (
    <Feather
      name={featherName}
      size={size}
      color={color}
      style={style as object}
      accessibilityLabel={accessibilityLabel ?? String(name)}
    />
  );
}
