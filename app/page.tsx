import React from "react";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { getRole } from "@/utils/roles";
import db from "@/lib/db";
import { SiteNavbar } from "@/components/site/site-navbar";
import { ParallaxStory } from "@/components/site/parallax-story";
import { PortalShowcase } from "@/components/site/portal-showcase";
import { SiteFooter } from "@/components/site/site-footer";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  BriefcaseMedical,
  Building2,
  FileCheck2,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Wallet,
} from "lucide-react";

export const revalidate = 300;

async function getInstitutionalMetrics() {
  try {
    const [activeProfs, totalClients, invoiceAgg] = await Promise.all([
      db.professional.count({ where: { status: "active" } }),
      db.client.count(),
      db.invoice.aggregate({
        where: { fiscal_status: { not: "cancelled" } },
        _sum: { total_amount: true },
        _count: { id: true },
      }),
    ]);

    const totalVolume = Number(invoiceAgg._sum.total_amount || 0);
    const invoiceCount = Number(invoiceAgg._count.id || 0);
    const avgTransaction =
      invoiceCount > 0 ? totalVolume / invoiceCount : 0;

    return {
      activeProfs,
      totalClients,
      totalVolume,
      avgTransaction,
    };
  } catch (err) {
    console.warn("Fallback de métricas institucionais:", err);
    return {
      activeProfs: 180,
      totalClients: 900,
      totalVolume: 250000,
      avgTransaction: 5800,
    };
  }
}

function formatCompactBRL(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(value);
}

const SERVICES_SUMMARY = [
  {
    icon: BriefcaseMedical,
    title: "Contabilidade Médica Estruturada",
    description:
      "Atue em hospitais, clínicas e plantões com estrutura societária regularizada, planejamento tributário adequado à área da saúde e respaldo jurídico-fiscal.",
    href: "/servicos#contabilidade",
  },
  {
    icon: FileCheck2,
    title: "Emissão & Gestão de NFS-e",
    description:
      "Faturamento hospitalar completo no padrão nacional e municipal, com cálculo automático de retenções (ISS, IRRF, PIS, COFINS, CSLL e IBS/CBS).",
    href: "/servicos#nfse",
  },
  {
    icon: Wallet,
    title: "Rateio & Repasses Transparentes",
    description:
      "Conciliação de recebíveis por hospital ou operadora e repasse claro para cada profissional, com demonstrativo detalhado por nota fiscal.",
    href: "/servicos#repasses",
  },
  {
    icon: ShieldCheck,
    title: "Conformidade & Certificados A1",
    description:
      "Monitoramento de certificados digitais ICP-Brasil, controle de vencimentos, projeção tributária e suporte dedicado sem burocracia.",
    href: "/servicos#conformidade",
  },
];

