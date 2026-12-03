"use client";

import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { SITE_CONTACT } from "@/lib/site-contact";

declare global {
  interface Window {
    turnstile?: {
      ready?: (cb: () => void) => void;
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          theme?: "light" | "dark" | "auto";
          language?: string;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface ContactFormProps {
  turnstileSiteKey?: string;
}

const TURNSTILE_SCRIPT_ID = "cf-turnstile-script";

export function ContactForm({ turnstileSiteKey = "" }: ContactFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot anti-spam
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileFailed, setTurnstileFailed] = useState(false);
  const [humanChecked, setHumanChecked] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [fallbackWhatsapp, setFallbackWhatsapp] = useState(false);

  const startedAtRef = useRef<number>(0);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  const cleanSiteKey = turnstileSiteKey.trim();
  const usesTurnstile = Boolean(cleanSiteKey) && !turnstileFailed;

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (!usesTurnstile || !cleanSiteKey) return;

    let cancelled = false;

    const renderWidget = () => {
      if (cancelled) return;
      const container = turnstileContainerRef.current;
      const ts = window.turnstile;
      if (!container || !ts || turnstileWidgetIdRef.current) return;

      const doRender = () => {
        if (cancelled || !turnstileContainerRef.current || turnstileWidgetIdRef.current) {
          return;
        }
        try {
          turnstileWidgetIdRef.current = ts.render(
            turnstileContainerRef.current,
            {
              sitekey: cleanSiteKey,
              theme: "auto",
              language: "pt-BR",
              callback: (token: string) => setTurnstileToken(token),
              "expired-callback": () => setTurnstileToken(""),
              "error-callback": () => {
                setTurnstileToken("");
              },
            }
          );
        } catch (err) {
          console.error("[Turnstile] Erro ao renderizar widget:", err);
          setTurnstileFailed(true);
        }
      };

      if (typeof ts.ready === "function") {
        try {
          ts.ready(doRender);
        } catch {
          doRender();
        }
      } else {
        doRender();
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = document.getElementById(
        TURNSTILE_SCRIPT_ID
      ) as HTMLScriptElement | null;

      const onLoad = () => renderWidget();
      const onError = () => {
        if (!cancelled) setTurnstileFailed(true);
      };

      if (!script) {
        script = document.createElement("script");
        script.id = TURNSTILE_SCRIPT_ID;
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.addEventListener("load", onLoad);
        script.addEventListener("error", onError);
        document.head.appendChild(script);
      } else {
        script.addEventListener("load", onLoad);
        script.addEventListener("error", onError);
      }

      return () => {
        cancelled = true;
        script?.removeEventListener("load", onLoad);
        script?.removeEventListener("error", onError);
        if (turnstileWidgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(turnstileWidgetIdRef.current);
          } catch {
            // Ignora erro de cleanup do Turnstile
          }
          turnstileWidgetIdRef.current = null;
        }
      };
    }

    return () => {
      cancelled = true;
      if (turnstileWidgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // Ignora erro de cleanup do Turnstile
        }
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [usesTurnstile, cleanSiteKey]);

  const buildWhatsappDirectUrl = () => {
    const text = [
      `Olá, VisionMED! Meu nome é ${name}.`,
      specialty ? `Especialidade: ${specialty}` : "",
      `E-mail: ${email}`,
      phone ? `Telefone: ${phone}` : "",
      `Mensagem: ${message}`,
    ]
      .filter(Boolean)
      .join("\n");
    return `https://wa.me/${SITE_CONTACT.whatsappRaw}?text=${encodeURIComponent(text)}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error("Preencha nome, e-mail e mensagem para enviar.");
      return;
    }

    if (usesTurnstile && !turnstileToken) {
      toast.error("Conclua a verificação 'Não sou um robô' antes de enviar.");
      return;
    }

    if (!usesTurnstile && !humanChecked) {
      toast.error("Marque a caixa 'Não sou um robô' antes de enviar.");
      return;
    }

    setIsSending(true);
    setFallbackWhatsapp(false);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          specialty,
          message,
          website,
          turnstileToken: usesTurnstile ? turnstileToken : undefined,
          humanVerified: !usesTurnstile ? humanChecked : undefined,
          startedAt: startedAtRef.current,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data?.notConfigured) {
          setFallbackWhatsapp(true);
        }
        if (usesTurnstile && turnstileWidgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.reset(turnstileWidgetIdRef.current);
          } catch {
            // Ignora erro ao resetar widget
          }
          setTurnstileToken("");
        }
        throw new Error(
          data?.error || "Não foi possível enviar sua mensagem agora."
        );
      }

      setSubmitted(true);
      toast.success(
        "Mensagem enviada com sucesso! Nossa equipe retornará em breve."
      );
    } catch (error: any) {
      toast.error(error?.message || "Erro ao enviar mensagem.");
    } finally {
      setIsSending(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-3xl border border-primary/30 bg-accent/50 p-8 sm:p-10 text-center space-y-4">
        <div className="mx-auto size-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center">
          <CheckCircle2 className="size-6" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-xl font-semibold text-foreground">
            Recebemos sua mensagem, {name.split(" ")[0]}!
          </h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
            Sua mensagem foi encaminhada para{" "}
            <strong className="text-foreground">{SITE_CONTACT.email}</strong>.
            Um especialista da VisionMED responderá para{" "}
            <strong className="text-foreground">{email}</strong>
            {phone ? ` ou WhatsApp ${phone}` : ""}.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setSubmitted(false);
            setMessage("");
            setHumanChecked(false);
            setTurnstileToken("");
          }}
          className="rounded-full px-5 text-xs"
        >
          Enviar outra mensagem
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-5"
    >
      {/* Campo oculto anti-spam (honeypot) */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground">
          Envie uma mensagem
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Conte um pouco sobre sua especialidade e rotina — responderemos rapidamente.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="contact-name" className="text-xs font-medium">
            Nome completo *
          </Label>
          <Input
            id="contact-name"
            name="name"
            autoComplete="name"
            required
            placeholder="Ex.: Dra. Mariana Silva"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 rounded-xl text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contact-email" className="text-xs font-medium">
            E-mail *
          </Label>
          <Input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="voce@exemplo.com.br"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 rounded-xl text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contact-phone" className="text-xs font-medium">
            WhatsApp / Telefone
          </Label>
          <Input
            id="contact-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="(81) 99999-9999"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-10 rounded-xl text-sm tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contact-specialty" className="text-xs font-medium">
            Especialidade / Área
          </Label>
          <Input
            id="contact-specialty"
            name="specialty"
            placeholder="Ex.: Anestesiologia, Psicologia, Clínica Médica..."
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className="h-10 rounded-xl text-sm"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contact-message" className="text-xs font-medium">
          Como podemos ajudar? *
        </Label>
        <Textarea
          id="contact-message"
          name="message"
          required
          rows={4}
          placeholder="Conte em quantos hospitais/clínicas você atua ou qual sua principal necessidade hoje..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="rounded-xl text-sm resize-none"
        />
      </div>

      {/* Proteção Anti-Robô: Cloudflare Turnstile (quando configurado) ou Checkbox de Verificação Humana */}
      <div className="pt-1">
        {usesTurnstile ? (
          <div ref={turnstileContainerRef} className="min-h-[65px]" />
        ) : (
          <label
            htmlFor="contact-human-check"
            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 cursor-pointer select-none hover:border-primary/40 transition-colors max-w-xs"
          >
            <div className="flex items-center gap-3">
              <Checkbox
                id="contact-human-check"
                checked={humanChecked}
                onCheckedChange={(checked) => setHumanChecked(Boolean(checked))}
              />
              <span className="text-xs sm:text-sm font-medium text-foreground">
                Não sou um robô
              </span>
            </div>
            <ShieldCheck className="size-4 text-primary shrink-0" />
          </label>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          size="lg"
          disabled={
            isSending || (usesTurnstile ? !turnstileToken : !humanChecked)
          }
          className="w-full sm:w-auto h-11 px-7 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm gap-2"
        >
          {isSending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Enviando...
            </>
          ) : (
            <>
              <Send className="size-4" />
              Enviar mensagem
            </>
          )}
        </Button>

        {fallbackWhatsapp && (
          <a
            href={buildWhatsappDirectUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto"
          >
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full sm:w-auto h-11 px-6 rounded-full border-emerald-600/35 text-emerald-700 dark:text-emerald-300 hover:bg-accent text-sm font-semibold gap-2"
            >
              <MessageCircle className="size-4" />
              Enviar esta mensagem no WhatsApp
            </Button>
          </a>
        )}
      </div>
    </form>
  );
}
