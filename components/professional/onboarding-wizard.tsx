"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { UserButton, useUser } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addressTypes, pixKeyTypes, states } from "@/lib/utils";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  Moon,
  Search,
  Sparkles,
  Sun,
  User,
} from "lucide-react";

interface SpecialtyOption {
  id: string;
  name: string;
}

interface OnboardingFormState {
  specialtyId: string;
  registration_number: string;
  phone: string; // somente dígitos
  cep: string; // somente dígitos
  address_type: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  bank: string;
  agency: string;
  account: string;
  account_type: string;
  pix_key_type: string;
  pix_key: string;
}

interface OnboardingWizardProps {
  onComplete: () => void;
}

/** Formata apenas para visualização: (##) #####-#### ou (##) ####-#### */
function formatPhoneMask(digits: string): string {
  const clean = digits.replace(/\D/g, "").slice(0, 11);
  if (clean.length === 0) return "";
  if (clean.length <= 2) return `(${clean}`;
  if (clean.length <= 6) return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
  if (clean.length <= 10) {
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 6)}-${clean.slice(6)}`;
  }
  return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
}

/** Formata CEP apenas para visualização: #####-### */
function formatCepMask(digits: string): string {
  const clean = digits.replace(/\D/g, "").slice(0, 8);
  if (clean.length <= 5) return clean;
  return `${clean.slice(0, 5)}-${clean.slice(5)}`;
}

/** Detecta tipo de logradouro a partir do texto retornado pelo ViaCEP */
function detectAddressType(street: string): string {
  const normalized = street
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (normalized.startsWith("avenida ") || normalized.startsWith("av ") || normalized.startsWith("av. ")) {
    return "avenida";
  }
  if (normalized.startsWith("rua ") || normalized.startsWith("r ") || normalized.startsWith("r. ")) {
    return "rua";
  }
  if (normalized.startsWith("travessa ") || normalized.startsWith("tv ")) return "travessa";
  if (normalized.startsWith("alameda ")) return "alameda";
  if (normalized.startsWith("estrada ")) return "estrada";
  if (normalized.startsWith("rodovia ")) return "rodovia";
  if (normalized.startsWith("praca ")) return "praca";
  if (normalized.startsWith("quadra ")) return "quadra";
  if (normalized.startsWith("loteamento ")) return "loteamento";
  return "";
}

const STEPS = [
  { id: 1, label: "Dados Pessoais", shortLabel: "Pessoais", icon: User },
  { id: 2, label: "Endereço", shortLabel: "Endereço", icon: MapPin },
  { id: 3, label: "Financeiro", shortLabel: "Financeiro", icon: CreditCard },
] as const;

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const { user: clerkUser } = useUser();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSearchingCep, setIsSearchingCep] = useState(false);

  const [professionalName, setProfessionalName] = useState("Profissional");
  const [specialties, setSpecialties] = useState<SpecialtyOption[]>([]);
  const lastFetchedCepRef = useRef<string>("");

  const [form, setForm] = useState<OnboardingFormState>({
    specialtyId: "",
    registration_number: "",
    phone: "",
    cep: "",
    address_type: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
    bank: "",
    agency: "",
    account: "",
    account_type: "",
    pix_key_type: "",
    pix_key: "",
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/professional/onboarding");
        if (!res.ok) throw new Error("Falha ao carregar dados iniciais");
        const data = await res.json();
        if (!active) return;

        if (!data.onboardingRequired) {
          onComplete();
          return;
        }

        if (data.professional?.name) {
          setProfessionalName(data.professional.name);
        }
        if (Array.isArray(data.specialties)) {
          setSpecialties(data.specialties);
        }
        if (data.professional) {
          const p = data.professional;
          setForm({
            specialtyId: p.specialtyId || "",
            registration_number: p.registration_number || "",
            phone: (p.phone || "").replace(/\D/g, "").slice(0, 11),
            cep: (p.cep || "").replace(/\D/g, "").slice(0, 8),
            address_type: p.address_type || "",
            street: p.street || "",
            number: p.number || "",
            complement: p.complement || "",
            neighborhood: p.neighborhood || "",
            city: p.city || "",
            state: p.state || "",
            bank: p.bank || "",
            agency: p.agency || "",
            account: p.account || "",
            account_type: p.account_type || "",
            pix_key_type: p.pix_key_type || "",
            pix_key: p.pix_key || "",
          });
          if (p.cep && p.cep.replace(/\D/g, "").length === 8) {
            lastFetchedCepRef.current = p.cep.replace(/\D/g, "");
          }
        }
      } catch (err) {
        console.error("Erro ao carregar onboarding:", err);
        toast.error("Não foi possível carregar seus dados. Tente recarregar a página.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [onComplete]);

  const setField = <K extends keyof OnboardingFormState>(
    key: K,
    value: OnboardingFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const fetchViaCep = async (cepDigits: string, silentError = false) => {
    if (cepDigits.length !== 8) {
      if (!silentError) {
        toast.error("Digite um CEP válido com 8 dígitos.");
      }
      return;
    }

    setIsSearchingCep(true);
    lastFetchedCepRef.current = cepDigits;
    try {
      const res = await fetch(`/api/viacep?cep=${cepDigits}`);
      const data = await res.json();
      if (!res.ok) {
        if (!silentError) toast.error(data.error || "CEP não encontrado.");
        return;
      }

      const detectedType = data.street ? detectAddressType(data.street) : "";
      setForm((prev) => ({
        ...prev,
        street: data.street || prev.street,
        neighborhood: data.neighborhood || prev.neighborhood,
        city: data.city || prev.city,
        state: data.state || prev.state,
        complement: data.complement || prev.complement,
        address_type: prev.address_type || detectedType,
      }));
      toast.success("Endereço preenchido automaticamente!");
    } catch (err) {
      console.error("Erro ao consultar ViaCEP:", err);
      if (!silentError) toast.error("Erro ao consultar o CEP.");
    } finally {
      setIsSearchingCep(false);
    }
  };

  const handleCepChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    setField("cep", digits);
    if (digits.length === 8 && digits !== lastFetchedCepRef.current) {
      fetchViaCep(digits, false);
    }
  };

  // Status dos blocos financeiros
  const bankHasAny = Boolean(
    form.bank.trim() || form.agency.trim() || form.account.trim() || form.account_type
  );
  const bankComplete = Boolean(
    form.bank.trim() && form.agency.trim() && form.account.trim() && form.account_type
  );
  const pixHasAny = Boolean(form.pix_key_type || form.pix_key.trim());
  const pixComplete = Boolean(form.pix_key_type && form.pix_key.trim());

  const validateStep1 = () => {
    if (!form.specialtyId) {
      toast.error("Selecione sua especialidade.");
      return false;
    }
    if (!form.registration_number.trim()) {
      toast.error("Informe seu registro profissional.");
      return false;
    }
    if (form.phone.length < 10 || form.phone.length > 11) {
      toast.error("Informe um telefone válido com DDD (10 ou 11 números).");
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (form.cep.length !== 8) {
      toast.error("Informe um CEP válido com 8 dígitos.");
      return false;
    }
    if (!form.street.trim()) {
      toast.error("Informe o logradouro.");
      return false;
    }
    if (!form.number.trim()) {
      toast.error("Informe o número do endereço.");
      return false;
    }
    if (!form.neighborhood.trim()) {
      toast.error("Informe o bairro.");
      return false;
    }
    if (!form.city.trim()) {
      toast.error("Informe a cidade.");
      return false;
    }
    if (!form.state) {
      toast.error("Selecione o estado (UF).");
      return false;
    }
    return true;
  };

  const validateStep3 = () => {
    if (!bankComplete && !pixComplete) {
      toast.error(
        "Preencha os dados completos da Conta Bancária ou os dados do PIX (pelo menos um dos dois blocos)."
      );
      return false;
    }
    if (bankHasAny && !bankComplete) {
      toast.error(
        "Complete todos os campos da Conta Bancária ou deixe o bloco em branco."
      );
      return false;
    }
    if (pixHasAny && !pixComplete) {
      toast.error(
        "Complete o Tipo de Chave e a Chave PIX, ou deixe o bloco PIX em branco."
      );
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (step === 2 && validateStep2()) {
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBack = () => {
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      setStep(2);
      return;
    }
    if (!validateStep3()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/professional/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao concluir cadastro.");
      }
      toast.success("Cadastro concluído! Bem-vindo ao Portal VisionMED.");
      onComplete();
    } catch (err: any) {
      console.error("Erro ao salvar onboarding:", err);
      toast.error(err?.message || "Erro ao salvar cadastro.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayName =
    [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ").trim() ||
    clerkUser?.fullName?.trim() ||
    clerkUser?.username ||
    professionalName.split(/\s+/).slice(0, 2).join(" ") ||
    "Profissional";
  const progressPercent = (step / 3) * 100;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col">
      {/* Top Bar minimalista */}
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md border-b border-border">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Image
              src="/logohorizontal.png"
              alt="VisionMED"
              width={130}
              height={32}
              className="h-6 w-auto object-contain"
              priority
            />
          </div>

          <div className="flex items-center gap-1.5">
            {mounted && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="h-9 w-9 rounded-full text-muted-foreground hover:text-foreground"
                aria-label="Alternar tema"
              >
                {theme === "dark" ? (
                  <Sun className="size-4" />
                ) : (
                  <Moon className="size-4" />
                )}
              </Button>
            )}
            <UserButton />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6 pb-28">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-primary" />
            <p className="text-xs font-medium">Preparando seu primeiro acesso...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Cabeçalho de boas-vindas */}
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-semibold">
                <Sparkles className="size-3.5" />
                Primeiro Acesso • Etapa {step} de 3
              </div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Olá, {displayName}!
              </h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Complete seus dados para liberar o acesso ao seu painel de produção e repasses.
              </p>
            </div>

            {/* Indicador de Progresso */}
            <div className="space-y-3">
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {STEPS.map((s) => {
                  const Icon = s.icon;
                  const isActive = step === s.id;
                  const isDone = step > s.id;
                  return (
                    <div
                      key={s.id}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-medium transition-colors ${
                        isActive
                          ? "bg-primary/10 border-primary/40 text-primary"
                          : isDone
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                            : "bg-card border-border text-muted-foreground"
                      }`}
                    >
                      {isDone ? (
                        <Check className="size-3.5 shrink-0" />
                      ) : (
                        <Icon className="size-3.5 shrink-0" />
                      )}
                      <span className="truncate">{s.shortLabel}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ETAPA 1: DADOS PESSOAIS */}
            {step === 1 && (
              <section className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm">
                <div className="space-y-0.5 border-b border-border pb-3">
                  <h2 className="text-sm font-bold text-foreground">
                    1. Dados Pessoais
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Informe sua especialidade, registro profissional e telefone para contato.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ob_specialty" className="text-xs font-medium text-foreground">
                    Especialidade <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={form.specialtyId}
                    onValueChange={(v) => setField("specialtyId", v)}
                  >
                    <SelectTrigger
                      id="ob_specialty"
                      className="h-11 w-full rounded-xl bg-background border-border text-sm"
                    >
                      <SelectValue placeholder="Selecione sua especialidade..." />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border max-h-72">
                      {specialties.map((s) => (
                        <SelectItem key={s.id} value={s.id} className="text-sm py-2.5">
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ob_reg" className="text-xs font-medium text-foreground">
                    Registro Profissional <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="ob_reg"
                    value={form.registration_number}
                    onChange={(e) => setField("registration_number", e.target.value)}
                    placeholder="Ex: CRM-PE 12345, CREFITO, CRP..."
                    className="h-11 rounded-xl bg-background border-border text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ob_phone" className="text-xs font-medium text-foreground">
                    Telefone (WhatsApp / Celular) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="ob_phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    value={formatPhoneMask(form.phone)}
                    onChange={(e) => {
                      const onlyDigits = e.target.value.replace(/\D/g, "").slice(0, 11);
                      setField("phone", onlyDigits);
                    }}
                    placeholder="(81) 99999-9999"
                    className="h-11 rounded-xl bg-background border-border text-sm tabular-nums"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Digite apenas números (com DDD).
                  </p>
                </div>
              </section>
            )}

            {/* ETAPA 2: ENDEREÇO */}
            {step === 2 && (
              <section className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm">
                <div className="space-y-0.5 border-b border-border pb-3">
                  <h2 className="text-sm font-bold text-foreground">
                    2. Endereço
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Digite o CEP para preenchermos seu endereço automaticamente.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ob_cep" className="text-xs font-medium text-foreground">
                    CEP <span className="text-destructive">*</span>
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="ob_cep"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={formatCepMask(form.cep)}
                      onChange={(e) => handleCepChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          fetchViaCep(form.cep, false);
                        }
                      }}
                      placeholder="00000-000"
                      className="h-11 flex-1 rounded-xl bg-background border-border text-sm tabular-nums"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fetchViaCep(form.cep, false)}
                      disabled={isSearchingCep || form.cep.length !== 8}
                      className="h-11 px-4 rounded-xl text-xs font-semibold shrink-0"
                    >
                      {isSearchingCep ? (
                        <Loader2 className="size-4 animate-spin text-primary" />
                      ) : (
                        <>
                          <Search className="size-4 mr-1.5 text-primary" />
                          Buscar
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob_addr_type" className="text-xs font-medium text-foreground">
                      Tipo
                    </Label>
                    <Select
                      value={form.address_type}
                      onValueChange={(v) => setField("address_type", v)}
                    >
                      <SelectTrigger
                        id="ob_addr_type"
                        className="h-11 w-full rounded-xl bg-background border-border text-sm"
                      >
                        <SelectValue placeholder="Rua / Av..." />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border">
                        {addressTypes.map((a) => (
                          <SelectItem key={a.value} value={a.value} className="text-sm">
                            {a.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="ob_street" className="text-xs font-medium text-foreground">
                      Logradouro <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="ob_street"
                      value={form.street}
                      onChange={(e) => setField("street", e.target.value)}
                      placeholder="Nome da rua, avenida..."
                      className="h-11 rounded-xl bg-background border-border text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ob_number" className="text-xs font-medium text-foreground">
                      Número <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="ob_number"
                      value={form.number}
                      onChange={(e) => setField("number", e.target.value)}
                      placeholder="Ex: 120"
                      className="h-11 rounded-xl bg-background border-border text-sm tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ob_comp" className="text-xs font-medium text-foreground">
                      Complemento
                    </Label>
                    <Input
                      id="ob_comp"
                      value={form.complement}
                      onChange={(e) => setField("complement", e.target.value)}
                      placeholder="Apto, sala..."
                      className="h-11 rounded-xl bg-background border-border text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ob_neighborhood" className="text-xs font-medium text-foreground">
                    Bairro <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="ob_neighborhood"
                    value={form.neighborhood}
                    onChange={(e) => setField("neighborhood", e.target.value)}
                    placeholder="Bairro"
                    className="h-11 rounded-xl bg-background border-border text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="ob_city" className="text-xs font-medium text-foreground">
                      Cidade <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="ob_city"
                      value={form.city}
                      onChange={(e) => setField("city", e.target.value)}
                      placeholder="Cidade"
                      className="h-11 rounded-xl bg-background border-border text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ob_state" className="text-xs font-medium text-foreground">
                      Estado <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={form.state}
                      onValueChange={(v) => setField("state", v)}
                    >
                      <SelectTrigger
                        id="ob_state"
                        className="h-11 w-full rounded-xl bg-background border-border text-sm"
                      >
                        <SelectValue placeholder="UF" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border max-h-64">
                        {states.map((s) => (
                          <SelectItem key={s.value} value={s.value} className="text-sm">
                            {s.value} — {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </section>
            )}

            {/* ETAPA 3: DADOS FINANCEIROS */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="rounded-xl bg-primary/5 border border-primary/20 px-4 py-3 text-xs text-muted-foreground leading-relaxed">
                  Informe sua <strong className="text-foreground">Conta Bancária</strong>, seus{" "}
                  <strong className="text-foreground">Dados PIX</strong>, ou ambos. É obrigatório preencher{" "}
                  <strong className="text-foreground">pelo menos um dos dois blocos</strong> para receber seus repasses.
                </div>

                {/* Bloco Conta Bancária */}
                <section className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <h2 className="text-sm font-bold text-foreground">
                        Conta Bancária
                      </h2>
                      <p className="text-[11px] text-muted-foreground">
                        Para transferências bancárias (TED/DOC)
                      </p>
                    </div>
                    {bankComplete ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">
                        <CheckCircle2 className="size-3" />
                        Completo
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        {pixComplete ? "Opcional" : "Obrigatório ou PIX"}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ob_bank" className="text-xs font-medium text-foreground">
                      Banco
                    </Label>
                    <Input
                      id="ob_bank"
                      value={form.bank}
                      onChange={(e) => setField("bank", e.target.value)}
                      placeholder="Ex: Itaú, Bradesco, Nubank, Banco do Brasil..."
                      className="h-11 rounded-xl bg-background border-border text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="ob_agency" className="text-xs font-medium text-foreground">
                        Agência
                      </Label>
                      <Input
                        id="ob_agency"
                        value={form.agency}
                        onChange={(e) => setField("agency", e.target.value)}
                        placeholder="Ex: 0001"
                        className="h-11 rounded-xl bg-background border-border text-sm tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ob_account" className="text-xs font-medium text-foreground">
                        Conta
                      </Label>
                      <Input
                        id="ob_account"
                        value={form.account}
                        onChange={(e) => setField("account", e.target.value)}
                        placeholder="Ex: 12345-6"
                        className="h-11 rounded-xl bg-background border-border text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ob_acc_type" className="text-xs font-medium text-foreground">
                      Tipo de Conta
                    </Label>
                    <Select
                      value={form.account_type}
                      onValueChange={(v) => setField("account_type", v)}
                    >
                      <SelectTrigger
                        id="ob_acc_type"
                        className="h-11 w-full rounded-xl bg-background border-border text-sm"
                      >
                        <SelectValue placeholder="Selecione o tipo de conta..." />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border">
                        <SelectItem value="corrente" className="text-sm">
                          Corrente
                        </SelectItem>
                        <SelectItem value="poupanca" className="text-sm">
                          Poupança
                        </SelectItem>
                        <SelectItem value="pagamento" className="text-sm">
                          Pagamento
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </section>

                {/* Bloco Dados PIX */}
                <section className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <h2 className="text-sm font-bold text-foreground">
                        Dados PIX
                      </h2>
                      <p className="text-[11px] text-muted-foreground">
                        Recebimento rápido via chave PIX
                      </p>
                    </div>
                    {pixComplete ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">
                        <CheckCircle2 className="size-3" />
                        Completo
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        {bankComplete ? "Opcional" : "Obrigatório ou Conta"}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ob_pix_type" className="text-xs font-medium text-foreground">
                      Tipo de Chave PIX
                    </Label>
                    <Select
                      value={form.pix_key_type}
                      onValueChange={(v) => setField("pix_key_type", v)}
                    >
                      <SelectTrigger
                        id="ob_pix_type"
                        className="h-11 w-full rounded-xl bg-background border-border text-sm"
                      >
                        <SelectValue placeholder="Selecione o tipo de chave..." />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border">
                        {pixKeyTypes.map((t) => (
                          <SelectItem key={t.value} value={t.value} className="text-sm">
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ob_pix_key" className="text-xs font-medium text-foreground">
                      Chave PIX
                    </Label>
                    <Input
                      id="ob_pix_key"
                      value={form.pix_key}
                      onChange={(e) => setField("pix_key", e.target.value)}
                      placeholder="Digite sua chave PIX..."
                      className="h-11 rounded-xl bg-background border-border text-sm"
                    />
                  </div>
                </section>
              </div>
            )}

            {/* Barra de ações fixa no rodapé (mobile-friendly) */}
            <div className="fixed bottom-0 left-0 right-0 z-30 bg-background/95 backdrop-blur-md border-t border-border">
              <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
                {step > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleBack}
                    disabled={isSubmitting}
                    className="h-11 px-4 rounded-xl text-sm font-semibold"
                  >
                    <ArrowLeft className="size-4 mr-1.5" />
                    Voltar
                  </Button>
                )}

                {step < 3 ? (
                  <Button
                    type="button"
                    onClick={handleNext}
                    className="h-11 flex-1 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold shadow-sm"
                  >
                    Continuar
                    <ArrowRight className="size-4 ml-1.5" />
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-11 flex-1 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold shadow-sm"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="size-4 mr-2 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="size-4 mr-1.5" />
                        Concluir Cadastro
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
