"use client";
/* eslint-disable @next/next/no-img-element */
import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import crops from "../../public/splash/manifest.json";
import { eyeKeyframes, SPLASH_TIMES as T, splashScene, type Eye } from "@/lib/splash";

const LOGO = "/brand/logo-dark.png";
const PRELOAD_LIMIT = 1500;
const SKIP_FADE = 250;

type SplashWindow = Window & { __ajSplash?: "" | "pending" | "expired" };

/**
 * Roda enquanto o HTML é lido, antes da primeira pintura, para a tela já nascer preta.
 * Até o React assumir, "Pular" e Esc funcionam por aqui; se ele não assumir em 3 s, libera o site.
 */
const BOOT = `(function(){var d=document.documentElement,w=window;w.__ajSplash='pending';d.setAttribute('data-splash','on');function quit(){if(w.__ajSplash!=='pending')return;w.__ajSplash='expired';d.removeAttribute('data-splash')}setTimeout(quit,3000);document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.splash-skip'))quit()});document.addEventListener('keydown',function(e){if(e.key==='Escape')quit()})})()`;

const load = (src: string) => {
  const img = new Image();
  img.src = src;
  return img.decode();
};

/** O logo do cabeçalho que está visível no tema atual. */
const headerLogo = () =>
  Array.from(document.querySelectorAll<HTMLImageElement>("[data-splash-logo] img")).find((i) => i.getClientRects().length > 0);

function scrollbarWidth() {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;top:-200px;width:100px;height:100px;overflow:scroll";
  document.body.appendChild(probe);
  const width = probe.offsetWidth - probe.clientWidth;
  probe.remove();
  return width;
}

