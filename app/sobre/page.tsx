import React from "react";
import Link from "next/link";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { getRole } from "@/utils/roles";
import { SiteNavbar } from "@/components/site/site-navbar";
import { SiteFooter } from "@/components/site/site-footer";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Award,
  HeartHandshake,
  Scale,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";

export const metadata = {
  title: "Sobre a VisionMED | Contabilidade para Profissionais de Saúde",
  description:
    "Conheça a história, o propósito e os pilares da VisionMED na gestão societária, fiscal e financeira de profissionais da área da saúde.",
};

const PILLARS = [
  {
    icon: HeartHandshake,
    title: "Empatia com quem cuida",
    description:
      "Entendemos a realidade de plantões longos, múltiplos vínculos e prazos estendidos de recebimento. Nossa operação existe para tirar o peso administrativo das suas costas.",
  },
  {
    icon: Scale,
    title: "Rigor Fiscal & Tributário",
    description:
      "Atuamos em conformidade com a legislação municipal, federal e com as atualizações da Reforma Tributária (IBS/CBS), protegendo o patrimônio e a regularidade de cada profissional.",
  },
  {
    icon: Sparkles,
    title: "Transparência Radical",
    description:
      "Cada nota fiscal emitida, retenção aplicada e repasse liquidado fica visível em tempo real no Portal do Profissional — sem planilhas obscuras ou surpresas.",
  },
  {
    icon: ShieldCheck,
    title: "Segurança & Governança",
    description:
      "Certificados digitais ICP-Brasil monitorados, rastreabilidade completa de recebíveis e controle rigoroso de acesso para proteger dados clínicos e financeiros.",
  },
];

export default async function SobrePage() {
  const [{ userId }, role] = await Promise.all([auth(), getRole()]);
  const dashboardUrl = role ? `/${role}` : "/admin";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans antialiased">
      <SiteNavbar
        isAuthenticated={Boolean(userId)}
        dashboardUrl={dashboardUrl}
      />

      <main className="flex-1 pt-24 pb-20">
        {/* Hero Institucional */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-accent px-3.5 py-1 text-xs font-semibold text-accent-foreground">
                <Stethoscope className="size-3.5 text-primary" />
                Sobre a VisionMED
              </span>

              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.12]">
                Nascemos para cuidar da retaguarda de quem dedica a vida a{" "}
                <span className="text-primary">cuidar dos outros.</span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
                A <strong className="text-foreground font-semibold">VisionMED</strong> é especializada em{" "}
                <strong className="text-foreground font-semibold">contabilidade para profissionais da área da saúde</strong>. Reunimos conhecimento tributário, tecnologia proprietária e atendimento próximo para transformar a forma como médicos e especialistas faturam, acompanham e recebem sua produção.
              </p>

              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Enquanto hospitais, clínicas e operadoras exigem conformidade fiscal rigorosa para liberar pagamentos, o profissional de saúde raramente tem tempo para lidar com emissão de NFS-e, códigos tributários, retenções na fonte e conciliações bancárias. É exatamente nessa ponte que atuamos.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link href="/servicos">
                  <Button
                    size="lg"
                    className="h-11 px-6 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm gap-2"
                  >
                    Conhecer nossos serviços
                    <ArrowRight className="size-4" />
                  </Button>
                </Link>
                <Link href="/contato">
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-11 px-6 rounded-full text-sm font-medium"
                  >
                    Falar com nossa equipe
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-border shadow-lg">
                <Image
                  src="/site/story-7.jpg"
                  alt="Profissional de saúde em ambiente tranquilo e iluminado"
                  fill
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 40vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                <div className="absolute bottom-5 inset-x-5 rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/15 p-4 text-white">
                  <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                    <Award className="size-3.5" />
                    Nosso Compromisso
                  </p>
                  <p className="text-xs sm:text-sm text-slate-200 mt-1 leading-relaxed">
                    Menos burocracia, zero surpresas fiscais e total clareza sobre cada real produzido.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pilares */}
        <section className="py-16 lg:py-24 bg-muted/35 border-y border-border/70">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Nossos Pilares
              </span>
              <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-foreground">
                O que sustenta cada operação na VisionMED
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-2xl border border-border bg-card p-7 shadow-xs space-y-4"
                >
                  <div className="size-11 rounded-xl bg-accent border border-primary/20 flex items-center justify-center text-primary">
                    <pillar.icon className="size-5" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-semibold text-foreground">
                      {pillar.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Final */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 lg:pt-20">
          <div className="rounded-3xl border border-primary/25 bg-accent/50 p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="max-w-xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Quer conhecer como podemos apoiar a sua carreira?
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Agende uma conversa rápida com nossa equipe e entenda o modelo ideal para sua especialidade e rotina de atendimento.
              </p>
            </div>
            <Link href="/contato" className="shrink-0">
              <Button
                size="lg"
                className="h-11 px-6 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm gap-2"
              >
                Entrar em contato
                <ArrowRight className="size-4" />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
