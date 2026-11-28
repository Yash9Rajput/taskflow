// Banner (cover) helpers shared by the Profile page and the Edit Profile → Banner tab.
export const COVER_PRESETS = [
  { id: 'indigo',  name: 'Indigo',  css: 'linear-gradient(135deg,rgba(99,102,241,0.55),rgba(139,92,246,0.45) 55%,rgba(6,182,212,0.35))' },
  { id: 'sunset',  name: 'Sunset',  css: 'linear-gradient(135deg,#f97316,#ec4899 60%,#8b5cf6)' },
  { id: 'ocean',   name: 'Ocean',   css: 'linear-gradient(135deg,#0ea5e9,#2563eb 55%,#1e1b4b)' },
  { id: 'forest',  name: 'Forest',  css: 'linear-gradient(135deg,#10b981,#059669 55%,#064e3b)' },
  { id: 'rose',    name: 'Rose',    css: 'linear-gradient(135deg,#fb7185,#e11d48 60%,#881337)' },
  { id: 'aurora',  name: 'Aurora',  css: 'linear-gradient(135deg,#22d3ee,#818cf8 50%,#c084fc)' },
  { id: 'gold',    name: 'Gold',    css: 'linear-gradient(135deg,#fbbf24,#f59e0b 55%,#b45309)' },
  { id: 'slate',   name: 'Slate',   css: 'linear-gradient(135deg,#475569,#334155 55%,#0f172a)' },
];

// css `background` value for a profile's banner: picture > chosen colour > default gradient
export function coverBackground(color, image) {
  if (image) return `center / cover no-repeat url(${image})`;
  if (color && /^#[0-9a-fA-F]{6}$/.test(color)) return `linear-gradient(135deg, ${color}, ${color}cc)`;
  const id = String(color || '').replace('preset:', '');
  return (COVER_PRESETS.find(p => p.id === id) || COVER_PRESETS[0]).css;
}
