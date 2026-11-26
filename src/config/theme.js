const dark = {
  background: '#101e24',
  surface: 0x162a30,
  surfaceRaised: 0x203a40,
  surfaceInset: 0x101e24,
  shopSurface: 0x162a30,
  gridSurface: 0x162a30,
  goldDark: 0x8c6b38,
  goldLight: 0xefdeb2,
  bag: 0x34534f,
  valid: 0x91bf9b,
  invalid: 0xce8275,
  accent: 0xcbb17a,
  accentHover: 0xe2cc9a,
  extraAttack: 0x62aee8,
  rarityFillAlpha: 0.08,
  rarityBorderAlpha: 0.25,
  rarityCooldownAlpha: 0.12,
  text: '#f4efdf',
  muted: '#a8b9b7',
  buttonText: '#101e24',
  fontFamily: 'Arial, sans-serif',
  displayFont: 'Georgia, "Times New Roman", serif',
  heading: '#e8d6ad',
  goldText: '#e7d3a9',
  warning: '#e7b49a',
  success: '#91bf9b',
  danger: '#ce8275',
  buttonTop: 0xdbc38f, buttonBottom: 0xb7955b, buttonHover: 0xebd8ab,
  buttonPressed: 0xae8d54, buttonPressedBottom: 0x97733e,
  buttonLabel: '#23291f', secondaryLabel: '#c6d0c9', secondaryHoverLabel: '#efddb4',
  secondaryTop: 0x20353a, secondaryBottom: 0x13252a, secondaryHover: 0x2b484c, secondarySelected: 0x2b403d,
  shadow: 0x030a0d,
};

const light = {
  ...dark,
  background: '#e8ddc8', surface: 0xe2d5bb, surfaceRaised: 0xd6c6aa, surfaceInset: 0xccbea5,
  shopSurface: 0xd8c9ae, gridSurface: 0xd0c2a6,
  text: '#253b3c', muted: '#536766', heading: '#65502c', goldText: '#72551f',
  warning: '#9b482d', success: '#2f6b43', danger: '#a13930',
  accent: 0x8a6a32, accentHover: 0x654a20, goldDark: 0x8a6a32, goldLight: 0xfff7dd,
  bag: 0x849c85,
  buttonTop: 0x42736b, buttonBottom: 0x2e5651, buttonHover: 0x50867b,
  buttonPressed: 0x355f58, buttonPressedBottom: 0x274b46,
  buttonLabel: '#ffffff', secondaryLabel: '#304e49', secondaryHoverLabel: '#213d37',
  secondaryTop: 0xe6d9bf, secondaryBottom: 0xccb997, secondaryHover: 0xddcdaa, secondarySelected: 0xd2bf9c,
  shadow: 0x6d746a,
};

const storageKey = 'ulbris-color-theme';
let mode = 'dark';
try { if (globalThis.localStorage?.getItem(storageKey) === 'light') mode = 'light'; } catch {}
export const theme = { ...(mode === 'light' ? light : dark) };
const listeners = new Set();
function syncDocument() {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = mode;
}
syncDocument();

export function getThemeMode() { return mode; }
// Item categories retain their hue with enough contrast on cream surfaces.
export function readableTextColor(color) {
  if (mode !== 'light') return color;
  const value = Number.parseInt(color.slice(1), 16);
  const channel = shift => Math.round(((value >> shift) & 255) * 0.5).toString(16).padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}
export function setThemeMode(value) {
  if (!['dark', 'light'].includes(value) || value === mode) return;
  const previous = { ...theme };
  mode = value;
  Object.assign(theme, mode === 'light' ? light : dark);
  syncDocument();
  try { globalThis.localStorage?.setItem(storageKey, mode); } catch {}
  for (const listener of listeners) listener(previous);
}
export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
