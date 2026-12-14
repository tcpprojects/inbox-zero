/**
 * Smart dark-mode theming for HTML email documents.
 *
 * Strategy:
 * 1. If the email already ships authored `@media (prefers-color-scheme: dark)`
 *    color rules, activate them directly so native dark designs render as the
 *    sender intended (even when the user overrode their OS theme in the app).
 * 2. Otherwise, remap light backgrounds, dark text, and light borders in both
 *    `<style>` blocks and inline styles / legacy HTML attributes (`bgcolor`,
 *    `<font color>`) onto Inbox Zero's deep dark palette (`#121314` card,
 *    `#e6e7e9` foreground) using HSL + WCAG relative luminance, while keeping
 *    saturated brand buttons/accents, already-dark sections, and images intact.
 */

type Rgba = { r: number; g: number; b: number; a: number };
type SurfaceKind = "remapped-dark" | "preserved";

const DARK_CARD_HEX = "#121314";
const DARK_ELEVATED_HEX = "#1e1f22";
const DARK_NEUTRAL_MID_HEX = "#2e3034";
const DARK_TEXT_PRIMARY_HEX = "#e6e7e9";
const DARK_TEXT_SECONDARY_HEX = "#b0b3ba";
const DARK_TEXT_TERTIARY_HEX = "#c4c7ce";
const DARK_BORDER_HEX = "#2e3034";
const DARK_BORDER_SUBTLE_HEX = "#383a40";

const NAMED_COLORS: Record<string, string> = {
  aliceblue: "#f0f8ff",
  antiquewhite: "#faebd7",
  aqua: "#00ffff",
  azure: "#f0ffff",
  beige: "#f5f5dc",
  bisque: "#ffe4c4",
  black: "#000000",
  blanchedalmond: "#ffebcd",
  blue: "#0000ff",
  brown: "#a52a2a",
  chocolate: "#d2691e",
  cornflowerblue: "#6495ed",
  cornsilk: "#fff8dc",
  crimson: "#dc143c",
  cyan: "#00ffff",
  darkblue: "#00008b",
  darkgray: "#a9a9a9",
  darkgreen: "#006400",
  darkgrey: "#a9a9a9",
  darkred: "#8b0000",
  darkslategray: "#2f4f4f",
  darkslategrey: "#2f4f4f",
  dimgray: "#696969",
  dimgrey: "#696969",
  dodgerblue: "#1e90ff",
  firebrick: "#b22222",
  floralwhite: "#fffaf0",
  forestgreen: "#228b22",
  fuchsia: "#ff00ff",
  gainsboro: "#dcdcdc",
  ghostwhite: "#f8f8ff",
  gray: "#808080",
  green: "#008000",
  grey: "#808080",
  honeydew: "#f0fff0",
  indigo: "#4b0082",
  ivory: "#fffff0",
  lavender: "#e6e6fa",
  lemonchiffon: "#fffacd",
  lightblue: "#add8e6",
  lightcyan: "#e0ffff",
  lightgray: "#d3d3d3",
  lightgreen: "#90ee90",
  lightgrey: "#d3d3d3",
  lightpink: "#ffb6c1",
  lightyellow: "#ffffe0",
  lime: "#00ff00",
  linen: "#faf0e6",
  magenta: "#ff00ff",
  maroon: "#800000",
  midnightblue: "#191970",
  mintcream: "#f5fffa",
  mistyrose: "#ffe4e1",
  navy: "#000080",
  oldlace: "#fdf5e6",
  olive: "#808000",
  orange: "#ffa500",
  papayawhip: "#ffefd5",
  purple: "#800080",
  red: "#ff0000",
  royalblue: "#4169e1",
  seagreen: "#2e8b57",
  seashell: "#fff5ee",
  sienna: "#a0522d",
  silver: "#c0c0c0",
  slategray: "#708090",
  slategrey: "#708090",
  snow: "#fffafa",
  steelblue: "#4682b4",
  tan: "#d2b48c",
  teal: "#008080",
  wheat: "#f5deb3",
  white: "#ffffff",
  whitesmoke: "#f5f5f5",
  yellow: "#ffff00",
};

