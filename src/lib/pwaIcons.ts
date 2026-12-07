/** Ícones do app instalável (PWA). Pura: usada pela rota dos ícones e pelo manifesto. */
export const PWA_BG = "#0a0b08";

export type PwaIcon = { size: number; /** parte do lado ocupada pelo logo (maskable: dentro da zona segura de ~60%) */ fill: number; purpose?: "any" | "maskable" };

export const PWA_ICONS = {
  "icon-192.png": { size: 192, fill: 0.78, purpose: "any" },
  "icon-512.png": { size: 512, fill: 0.78, purpose: "any" },
  "icon-maskable-512.png": { size: 512, fill: 0.56, purpose: "maskable" },
  "apple-touch-icon.png": { size: 180, fill: 0.78 },
} as const satisfies Record<string, PwaIcon>;

export type PwaIconFile = keyof typeof PWA_ICONS;
export const isPwaIconFile = (name: string): name is PwaIconFile => Object.hasOwn(PWA_ICONS, name);
export const pwaIconPath = (file: PwaIconFile) => `/pwa/${file}`;
