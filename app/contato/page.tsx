import React from "react";
import { auth } from "@clerk/nextjs/server";
import { getRole } from "@/utils/roles";
import { SiteNavbar } from "@/components/site/site-navbar";
import { SiteFooter } from "@/components/site/site-footer";
import { ContactForm } from "@/components/site/contact-form";
import {
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
} from "lucide-react";
import { SITE_CONTACT } from "@/lib/site-contact";

export const metadata = {
  title: "Contato | VisionMED Contabilidade em Saúde",
  description:
    "Fale com a equipe da VisionMED e simplifique sua rotina como profissional de saúde PJ.",
};

export default async function ContatoPage() {
  const [{ userId }, role] = await Promise.all([auth(), getRole()]);
  const dashboardUrl = role ? `/${role}` : "/admin";
  const turnstileSiteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans antialiased">
      <SiteNavbar
        isAuthenticated={Boolean(userId)}
        dashboardUrl={dashboardUrl}
      />

      <main className="flex-1 pt-24 pb-20">
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-12">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-accent px-3.5 py-1 text-xs font-semibold text-accent-foreground">
              <MessageSquare className="size-3.5 text-primary" />
              Fale Conosco
            </span>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-foreground leading-[1.12]">
              Vamos conversar sobre a sua{" "}
              <span className="text-primary">tranquilidade fiscal.</span>
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              Tire suas dúvidas sobre contabilidade na saúde, emissão de NFS-e e repasses com nossa equipe especializada.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Formulário */}
            <div className="lg:col-span-7">
              <ContactForm turnstileSiteKey={turnstileSiteKey} />
            </div>

            {/* Canais de Atendimento */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-4">
                <h2 className="text-base font-semibold text-foreground">
                  Canais diretos
                </h2>

                <div className="space-y-4 text-sm">
                  <div className="flex items-start gap-3">
                    <div className="size-9 rounded-lg bg-accent text-primary flex items-center justify-center shrink-0">
                      <MessageCircle className="size-4" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">WhatsApp</p>
                      <a
                        href={SITE_CONTACT.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary transition-colors tabular-nums"
                      >
                        {SITE_CONTACT.whatsappDisplay}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="size-9 rounded-lg bg-accent text-primary flex items-center justify-center shrink-0">
                      <Mail className="size-4" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">E-mail</p>
                      <a
                        href={`mailto:${SITE_CONTACT.email}`}
                        className="text-muted-foreground hover:text-primary transition-colors"
                      >
                        {SITE_CONTACT.email}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="size-9 rounded-lg bg-accent text-primary flex items-center justify-center shrink-0">
                      <MapPin className="size-4" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">Endereço</p>
                      <p className="text-muted-foreground leading-relaxed">
                        {SITE_CONTACT.addressLine1}
                        <br />
                        {SITE_CONTACT.addressLine2}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="size-9 rounded-lg bg-accent text-primary flex items-center justify-center shrink-0">
                      <Clock className="size-4" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">
                        Horário de atendimento
                      </p>
                      <p className="text-muted-foreground tabular-nums">
                        Segunda a sexta-feira, das 08h às 18h
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