const BG_PROPS = new Set(["background", "background-color"]);
const TEXT_PROPS = new Set(["color", "-webkit-text-fill-color"]);
const BORDER_PROPS = new Set([
  "border",
  "border-color",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline",
  "outline-color",
]);

const COLOR_TOKEN_REGEX =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b|rgba?\(\s*[^)]+\)|hsla?\(\s*[^)]+\)|\b[a-z]+\b/gi;

export function applyDarkEmailTheme(mailDocument: Document): void {
  normalizeColorSchemeMetas(mailDocument);

  if (hasAuthoredDarkTheme(mailDocument)) {
    activateAuthoredDarkTheme(mailDocument);
    return;
  }

  for (const stylesheet of mailDocument.querySelectorAll("style")) {
    if (!stylesheet.textContent) continue;
    stylesheet.textContent = remapStylesheet(stylesheet.textContent);
  }

  if (mailDocument.body) {
    remapBodyLegacyAttributes(mailDocument.body);
    walkAndRemapElement(mailDocument.body, "remapped-dark");
  }
}

function normalizeColorSchemeMetas(mailDocument: Document): void {
  for (const meta of mailDocument.querySelectorAll(
    'meta[name="color-scheme" i], meta[name="supported-color-schemes" i]',
  )) {
    meta.setAttribute("content", "dark");
  }
}

function hasAuthoredDarkTheme(mailDocument: Document): boolean {
  for (const stylesheet of mailDocument.querySelectorAll("style")) {
    const css = stylesheet.textContent ?? "";
    if (!/prefers-color-scheme\s*:\s*dark/i.test(css)) continue;
    if (/(?:background(?:-color)?|color)\s*:/i.test(css)) return true;
  }
  return false;
}

function activateAuthoredDarkTheme(mailDocument: Document): void {
  for (const stylesheet of mailDocument.querySelectorAll("style")) {
    if (!stylesheet.textContent) continue;
    stylesheet.textContent = stylesheet.textContent
      .replace(/\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi, "(min-width: 0px)")
      .replace(
        /\(\s*prefers-color-scheme\s*:\s*light\s*\)/gi,
        "(max-width: 0px)",
      );
  }
}

function remapBodyLegacyAttributes(body: HTMLElement): void {
  for (const attr of ["text", "link", "vlink", "alink"]) {
    const raw = body.getAttribute(attr);
    if (!raw) continue;
    const rgba = parseCssColor(raw, true);
    if (!rgba) continue;
    body.setAttribute(attr, remapTextColor(rgba));
  }
}

