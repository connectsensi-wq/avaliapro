import React from "react";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { getRole } from "@/utils/roles";
import { SiteNavbar } from "@/components/site/site-navbar";
import { SiteFooter } from "@/components/site/site-footer";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  BriefcaseMedical,
  CheckCircle2,
  FileCheck2,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";

export const metadata = {
  title: "Serviços | VisionMED Contabilidade em Saúde",
  description:
    "Conheça em detalhes os serviços da VisionMED: contabilidade médica estruturada, emissão e gestão de NFS-e, rateio transparente de repasses e conformidade fiscal.",
};

const DETAILED_SERVICES = [
  {
    id: "contabilidade",
    icon: BriefcaseMedical,
    badge: "Contabilidade em Saúde",
    title: "Contabilidade Médica & Profissionais da Saúde",
    description:
      "Estruturamos sua atuação como pessoa jurídica para prestação de serviços em hospitais, clínicas e operadoras, com foco em segurança jurídica e eficiência tributária.",
    bullets: [
      "Integração ágil para médicos, psicólogos, fisioterapeutas, fonoaudiólogos e demais profissionais de saúde",
      "Enquadramento adequado de códigos de serviço da saúde (LC 116 / cTribNac / NBS)",
      "Acompanhamento próximo da entrada ao dia a dia operacional",
    ],
  },
  {
    id: "nfse",
    icon: FileCheck2,
    badge: "Faturamento Automatizado",
    title: "Emissão & Gestão Completa de NFS-e",
    description:
      "Emitimos e acompanhamos suas notas fiscais de serviço no padrão municipal e nacional, com validações automáticas para evitar rejeições e atrasos no pagamento.",
    bullets: [
      "Emissão integrada com prefeituras e Ambiente Nacional da NFS-e",
      "Cálculo preciso de retenções (ISS, IRRF, PIS, COFINS, CSLL, INSS) e adequação à Reforma Tributária (IBS/CBS)",
      "Notificação imediata ao profissional assim que cada NFS-e é autorizada",
    ],
  },
  {
    id: "repasses",
    icon: Wallet,
    badge: "Clareza Financeira",
    title: "Conciliação de Recebíveis & Repasses Transparentes",
    description:
      "Controlamos cada título a receber junto aos tomadores e realizamos o rateio exato da produção quando há múltiplos profissionais em uma mesma nota fiscal.",
    bullets: [
      "Acompanhamento de recebimentos parciais, retenções efetivas e divergências",
      "Rateio individual por profissional com dedução transparente da taxa administrativa",
      "Alerta automático no portal assim que o repasse é liquidado",
    ],
  },
  {
    id: "conformidade",
    icon: ShieldCheck,
    badge: "Governança & Tecnologia",
    title: "Conformidade Fiscal, Certificados A1 & Portal Exclusivo",
    description:
      "Monitoramos certificados digitais ICP-Brasil, projeções de tributos e oferecemos acesso individualizado ao Portal do Profissional em qualquer dispositivo.",
    bullets: [
      "Alertas preventivos de vencimento de certificados digitais A1/A3",
      "Projeção de impostos e relatórios gerenciais organizados por competência",
      "Portal Mobile-First com gráfico anual de produção e histórico de notas",
    ],
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Diagnóstico & Alinhamento",
    description:
      "Entendemos sua especialidade, hospitais/clínicas onde atua e o volume previsto de faturamento.",
  },
  {
    step: "02",
    title: "Onboarding Simplificado",
    description:
      "Organizamos cadastro, dados bancários/PIX, documentação e liberamos seu acesso ao Portal do Profissional.",
  },
  {
    step: "03",
    title: "Faturamento & Acompanhamento",
    description:
      "Cuidamos da emissão das NFS-e, controle de retenções e conciliação junto aos tomadores de serviço.",
  },
  {
    step: "04",
    title: "Repasse Claro na Sua Conta",
    description:
      "Você recebe notificação da baixa e consulta sua produção bruta e valor líquido recebido a qualquer momento.",
  },
];

export default async function ServicosPage() {
  const [{ userId }, role] = await Promise.all([auth(), getRole()]);
  const dashboardUrl = role ? `/${role}` : "/admin";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans antialiased">
      <SiteNavbar
        isAuthenticated={Boolean(userId)}
        dashboardUrl={dashboardUrl}
      />

      <main className="flex-1 pt-24 pb-20">
        {/* Cabeçalho */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="max-w-3xl space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-accent px-3.5 py-1 text-xs font-semibold text-accent-foreground">
              <BriefcaseMedical className="size-3.5 text-primary" />
              Nossos Serviços
            </span>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.12]">
              Tudo o que o profissional de saúde PJ precisa —{" "}
              <span className="text-primary">em um só lugar.</span>
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              Eliminamos o atrito entre a sua prática clínica e a gestão fiscal. Conheça cada frente de atuação da VisionMED.
            </p>
          </div>
        </section>

        {/* Lista Detalhada de Serviços */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {DETAILED_SERVICES.map((svc) => (
              <div
                key={svc.id}
                id={svc.id}
                className="scroll-mt-24 rounded-3xl border border-border bg-card p-7 sm:p-8 shadow-xs hover:border-primary/35 transition-colors flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="size-11 rounded-xl bg-accent border border-primary/20 flex items-center justify-center text-primary">
                      <svc.icon className="size-5" />
                    </div>
                    <span className="rounded-full bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
                      {svc.badge}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-xl font-semibold text-foreground leading-snug">
                      {svc.title}
                    </h2>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {svc.description}
                    </p>
                  </div>

                  <ul className="space-y-2.5 pt-2">
                    {svc.bullets.map((b) => (
                      <li
                        key={b}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-foreground/90"
                      >
                        <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Como Funciona (4 Passos) */}
        <section className="py-16 lg:py-24 bg-muted/35 border-y border-border/70">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Como funciona na prática
              </span>
              <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-foreground">
                Simples do início ao repasse
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3"
                >
                  <span className="text-2xl font-bold text-primary/80 tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Final */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 lg:pt-20">
          <div className="rounded-3xl border border-primary/20 bg-gradient-to-r from-emerald-50/90 via-card to-teal-50/70 dark:from-emerald-950/40 dark:via-card dark:to-card p-8 sm:p-12 text-foreground flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs">
            <div className="max-w-xl space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Smartphone className="size-3.5" />
                Atendimento Personalizado
              </span>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Quer começar com a VisionMED?
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Fale com nossa equipe agora mesmo e receba uma orientação sob medida para sua rotina de plantões e atendimentos.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Link href="/contato">
                <Button
                  size="lg"
                  className="w-full sm:w-auto h-11 px-6 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm gap-2"
                >
                  Solicitar contato
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link href="/sign-in">
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto h-11 px-6 rounded-full border-border bg-background hover:bg-muted text-foreground text-sm"
                >
                  Já sou cliente
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
