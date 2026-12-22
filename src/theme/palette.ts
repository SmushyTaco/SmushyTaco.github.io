// RGB is the editable source. All display colors are derived independently in OKLCH.
import type { Project } from "../projects";

type RGB = [number, number, number];

export const defaultColor = "#B59CFF";
export const hexPattern = /^#[\da-f]{6}$/i;

export function channels(hex: string): RGB {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
}

export function hexColor(rgb: number[]) {
  return "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function linear(value: number) {
  const n = value / 255;
  return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex);
  return .2126 * linear(r) + .7152 * linear(g) + .0722 * linear(b);
}

export function contrast(a: string, b: string) {
  const x = luminance(a) + .05, y = luminance(b) + .05;
  return Math.max(x, y) / Math.min(x, y);
}

function oklch(hex: string) {
  const [red, green, blue] = channels(hex);
  const r = linear(red), g = linear(green), b = linear(blue);
  const l = Math.cbrt(.4122214708*r + .5363325363*g + .0514459929*b);
  const m = Math.cbrt(.2119034982*r + .6806995451*g + .1073969566*b);
  const s = Math.cbrt(.0883024619*r + .2817188376*g + .6299787005*b);
  const a = 1.9779984951*l - 2.428592205*m + .4505937099*s;
  const y = .0259040371*l + .7827717662*m - .808675766*s;
  return {
    lightness: .2104542553*l + .793617785*m - .0040720468*s,
    chroma: Math.hypot(a, y),
    hue: Math.atan2(y, a),
  };
}

// Reduce chroma at fixed hue and lightness until the color fits the sRGB gamut.
function tone(lightness: number, chroma: number, hue: number) {
  const x = Math.cos(hue), y = Math.sin(hue);
  let low = 0, high = chroma;
  for (let i = 0; ; i++) {
    const c = i === 0 ? high : i === 14 ? low : (low + high) / 2;
    const a = x*c, b = y*c;
    const l = (lightness + .3963377774*a + .2158037573*b) ** 3;
    const m = (lightness - .1055613458*a - .0638541728*b) ** 3;
    const s = (lightness - .0894841775*a - 1.291485548*b) ** 3;
    const rgb = [
      4.0767416621*l - 3.3077115913*m + .2309699292*s,
      -1.2684380046*l + 2.6097574011*m - .3413193965*s,
      -.0041960863*l - .7034186147*m + 1.707614701*s,
    ];
    const fits = rgb.every((v) => v >= -1e-7 && v <= 1 + 1e-7);
    if ((fits && i === 0) || i === 14) {
      return hexColor(rgb.map((v) => Math.round(255 *
        (v <= .0031308 ? 12.92*v : 1.055*v ** (1/2.4) - .055))));
    }
    if (fits) low = c;
    else high = c;
  }
}

// Interpolate the editable channels directly. A hue arc can reverse an RGB
// slider even when its endpoints are identical. Each frame still uses palette().
export function interpolateAccent(from: string, to: string, t: number) {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const end = channels(to);
  return hexColor(channels(from).map((start, i) => Math.round(start + (end[i]! - start) * t)));
}

// Original sRGB colors. The same pairs supply static CSS, custom colors and
// the dark landscape in the social preview. Order matches CSS light-dark().
const artwork = {
  silicon: "#55D7FF",
  raster: "#FCD364", layers: "#5DE9C8", event: "#A783FC", db: "#61B5FF",
  cube: "#FDB362", gear: "#F77D95", terminal: "#70DB94", file: "#C986F3",
} satisfies Record<Project["icon"], string>;

