"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowDown, ArrowRight, HeartHandshake } from "lucide-react";

interface StoryChapter {
  id: string;
  eyebrow: string;
  headline: string;
  highlight: string;
  subcopy: string;
  image: string;
  imageAlt: string;
  isFinale?: boolean;
}

const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: "capitulo-1",
    eyebrow: "01 · A espera invisível",
    headline: "Hoje, o profissional de saúde normalizou trabalhar",
    highlight: "para só receber daqui a 90 dias.",
    subcopy:
      "Três meses de dedicação intensa sem previsibilidade financeira. Família e compromissos não esperam o ciclo de faturamento.",
    image: "/site/story-1.jpg",
    imageAlt: "Profissional de saúde em pausa reflexiva ao final da tarde",
  },
  {
    id: "capitulo-2",
    eyebrow: "02 · Múltiplos destinos",
    headline: "Normalizou encerrar o expediente em uma clínica",
    highlight: "e iniciar imediatamente em outro hospital.",
    subcopy:
      "Três ou quatro instituições diferentes na mesma semana. Múltiplos vínculos, regras distintas e nenhuma centralização sobre o que foi produzido.",
    image: "/site/story-2.jpg",
    imageAlt: "Profissional caminhando por corredor moderno de hospital",
  },
  {
    id: "capitulo-3",
    eyebrow: "03 · O limite silencioso",
    headline: "Normalizou jornadas de 80 a 90 horas por semana,",
    highlight: "tentando acreditar que esse ritmo é sustentável.",
    subcopy:
      "O cansaço se acumula em silêncio, o descanso encurta e a burocracia fiscal ainda consome as poucas horas livres que deveriam ser suas.",
    image: "/site/story-3.jpg",
    imageAlt: "Estação médica silenciosa ao anoitecer",
  },
  {
    id: "capitulo-4",
    eyebrow: "04 · Vidas nas mãos, glosas no papel",
    headline: "Normalizou conduzir procedimentos com uma vida nas mãos",
    highlight: "e ainda enfrentar glosas inesperadas do plano de saúde.",
    subcopy:
      "Responsabilidade clínica máxima contrastando com a insegurança administrativa na hora de comprovar e receber pelo trabalho realizado.",
    image: "/site/story-4.jpg",
    imageAlt: "Sala clínica moderna e silenciosa com instrumental organizado",
  },
  {
    id: "capitulo-5",
    eyebrow: "05 · A volta depois das 24 horas",
    headline: "Normalizou sair de um plantão de 24 horas",
    highlight: "e encarar horas de estrada quase sem forças.",
    subcopy:
      "Depois de passar a madrugada cuidando de outras vidas, o retorno para casa ainda coloca em risco a sua própria segurança.",
    image: "/site/story-5.jpg",
    imageAlt: "Estrada tranquila ao amanhecer vista de dentro do carro",
  },
  {
    id: "capitulo-6",
    eyebrow: "06 · Presença em escala humana",
    headline: "Normalizou atender mais de 50 pacientes",
    highlight: "em um único plantão de 12 horas.",
    subcopy:
      "Cada atendimento carrega uma história, uma família e uma decisão crítica. Você entrega empatia e excelência — mesmo no limite.",
    image: "/site/story-6.jpg",
    imageAlt: "Átrio luminoso e minimalista de clínica moderna",
  },
  {
    id: "capitulo-7",
    eyebrow: "07 · VisionMED",
    headline: "Nós conhecemos a sua rotina.",
    highlight: "Você não precisa de mais um problema.",
    subcopy:
      "A VisionMED existe para assumir a sua contabilidade médica, a emissão das suas NFS-e e o controle transparente dos seus repasses — para que você cuide de vidas com tranquilidade.",
    image: "/site/story-7.jpg",
    imageAlt: "Profissional de saúde sereno e confiante em ambiente iluminado",
    isFinale: true,
  },
];

