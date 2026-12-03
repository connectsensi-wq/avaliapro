import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Laptop,
  Receipt,
  Smartphone,
  Tablet,
  TrendingUp,
} from "lucide-react";

const MINI_BARS = [
  { month: "Jan", h: 42 },
  { month: "Fev", h: 58 },
  { month: "Mar", h: 50 },
  { month: "Abr", h: 74 },
  { month: "Mai", h: 66 },
  { month: "Jun", h: 88 },
  { month: "Jul", h: 78 },
  { month: "Ago", h: 94 },
];

export function PortalShowcase() {
  return (
    <section className="relative py-24 lg:py-32 bg-muted/35 border-y border-border/70 overflow-hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-14">
        {/* Cabeçalho da Seção */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
              <Smartphone className="size-3.5 text-primary" />
              Portal Exclusivo do Profissional
            </span>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
              Sua produção, suas notas e seus repasses{" "}
              <span className="text-primary">na palma da mão.</span>
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Sem planilhas confusas ou espera por retorno. Pelo celular, notebook ou tablet, cada profissional acompanha sua produção anual, recebe alertas a cada NFS-e emitida e visualiza o valor líquido exato de cada repasse.
            </p>
          </div>

          <Link href="/sign-in" className="shrink-0">
            <Button
              size="lg"
              className="h-11 px-6 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm gap-2 shadow-sm"
            >
              Acessar Portal do Profissional
              <ArrowRight className="size-4" />
            </Button>
          </Link>
        </div>

        {/* Grade de 4 Cards Multi-Dispositivo (composição inspirada na referência, paleta VisionMED) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
          {/* Card 1: Mobile Home */}
          <div className="group rounded-3xl border border-border bg-card p-6 pb-0 shadow-xs hover:border-primary/35 transition-colors flex flex-col justify-between overflow-hidden">
            <div className="text-center space-y-1.5 mb-6">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
                <Smartphone className="size-3" />
                Acesso Mobile
              </span>
              <h3 className="text-lg font-semibold text-foreground leading-snug">
                Sua Central Pessoal de Produção
              </h3>
            </div>

            {/* Mockup iPhone VisionMED */}
            <div className="mx-auto w-full max-w-[235px] rounded-t-[2rem] border-[6px] border-b-0 border-slate-900 dark:border-slate-800 bg-background shadow-lg overflow-hidden">
              {/* Notch */}
              <div className="flex items-center justify-between px-4 pt-2.5 pb-1.5 text-[9px] font-semibold text-muted-foreground">
                <span className="tabular-nums">9:41</span>
                <div className="h-3.5 w-14 rounded-full bg-slate-900 dark:bg-slate-800" />
                <span className="size-2 rounded-full bg-primary" />
              </div>

              <div className="p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[9px] text-muted-foreground">Bem-vindo,</p>
                    <p className="text-xs font-semibold text-foreground">
                      Dr. Rafael Mendes
                    </p>
                  </div>
                  <div className="relative size-6 rounded-full bg-accent flex items-center justify-center text-primary">
                    <Bell className="size-3" />
                    <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary" />
                  </div>
                </div>

                {/* Mini KPI Card */}
                <div className="rounded-xl bg-accent/70 border border-primary/20 p-2.5 space-y-0.5">
                  <p className="text-[9px] text-muted-foreground">
                    Produção Anual · 2026
                  </p>
                  <p className="text-sm font-bold text-foreground tabular-nums">
                    R$ 184.600,00
                  </p>
                  <p className="text-[9px] font-medium text-primary tabular-nums">
                    Líquido recebido: R$ 162.448,00
                  </p>
                </div>

                {/* Mini Bar Chart */}
                <div className="rounded-xl border border-border p-2.5 bg-card space-y-2">
                  <div className="flex items-center justify-between text-[9px] text-muted-foreground">
                    <span>Evolução mensal</span>
                    <span className="text-primary font-semibold">2026</span>
                  </div>
                  <div className="flex items-end justify-between gap-1 h-16 pt-1">
                    {MINI_BARS.map((b) => (
                      <div
                        key={b.month}
                        className="flex-1 flex flex-col items-center gap-1"
                      >
                        <div
                          className="w-full rounded-t-sm bg-primary/85"
                          style={{ height: `${Math.round((b.h / 100) * 44)}px` }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Destaques + Detalhe de Nota no Mobile */}
          <div className="group rounded-3xl border border-border bg-card p-6 pb-0 shadow-xs hover:border-primary/35 transition-colors flex flex-col justify-between overflow-hidden">
            <div className="space-y-3 mb-5 text-center">
              <div>
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  100%
                </p>
                <p className="text-xs text-muted-foreground">
                  Transparência por NFS-e
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 text-[11px] font-medium text-primary">
                <TrendingUp className="size-3.5" />
                Alertas automáticos de emissão e baixa
              </div>
            </div>

            {/* Mockup Mobile Detalhe da Nota */}
            <div className="mx-auto w-full max-w-[235px] rounded-t-[2rem] border-[6px] border-b-0 border-slate-900 dark:border-slate-800 bg-background shadow-lg overflow-hidden">
              <div className="px-4 pt-3 pb-2 border-b border-border/70 flex items-center justify-between">
                <span className="text-[10px] font-semibold text-foreground">
                  Últimas Notas
                </span>
                <span className="text-[9px] font-medium text-primary">
                  Em tempo real
                </span>
              </div>

              <div className="p-3 space-y-2">
                {[
                  {
                    client: "Hospital Esperança",
                    nf: "NFS-e #4821",
                    val: "R$ 12.400",
                    paid: true,
                  },
                  {
                    client: "Clínica Integrada",
                    nf: "NFS-e #4790",
                    val: "R$ 8.950",
                    paid: true,
                  },
                  {
                    client: "Instituto Neuro",
                    nf: "NFS-e #4852",
                    val: "R$ 6.200",
                    paid: false,
                  },
                ].map((row) => (
                  <div
                    key={row.nf}
                    className="rounded-xl border border-border/80 bg-card p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-foreground truncate">
                        {row.client}
                      </p>
                      <p className="text-[9px] text-muted-foreground tabular-nums">
                        {row.nf} · {row.val}
                      </p>
                    </div>
                    {row.paid ? (
                      <span className="size-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="size-3" />
                      </span>
                    ) : (
                      <span className="size-5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Clock className="size-3" />
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Card 3: Visão Notebook / Desktop */}
          <div className="group rounded-3xl border border-border bg-card p-6 shadow-xs hover:border-primary/35 transition-colors flex flex-col justify-between gap-6">
            <div className="text-center space-y-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-foreground">
                <Laptop className="size-3 text-primary" />
                Visão Notebook / Desktop
              </span>
              <h3 className="text-lg font-semibold text-foreground leading-snug">
                Painel completo em telas amplas
              </h3>
            </div>

            {/* Mockup Notebook */}
            <div className="space-y-1.5">
              <div className="rounded-xl border-[5px] border-slate-900 dark:border-slate-800 bg-background overflow-hidden shadow-md">
                {/* Browser bar */}
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-muted/80 border-b border-border">
                  <span className="size-1.5 rounded-full bg-rose-400" />
                  <span className="size-1.5 rounded-full bg-amber-400" />
                  <span className="size-1.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 text-[8px] text-muted-foreground truncate">
                    visionmed.com.br/professional
                  </span>
                </div>
                <div className="p-3 space-y-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="rounded-lg bg-accent/60 p-2">
                      <p className="text-[8px] text-muted-foreground">Produção</p>
                      <p className="text-[10px] font-bold text-foreground tabular-nums">
                        R$ 184k
                      </p>
                    </div>
                    <div className="rounded-lg bg-card border border-border p-2">
                      <p className="text-[8px] text-muted-foreground">Repasses</p>
                      <p className="text-[10px] font-bold text-primary tabular-nums">
                        R$ 162k
                      </p>
                    </div>
                    <div className="rounded-lg bg-card border border-border p-2">
                      <p className="text-[8px] text-muted-foreground">Notas</p>
                      <p className="text-[10px] font-bold text-foreground tabular-nums">
                        24 NFS-e
                      </p>
                    </div>
                  </div>
                  <div className="h-16 rounded-lg border border-border bg-card p-2 flex items-end gap-1.5">
                    {MINI_BARS.map((b) => (
                      <div
                        key={b.month}
                        className="flex-1 rounded-t bg-primary/80"
                        style={{ height: `${Math.round((b.h / 100) * 44)}px` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              {/* Base do notebook */}
              <div className="mx-auto h-2 w-[92%] rounded-b-xl bg-slate-800 dark:bg-slate-700" />
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-border/70">
              <span className="text-muted-foreground">Histórico anual</span>
              <Link
                href="/sign-in"
                className="font-semibold text-primary hover:underline inline-flex items-center gap-1"
              >
                Acessar painel
                <ArrowRight className="size-3" />
              </Link>
            </div>
          </div>

          {/* Card 4: Visão Tablet / iPad */}
          <div className="group rounded-3xl border border-border bg-card p-6 pt-0 shadow-xs hover:border-primary/35 transition-colors flex flex-col justify-between overflow-hidden gap-6">
            {/* Mockup Tablet no topo (espelhando o ritmo visual da referência) */}
            <div className="mx-auto w-full rounded-b-2xl border-[6px] border-t-0 border-slate-900 dark:border-slate-800 bg-background shadow-lg overflow-hidden">
              <div className="px-3.5 py-2.5 bg-muted/60 border-b border-border flex items-center justify-between text-[9px] font-semibold text-muted-foreground">
                <span>Demonstrativo de Repasse</span>
                <Receipt className="size-3 text-primary" />
              </div>
              <div className="p-3.5 space-y-2.5">
                <div className="text-center space-y-0.5 py-1">
                  <p className="text-[9px] uppercase tracking-wider text-primary font-semibold">
                    NFS-e #4821
                  </p>
                  <p className="text-[11px] font-semibold text-foreground truncate">
                    Hospital Santa Joana
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-border bg-card p-2">
                    <p className="text-[8px] text-muted-foreground">
                      Sua Produção
                    </p>
                    <p className="text-[11px] font-semibold text-foreground tabular-nums">
                      R$ 12.400,00
                    </p>
                  </div>
                  <div className="rounded-lg border border-primary/25 bg-accent/60 p-2">
                    <p className="text-[8px] text-muted-foreground">
                      Líquido Recebido
                    </p>
                    <p className="text-[11px] font-bold text-primary tabular-nums">
                      R$ 11.160,00
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="text-center space-y-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-foreground">
                <Tablet className="size-3 text-primary" />
                Visão Tablet / iPad
              </span>
              <h3 className="text-lg font-semibold text-foreground leading-snug">
                Acompanhe cada repasse sem esforço
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Rateio multi-profissional claro e notificações a cada pagamento concluído.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
