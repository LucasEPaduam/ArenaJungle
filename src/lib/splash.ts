/**
 * Abertura da página inicial: sorteio, posições e linha do tempo dos pares de olhos.
 * Funções puras: a mesma semente dá a mesma cena. Quem sorteia a semente e anima é `components/Splash.tsx`.
 */

/** Um recorte de `public/splash/manifest.json`. */
export interface Crop {
  file: string;
  w: number;
  h: number;
  /** posição (0 a 1) na imagem original: só um ponto de partida */
  x: number;
  y: number;
  rgb: number[];
}

export interface Eye {
  file: string;
  rgb: number[];
  /** centro e tamanho na tela, em px */
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
  flip: boolean;
  rotate: number;
  /** 0 = distante, 1 = próximo */
  depth: number;
  blur: number;
  glow: number;
  opacity: number;
  /** linha do tempo, em ms desde o início da abertura */
  start: number;
  open: number;
  close: number;
  end: number;
  blinks: number[];
  /** deriva lenta, em px */
  drift: { x: number; y: number };
  /** fase da oscilação do brilho */
  phase: number;
}

export const SPLASH_TIMES = {
  eyesStart: 500,
  lastStart: 3400,
  /** a partir daqui os olhos restantes fecham */
  finalClose: 4600,
  allClosed: 5000,
  logoStart: 5500,
  logoFade: 400,
  flyStart: 6000,
  end: 7000,
  blink: 120,
  /** tempo mínimo de um par na tela */
  minLife: 1500,
} as const;

export const SPLASH_SEED = 1973;
const SCALE_MIN = 0.6;
const SCALE_MAX = 1.4;
const EDGE = 8;
/** área do botão "Pular", centralizado embaixo */
export const SKIP_AREA = { w: 150, h: 80 };
/** chance de a cena ter um dos dois pares grandes (coruja ou lobo); nunca os dois */
export const BIG_CHANCE = 0.35;

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const between = (rand: Rand, min: number, max: number) => min + rand() * (max - min);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function shuffle<T>(list: T[], rand: Rand): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const eyeCount = (width: number) => (width <= 480 ? 8 : 12);

/** Fator que encolhe os recortes em telas menores (multiplica a escala do par). */
export function screenFactor(width: number, height: number) {
  if (width <= 480) return clamp(width / 580, 0.52, 0.75);
  return clamp(Math.sqrt((width * height) / (1280 * 720)), 0.55, 1);
}

/** Caixa que o par ocupa já considerando a rotação. */
export function eyeBox(e: Pick<Eye, "w" | "h" | "rotate">) {
  const rad = (Math.abs(e.rotate) * Math.PI) / 180;
  return { w: e.w * Math.cos(rad) + e.h * Math.sin(rad), h: e.w * Math.sin(rad) + e.h * Math.cos(rad) };
}

type Placed = Omit<Eye, "start" | "open" | "close" | "end" | "blinks" | "drift" | "phase">;

/** Espalha os pares sem sobreposição; `null` se não couberem com este fator. */
function place(crops: Crop[], width: number, height: number, factor: number, rand: Rand): Placed[] | null {
  const gap = 8 + 8 * factor;
  const skip = { x: width / 2, y: height - SKIP_AREA.h / 2, w: SKIP_AREA.w, h: SKIP_AREA.h };
  const wanted = crops
    .map((crop) => ({ crop, scale: between(rand, SCALE_MIN, SCALE_MAX), rotate: between(rand, -6, 6), flip: rand() < 0.5 }))
    // os maiores primeiro: os pequenos se encaixam nos vãos
    .sort((a, b) => b.crop.w * b.scale - a.crop.w * a.scale);

  const placed: (Placed & { box: { w: number; h: number } })[] = [];
  for (const item of wanted) {
    const { crop, rotate, flip } = item;
    let scale = item.scale;
    for (;;) {
      const w = crop.w * scale * factor;
      const h = crop.h * scale * factor;
      const box = eyeBox({ w, h, rotate });
      const fits = (x: number, y: number) =>
        x - box.w / 2 >= EDGE && x + box.w / 2 <= width - EDGE && y - box.h / 2 >= EDGE && y + box.h / 2 <= height - EDGE &&
        [skip, ...placed.map((p) => ({ x: p.x, y: p.y, w: p.box.w, h: p.box.h }))].every(
          (o) => Math.abs(x - o.x) >= (box.w + o.w) / 2 + gap || Math.abs(y - o.y) >= (box.h + o.h) / 2 + gap,
        );
      const clearance = (x: number, y: number) => Math.min(...placed.map((p) => Math.hypot(x - p.x, y - p.y)));

      // ponto de partida do manifest, com variação
      const hint = { x: (crop.x + between(rand, -0.08, 0.08)) * width, y: (crop.y + between(rand, -0.08, 0.08)) * height };
      // "melhor candidato": o ponto mais afastado dos demais cobre a tela toda
      let best: { x: number; y: number; d: number } | null = null;
      for (let i = 0; i < 80; i++) {
        const x = between(rand, EDGE + box.w / 2, width - EDGE - box.w / 2);
        const y = between(rand, EDGE + box.h / 2, height - EDGE - box.h / 2);
        if (!fits(x, y)) continue;
        const d = placed.length ? clearance(x, y) : 0;
        if (!best || d > best.d) best = { x, y, d };
      }
      const useHint = fits(hint.x, hint.y) && (!best || !placed.length || clearance(hint.x, hint.y) >= best.d * 0.7);
      const spot = useHint ? hint : best;
      if (spot) {
        // profundidade pelo tamanho aparente (recorte × escala)
        const depth = clamp((crop.w * scale - 60) / 180, 0, 1);
        placed.push({
          file: crop.file, rgb: crop.rgb, x: spot.x, y: spot.y, w, h, scale, flip, rotate, box, depth,
          blur: depth < 0.4 ? 0.8 - depth : 0,
          glow: (6 + 16 * depth) * Math.max(factor, 0.7),
          opacity: 0.74 + 0.26 * depth,
        });
        break;
      }
      if (scale <= SCALE_MIN) return null;
      scale = Math.max(SCALE_MIN, scale * 0.85);
    }
  }
  return placed.map(({ box: _box, ...p }) => p);
}