/** Abertura da página inicial: olhos no escuro, logo e voo até o cabeçalho. */
export function Splash() {
  const root = useRef<HTMLDivElement>(null);
  const skip = useRef(() => {});
  const [eyes, setEyes] = useState<Eye[]>([]);
  const [done, setDone] = useState(false);

  // layout effect: ao voltar para "/" navegando, a tela preta entra antes de o site ser pintado
  useLayoutEffect(() => {
    const w = window as SplashWindow;
    const html = document.documentElement;
    const el = root.current;
    if (!el) return;
    // o site já foi liberado antes de o React assumir: não cobrir de novo
    // (a marca fica no elemento por causa da remontagem do Strict Mode)
    if (w.__ajSplash === "expired") el.dataset.expired = "1";
    w.__ajSplash = "";
    if (el.dataset.expired) {
      setDone(true);
      return;
    }
    html.setAttribute("data-splash", "on");
    // sem a barra de rolagem a página alargaria e o logo do cabeçalho mudaria de lugar
    const gap = scrollbarWidth();
    if (gap) document.body.style.paddingRight = `${gap}px`;

    let alive = true;
    let leaving = false;
    const timers: number[] = [];
    const animations: Animation[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    const play = (node: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const a = node.animate(frames, { fill: "both", ...options });
      animations.push(a);
      return a;
    };
    const release = () => {
      html.removeAttribute("data-splash");
      document.body.style.paddingRight = "";
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") fadeOut(SKIP_FADE);
    };
    const finish = () => {
      if (!alive) return;
      alive = false;
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", onKey);
      release();
      setDone(true);
    };
    const fadeOut = (duration: number) => {
      if (!alive || leaving) return;
      leaving = true;
      timers.forEach(clearTimeout);
      html.setAttribute("data-splash", "out"); // o logo do cabeçalho já pode aparecer
      play(el, [{ opacity: 1 }, { opacity: 0 }], { duration }).onfinish = finish;
    };
    skip.current = () => fadeOut(SKIP_FADE);
    window.addEventListener("keydown", onKey);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const logo = el.querySelector<HTMLImageElement>(".splash-logo")!;
    const background = el.querySelector<HTMLElement>(".splash-bg")!;
    // amarelo da marca em hexadecimal com alfa: com color-mix() o Chrome interpola o brilho como preto
    const brand = getComputedStyle(html).getPropertyValue("--brand").trim();
    const goldGlow = `drop-shadow(0px 0px 26px ${brand}8c)`;
    const noGlow = "drop-shadow(0px 0px 0px transparent)";

    const fly = () => {
      const header = headerLogo();
      const target = header?.getBoundingClientRect();
      if (!header || !target?.width) return fadeOut(SKIP_FADE);
      // no tema claro o cabeçalho usa outro arquivo (mesmo desenho, sem o véu quase transparente
      // do logo escuro, que apareceria como uma caixa sobre o fundo claro)
      if (logo.src !== header.src) logo.src = header.src;
      const from = logo.getBoundingClientRect();
      const x = target.left + target.width / 2 - (from.left + from.width / 2);
      const y = target.top + target.height / 2 - (from.top + from.height / 2);
      const duration = T.end - T.flyStart;
      play(background, [{ opacity: 1 }, { opacity: 0 }], { duration, easing: "ease-in-out" });
      play(
        logo,
        [
          { transform: "translate(0px, 0px) scale(1)", filter: goldGlow },
          { transform: `translate(${x}px, ${y}px) scale(${target.width / from.width})`, filter: noGlow },
        ],
        { duration, easing: "cubic-bezier(.65,0,.25,1)" },
      ).onfinish = finish;
    };

    const run = (scene: Eye[], waited: number) => {
      flushSync(() => setEyes(scene));
      // o tempo gasto carregando já conta como a tela preta inicial
      const lead = Math.min(waited, T.eyesStart);
      el.querySelectorAll<HTMLElement>("[data-eye]").forEach((node, i) => {
        const eye = scene[i];
        const drift = node.firstElementChild as HTMLElement;
        const glow = drift.firstElementChild as HTMLElement;
        const lid = glow.firstElementChild as HTMLElement;
        const frames = eyeKeyframes(eye);
        const options = { delay: eye.start - lead, duration: eye.end - eye.start };
        play(lid, frames.lid, options);
        play(glow, frames.glow, options);
        play(drift, frames.drift, options);
        later(() => {
          drift.style.willChange = "transform";
          glow.style.willChange = "filter";
          lid.style.willChange = "clip-path";
        }, options.delay);
        later(() => {
          drift.style.willChange = glow.style.willChange = lid.style.willChange = "";
          node.style.visibility = "hidden";
        }, options.delay + options.duration);
      });
      play(
        logo,
        [
          { opacity: 0, filter: noGlow },
          { opacity: 1, filter: goldGlow },
        ],
        { delay: T.logoStart - lead, duration: T.logoFade, easing: "ease-out" },
      );
      later(fly, T.flyStart - lead);
    };

    // sem movimento: só o logo, com fade curto (0,8 s no total)
    const still = () => {
      play(logo, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
      later(() => fadeOut(SKIP_FADE), 550);
    };

    // sorteio novo a cada abertura (só no navegador, então não há erro de hidratação)
    const seed = Math.floor(Math.random() * 2 ** 32);
    const scene = reduced ? [] : splashScene(el.clientWidth, el.clientHeight, crops, seed);
    const started = performance.now();
    Promise.race([
      Promise.all([load(LOGO), headerLogo()?.decode(), ...scene.map((e) => load(`/splash/${e.file}`))]),
      new Promise((_, reject) => later(() => reject(new Error("tempo esgotado")), PRELOAD_LIMIT)),
    ]).then(
      () => {
        if (!alive || leaving) return;
        if (reduced) still();
        else run(scene, performance.now() - started);
      },
      () => fadeOut(SKIP_FADE), // imagens não chegaram a tempo: mostra o site
    );

    return () => {
      const interrupted = alive;
      alive = false;
      timers.forEach(clearTimeout);
      animations.forEach((a) => a.cancel());
      window.removeEventListener("keydown", onKey);
      if (interrupted) release();
    };
  }, []);

  if (done) return null;
  return (
    <>
      <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: BOOT }} />
      <div ref={root} className="splash">
        <div aria-hidden="true" className="absolute inset-0">
          <div className="splash-bg">
            <div className="splash-fog" />
            <div className="splash-fog splash-fog-b" />
            {eyes.map((e) => (
              <div key={e.file} data-eye className="splash-eye"
                style={{ left: e.x - e.w / 2, top: e.y - e.h / 2, width: e.w, height: e.h, transform: `rotate(${e.rotate}deg) scaleX(${e.flip ? -1 : 1})` }}>
                <div className="size-full">
                  <div className="size-full" style={{ opacity: e.opacity }}>
                    <img src={`/splash/${e.file}`} alt="" className="splash-lid" />
                  </div>
                </div>
              </div>
            ))}
            <div className="splash-vignette" />
          </div>
          <img src={LOGO} alt="" width={1374} height={1280} className="splash-logo" />
        </div>
        {/* fora do bloco aria-hidden: botão focável não pode ficar escondido de leitores de tela */}
        <button type="button" onClick={() => skip.current()} className="btn splash-skip">Pular</button>
      </div>
    </>
  );
}
