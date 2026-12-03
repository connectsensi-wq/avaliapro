import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  FileCheck2,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";

const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="min-h-screen w-full flex bg-background text-foreground overflow-hidden font-sans antialiased">
      {/* Coluna Esquerda: Formulário de Acesso */}
      <div className="w-full md:w-1/2 min-h-screen flex flex-col justify-between p-6 sm:p-10 lg:p-12 z-10 relative bg-background border-r border-border">
        {/* Topo */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center transition-opacity hover:opacity-90"
          >
            <Image
              src="/logohorizontal.png"
              alt="VisionMED"
              width={165}
              height={42}
              className="h-8 w-auto object-contain"
              priority
            />
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card hover:bg-muted px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            Voltar ao site
          </Link>
        </div>

        {/* Formulário Central */}
        <div className="my-auto py-8 flex flex-col items-center justify-center">
          {children}
        </div>

        {/* Rodapé discreto */}
        <div className="text-xs text-muted-foreground text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-border pt-4">
          <p>&copy; {new Date().getFullYear()} VisionMED Contabilidade em Saúde</p>
          <p className="inline-flex items-center gap-1.5 text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" />
            Ambiente Seguro
          </p>
        </div>
      </div>

      {/* Coluna Direita: Vitrine Editorial Clara */}
      <div className="hidden md:flex md:w-1/2 relative min-h-screen items-center justify-center p-10 lg:p-14 overflow-hidden bg-muted/30">
        {/* Fotografia Editorial Exclusiva da Tela de Login */}
        <Image
          src="/site/auth-bg.jpg"
          alt="VisionMED Contabilidade em Saúde"
          fill
          priority
          sizes="50vw"
          className="object-cover object-center"
        />

        {/* Vinheta Editorial Clara Sutil */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-white/88 via-white/74 to-emerald-50/55 dark:from-slate-950/90 dark:via-slate-950/78 dark:to-emerald-950/50"
        />

        {/* Conteúdo Institucional */}
        <div className="relative z-10 max-w-lg space-y-6 text-left">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 dark:bg-slate-900/75 border border-emerald-700/20 dark:border-white/15 text-emerald-800 dark:text-emerald-300 text-xs font-semibold backdrop-blur-md shadow-2xs">
            <Stethoscope className="size-3.5 text-emerald-700 dark:text-emerald-300" />
            Portal VisionMED
          </div>

          <div className="space-y-3">
            <h2 className="text-3xl lg:text-4xl font-semibold tracking-tight text-slate-950 dark:text-white leading-[1.15]">
              Contabilidade, NFS-e e{" "}
              <span className="text-emerald-700 dark:text-emerald-300">
                repasses em um só lugar.
              </span>
            </h2>

            <p className="text-slate-700 dark:text-slate-200 text-sm lg:text-base leading-relaxed">
              Acesse sua área exclusiva para acompanhar sua produção anual, notas fiscais emitidas e valores líquidos recebidos com total transparência.
            </p>
          </div>

          {/* Destaques */}
          <div className="space-y-3 pt-5 border-t border-slate-900/10 dark:border-white/15">
            <div className="flex items-start gap-3 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
              <div className="mt-0.5 size-6 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-emerald-700/20 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0 shadow-2xs">
                <FileCheck2 className="size-3.5" />
              </div>
              <span>Acompanhamento de NFS-e e produção mensal em tempo real</span>
            </div>

            <div className="flex items-start gap-3 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
              <div className="mt-0.5 size-6 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-emerald-700/20 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0 shadow-2xs">
                <Building2 className="size-3.5" />
              </div>
              <span>Rateio multi-profissional claro e demonstrativo por nota</span>
            </div>

            <div className="flex items-start gap-3 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
              <div className="mt-0.5 size-6 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-emerald-700/20 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0 shadow-2xs">
                <ShieldCheck className="size-3.5" />
              </div>
              <span>Acesso protegido com autenticação segura Clerk</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