function schedule(placed: Placed[], rand: Rand): Eye[] {
  const T = SPLASH_TIMES;
  const order = shuffle(placed.map((_, i) => i), rand);
  const step = (T.lastStart - T.eyesStart) / Math.max(1, placed.length - 1);
  return placed.map((p, i) => {
    const turn = order.indexOf(i);
    const start = turn === 0 ? T.eyesStart : clamp(T.eyesStart + turn * step + between(rand, -60, 60), T.eyesStart, T.lastStart);
    const open = between(rand, 260, 400);
    const close = between(rand, 180, 260);
    const lifeFor = (n: number) => open + close + n * (T.blink + 140) + 100;
    const count = rand() < 0.5 ? 1 : 2;
    const earliest = start + Math.max(lifeFor(count), T.minLife);
    // a maioria fecha ao longo da abertura; o resto fica para o fechamento final
    const end = rand() < 0.6 && earliest < T.finalClose
      ? between(rand, earliest, T.finalClose)
      : between(rand, Math.max(earliest, T.finalClose), T.allClosed);
    const from = start + open + 70;
    const slot = (end - close - 70 - from) / count;
    const blinks = Array.from({ length: count }, (_, k) => from + k * slot + rand() * (slot - T.blink));
    const angle = rand() * Math.PI * 2;
    const dist = between(rand, 2, 4);
    return { ...p, start, open, close, end, blinks, drift: { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist }, phase: rand() * Math.PI * 2 };
  });
}

export function splashScene(width: number, height: number, crops: Crop[], seed = SPLASH_SEED): Eye[] {
  const rand = mulberry32(seed);
  // os dois recortes mais largos (coruja e lobo) são raros e nunca aparecem juntos
  const [first, second, ...others] = [...crops].sort((a, b) => b.w - a.w);
  const big = rand() < BIG_CHANCE ? [rand() < 0.5 ? first : second] : [];
  const picked = [...big, ...shuffle(others, rand)].slice(0, eyeCount(width));
  for (let factor = screenFactor(width, height), tries = 0; tries < 10; tries++, factor *= 0.9) {
    const placed = place(picked, width, height, factor, rand);
    if (placed) return schedule(placed, rand);
  }
  return [];
}

/** Quadros da Web Animations API de um par; `offset` é relativo à vida do par (start → end). */
export function eyeKeyframes(e: Eye) {
  const life = e.end - e.start;
  const at = (t: number) => clamp((t - e.start) / life, 0, 1);

  const shut = "inset(50% 0% 50% 0%)";
  const wide = "inset(0% 0% 0% 0%)";
  const half = "inset(47% 0% 47% 0%)";
  const lid: Keyframe[] = [
    { offset: 0, clipPath: shut, easing: "cubic-bezier(.4,0,.2,1)" },
    { offset: at(e.start + e.open), clipPath: wide },
    ...e.blinks.flatMap((b): Keyframe[] => [
      { offset: at(b), clipPath: wide, easing: "ease-in" },
      { offset: at(b + 50), clipPath: half },
      { offset: at(b + 70), clipPath: half, easing: "ease-out" },
      { offset: at(b + SPLASH_TIMES.blink), clipPath: wide },
    ]),
    { offset: at(e.end - e.close), clipPath: wide, easing: "ease-in" },
    { offset: 1, clipPath: shut },
  ];

  const [r, g, b] = e.rgb;
  const light = (level: number) =>
    `blur(${e.blur.toFixed(2)}px) brightness(${(0.5 + (0.7 + 0.1 * e.depth) * level).toFixed(3)}) ` +
    `drop-shadow(0px 0px ${(e.glow * level).toFixed(2)}px rgba(${r}, ${g}, ${b}, ${Math.min(0.65, 0.65 * level).toFixed(3)}))`;
  const lit = e.start + e.open * 1.4;
  const dim = e.end - e.close;
  const glow: Keyframe[] = [{ offset: 0, filter: light(0) }];
  for (let t = lit, k = 0; t < dim; t += 220, k++) glow.push({ offset: at(t), filter: light(1 + 0.14 * Math.sin(e.phase + k * 1.9)) });
  glow.push({ offset: 1, filter: light(0) });

  const drift: Keyframe[] = [
    { offset: 0, transform: "translate(0px, 0px) scale(1)", easing: "ease-in-out" },
    { offset: 0.55, transform: `translate(${(e.drift.x * 0.7).toFixed(2)}px, ${(e.drift.y * 0.7).toFixed(2)}px) scale(1.025)`, easing: "ease-in-out" },
    { offset: 1, transform: `translate(${e.drift.x.toFixed(2)}px, ${e.drift.y.toFixed(2)}px) scale(1.008)` },
  ];

  return { lid, glow, drift };
}
