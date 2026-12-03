"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, Send } from "lucide-react";
import { toast } from "sonner";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error("Preencha nome, e-mail e mensagem para enviar.");
      return;
    }

    setSubmitted(true);
    toast.success(
      "Mensagem recebida! Nossa equipe retornará o mais breve possível."
    );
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
            Um especialista da VisionMED analisará seu contato e responderá pelo e-mail{" "}
            <strong className="text-foreground">{email}</strong>
            {phone ? ` ou telefone ${phone}` : ""}.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setSubmitted(false);
            setMessage("");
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

      <Button
        type="submit"
        size="lg"
        className="w-full sm:w-auto h-11 px-7 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm gap-2"
      >
        <Send className="size-4" />
        Enviar mensagem
      </Button>
    </form>
  );
}
