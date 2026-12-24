"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { useLocale } from "@/lib/i18n/LocaleProvider";
import { popularTools, usableTools } from "@/lib/tools/registry";
import { ToolGrid } from "@/components/ToolGrid";
import { ToolSearch } from "@/components/ToolSearch";
import { LockGlyph } from "@/components/home/Sections";

import { useRepos } from "./useRepos";

const Document3D = dynamic(() => import("./Document3D"), { ssr: false });

/**
 * The homepage: a 3D scene fixed behind the page, a background that changes
 * colour per section, and a giant word. Five beats — the mark, the problem,
 * the solution, the tools, the next step.
 *
 * The 3D only loads on capable devices with data saving off. Everyone else
 * gets the drawn mark: this site is used on small phones and metered data.
 */
const BACKGROUNDS = ["#150c2b", "#260d14", "#0f1d10", "#0b0a12", "#1b0f3a"];
/** Dark backgrounds everywhere, so the seasonal snow shows; each keeps a hint of its colour. */
const LIGHT = [false, false, false, false, false];

function hex(c: string) {
  return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
}
function colourAt(s: number) {
  const i = Math.min(BACKGROUNDS.length - 2, Math.max(0, Math.floor(s)));
  const f = Math.min(1, Math.max(0, (s - i - 0.7) / 0.3));
  const a = hex(BACKGROUNDS[i]);
  const b = hex(BACKGROUNDS[i + 1]);
  const t = f * f * (3 - 2 * f);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * t)).join(",")})`;
}

function modestDevice() {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (n.hardwareConcurrency ?? 8) <= 2 || (n.deviceMemory ?? 8) <= 2 || n.connection?.saveData === true;
}

const display = "font-extrabold leading-[0.98] tracking-[-0.04em]";

export function WorldHome() {
  const { t, locale } = useLocale();
  const state = useRef(0);
  const bg = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const modest = useSyncExternalStore(
    () => () => {},
    () => modestDevice(),
    () => null,
  );
  const [failed, setFailed] = useState(false);
  const rested = useRepos();
  const with3d = modest === false && !failed;

  useEffect(() => {
    let raf = 0;
    const derniere = { fond: "" };
    const update = () => {
      raf = 0;
      // Progress measured 30 % down the screen; the first section starts at 0.
      const ref = window.innerHeight * 0.3;
      let s = 0;
      document.querySelectorAll<HTMLElement>("[data-scene]").forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const p = i === 0 ? -r.top / Math.max(1, r.height - ref) : (ref - r.top) / r.height;
        if (i === 0 || r.top <= ref) s = i + Math.min(0.999, Math.max(0, p));
      });
      state.current = s;
      {
        // Ne repeindre le fond que si sa couleur change vraiment.
        const c = colourAt(s);
        if (bg.current && c !== derniere.fond) bg.current.style.background = derniere.fond = c;
      }
      if (veil.current) {
        const v = Math.min(1, Math.max(0, (s - 3.02) / 0.1)) * (1 - Math.min(1, Math.max(0, (s - 3.84) / 0.1)));
        veil.current.style.opacity = v.toFixed(2);
      }
      if (word.current) {
        // One giant word per section, sliding in and out behind the object.
        word.current.querySelectorAll<HTMLElement>("[data-word]").forEach((w, i) => {
          const d = s - i - 0.4;
          const o = Math.max(0, 1 - Math.abs(d) * 1.7);
          w.style.opacity = String(o);
          w.style.transform = `translateX(${-d * 18}vw)`;
        });
      }
      {
        // Un attribut posé sur <html> à chaque image fait recalculer toute la page : seulement s'il change.
        const v = LIGHT[Math.min(4, Math.round(s))] ? "light" : "dark";
        if (document.documentElement.dataset.bg !== v) document.documentElement.dataset.bg = v;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.documentElement.dataset.bg = "dark";
    };
  }, []);

  const points: Array<[string, string]> = [
    [t("world.p1"), t("world.p1Text")],
    [t("world.p2"), t("world.p2Text")],
    [t("world.p3"), t("world.p3Text")],
  ];

  return (
    <>
      <div ref={bg} className="fixed inset-0 -z-30" style={{ background: BACKGROUNDS[0] }} aria-hidden="true" />
      <div ref={word} className="pointer-events-none fixed inset-x-0 bottom-[-1.2vw] -z-20 h-[24vw] select-none overflow-hidden opacity-50 md:h-[12.5vw] md:opacity-100" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            data-word
            className={`absolute inset-x-0 bottom-0 whitespace-nowrap text-center text-[22vw] font-black uppercase leading-[0.8] tracking-[-0.06em] md:text-[12.5vw] ${["text-[#a78bfa]/80", "text-[#ff5b4f]/80", "text-[#d4f25c]/75", "text-white/70", "text-[#a78bfa]/80"][i]}`}
            style={{ opacity: i === 0 ? 1 : 0 }}
          >
            {t(`world.w${i}`, { n: usableTools().length })}
          </div>
        ))}
      </div>
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
        {with3d && rested && <Document3D state={state} lang={locale} onFail={() => setFailed(true)} />}
        {!with3d && modest !== null && <StaticMark />}
        {/* The text always reads: the scene dims behind it, and behind the tool cards. */}
        <div className="absolute inset-0 hidden md:block md:bg-[linear-gradient(90deg,rgba(9,6,16,.78)_0%,rgba(9,6,16,.5)_32%,rgba(9,6,16,0)_56%)]" />
        <div ref={veil} className="absolute inset-0 bg-[rgba(9,7,16,.82)] opacity-0" />
      </div>

      {/* 0 · The mark, on lavender. The search stays the way in. */}
      <section data-scene="0" className="relative min-h-[115svh] text-white max-md:bg-[linear-gradient(0deg,rgba(17,9,36,0)_0%,rgba(17,9,36,.9)_10%,rgba(17,9,36,.86)_46%,rgba(17,9,36,0)_68%)]">
        <div className="container-page grid min-h-[calc(100svh-4rem)] content-end pb-12 pt-10 md:content-start md:pb-[26vw] md:pt-16">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.18em] text-[#ddd6fe]">
              <LockGlyph />
              {t("world.eyebrow")}
            </p>
            <h1 className={`mt-5 text-[clamp(2.3rem,5.4vw,4.4rem)] ${display}`}>{t("home.heroTitle")}</h1>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-white/80">{t("home.heroSubtitle")}</p>
            <div className="mt-7 max-w-lg">
              <ToolSearch />
              <p className="mt-2 text-[12.5px] text-white/65">{t("home.searchHint")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 1 · The problem. */}
      <section data-scene="1" className="relative flex min-h-[150svh] items-center text-white">
        <div className="container-page sticky top-0 flex min-h-svh items-end pb-16 max-md:bg-[linear-gradient(0deg,rgba(14,8,16,0)_0%,rgba(14,8,16,.9)_8%,rgba(14,8,16,.84)_50%,rgba(14,8,16,0)_72%)] md:items-center md:pb-[7vw]">
          <div className="max-w-xl">
            <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#ff8a80]">{t("world.problemEyebrow")}</p>
            <h2 className={`mt-5 text-[clamp(2.2rem,5vw,4.3rem)] ${display}`}>{t("world.problemTitle")}</h2>
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-white/90">{t("world.problemText")}</p>
            <Link href="/comment-ca-marche" className="mt-8 inline-flex items-center gap-2 font-semibold text-white underline underline-offset-4 hover:underline">
              {t("world.problemLink")} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2 · The solution. */}
      <section data-scene="2" className="relative flex min-h-[170svh] items-center text-white">
        <div className="container-page sticky top-0 flex min-h-svh items-end pb-16 max-md:bg-[linear-gradient(0deg,rgba(14,8,16,0)_0%,rgba(14,8,16,.9)_8%,rgba(14,8,16,.84)_50%,rgba(14,8,16,0)_72%)] md:items-center md:pb-[7vw]">
          <div className="max-w-xl">
            <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#d4f25c]">{t("world.solutionEyebrow")}</p>
            <h2 className={`mt-5 text-[clamp(2.2rem,5vw,4.3rem)] ${display}`}>{t("world.solutionTitle")}</h2>
            <dl className="mt-10 grid gap-6 sm:grid-cols-3 md:max-w-2xl">
              {points.map(([a, b]) => (
                <div key={a} className="min-w-0 border-t border-white/25 pt-4">
                  <dt className="text-[17px] font-bold">{a}</dt>
                  <dd className="mt-1.5 text-[14.5px] leading-relaxed text-white/70">{b}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* 3 · The tools people use most. */}
      <section data-scene="3" className="relative py-28 text-white md:py-40">
        <div className="container-page">
          <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#c4b5fd]">{t("world.toolsEyebrow")}</p>
          <h2 className={`mt-5 max-w-3xl text-[clamp(2.1rem,4.6vw,3.7rem)] ${display}`}>{t("world.toolsTitle")}</h2>
          <div className="mt-12">
            <ToolGrid tools={popularTools()} />
          </div>
          <Link href="/outils" className="mt-10 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-6 font-semibold transition hover:border-white/60">
            {t("world.allTools", { n: usableTools().length })} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      {/* 4 · Next step. */}
      <section data-scene="4" className="relative flex min-h-svh items-end pb-24 text-white max-md:bg-[linear-gradient(0deg,rgba(20,11,44,.94)_0%,rgba(20,11,44,.84)_44%,rgba(20,11,44,0)_66%)] md:items-center">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#ddd6fe]">{t("world.endEyebrow")}</p>
            <h2 className={`mt-5 text-[clamp(2.2rem,5vw,4.2rem)] ${display}`}>{t("world.endTitle")}</h2>
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-white/75">{t("world.endText")}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/outils" className="inline-flex min-h-12 items-center rounded-full bg-[#ffffff] px-7 font-bold text-[#5b21b6] transition-[transform,background-color] duration-150 hover:bg-[#ede9fe] active:scale-[0.97]">
                {t("world.endCta1")} →
              </Link>
              <Link href="/comment-ca-marche" className="inline-flex min-h-12 items-center rounded-full border border-white/30 px-7 font-semibold transition hover:border-white/70">
                {t("world.endCta2")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/** Without 3D: the mark, drawn, still. */
function StaticMark() {
  return (
    <div className="absolute inset-0 flex items-start justify-center pt-[16vh] md:items-center md:justify-end md:pr-[12vw] md:pt-0">
      <svg viewBox="0 0 32 32" className="w-[38vw] max-w-[320px] drop-shadow-[0_30px_40px_rgba(46,16,101,.35)]" aria-hidden="true">
        <path d="M12 8.5h5.6L22 12.9V22a1.5 1.5 0 0 1-1.5 1.5h-8.5A1.5 1.5 0 0 1 10.5 22V10a1.5 1.5 0 0 1 1.5-1.5Z" fill="#8b5cf6" />
        <path d="M17.4 8.5 22 13.1h-3.6a1 1 0 0 1-1-1V8.5Z" fill="#ddd6fe" />
        <path d="M13.6 16.4h5M13.6 19.2h3.2" stroke="#2e1065" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    </div>
  );
}
