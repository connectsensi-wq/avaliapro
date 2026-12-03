import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { SITE_CONTACT } from "@/lib/site-contact";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative bg-muted/45 dark:bg-card text-muted-foreground border-t border-border">
      {/* Linha sutil de destaque esmeralda no topo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        {/* Bloco superior: Marca + Colunas */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Coluna Marca */}
          <div className="lg:col-span-5 space-y-6">
            <Link href="/" className="inline-flex items-center">
              <Image
                src="/logohorizontal.png"
                alt="VisionMED"
                width={185}
                height={46}
                className="h-9 w-auto object-contain"
              />
            </Link>

            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-md">
              Especialistas em{" "}
              <strong className="text-foreground font-semibold">
                contabilidade para profissionais da área de saúde
              </strong>
              . Cuidamos da sua estrutura societária, emissão de NFS-e, retenções fiscais e transparência nos repasses para que você foque no que realmente importa: seus pacientes e sua qualidade de vida.
            </p>

            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-foreground">
              <ShieldCheck className="size-3.5 shrink-0 text-primary" />
              Conformidade fiscal, LGPD e Certificação Digital ICP-Brasil
            </div>
          </div>

          {/* Navegação */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Institucional
            </h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link
                  href="/"
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  Início
                </Link>
              </li>
              <li>
                <Link
                  href="/sobre"
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  Sobre a VisionMED
                </Link>
              </li>
              <li>
                <Link
                  href="/servicos"
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  Nossos Serviços
                </Link>
              </li>
              <li>
                <Link
                  href="/contato"
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  Fale Conosco
                </Link>
              </li>
            </ul>
          </div>

          {/* Soluções */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Soluções PJ
            </h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link
                  href="/servicos#contabilidade"
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  Contabilidade Médica
                </Link>
              </li>
              <li>
                <Link
                  href="/servicos#nfse"
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  Gestão de NFS-e
                </Link>
              </li>
              <li>
                <Link
                  href="/servicos#repasses"
                  className="text-muted-foreground hover:text-primary transition-colors"
                >
                  Repasses &amp; Rateio
                </Link>
              </li>
              <li>
                <Link
                  href="/sign-in"
                  className="inline-flex items-center gap-1 text-primary hover:text-primary/80 font-medium transition-colors"
                >
                  Portal do Profissional
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Atendimento */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Atendimento
            </h3>
            <ul className="space-y-3.5 text-sm text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <MapPin className="size-4 text-primary shrink-0 mt-0.5" />
                <span>
                  {SITE_CONTACT.addressFull}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="size-4 text-primary shrink-0" />
                <a
                  href={`mailto:${SITE_CONTACT.email}`}
                  className="hover:text-foreground transition-colors"
                >
                  {SITE_CONTACT.email}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <MessageCircle className="size-4 text-primary shrink-0" />
                <a
                  href={SITE_CONTACT.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground transition-colors tabular-nums"
                >
                  WhatsApp: {SITE_CONTACT.whatsappDisplay}
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Barra inferior */}
        <div className="mt-16 pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p>
            &copy; {year} VisionMED Gestão &amp; Contabilidade em Saúde. Todos os direitos reservados.
          </p>
          <div className="flex items-center gap-5">
            <Link href="/sobre" className="hover:text-foreground transition-colors">
              Transparência
            </Link>
            <Link href="/contato" className="hover:text-foreground transition-colors">
              Suporte ao Médico
            </Link>
            <Link href="/sign-in" className="hover:text-primary transition-colors">
              Acesso Restrito
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