const pairs = {
  bg: ["#F9F9FF", "#0C0C17"],
  panel: ["#FFFFFF", "#141421"],
  ink: ["#16162F", "#F7F6FF"],
  muted: ["#4D5069", "#B6B6CE"],
  accent: ["#6242BF", defaultColor],
  cta: ["#583AB6", "#C2AAFF"],
  btn: ["#FFFFFF", "#19122C"],
  sky1: ["#EEF1FF", "#101023"],
  sky2: ["#BCB9F2", "#554680"],
  sky3: ["#FFE1CE", "#EC92A8"],
  ridge1: ["#CE9DB9", "#AE678C"],
  ridge2: ["#9D86BE", "#694578"],
  ridge3: ["#7A75AD", "#423065"],
  water: ["#F4C1B0", "#DC8698"],
  pine: ["#585B94", "#2A214A"],
  front: ["#312F5A", "#0C0C17"],
  forest: ["#444775", "#1A1632"],
  code: ["#EFF1F5", "#1E1E2E"],
  codeText: ["#4C4F69", "#CDD6F4"],
  codeBorder: ["#D5D8E3", "#38384F"],
  codeHeader: ["#E6E9EF", "#181825"],
  codeDivider: ["#D5D8E3", "#33334A"],
  codeBadge: ["#DED9F5", "#332C49"],
  codeLabel: ["#6232AC", "#CBA6F7"],
  codeHover: ["#D8DCE7", "#303045"],
  gutter: ["#D2D5E0", "#39394E"],
  lineNumber: ["#686C82", "#9399B2"],
  syntaxBlue: ["#1853CD", "#89B4FA"],
  syntaxPurple: ["#7430CD", "#CBA6F7"],
  syntaxCyan: ["#0A686F", "#94E2D5"],
  syntaxGreen: ["#286D1A", "#A6E3A1"],
  syntaxYellow: ["#885106", "#F9E2AF"],
  syntaxOrange: ["#A83606", "#FAB387"],
} as const;

const fixed = {
  ...artwork,
  art: "#11121E", mark: "#AB96FF", shadow: "#080422",
  searchShadow: "#07051E", backdrop: "#060514",
  glow: "#FFB290", skyGlow: "#FF9592", glowEdge: "#F596AD",
  sun: "#FFF6DC", sunBase: "#FFB486", clouds: "#FFE0C6",
  summit: "#FFD4C0", reflection: "#FFE2B1",
};

type Key = keyof typeof pairs | keyof typeof fixed;
type Palette = Record<Key, string>;
const keys = Object.keys(pairs) as (keyof typeof pairs)[];
const reference = oklch(defaultColor);

function original(light: boolean): Palette {
  const result = { ...fixed } as Palette;
  for (const key of keys) result[key] = pairs[key][light ? 0 : 1];
  return result;
}

const day = original(true);
const night = original(false);
const roles = Object.keys(day) as Key[];
const sources = new Map([...Object.values(day), ...Object.values(night)].map(
  (hex) => [hex, oklch(hex)],
));

export function palette(hex: string, light: boolean): Palette {
  if (!hexPattern.test(hex)) throw new Error("Expected a six-digit hex color");
  const selected = oklch(hex);
  const rotation = selected.hue - reference.hue;
  // Chroma tends to zero as hue becomes undefined. Limit boosts on vivid
  // inputs so delicate surfaces retain their original relationship to the art.
  const ratio = selected.chroma / reference.chroma;
  const scale = ratio <= 1 ? ratio : 1 + .25 * Math.tanh((ratio - 1) * 4);
  const shift = .07 * Math.tanh((selected.lightness - reference.lightness) / .07);
  const base = light ? day : night;
  const result = {} as Palette;

  function transform(key: Key, adjust = 0) {
    const source = sources.get(base[key])!;
    const emphasis = key === "accent" || key === "cta" ? shift : 0;
    const l = Math.max(0, Math.min(1, source.lightness + emphasis + adjust));
    return tone(l, source.chroma * scale, source.hue + rotation);
  }
  for (const key of roles) result[key] = transform(key);

  // Check rounded colors on their actual surfaces. Seek the smallest
  // lightness correction so crossing a contrast threshold stays smooth.
  function ensure(key: Key, surfaces: string[], minimum = 4.5) {
    const meets = (value: string) => surfaces.every((s) => contrast(value, s) >= minimum);
    if (meets(result[key])) return;
    let low = 0, high = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (low + high) / 2;
      if (meets(transform(key, light ? -mid : mid))) high = mid;
      else low = mid;
    }
    result[key] = transform(key, light ? -high : high);
  }

  const surfaces = [result.bg, result.panel, result.sky1, result.code];
  ensure("accent", surfaces, 5.9);
  ensure("cta", [result.btn], 6.5);
  ensure("muted", surfaces);
  ensure("ink", surfaces);
  ensure("codeText", [result.code, result.codeHeader, result.codeHover]);
  ensure("codeLabel", [result.codeBadge]);
  ensure("lineNumber", [result.code]);
  for (const key of keys) {
    if (key.startsWith("syntax")) ensure(key, [result.code]);
  }
  return result;
}

export function createStyles(hex: string) {
  const light = palette(hex, true);
  const dark = palette(hex, false);
  return roles.map((key) => {
    const value = light[key] === dark[key]
      ? light[key]
      : `color-mix(in srgb,${light[key]} var(--daylight),${dark[key]})`;
    return `--${key}:${value};`;
  }).join("");
}