function walkAndRemapElement(
  element: Element,
  inheritedSurface: SurfaceKind,
): void {
  const tag = element.tagName.toLowerCase();
  if (tag === "style" || tag === "script" || tag === "svg" || tag === "img") {
    return;
  }

  let currentSurface: SurfaceKind = inheritedSurface;

  const hasBackgroundImageAttr = Boolean(element.getAttribute("background"));
  if (hasBackgroundImageAttr) {
    currentSurface = "preserved";
  }

  const inlineStyle = element.getAttribute("style");
  const declarations = inlineStyle ? parseDeclarations(inlineStyle) : [];

  // Check inline background first so we know whether children sit on a
  // remapped dark surface or a preserved brand/button/photo background.
  let hasInlineBg = false;
  let styleChanged = false;

  for (const decl of declarations) {
    if (decl.prop === "background-image" && /url\(/i.test(decl.value)) {
      currentSurface = "preserved";
      continue;
    }
    if (!BG_PROPS.has(decl.prop)) continue;
    if (/url\(|gradient\(/i.test(decl.value)) {
      currentSurface = "preserved";
      continue;
    }
    const result = remapBackgroundValue(decl.value);
    if (result.matched) {
      hasInlineBg = true;
      currentSurface = result.preserved ? "preserved" : "remapped-dark";
      if (result.value !== decl.value) {
        decl.value = result.value;
        styleChanged = true;
      }
    }
  }

  // Legacy HTML bgcolor attribute (common on <table>, <td>, <body>).
  const bgcolor = element.getAttribute("bgcolor");
  if (bgcolor) {
    const rgba = parseCssColor(bgcolor, true);
    if (rgba) {
      const remapped = remapBackgroundColor(rgba);
      if (!hasInlineBg) {
        currentSurface = remapped.preserved ? "preserved" : "remapped-dark";
      }
      if (!remapped.preserved) {
        element.setAttribute("bgcolor", remapped.color);
      }
    }
  }

  // Remap borders and (when on a remapped dark surface) foreground text colors.
  for (const decl of declarations) {
    if (BORDER_PROPS.has(decl.prop)) {
      const next = remapColorsInValue(decl.value, remapBorderColor);
      if (next !== decl.value) {
        decl.value = next;
        styleChanged = true;
      }
    } else if (
      TEXT_PROPS.has(decl.prop) &&
      currentSurface === "remapped-dark"
    ) {
      const next = remapColorsInValue(decl.value, remapTextColor);
      if (next !== decl.value) {
        decl.value = next;
        styleChanged = true;
      }
    }
  }

  if (styleChanged) {
    element.setAttribute("style", serializeDeclarations(declarations));
  }

  // Legacy <font color="..."> attribute.
  if (tag === "font" && currentSurface === "remapped-dark") {
    const colorAttr = element.getAttribute("color");
    if (colorAttr) {
      const rgba = parseCssColor(colorAttr, true);
      if (rgba) {
        element.setAttribute("color", remapTextColor(rgba));
      }
    }
  }

  for (const child of element.children) {
    walkAndRemapElement(child, currentSurface);
  }
}

function remapStylesheet(css: string): string {
  // Strip CSS comments temporarily only to avoid matching braces inside comments.
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return transformCssBlock(withoutComments);
}

function transformCssBlock(css: string): string {
  let output = "";
  let index = 0;

  while (index < css.length) {
    const openBrace = css.indexOf("{", index);
    if (openBrace === -1) {
      output += css.slice(index);
      break;
    }

    const header = css.slice(index, openBrace);
    const closeBrace = findMatchingBrace(css, openBrace);
    if (closeBrace === -1) {
      output += css.slice(index);
      break;
    }

    const body = css.slice(openBrace + 1, closeBrace);
    const trimmedHeader = header.trim().toLowerCase();

    if (
      trimmedHeader.startsWith("@keyframes") ||
      trimmedHeader.startsWith("@-webkit-keyframes") ||
      trimmedHeader.startsWith("@font-face")
    ) {
      output += `${header}{${body}}`;
    } else if (
      trimmedHeader.startsWith("@media") ||
      trimmedHeader.startsWith("@supports") ||
      trimmedHeader.startsWith("@layer")
    ) {
      output += `${header}{${transformCssBlock(body)}}`;
    } else {
      output += `${header}{${remapRuleDeclarations(body)}}`;
    }

    index = closeBrace + 1;
  }

  return output;
}

function findMatchingBrace(css: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function remapRuleDeclarations(declarationText: string): string {
  const declarations = parseDeclarations(declarationText);
  if (declarations.length === 0) return declarationText;

  let ruleSurface: SurfaceKind = "remapped-dark";
  let changed = false;

  for (const decl of declarations) {
    if (decl.prop === "background-image" && /url\(/i.test(decl.value)) {
      ruleSurface = "preserved";
      continue;
    }
    if (!BG_PROPS.has(decl.prop)) continue;
    if (/url\(|gradient\(/i.test(decl.value)) {
      ruleSurface = "preserved";
      continue;
    }
    const result = remapBackgroundValue(decl.value);
    if (result.matched) {
      ruleSurface = result.preserved ? "preserved" : "remapped-dark";
      if (result.value !== decl.value) {
        decl.value = result.value;
        changed = true;
      }
    }
  }

  for (const decl of declarations) {
    if (BORDER_PROPS.has(decl.prop)) {
      const next = remapColorsInValue(decl.value, remapBorderColor);
      if (next !== decl.value) {
        decl.value = next;
        changed = true;
      }
    } else if (TEXT_PROPS.has(decl.prop) && ruleSurface === "remapped-dark") {
      const next = remapColorsInValue(decl.value, remapTextColor);
      if (next !== decl.value) {
        decl.value = next;
        changed = true;
      }
    }
  }

  return changed ? serializeDeclarations(declarations) : declarationText;
}

type CssDeclaration = {
  prop: string;
  value: string;
  important: boolean;
};

function parseDeclarations(styleText: string): CssDeclaration[] {
  const declarations: CssDeclaration[] = [];
  let current = "";
  let parenDepth = 0;
  let quote: string | null = null;

  const flush = () => {
    const trimmed = current.trim();
    current = "";
    if (!trimmed) return;
    const colon = trimmed.indexOf(":");
    if (colon === -1) return;
    const prop = trimmed.slice(0, colon).trim().toLowerCase();
    let rawValue = trimmed.slice(colon + 1).trim();
    if (!prop || !rawValue) return;
    const importantMatch = rawValue.match(/\s*!important\s*$/i);
    const important = Boolean(importantMatch);
    if (importantMatch) {
      rawValue = rawValue.slice(0, importantMatch.index).trim();
    }
    declarations.push({ prop, value: rawValue, important });
  };

  for (let i = 0; i < styleText.length; i += 1) {
    const ch = styleText[i];
    if (quote) {
      current += ch;
      if (ch === quote && styleText[i - 1] !== "\\") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === "(") {
      parenDepth += 1;
      current += ch;
    } else if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      current += ch;
    } else if (ch === ";" && parenDepth === 0) {
      flush();
    } else {
      current += ch;
    }
  }
  flush();

  return declarations;
}

function serializeDeclarations(declarations: CssDeclaration[]): string {
  return declarations
    .map((d) => `${d.prop}: ${d.value}${d.important ? " !important" : ""}`)
    .join("; ");
}

function remapBackgroundValue(value: string): {
  matched: boolean;
  preserved: boolean;
  value: string;
} {
  let matched = false;
  let preserved = false;
  const next = value.replace(COLOR_TOKEN_REGEX, (token) => {
    const rgba = parseCssColor(token, false);
    if (!rgba) return token;
    matched = true;
    const result = remapBackgroundColor(rgba);
    if (result.preserved) {
      preserved = true;
      return token;
    }
    return result.color;
  });
  return { matched, preserved, value: next };
}

function remapColorsInValue(
  value: string,
  mapper: (rgba: Rgba) => string | null,
): string {
  return value.replace(COLOR_TOKEN_REGEX, (token) => {
    const rgba = parseCssColor(token, false);
    if (!rgba) return token;
    return mapper(rgba) ?? token;
  });
}

function remapBackgroundColor(rgba: Rgba): {
  color: string;
  preserved: boolean;
} {
  const { h, s, l } = rgbToHsl(rgba.r, rgba.g, rgba.b);

  // Pure / near-white neutral surfaces -> match Inbox Zero's dark card.
  if (l >= 96 && s <= 12) {
    return { color: withAlpha(DARK_CARD_HEX, rgba.a), preserved: false };
  }

  // Subtle light-gray cards/panels (#f8f9fa, #f1f3f4, #f5f5f5) -> slightly elevated dark card.
  if (l >= 82 && s <= 18) {
    return { color: withAlpha(DARK_ELEVATED_HEX, rgba.a), preserved: false };
  }

  // Light pastel tinted callouts (#e8f0fe, #fef7e0, #e6f4ea, #fce8e6) -> muted dark tint.
  if (l >= 80 && s > 18) {
    const darkL = Math.max(20, Math.min(26, 21 + Math.round((100 - l) * 0.25)));
    const darkS = Math.min(s, 36);
    const { r, g, b } = hslToRgb(h, darkS, darkL);
    return {
      color: formatRgba({ r, g, b, a: rgba.a }),
      preserved: false,
    };
  }

  // Medium-light neutral grays (#d4d4d4, #cccccc).
  if (l >= 60 && s <= 15) {
    return { color: withAlpha(DARK_NEUTRAL_MID_HEX, rgba.a), preserved: false };
  }

  // Saturated brand buttons/badges or already-dark surfaces stay intact.
  return { color: formatRgba(rgba), preserved: true };
}

function remapTextColor(rgba: Rgba): string {
  const lum = relativeLuminance(rgba.r, rgba.g, rgba.b);
  if (lum >= 0.32) {
    return formatRgba(rgba);
  }

  const { h, s, l } = rgbToHsl(rgba.r, rgba.g, rgba.b);

  // Neutral dark text (#000, #202124, #3c4043, #5f6368).
  if (s <= 20) {
    if (l <= 22) return withAlpha(DARK_TEXT_PRIMARY_HEX, rgba.a);
    if (l <= 45) return withAlpha(DARK_TEXT_SECONDARY_HEX, rgba.a);
    return withAlpha(DARK_TEXT_TERTIARY_HEX, rgba.a);
  }

  // Colored dark text (links, accents): preserve hue and lift lightness until
  // WCAG relative luminance clears comfortable AA contrast on #121314.
  const targetS = Math.min(s, 85);
  let low = Math.max(l, 52);
  let high = 88;
  for (let i = 0; i < 6; i += 1) {
    const mid = (low + high) / 2;
    const candidate = hslToRgb(h, targetS, mid);
    if (relativeLuminance(candidate.r, candidate.g, candidate.b) < 0.42) {
      low = mid;
    } else {
      high = mid;
    }
  }
  const lifted = hslToRgb(h, targetS, high);
  return formatRgba({ ...lifted, a: rgba.a });
}

function remapBorderColor(rgba: Rgba): string | null {
  const { h, s, l } = rgbToHsl(rgba.r, rgba.g, rgba.b);

  if (l >= 75 && s <= 20) {
    return withAlpha(DARK_BORDER_HEX, rgba.a);
  }
  if (l >= 75 && s > 20) {
    const muted = hslToRgb(h, Math.min(s, 35), 32);
    return formatRgba({ ...muted, a: rgba.a });
  }
  if (l <= 22 && s <= 20) {
    return withAlpha(DARK_BORDER_SUBTLE_HEX, rgba.a);
  }
  return null;
}

function parseCssColor(raw: string, allowBareHex: boolean): Rgba | null {
  const value = raw.trim().toLowerCase();
  if (
    !value ||
    value === "transparent" ||
    value === "inherit" ||
    value === "initial" ||
    value === "unset" ||
    value === "currentcolor" ||
    value === "none"
  ) {
    return null;
  }

  const namedHex = NAMED_COLORS[value];
  if (namedHex) {
    return parseHexColor(namedHex);
  }

  if (value.startsWith("#")) {
    return parseHexColor(value);
  }

  if (allowBareHex && /^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value)) {
    return parseHexColor(`#${value}`);
  }

  const rgbMatch = value.match(
    /^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/,
  );
  if (rgbMatch) {
    const [, rRaw, gRaw, bRaw, aRaw] = rgbMatch;
    if (!rRaw || !gRaw || !bRaw) return null;
    const parseChannel = (token: string) => {
      const n = Number.parseFloat(token);
      if (Number.isNaN(n)) return 0;
      const scaled = token.endsWith("%") ? (n / 100) * 255 : n;
      return Math.max(0, Math.min(255, Math.round(scaled)));
    };
    const alpha = parseAlpha(aRaw);
    if (alpha <= 0) return null;
    return {
      r: parseChannel(rRaw),
      g: parseChannel(gRaw),
      b: parseChannel(bRaw),
      a: alpha,
    };
  }

  const hslMatch = value.match(
    /^hsla?\(\s*([\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/,
  );
  if (hslMatch) {
    const [, hRaw, sRaw, lRaw, aRaw] = hslMatch;
    if (!hRaw || !sRaw || !lRaw) return null;
    const alpha = parseAlpha(aRaw);
    if (alpha <= 0) return null;
    const { r, g, b } = hslToRgb(
      Number.parseFloat(hRaw),
      Number.parseFloat(sRaw),
      Number.parseFloat(lRaw),
    );
    return { r, g, b, a: alpha };
  }

  return null;
}

function parseHexColor(hex: string): Rgba | null {
  const digits = hex.slice(1);
  if (digits.length === 3 || digits.length === 4) {
    const r = Number.parseInt(digits[0] + digits[0], 16);
    const g = Number.parseInt(digits[1] + digits[1], 16);
    const b = Number.parseInt(digits[2] + digits[2], 16);
    const a =
      digits.length === 4 ? Number.parseInt(digits[3] + digits[3], 16) / 255 : 1;
    return a <= 0 ? null : { r, g, b, a };
  }
  if (digits.length === 6 || digits.length === 8) {
    const r = Number.parseInt(digits.slice(0, 2), 16);
    const g = Number.parseInt(digits.slice(2, 4), 16);
    const b = Number.parseInt(digits.slice(4, 6), 16);
    const a =
      digits.length === 8 ? Number.parseInt(digits.slice(6, 8), 16) / 255 : 1;
    return a <= 0 ? null : { r, g, b, a };
  }
  return null;
}

function parseAlpha(raw: string | undefined): number {
  if (raw === undefined) return 1;
  const parsed = raw.endsWith("%")
    ? Number.parseFloat(raw) / 100
    : Number.parseFloat(raw);
  if (Number.isNaN(parsed)) return 1;
  return Math.max(0, Math.min(1, parsed));
}

function rgbToHsl(
  rRaw: number,
  gRaw: number,
  bRaw: number,
): { h: number; s: number; l: number } {
  const r = rRaw / 255;
  const g = gRaw / 255;
  const b = bRaw / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;
  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === r) h = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / delta + 2) * 60;
    else h = ((r - g) / delta + 4) * 60;
  }

  return { h, s: s * 100, l: l * 100 };
}

function hslToRgb(
  hRaw: number,
  sRaw: number,
  lRaw: number,
): { r: number; g: number; b: number } {
  const h = ((hRaw % 360) + 360) % 360;
  const s = Math.max(0, Math.min(100, sRaw)) / 100;
  const l = Math.max(0, Math.min(100, lRaw)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

function relativeLuminance(r: number, g: number, b: number): number {
  const linearize = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b)
  );
}

function withAlpha(hex: string, alpha: number): string {
  if (alpha >= 0.999) return hex;
  const parsed = parseHexColor(hex);
  if (!parsed) return hex;
  return formatRgba({ ...parsed, a: alpha });
}

function formatRgba(rgba: Rgba): string {
  if (rgba.a >= 0.999) {
    const hex = (n: number) =>
      Math.max(0, Math.min(255, Math.round(n)))
        .toString(16)
        .padStart(2, "0");
    return `#${hex(rgba.r)}${hex(rgba.g)}${hex(rgba.b)}`;
  }
  const roundedAlpha = Math.round(rgba.a * 1000) / 1000;
  return `rgba(${Math.round(rgba.r)}, ${Math.round(rgba.g)}, ${Math.round(rgba.b)}, ${roundedAlpha})`;
}