export function ParallaxStory() {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleScrollToChapter = (
    e: React.MouseEvent<HTMLAnchorElement>,
    chapterId: string
  ) => {
    e.preventDefault();
    const target = document.getElementById(chapterId);
    if (!target) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    target.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "start",
    });
  };

  // Fallback leve via IntersectionObserver + scroll para navegadores sem CSS Scroll-Driven Animations
  // (seguindo Modern Web Guidance: não executa se o navegador suporta nativamente ou se prefers-reduced-motion está ativo)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const supportsNative =
      typeof CSS !== "undefined" &&
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)");
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (supportsNative || prefersReduced) return;

    const root = containerRef.current;
    if (!root) return;

    const sections = Array.from(
      root.querySelectorAll<HTMLElement>("[data-story-section]")
    );
    const activeSet = new Set<HTMLElement>();
    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const vh = window.innerHeight || 1;
      activeSet.forEach((section) => {
        const bg = section.querySelector<HTMLElement>("[data-story-bg]");
        if (!bg) return;
        const rect = section.getBoundingClientRect();
        const isFirst = section.dataset.storyFirst === "true";

        if (isFirst) {
          const exitProgress = Math.max(
            0,
            Math.min(1, -rect.top / Math.max(1, rect.height))
          );
          const offsetPct = -6 + exitProgress * 20;
          const scale = 1.1 + exitProgress * 0.05;
          bg.style.transform = `translate3d(0, ${offsetPct.toFixed(2)}%, 0) scale(${scale.toFixed(3)})`;
          const copy = section.querySelector<HTMLElement>("[data-story-copy]");
          if (copy) {
            copy.style.transform = `translate3d(0, ${(-exitProgress * 56).toFixed(1)}px, 0)`;
            copy.style.opacity = String(Math.max(0.12, 1 - exitProgress * 0.88));
          }
          return;
        }

        const progress = (vh - rect.top) / (vh + rect.height);
        const clamped = Math.max(0, Math.min(1, progress));
        const offsetPct = (clamped - 0.5) * 16;
        bg.style.transform = `translate3d(0, ${offsetPct.toFixed(2)}%, 0) scale(1.06)`;
      });
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            activeSet.add(el);
          } else {
            activeSet.delete(el);
          }
        });
        if (activeSet.size > 0) {
          onScroll();
        }
      },
      { threshold: 0 }
    );

    sections.forEach((sec) => observer.observe(sec));
    window.addEventListener("scroll", onScroll, { passive: true });
    updateParallax();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative bg-white dark:bg-slate-950">
      {STORY_CHAPTERS.map((chapter, index) => {
        const alignRight = index % 2 === 1;

        return (
          <section
            key={chapter.id}
            id={chapter.id}
            data-story-section
            data-story-first={index === 0 ? "true" : undefined}
            className={`story-parallax-section relative min-h-[92svh] sm:min-h-[100svh] flex items-center ${index === 0 ? "story-parallax-section-first" : ""
              }`}
          >
            {/* Imagem Full-Bleed em Parallax */}
            <div data-story-bg className="story-parallax-bg">
              <Image
                src={chapter.image}
                alt={chapter.imageAlt}
                fill
                priority={index === 0}
                sizes="100vw"
                className="object-cover object-center"
              />
            </div>

            {/* Vinheta editorial clara sutil acompanhando o lado do texto para destacar as imagens */}
            <div
              aria-hidden="true"
              className={`absolute inset-0 ${chapter.isFinale
                ? "bg-gradient-to-r from-white/85 via-white/55 to-transparent dark:from-slate-950/85 dark:via-slate-950/55 dark:to-transparent"
                : alignRight
                  ? "bg-gradient-to-l from-white/85 via-white/55 to-transparent dark:from-slate-950/85 dark:via-slate-950/55 dark:to-transparent"
                  : "bg-gradient-to-r from-white/85 via-white/55 to-transparent dark:from-slate-950/85 dark:via-slate-950/55 dark:to-transparent"
                }`}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-white/30 via-transparent to-white/20 dark:from-slate-950/60 dark:via-transparent dark:to-slate-950/30"
            />

            {/* Conteúdo Narrativo (alternando esquerda / direita) */}
            <div
              data-story-copy
              className={`story-parallax-copy relative z-10 mx-auto w-full max-w-7xl px-6 sm:px-8 lg:px-14 py-28 sm:py-32 ${alignRight ? "lg:pr-20" : ""
                }`}
            >
              <div
                className={`max-w-3xl space-y-6 ${alignRight
                  ? "ml-auto text-right flex flex-col items-end"
                  : "mr-auto text-left flex flex-col items-start"
                  }`}
              >
                {/* Eyebrow */}
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-700/20 dark:border-white/15 bg-white/85 dark:bg-slate-900/70 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold tracking-wide text-emerald-800 dark:text-emerald-300 shadow-2xs tabular-nums">
                  {chapter.isFinale && (
                    <HeartHandshake className="size-3.5 text-emerald-700 dark:text-emerald-300" />
                  )}
                  <span>{chapter.eyebrow}</span>
                </div>

                {/* Headline */}
                {index === 0 ? (
                  <h1 className="text-3xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-slate-950 dark:text-white leading-[1.12] drop-shadow-[0_1px_14px_rgba(255,255,255,0.85)] dark:drop-shadow-none">
                    {chapter.headline}{" "}
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {chapter.highlight}
                    </span>
                  </h1>
                ) : (
                  <h2 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-semibold tracking-tight text-slate-950 dark:text-white leading-[1.14] drop-shadow-[0_1px_14px_rgba(255,255,255,0.85)] dark:drop-shadow-none">
                    {chapter.headline}{" "}
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {chapter.highlight}
                    </span>
                  </h2>
                )}

                {/* Subcopy */}
                <p className="text-base sm:text-lg lg:text-xl text-slate-800 dark:text-slate-200/90 font-normal leading-relaxed max-w-2xl drop-shadow-[0_1px_10px_rgba(255,255,255,0.9)] dark:drop-shadow-none">
                  {chapter.subcopy}
                </p>

                {/* Ações no capítulo 1 (dica de rolagem) e no capítulo 7 (virada VisionMED) */}
                {index === 0 && (
                  <div className="pt-4 flex flex-wrap items-center gap-4">
                    <a
                      href="#capitulo-2"
                      onClick={(e) => handleScrollToChapter(e, "capitulo-2")}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-300/90 dark:border-white/20 bg-emerald-600 dark:bg-white/10 hover:bg-white hover:text-slate-900 dark:hover:bg-emerald-600/15 backdrop-blur-md px-5 py-2.5 text-xs sm:text-sm font-medium text-slate-100 dark:text-white shadow-xs transition-colors"
                    >
                      Continue lendo a sua história
                      <ArrowDown className="size-4 text-emerald-700 dark:text-emerald-300" />
                    </a>
                    <Link
                      href="/contato"
                      className="text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300 hover:text-emerald-700 dark:hover:text-emerald-200 underline-offset-4 hover:underline transition-colors"
                    >
                      Falar com a VisionMED
                    </Link>
                  </div>
                )}

                {chapter.isFinale && (
                  <div className="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                    <Link href="/contato">
                      <Button
                        size="lg"
                        className="w-full sm:w-auto h-12 px-7 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-md gap-2"
                      >
                        Quero simplificar minha rotina PJ
                        <ArrowRight className="size-4" />
                      </Button>
                    </Link>
                    <Link href="/servicos">
                      <Button
                        size="lg"
                        variant="outline"
                        className="w-full sm:w-auto h-12 px-7 rounded-full border-slate-300 dark:border-white/25 bg-white/85 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-slate-900 dark:text-white backdrop-blur-md font-medium text-sm"
                      >
                        Conhecer nossos serviços
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Indicador minimalista de capítulo na borda direita (Desktop) */}
            <div
              aria-hidden="true"
              className="hidden lg:flex flex-col items-center gap-2 absolute right-8 top-1/2 -translate-y-1/2 z-10"
            >
              {STORY_CHAPTERS.map((c, dotIdx) => (
                <a
                  key={c.id}
                  href={`#${c.id}`}
                  onClick={(e) => handleScrollToChapter(e, c.id)}
                  tabIndex={-1}
                  className={`rounded-full transition-all duration-300 ${dotIdx === index
                    ? "h-6 w-1.5 bg-emerald-600 dark:bg-emerald-400"
                    : "size-1.5 bg-slate-900/25 hover:bg-slate-900/55 dark:bg-white/30 dark:hover:bg-white/60"
                    }`}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