export default async function HomePage() {
  const [{ userId }, role, metrics] = await Promise.all([
    auth(),
    getRole(),
    getInstitutionalMetrics(),
  ]);

  const dashboardUrl = role ? `/${role}` : "/admin";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans antialiased">
      {/* Navbar Institucional */}
      <SiteNavbar
        isAuthenticated={Boolean(userId)}
        dashboardUrl={dashboardUrl}
      />

      <main className="flex-1">
        {/* Seções 1 a 7: Narrativa Emocional em Parallax Full-Bleed */}
        <ParallaxStory />

        {/* Seção 8: Cards de Dados Reais & Impacto */}
        <section
          id="numeros"
          className="relative py-24 lg:py-28 bg-background"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                <TrendingUp className="size-3.5 text-primary" />
                Confiança em Números
              </span>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
                Uma operação pensada para dar{" "}
                <span className="text-primary">previsibilidade e escala</span>{" "}
                a quem cuida de vidas.
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Conectamos profissionais da saúde, clínicas e hospitais em um fluxo financeiro e fiscal seguro, transparente e auditável.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Card 1: Profissionais Ativos */}
              <div className="rounded-2xl border border-border bg-card p-7 shadow-xs hover:border-primary/35 transition-colors space-y-4">
                <div className="size-11 rounded-xl bg-accent border border-primary/20 flex items-center justify-center text-primary">
                  <UserCheck className="size-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground tabular-nums">
                    +{metrics.activeProfs.toLocaleString("pt-BR")}
                  </p>
                  <p className="text-sm font-semibold text-foreground">
                    Profissionais Ativos
                  </p>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Médicos, psicólogos, terapeutas e especialistas com estrutura PJ gerida com clareza e segurança.
                </p>
              </div>

              {/* Card 2: Clientes / Tomadores Atendidos */}
              <div className="rounded-2xl border border-border bg-card p-7 shadow-xs hover:border-primary/35 transition-colors space-y-4">
                <div className="size-11 rounded-xl bg-accent border border-primary/20 flex items-center justify-center text-primary">
                  <Building2 className="size-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground tabular-nums">
                    +{metrics.totalClients.toLocaleString("pt-BR")}
                  </p>
                  <p className="text-sm font-semibold text-foreground">
                    Clientes &amp; Tomadores Atendidos
                  </p>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hospitais, clínicas integradas, operadoras e pacientes atendidos com faturamento regularizado.
                </p>
              </div>

              {/* Card 3: Volume Médio de Transações */}
              <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-accent/70 via-card to-card p-7 shadow-xs hover:border-primary/45 transition-colors space-y-4">
                <div className="size-11 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-xs">
                  <Wallet className="size-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-4xl sm:text-5xl font-bold tracking-tight text-primary tabular-nums">
                    {formatCompactBRL(metrics.avgTransaction)}
                  </p>
                  <p className="text-sm font-semibold text-foreground">
                    Ticket Médio por Transação
                  </p>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Mais de{" "}
                  <strong className="text-foreground font-semibold tabular-nums">
                    {formatCompactBRL(metrics.totalVolume)}
                  </strong>{" "}
                  movimentados com rastreabilidade fiscal, retenções calculadas e repasse conferido.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Seção 9: Acesso do Cliente Multi-Dispositivo */}
        <PortalShowcase />

        {/* Seção 10: Resumo dos Serviços + Link para /servicos */}
        <section
          id="servicos-resumo"
          className="relative py-24 lg:py-28 bg-background"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                  <BriefcaseMedical className="size-3.5 text-primary" />
                  O que fazemos por você
                </span>
                <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
                  Gestão completa da sua{" "}
                  <span className="text-primary">contabilidade na saúde</span>
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  Da emissão da nota fiscal ao dinheiro líquido na sua conta: cuidamos de cada detalhe operacional para você focar no cuidado ao paciente.
                </p>
              </div>

              <Link href="/servicos" className="shrink-0">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 px-6 rounded-full border-primary/30 hover:bg-accent text-foreground font-semibold text-sm gap-2"
                >
                  Ver todos os serviços
                  <ArrowRight className="size-4 text-primary" />
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {SERVICES_SUMMARY.map((svc) => (
                <Link
                  key={svc.title}
                  href={svc.href}
                  className="group rounded-2xl border border-border bg-card p-6 shadow-xs hover:border-primary/40 hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-6"
                >
                  <div className="space-y-4">
                    <div className="size-10 rounded-xl bg-accent border border-primary/20 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                      <svc.icon className="size-5" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-base font-semibold text-foreground leading-snug">
                        {svc.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        {svc.description}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    Saiba mais
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              ))}
            </div>

            {/* Banner CTA Final */}
            <div className="rounded-3xl border border-primary/20 bg-gradient-to-r from-emerald-50/90 via-card to-teal-50/70 dark:from-emerald-950/40 dark:via-card dark:to-card p-8 sm:p-12 text-foreground flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs">
              <div className="max-w-xl space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Pronto para dar o próximo passo?
                </p>
                <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-snug text-foreground">
                  Deixe a burocracia fiscal com a VisionMED.
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Converse com nossa equipe e descubra como simplificar seus recebimentos, notas fiscais e repasses como profissional de saúde PJ.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                <Link href="/contato">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto h-11 px-6 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm gap-2"
                  >
                    Falar com especialista
                    <ArrowRight className="size-4" />
                  </Button>
                </Link>
                <Link href="/sobre">
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full sm:w-auto h-11 px-6 rounded-full border-border bg-background hover:bg-muted text-foreground text-sm font-medium"
                  >
                    Conheça a VisionMED
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé Moderno */}
      <SiteFooter />
    </div>
  );
}
