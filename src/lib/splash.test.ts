import { describe, expect, it } from "vitest";
import crops from "../../public/splash/manifest.json";
import { BIG_CHANCE, eyeBox, eyeCount, eyeKeyframes, SKIP_AREA, SPLASH_TIMES as T, splashScene } from "./splash";

const SCREENS = [[320, 568], [375, 667], [375, 812], [430, 932], [812, 375], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1440]];
// a semente é sorteada a cada abertura: conferir muitas
const SEEDS = [undefined, ...Array.from({ length: 150 }, (_, i) => i * 7919 + 1)];
const BIG = [...crops].sort((a, b) => b.w - a.w).slice(0, 2).map((c) => c.file);

describe("abertura: olhos", () => {
  it("mesma semente e tela dão sempre o mesmo resultado", () => {
    expect(splashScene(1440, 900, crops)).toEqual(splashScene(1440, 900, crops));
    expect(splashScene(1440, 900, crops, 7)).not.toEqual(splashScene(1440, 900, crops, 8));
  });

  it("12 pares no desktop e 8 no celular, sem repetir recorte", () => {
    expect([eyeCount(375), eyeCount(480), eyeCount(481), eyeCount(1440)]).toEqual([8, 8, 12, 12]);
    for (const [w, h] of SCREENS)
      for (const seed of SEEDS) {
        const eyes = splashScene(w, h, crops, seed);
        expect(eyes.length, `${w}x${h} semente ${seed}`).toBe(eyeCount(w));
        expect(new Set(eyes.map((e) => e.file)).size).toBe(eyes.length);
      }
  });

  it("coruja e lobo: raros e nunca juntos", () => {
    expect(BIG).toEqual(["olhos-10.webp", "olhos-08.webp"]);
    const shown = SEEDS.map((seed) => splashScene(1440, 900, crops, seed).filter((e) => BIG.includes(e.file)));
    expect(Math.max(...shown.map((s) => s.length))).toBe(1);
    const rate = shown.filter((s) => s.length).length / shown.length;
    expect(rate).toBeGreaterThan(BIG_CHANCE - 0.12);
    expect(rate).toBeLessThan(BIG_CHANCE + 0.12);
    for (const file of BIG) expect(shown.some((s) => s[0]?.file === file || s[1]?.file === file)).toBe(true);
  });

  it("dentro da tela, sem sobreposição e fora do botão Pular", () => {
    for (const [w, h] of SCREENS)
      for (const seed of SEEDS) {
        const boxes = splashScene(w, h, crops, seed).map((e) => ({ x: e.x, y: e.y, ...eyeBox(e) }));
        const skip = { x: w / 2, y: h - SKIP_AREA.h / 2, ...SKIP_AREA };
        boxes.forEach((a, i) => {
          expect(a.x - a.w / 2).toBeGreaterThanOrEqual(0);
          expect(a.x + a.w / 2).toBeLessThanOrEqual(w);
          expect(a.y - a.h / 2).toBeGreaterThanOrEqual(0);
          expect(a.y + a.h / 2).toBeLessThanOrEqual(h);
          for (const b of [skip, ...boxes.slice(i + 1)])
            expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2, `${w}x${h} semente ${seed}`).toBe(true);
        });
      }
  });

  it("cobre a tela toda, inclusive na vertical", () => {
    for (const [w, h] of SCREENS)
      for (const seed of SEEDS) {
        const eyes = splashScene(w, h, crops, seed);
        for (const third of [0, 1, 2]) {
          expect(eyes.some((e) => Math.floor((e.y / h) * 3) === third), `${w}x${h} faixa vertical ${third}`).toBe(true);
          // na horizontal basta o par alcançar a faixa: em telas estreitas ele ocupa boa parte da largura
          expect(eyes.some((e) => e.x + e.w / 2 > (third * w) / 3 && e.x - e.w / 2 < ((third + 1) * w) / 3), `${w}x${h} faixa horizontal ${third}`).toBe(true);
        }
      }
  });

  it("variação e profundidade dentro dos limites", () => {
    const eyes = splashScene(1440, 900, crops);
    for (const e of eyes) {
      expect(e.scale).toBeGreaterThanOrEqual(0.6);
      expect(e.scale).toBeLessThanOrEqual(1.4);
      expect(Math.abs(e.rotate)).toBeLessThanOrEqual(6);
      if (e.blur) {
        expect(e.blur).toBeGreaterThanOrEqual(0.4);
        expect(e.blur).toBeLessThanOrEqual(0.8);
      }
    }
    expect(eyes.some((e) => e.flip)).toBe(true);
    expect(eyes.some((e) => !e.flip)).toBe(true);
    const sorted = [...eyes].sort((a, b) => a.depth - b.depth);
    const [far, near] = [sorted[0], sorted[sorted.length - 1]];
    expect(near.glow).toBeGreaterThan(far.glow);
    expect(near.opacity).toBeGreaterThan(far.opacity);
    expect(near.blur).toBeLessThan(far.blur);
  });

  it("linha do tempo: escalonada, com piscadas e tudo fechado antes do logo", () => {
    for (const [w, h] of SCREENS)
      for (const seed of SEEDS) {
        const eyes = splashScene(w, h, crops, seed);
        expect(Math.min(...eyes.map((e) => e.start))).toBe(T.eyesStart);
        // nunca todos juntos no começo
        expect(eyes.filter((e) => e.start < T.eyesStart + 300).length).toBeLessThan(eyes.length / 2);
        // vários abertos ao mesmo tempo ao longo da abertura
        for (const t of [2000, 3000, 4000])
          expect(eyes.filter((e) => e.start + e.open < t && e.end - e.close > t).length, `em ${t} ms, semente ${seed}`).toBeGreaterThanOrEqual(2);
        for (const e of eyes) {
          expect(e.start).toBeLessThanOrEqual(T.lastStart);
          expect(e.end).toBeLessThanOrEqual(T.allClosed);
          expect(e.end - e.start).toBeGreaterThanOrEqual(T.minLife - 1e-6);
          expect([1, 2]).toContain(e.blinks.length);
          let previous = e.start + e.open;
          for (const b of e.blinks) {
            expect(b).toBeGreaterThanOrEqual(previous);
            previous = b + T.blink;
          }
          expect(previous).toBeLessThanOrEqual(e.end - e.close);
        }
      }
  });

  it("quadros em ordem, começando e terminando fechados", () => {
    for (const e of splashScene(375, 812, crops)) {
      const { lid, glow, drift } = eyeKeyframes(e);
      for (const frames of [lid, glow, drift]) {
        const offsets = frames.map((f) => f.offset as number);
        expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
        expect(offsets[0]).toBe(0);
        expect(offsets[offsets.length - 1]).toBe(1);
      }
      expect(lid[0].clipPath).toBe("inset(50% 0% 50% 0%)");
      expect(lid[lid.length - 1].clipPath).toBe("inset(50% 0% 50% 0%)");
    }
  });
});
