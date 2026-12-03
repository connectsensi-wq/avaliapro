"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { SITE_CONTACT } from "@/lib/site-contact";

const VALUE_HIGHLIGHTS = [
  "Contabilidade especializada para médicos e profissionais da saúde",
  "Emissão de NFS-e e retenções fiscais sem burocracia",
  "Repasses claros acompanhados em tempo real no Portal",
];

export function HeroProposal() {
  const handleScrollToStory = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = document.getElementById("capitulo-1");
    if (!target) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    target.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <section className="relative min-h-[90svh] flex items-center overflow-hidden bg-background pt-24 pb-16 sm:pt-28 sm:pb-20 border-b border-border/70">
      {/* Fundo luminoso sutil com toque esmeralda */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(5,150,105,0.10),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(13,148,136,0.08),_transparent_55%)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-6 sm:px-8 lg:px-14">
        <div className="max-w-4xl space-y-7">
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-accent px-4 py-1.5 text-xs font-semibold text-accent-foreground shadow-2xs">
            <Stethoscope className="size-3.5 text-primary" />
            <span>VisionMED · Contabilidade Especializada em Saúde</span>
          </div>

          {/* Proposta Principal */}
          <div className="space-y-4">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-foreground leading-[1.08]">
              Contabilidade inteligente e{" "}
              <span className="text-primary">gestão financeira completa</span>{" "}
              para profissionais da área da saúde.
            </h1>

            <p className="text-base sm:text-lg lg:text-xl text-muted-foreground leading-relaxed max-w-2xl">
              Assumimos a sua estrutura PJ, a emissão das suas notas fiscais (NFS-e), o controle de retenções tributárias e a transparência de cada repasse — para que você tenha previsibilidade financeira e foco total nos seus pacientes.
            </p>
          </div>

          {/* Lista rápida de proposta */}
          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {VALUE_HIGHLIGHTS.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-2xl border border-border/80 bg-card/80 backdrop-blur-xs p-3.5 text-xs sm:text-sm text-foreground/90 shadow-2xs"
              >
                <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                <span className="leading-snug">{item}</span>
              </li>
            ))}
          </ul>

          {/* CTAs */}
          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
            <a
              href={SITE_CONTACT.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button
                size="lg"
                className="w-full sm:w-auto h-12 px-7 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-sm gap-2"
              >
                <MessageCircle className="size-4" />
                Falar com um especialista
                <ArrowRight className="size-4" />
              </Button>
            </a>

            <a
              href="#capitulo-1"
              onClick={handleScrollToStory}
              className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full border border-border bg-card hover:bg-muted text-foreground font-medium text-sm transition-colors"
            >
              Entenda por que existimos
              <ArrowDown className="size-4 text-primary" />
            </a>
          </div>

          {/* Selo discreto de confiança */}
          <div className="pt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-4 text-primary shrink-0" />
            <span>
              Mais de <strong className="text-foreground">+180 profissionais ativos</strong> e{" "}
              <strong className="text-foreground">+900 instituições atendidas</strong> com rastreabilidade fiscal completa.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
