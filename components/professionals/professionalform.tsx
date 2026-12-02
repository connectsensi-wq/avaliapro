"use client";

import React, { useState, useEffect } from "react";
import { Professional } from "@/src/types/professional";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import { LinearList, LinearRow } from "@/components/coss/linear-list";
import { Specialty, State } from "@/lib/generated/prisma";
import {
  addressTypes,
  formatCpf,
  formatPhone,
  pixKeyTypes,
  states,
} from "@/lib/utils";
import { toast } from "sonner";
import {
  Search,
  Loader2,
  ShieldCheck,
  Trash2,
  RefreshCw,
  Upload,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FileKey,
  UserCheck,
} from "lucide-react";

interface ProfessionalFormProps {
  professional?: Professional | null;
  specialties: Specialty[];
  existingProfessionals?: Professional[];
  onSave: (data: Partial<Professional>) => Promise<void> | void;
  onCancel: () => void;
}

const inputClass =
  "h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm tabular-nums";
const labelClass = "text-xs font-medium text-foreground";
const selectTriggerClass =
  "h-9 w-full max-w-full min-w-0 overflow-hidden bg-background border-border text-foreground rounded-lg text-xs [&>span]:truncate [&>span]:block [&>span]:text-left [&>span]:min-w-0";
const selectContentClass =
  "bg-popover border-border text-foreground w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-2rem)] max-h-72";

export default function ProfessionalForm({
  professional,
  specialties,
  existingProfessionals = [],
  onSave,
  onCancel,
}: ProfessionalFormProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [formData, setFormData] = useState<Partial<Professional>>({
    code: professional?.code || "",
    name: professional?.name || "",
    cpf: professional?.cpf || "",
    registration_number: professional?.registration_number || "",
    specialtyId: professional?.specialtyId || "",
    phone: professional?.phone || "",
    birthday: professional?.birthday ? professional.birthday.slice(0, 10) : "",
    email: professional?.email || "",
    bank: professional?.bank || "",
    agency: professional?.agency || "",
    account: professional?.account || "",
    account_type: professional?.account_type || null,
    pix_key_type: professional?.pix_key_type || null,
    pix_key: professional?.pix_key || "",
    address_type: professional?.address_type || null,
    street: professional?.street || "",
    cep: professional?.cep || "",
    number: professional?.number || "",
    complement: professional?.complement || "",
    neighborhood: professional?.neighborhood || "",
    city: professional?.city || "",
    state: professional?.state || null,
    admin_fee_percentage: professional?.admin_fee_percentage || 0,
    status: professional?.status || "active",

    // Certificado Digital
    certificate_type: professional?.certificate_type || null,
    certificate_subject: professional?.certificate_subject || null,
    certificate_cpf: professional?.certificate_cpf || null,
    certificate_issuer: professional?.certificate_issuer || null,
    certificate_serial_number: professional?.certificate_serial_number || null,
    certificate_valid_from: professional?.certificate_valid_from || null,
    certificate_valid_to: professional?.certificate_valid_to || null,
  });

  const [selectedCertType, setSelectedCertType] = useState<"A1" | "A3">("A1");
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certPassword, setCertPassword] = useState("");
  const [showCertPassword, setShowCertPassword] = useState(false);
  const [isValidatingCert, setIsValidatingCert] = useState(false);
  const [isReplacingCert, setIsReplacingCert] = useState(false);

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleValidateCertificate = async () => {
    const cleanCpf = (formData.cpf || "").replace(/\D/g, "");
    if (!cleanCpf) {
      toast.error(
        "Por favor, preencha o CPF na aba 'Dados Pessoais' antes de validar o certificado."
      );
      return;
    }

    if (!certFile) {
      toast.error("Por favor, selecione o arquivo do certificado.");
      return;
    }

    if (selectedCertType === "A1" && !certPassword) {
      toast.error(
        "Por favor, informe a senha do certificado A1 (.pfx/.p12)."
      );
      return;
    }

    setIsValidatingCert(true);
    try {
      const fd = new FormData();
      fd.append("file", certFile);
      fd.append("password", certPassword);
      fd.append("professionalCpf", cleanCpf);
      fd.append("certificateType", selectedCertType);

      const res = await fetch("/api/professionals/validate-certificate", {
        method: "POST",
        body: fd,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao validar certificado.");
      }

      setFormData((prev) => ({
        ...prev,
        certificate_type: data.data.certificate_type,
        certificate_subject: data.data.certificate_subject,
        certificate_cpf: data.data.certificate_cpf,
        certificate_issuer: data.data.certificate_issuer,
        certificate_serial_number: data.data.certificate_serial_number,
        certificate_valid_from: data.data.certificate_valid_from,
        certificate_valid_to: data.data.certificate_valid_to,
      }));

      setCertFile(null);
      setCertPassword("");
      setIsReplacingCert(false);

      toast.success("Certificado digital validado e vinculado com sucesso!");
      if (data.data.isExpired) {
        toast.warning(
          "Atenção: Este certificado digital já se encontra expirado."
        );
      }
    } catch (error: any) {
      console.error("Erro na validação do certificado:", error);
      toast.error(error.message || "Falha na validação do certificado.");
    } finally {
      setIsValidatingCert(false);
    }
  };

  const handleRemoveCertificate = () => {
    setFormData((prev) => ({
      ...prev,
      certificate_type: null,
      certificate_subject: null,
      certificate_cpf: null,
      certificate_issuer: null,
      certificate_serial_number: null,
      certificate_valid_from: null,
      certificate_valid_to: null,
    }));
    setCertFile(null);
    setCertPassword("");
    setIsReplacingCert(false);
    toast.success("Certificado digital removido.");
  };

  const handleSearchCep = async () => {
    const cleanCep = (formData.cep || "").replace(/\D/g, "");
    if (!cleanCep || cleanCep.length !== 8) {
      toast.error("Por favor, digite um CEP válido com 8 dígitos.");
      return;
    }

    setIsSearchingCep(true);
    try {
      const res = await fetch(`/api/viacep?cep=${cleanCep}`);
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Erro ao consultar CEP.");
        return;
      }

      setFormData((prev) => ({
        ...prev,
        street: data.street || prev.street,
        neighborhood: data.neighborhood || prev.neighborhood,
        city: data.city || prev.city,
        state: (data.state as State) || prev.state,
        complement: data.complement || prev.complement,
      }));

      toast.success("Endereço preenchido automaticamente com sucesso!");
    } catch (error) {
      console.error("Erro ao buscar CEP:", error);
      toast.error("Erro ao consultar serviço ViaCEP.");
    } finally {
      setIsSearchingCep(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    const requiredFields = [
      "code",
      "name",
      "cpf",
      "specialtyId",
      "registration_number",
      "phone",
      "email",
      "birthday",
      "address_type",
      "street",
      "number",
      "neighborhood",
      "city",
      "cep",
      "state",
      "admin_fee_percentage",
    ];

    const emptyField = requiredFields.find(
      (field) => !formData[field as keyof Partial<Professional>]
    );

    if (emptyField) {
      toast.error("Por favor, preencha todos os campos obrigatórios (*)");
      setIsSaving(false);
      return;
    }

    try {
      await onSave(formData);
    } catch (error) {
      console.error("Erro ao salvar:", error);
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (professional) {
      setFormData((prev) => ({
        ...prev,
        ...professional,
        birthday: professional.birthday ? professional.birthday.slice(0, 10) : "",
      }));
    }
  }, [professional]);

  const cleanTypedCpf = (formData.cpf || "").replace(/\D/g, "");
  const existingCpfMatch =
    !professional?.id && cleanTypedCpf.length === 11
      ? existingProfessionals.find(
          (p) => (p.cpf || "").replace(/\D/g, "") === cleanTypedCpf
        )
      : null;

  const existingEmailMatch =
    !professional?.id &&
    formData.email &&
    formData.email.includes("@") &&
    !existingCpfMatch
      ? existingProfessionals.find(
          (p) =>
            p.email?.toLowerCase().trim() ===
            formData.email?.toLowerCase().trim()
        )
      : null;

  const certValidTo = formData.certificate_valid_to
    ? new Date(formData.certificate_valid_to)
    : null;
  const certDiffDays = certValidTo
    ? Math.ceil((certValidTo.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <Tabs defaultValue="basic" className="w-full space-y-4">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto bg-muted/60 border border-border p-1 rounded-xl gap-1">
            <TabsTrigger
              value="basic"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Dados Pessoais
            </TabsTrigger>
            <TabsTrigger
              value="address"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Endereço
            </TabsTrigger>
            <TabsTrigger
              value="financial"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Financeiro
            </TabsTrigger>
            <TabsTrigger
              value="certificate"
              className="text-xs font-medium rounded-lg py-1.5 flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="size-3.5 text-primary shrink-0" />
              <span>Certificado</span>
              {formData.certificate_valid_to && (
                <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
              )}
            </TabsTrigger>
          </TabsList>

          {/* Aba 1: Dados Pessoais */}
          <TabsContent value="basic" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Informações Principais
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 space-y-4 min-w-0">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="space-y-1.5 sm:col-span-1">
                    <Label className={labelClass}>
                      Código <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      type="number"
                      value={formData.code || ""}
                      onChange={(e) => handleChange("code", e.target.value)}
                      required
                      disabled={!!professional?.code}
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-3">
                    <Label className={labelClass}>
                      Nome Completo <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      value={formData.name || ""}
                      onChange={(e) => handleChange("name", e.target.value)}
                      required
                      className="h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className={labelClass}>
                      CPF <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      value={formatCpf(formData.cpf || "")}
                      onChange={(e) =>
                        handleChange(
                          "cpf",
                          e.target.value.replace(/\D/g, "").slice(0, 11)
                        )
                      }
                      required
                      disabled={!!professional?.cpf}
                      className={inputClass}
                    />
                    {existingCpfMatch && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-700 dark:text-sky-300 text-xs">
                        <UserCheck className="size-4 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold">
                            Profissional já cadastrado:{" "}
                          </span>
                          <span className="font-medium text-foreground">
                            {existingCpfMatch.name}
                          </span>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Este novo registro será vinculado ao mesmo login do profissional no sistema.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <Label className={labelClass}>
                      Especialidade <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={formData.specialtyId?.toString() || ""}
                      onValueChange={(v) => handleChange("specialtyId", v)}
                      required
                    >
                      <SelectTrigger className={selectTriggerClass}>
                        <SelectValue placeholder="Selecione uma especialidade..." />
                      </SelectTrigger>
                      <SelectContent className={selectContentClass}>
                        {specialties.map((s) => (
                          <SelectItem
                            key={s.id}
                            value={s.id}
                            className="text-xs"
                          >
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className={labelClass}>
                      Registro Profissional{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      value={formData.registration_number || ""}
                      onChange={(e) =>
                        handleChange("registration_number", e.target.value)
                      }
                      required
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={labelClass}>
                      Telefone <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      value={formatPhone(formData.phone || "")}
                      onChange={(e) =>
                        handleChange(
                          "phone",
                          e.target.value.replace(/\D/g, "").slice(0, 11)
                        )
                      }
                      required
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={labelClass}>
                      Data de Nascimento{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      type="date"
                      value={formData.birthday || ""}
                      onChange={(e) => handleChange("birthday", e.target.value)}
                      required
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    E-mail <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    type="email"
                    value={formData.email || ""}
                    onChange={(e) => handleChange("email", e.target.value)}
                    required
                    className="h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm"
                  />
                  {existingEmailMatch && (
                    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-700 dark:text-sky-300 text-xs">
                      <UserCheck className="size-4 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">
                          E-mail já cadastrado:{" "}
                        </span>
                        <span className="font-medium text-foreground">
                          {existingEmailMatch.name}
                        </span>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          O novo cadastro reutilizará a conta de login existente deste profissional.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 2: Endereço */}
          <TabsContent value="address" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Endereço Residencial
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className={labelClass}>
                    CEP <span className="text-destructive">*</span>
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="00000-000"
                      value={formData.cep || ""}
                      onChange={(e) => handleChange("cep", e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSearchCep();
                        }
                      }}
                      required
                      className={`${inputClass} flex-1`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSearchCep}
                      disabled={isSearchingCep}
                      className="h-9 px-3.5 rounded-lg text-xs font-medium shrink-0"
                    >
                      {isSearchingCep ? (
                        <>
                          <Loader2 className="size-3.5 mr-1.5 animate-spin text-primary" />
                          Buscando...
                        </>
                      ) : (
                        <>
                          <Search className="size-3.5 mr-1.5 text-primary" />
                          Buscar CEP
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <Label className={labelClass}>
                    Tipo de Endereço <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={formData.address_type?.toString() || ""}
                    onValueChange={(v) => handleChange("address_type", v)}
                    required
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent className={selectContentClass}>
                      {addressTypes.map((a) => (
                        <SelectItem
                          key={a.value}
                          value={a.value}
                          className="text-xs"
                        >
                          {a.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Logradouro <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    value={formData.street || ""}
                    onChange={(e) => handleChange("street", e.target.value)}
                    required
                    className="h-9 bg-background border-border text-foreground rounded-lg text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Número <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    value={formData.number || ""}
                    onChange={(e) => handleChange("number", e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>Complemento</Label>
                  <Input
                    value={formData.complement || ""}
                    onChange={(e) => handleChange("complement", e.target.value)}
                    className="h-9 bg-background border-border text-foreground rounded-lg text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Bairro <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    value={formData.neighborhood || ""}
                    onChange={(e) =>
                      handleChange("neighborhood", e.target.value)
                    }
                    required
                    className="h-9 bg-background border-border text-foreground rounded-lg text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Cidade <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    value={formData.city || ""}
                    onChange={(e) => handleChange("city", e.target.value)}
                    required
                    className="h-9 bg-background border-border text-foreground rounded-lg text-sm"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2 min-w-0">
                  <Label className={labelClass}>
                    Estado <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={formData.state?.toString() || ""}
                    onValueChange={(v) => handleChange("state", v)}
                    required
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue placeholder="Selecione um estado..." />
                    </SelectTrigger>
                    <SelectContent className={selectContentClass}>
                      {states.map((s) => (
                        <SelectItem
                          key={s.value}
                          value={s.value}
                          className="text-xs"
                        >
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 3: Dados Financeiros */}
          <TabsContent value="financial" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Conta Bancária
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                <div className="space-y-1.5">
                  <Label className={labelClass}>Banco</Label>
                  <Input
                    value={formData.bank || ""}
                    onChange={(e) => handleChange("bank", e.target.value)}
                    className="h-9 bg-background border-border text-foreground rounded-lg text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={labelClass}>Agência</Label>
                  <Input
                    value={formData.agency || ""}
                    onChange={(e) => handleChange("agency", e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={labelClass}>Conta</Label>
                  <Input
                    value={formData.account || ""}
                    onChange={(e) => handleChange("account", e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <Label className={labelClass}>Tipo de Conta</Label>
                  <Select
                    value={formData.account_type || undefined}
                    onValueChange={(v) => handleChange("account_type", v)}
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent className={selectContentClass}>
                      <SelectItem value="corrente" className="text-xs">
                        Corrente
                      </SelectItem>
                      <SelectItem value="poupanca" className="text-xs">
                        Poupança
                      </SelectItem>
                      <SelectItem value="pagamento" className="text-xs">
                        Pagamento
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </FramePanel>
            </Frame>

            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Dados PIX
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 min-w-0">
                <div className="space-y-1.5 sm:col-span-1 min-w-0">
                  <Label className={labelClass}>Tipo de Chave</Label>
                  <Select
                    value={formData.pix_key_type || undefined}
                    onValueChange={(v) => handleChange("pix_key_type", v)}
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent className={selectContentClass}>
                      {pixKeyTypes.map((t) => (
                        <SelectItem
                          key={t.value}
                          value={t.value}
                          className="text-xs"
                        >
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className={labelClass}>Chave PIX</Label>
                  <Input
                    value={formData.pix_key || ""}
                    onChange={(e) => handleChange("pix_key", e.target.value)}
                    className={inputClass}
                  />
                </div>
              </FramePanel>
            </Frame>

            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Parâmetros de Repasse & Status
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Taxa Administrativa (%){" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={formData.admin_fee_percentage}
                    onChange={(e) =>
                      handleChange(
                        "admin_fee_percentage",
                        parseFloat(e.target.value) || 0
                      )
                    }
                    required
                    className={`${inputClass} font-semibold text-primary`}
                  />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <Label className={labelClass}>Status</Label>
                  <Select
                    value={formData.status || "active"}
                    onValueChange={(v) => handleChange("status", v)}
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={selectContentClass}>
                      <SelectItem value="active" className="text-xs">
                        Ativo
                      </SelectItem>
                      <SelectItem value="inactive" className="text-xs">
                        Inativo
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 4: Certificado Digital ICP-Brasil */}
          <TabsContent value="certificate" className="space-y-4 mt-0">
            {certValidTo && !isReplacingCert ? (
              <Frame>
                <FrameHeader className="py-2.5">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5 text-primary" />
                    <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                      Certificado Digital Vinculado
                    </FrameTitle>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge tone="slate">
                      Tipo {formData.certificate_type || "A1"}
                    </StatusBadge>
                    {certDiffDays !== null && certDiffDays < 0 ? (
                      <StatusBadge tone="rose">
                        <AlertTriangle className="size-3 mr-0.5" />
                        Expirado
                      </StatusBadge>
                    ) : certDiffDays !== null && certDiffDays <= 30 ? (
                      <StatusBadge tone="amber" className="tabular-nums">
                        <AlertCircle className="size-3 mr-0.5" />
                        Expira em {certDiffDays}d
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="emerald">
                        <CheckCircle2 className="size-3 mr-0.5" />
                        Válido
                      </StatusBadge>
                    )}
                  </div>
                </FrameHeader>

                <FramePanel className="overflow-hidden">
                  <LinearList>
                    <LinearRow interactive={false} className="py-2.5">
                      <span className="text-xs text-muted-foreground">
                        Titular
                      </span>
                      <span className="text-xs font-medium text-foreground truncate max-w-[260px]">
                        {formData.certificate_subject || "Não informado"}
                      </span>
                    </LinearRow>
                    <LinearRow interactive={false} className="py-2.5">
                      <span className="text-xs text-muted-foreground">
                        CPF do Titular
                      </span>
                      <span className="text-xs font-medium text-foreground tabular-nums flex items-center gap-2">
                        {formatCpf(formData.certificate_cpf || "") ||
                          "Não informado"}
                        <StatusBadge tone="emerald">Conferido</StatusBadge>
                      </span>
                    </LinearRow>
                    <LinearRow interactive={false} className="py-2.5">
                      <span className="text-xs text-muted-foreground">
                        Autoridade Emissora (AC)
                      </span>
                      <span className="text-xs font-medium text-foreground truncate max-w-[260px]">
                        {formData.certificate_issuer ||
                          "Autoridade Certificadora"}
                      </span>
                    </LinearRow>
                    <LinearRow interactive={false} className="py-2.5">
                      <span className="text-xs text-muted-foreground">
                        Número de Série
                      </span>
                      <span
                        className="text-xs font-medium text-muted-foreground tabular-nums truncate max-w-[240px]"
                        title={formData.certificate_serial_number || ""}
                      >
                        {formData.certificate_serial_number || "N/A"}
                      </span>
                    </LinearRow>
                    <LinearRow interactive={false} className="py-2.5">
                      <span className="text-xs text-muted-foreground">
                        Vigência
                      </span>
                      <span className="text-xs font-medium text-foreground tabular-nums">
                        {formData.certificate_valid_from
                          ? new Date(
                              formData.certificate_valid_from
                            ).toLocaleDateString("pt-BR")
                          : "N/A"}{" "}
                        até {certValidTo.toLocaleDateString("pt-BR")}
                        {certDiffDays !== null && certDiffDays >= 0 && (
                          <span className="text-muted-foreground ml-1.5">
                            ({certDiffDays} dias restantes)
                          </span>
                        )}
                      </span>
                    </LinearRow>
                  </LinearList>

                  <div className="p-4 border-t border-border bg-muted/30 flex flex-wrap items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsReplacingCert(true)}
                      className="h-8 px-3 rounded-lg text-xs font-medium"
                    >
                      <RefreshCw className="size-3.5 mr-1.5 text-primary" />
                      Substituir Certificado
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleRemoveCertificate}
                      className="h-8 px-3 rounded-lg text-xs font-medium text-destructive border-destructive/30 hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5 mr-1.5" />
                      Excluir Certificado
                    </Button>
                  </div>
                </FramePanel>
              </Frame>
            ) : (
              <Frame>
                <FrameHeader className="py-2.5">
                  <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                    Registrar Certificado Digital (A1 / A3)
                  </FrameTitle>
                  {isReplacingCert && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setIsReplacingCert(false);
                        setCertFile(null);
                        setCertPassword("");
                      }}
                      className="h-7 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Cancelar Substituição
                    </Button>
                  )}
                </FrameHeader>

                <FramePanel className="p-4 space-y-4 min-w-0">
                  <div className="bg-muted/50 border border-border rounded-lg p-3 text-xs text-muted-foreground flex items-start gap-2.5">
                    <FileKey className="size-4 text-primary shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <span className="font-semibold text-foreground">
                        Privacidade e Segurança
                      </span>
                      <p className="text-[11px] leading-relaxed">
                        O arquivo e a senha são utilizados apenas para validação
                        e leitura dos metadados (titularidade, CPF e data de
                        validade). Nenhum arquivo binário ou senha será
                        armazenado no banco de dados.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <Label className={labelClass}>
                        Tipo de Certificado{" "}
                        <span className="text-destructive">*</span>
                      </Label>
                      <Select
                        value={selectedCertType}
                        onValueChange={(v: "A1" | "A3") =>
                          setSelectedCertType(v)
                        }
                      >
                        <SelectTrigger className={selectTriggerClass}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className={selectContentClass}>
                          <SelectItem value="A1" className="text-xs">
                            A1 (Arquivo de Software .pfx / .p12)
                          </SelectItem>
                          <SelectItem value="A3" className="text-xs">
                            A3 (Arquivo .cer / .crt / .p7b / .pem / .pfx)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className={labelClass}>
                        Senha do Certificado{" "}
                        {selectedCertType === "A1" ? (
                          <span className="text-destructive">*</span>
                        ) : (
                          "(Opcional)"
                        )}
                      </Label>
                      <div className="relative">
                        <Input
                          type={showCertPassword ? "text" : "password"}
                          placeholder={
                            selectedCertType === "A1"
                              ? "Digite a senha do certificado..."
                              : "Senha (se aplicável)..."
                          }
                          value={certPassword}
                          onChange={(e) => setCertPassword(e.target.value)}
                          className={`${inputClass} pr-9`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowCertPassword(!showCertPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          {showCertPassword ? (
                            <EyeOff className="size-4" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className={labelClass}>
                      Arquivo do Certificado (.pfx, .p12, .cer, .crt, .pem, .p7b){" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <div className="border-2 border-dashed border-border hover:border-primary/50 bg-muted/20 rounded-xl p-4 transition-colors text-center">
                      <input
                        type="file"
                        id="cert-file-upload"
                        accept=".pfx,.p12,.cer,.crt,.pem,.p7b,.der"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setCertFile(file);
                        }}
                      />

                      {certFile ? (
                        <div className="flex items-center justify-between bg-card border border-border p-3 rounded-lg">
                          <div className="flex items-center gap-3 min-w-0 text-left">
                            <div className="size-8 rounded-lg bg-accent text-accent-foreground flex items-center justify-center shrink-0">
                              <FileKey className="size-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground truncate">
                                {certFile.name}
                              </p>
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                {(certFile.size / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setCertFile(null)}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 w-8 p-0 shrink-0"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      ) : (
                        <label
                          htmlFor="cert-file-upload"
                          className="cursor-pointer flex flex-col items-center justify-center gap-2 py-3"
                        >
                          <div className="size-9 rounded-full bg-muted border border-border flex items-center justify-center text-primary">
                            <Upload className="size-4" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-foreground">
                              Clique para selecionar o arquivo do certificado
                            </p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Extensões aceitas: .pfx, .p12, .cer, .crt, .pem, .p7b
                            </p>
                          </div>
                        </label>
                      )}
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    onClick={handleValidateCertificate}
                    disabled={isValidatingCert || !certFile}
                    className="w-full h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs"
                  >
                    {isValidatingCert ? (
                      <>
                        <Loader2 className="size-4 mr-2 animate-spin" />
                        Validando Certificado com CPF...
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="size-4 mr-2" />
                        Validar e Vincular Certificado
                      </>
                    )}
                  </Button>
                </FramePanel>
              </Frame>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Rodapé Fixo do Sheet */}
      <div className="px-6 py-4 border-t border-border bg-muted/40 flex items-center justify-end gap-2 shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          disabled={isSaving}
          className="h-9 px-4 rounded-lg text-xs font-medium"
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isSaving}
          className="h-9 px-5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs"
        >
          {isSaving
            ? "Salvando..."
            : professional?.id
            ? "Salvar Alterações"
            : "Criar Profissional"}
        </Button>
      </div>
    </form>
  );
}
