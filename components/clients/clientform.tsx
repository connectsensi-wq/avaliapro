"use client";

import React, { useState } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { Trash2, Plus, Search, Loader2, AlertTriangle } from "lucide-react";
import { Client, ClientContact } from "@/src/types/client";
import {
  AddressType,
  DocumentType,
  State,
  Status,
} from "@/lib/generated/prisma";
import { addressTypes, states } from "@/lib/utils";
import { toast } from "sonner";

interface ClientFormProps {
  client?: Client | null;
  onSave: (data: Partial<Client>) => Promise<void> | void;
  onCancel: () => void;
}

const inputClass =
  "h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm tabular-nums";
const labelClass = "text-xs font-medium text-foreground";
const selectTriggerClass =
  "h-9 w-full max-w-full min-w-0 overflow-hidden bg-background border-border text-foreground rounded-lg text-xs [&>span]:truncate [&>span]:block [&>span]:text-left [&>span]:min-w-0";
const selectContentClass =
  "bg-popover border-border text-foreground w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-2rem)] max-h-72";

export default function ClientForm({
  client,
  onSave,
  onCancel,
}: ClientFormProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [duplicateClientName, setDuplicateClientName] = useState("");
  const [duplicateDocument, setDuplicateDocument] = useState("");
  const [confirmedDuplicate, setConfirmedDuplicate] = useState(false);

  const [formData, setFormData] = useState<Partial<Client>>({
    code: client?.code || "",
    document: client?.document || "",
    document_type: client?.document_type || "cnpj",
    name: client?.name || "",
    fantasy_name: client?.fantasy_name || "",
    address_type: client?.address_type || "rua",
    street: client?.street || "",
    number: client?.number || "",
    complement: client?.complement || "",
    neighborhood: client?.neighborhood || "",
    city: client?.city || "",
    state: client?.state || undefined,
    cep: client?.cep || "",
    municipality_code: client?.municipality_code || "",
    ddd: client?.ddd || "",
    phone: client?.phone || "",
    email: client?.email || "",
    state_registration: client?.state_registration || "",
    municipal_registration: client?.municipal_registration || "",
    is_simple_national_optant: client?.is_simple_national_optant || false,
    iss_retained:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? false
        : (client?.iss_retained ?? false),
    iss_retained_rate: client?.iss_retained_rate ?? 5,
    retain_irrf:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? false
        : (client?.retain_irrf ?? true),
    irrf_rate:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? 0
        : (client?.irrf_rate ?? 1.5),
    retain_csll:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? false
        : (client?.retain_csll ?? true),
    csll_rate:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? 0
        : (client?.csll_rate ?? 1),
    retain_cofins:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? false
        : (client?.retain_cofins ?? true),
    cofins_rate:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? 0
        : (client?.cofins_rate ?? 3),
    retain_pis:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? false
        : (client?.retain_pis ?? true),
    pis_rate:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? 0
        : (client?.pis_rate ?? 0.65),
    retain_inss:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? false
        : (client?.retain_inss ?? false),
    inss_rate:
      client?.document_type === "cpf" || client?.is_simple_national_optant
        ? 0
        : (client?.inss_rate ?? 0),
    contacts: client?.contacts || [],
    status: client?.status || "active",
  });

  const handleChange = <K extends keyof Client>(field: K, value: Client[K]) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      if (
        (field === "document_type" && value === "cpf") ||
        (field === "is_simple_national_optant" && value === true)
      ) {
        return {
          ...next,
          iss_retained: false,
          retain_irrf: false,
          irrf_rate: 0,
          retain_csll: false,
          csll_rate: 0,
          retain_cofins: false,
          cofins_rate: 0,
          retain_pis: false,
          pis_rate: 0,
          retain_inss: false,
          inss_rate: 0,
        };
      }
      return next;
    });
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
        municipality_code: data.ibge || prev.municipality_code,
      }));

      toast.success("Endereço preenchido automaticamente com sucesso!");
    } catch (error) {
      console.error("Erro ao buscar CEP:", error);
      toast.error("Erro ao consultar serviço ViaCEP.");
    } finally {
      setIsSearchingCep(false);
    }
  };

  const handleContactChange = (
    index: number,
    field: keyof ClientContact,
    value: string
  ) => {
    const updatedContacts = [...(formData.contacts || [])];
    updatedContacts[index][field] = value;
    handleChange("contacts", updatedContacts as ClientContact[]);
  };

  const addContact = () => {
    handleChange("contacts", [
      ...(formData.contacts || []),
      { name: "", phone: "", email: "" },
    ] as ClientContact[]);
  };

  const removeContact = (index: number) => {
    const updatedContacts = (formData.contacts || []).filter(
      (_, i) => i !== index
    );
    handleChange("contacts", updatedContacts as ClientContact[]);
  };

  const formatDocumentLocal = (value: string, type?: string) => {
    const numbers = value.replace(/\D/g, "");
    if (type === "cpf") {
      return numbers
        .slice(0, 11)
        .replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    }
    return numbers
      .slice(0, 14)
      .replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  };

  const formatPhoneLocal = (value: string) => {
    const numbers = value.replace(/\D/g, "");
    return numbers.slice(0, 9).replace(/(\d{5})(\d{4})/, "$1-$2");
  };

  const executeSave = async () => {
    try {
      await onSave(formData);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    const requiredFields = [
      "code",
      "document",
      "name",
      "street",
      "number",
      "neighborhood",
      "city",
      "cep",
    ];

    const emptyField = requiredFields.find(
      (field) => !formData[field as keyof typeof formData]
    );

    if (emptyField) {
      toast.error("Preencha todos os campos obrigatórios (*) antes de salvar.");
      setIsSaving(false);
      return;
    }

    const cleanDoc = (formData.document || "").replace(/\D/g, "");
    const companyId = localStorage.getItem("selectedCompanyId");

    if (companyId && cleanDoc && !confirmedDuplicate) {
      try {
        const res = await fetch(`/api/clients?companyId=${companyId}`);
        if (res.ok) {
          const existingClients: Client[] = await res.json();
          const duplicate = existingClients.find(
            (c) =>
              (c.document || "").replace(/\D/g, "") === cleanDoc &&
              c.id !== client?.id
          );

          if (duplicate) {
            setDuplicateClientName(duplicate.name || "Cliente sem nome");
            setDuplicateDocument(formData.document || "");
            setShowDuplicateDialog(true);
            setIsSaving(false);
            return;
          }
        }
      } catch (checkErr) {
        console.error("Erro ao verificar duplicidade de cliente:", checkErr);
      }
    }

    await executeSave();
  };

  const handleConfirmDuplicateSave = async () => {
    setShowDuplicateDialog(false);
    setConfirmedDuplicate(true);
    setIsSaving(true);
    await executeSave();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <Tabs defaultValue="basic" className="w-full space-y-4">
          <TabsList className="grid w-full grid-cols-3 sm:grid-cols-5 h-auto bg-muted/60 border border-border p-1 rounded-xl gap-1">
            <TabsTrigger
              value="basic"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Dados Básicos
            </TabsTrigger>
            <TabsTrigger
              value="address"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Endereço
            </TabsTrigger>
            <TabsTrigger
              value="retentions"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Retenções
            </TabsTrigger>
            <TabsTrigger
              value="contact"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Contato
            </TabsTrigger>
            <TabsTrigger
              value="additional_contacts"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Contatos Adic.
            </TabsTrigger>
          </TabsList>

          {/* Aba 1: Dados Básicos */}
          <TabsContent value="basic" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Informações Principais
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 space-y-4 min-w-0">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className={labelClass}>
                      Código <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      type="number"
                      value={formData.code || ""}
                      onChange={(e) => handleChange("code", e.target.value)}
                      required
                      disabled={!!client?.code}
                      className={inputClass}
                    />
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <Label className={labelClass}>Tipo de Documento</Label>
                    <Select
                      value={formData.document_type?.toString() ?? "cnpj"}
                      onValueChange={(val) =>
                        handleChange("document_type", val as DocumentType)
                      }
                    >
                      <SelectTrigger className={selectTriggerClass}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className={selectContentClass}>
                        {Object.values(DocumentType).map((d) => (
                          <SelectItem key={d} value={d} className="text-xs">
                            {d.toUpperCase()}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className={labelClass}>
                      {formData.document_type?.toString().toUpperCase() ||
                        "CNPJ"}{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      value={formatDocumentLocal(
                        formData.document?.toString() || "",
                        formData.document_type?.toString() || "cnpj"
                      )}
                      onChange={(e) =>
                        handleChange(
                          "document",
                          e.target.value.replace(/\D/g, "")
                        )
                      }
                      required
                      maxLength={formData.document_type === "cpf" ? 14 : 18}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className={labelClass}>
                      Nome / Razão Social{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      value={formData.name || ""}
                      onChange={(e) => handleChange("name", e.target.value)}
                      required
                      className="h-9 bg-background border-border text-foreground rounded-lg text-sm font-medium"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className={labelClass}>Nome Fantasia</Label>
                    <Input
                      value={formData.fantasy_name || ""}
                      onChange={(e) =>
                        handleChange("fantasy_name", e.target.value)
                      }
                      className="h-9 bg-background border-border text-foreground rounded-lg text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className={labelClass}>Inscrição Estadual</Label>
                    <Input
                      value={formData.state_registration || ""}
                      onChange={(e) =>
                        handleChange("state_registration", e.target.value)
                      }
                      className={inputClass}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className={labelClass}>Inscrição Municipal</Label>
                    <Input
                      value={formData.municipal_registration || ""}
                      onChange={(e) =>
                        handleChange("municipal_registration", e.target.value)
                      }
                      className={inputClass}
                    />
                  </div>

                  {formData.document_type?.toString() !== "cpf" && (
                    <div className="flex items-center space-x-2 pt-2">
                      <Checkbox
                        id="is_simple_national_optant"
                        checked={formData.is_simple_national_optant}
                        onCheckedChange={(c) =>
                          handleChange("is_simple_national_optant", !!c)
                        }
                      />
                      <Label
                        htmlFor="is_simple_national_optant"
                        className="text-xs font-medium cursor-pointer text-foreground"
                      >
                        Optante do Simples Nacional
                      </Label>
                    </div>
                  )}

                  <div className="space-y-1.5 min-w-0">
                    <Label className={labelClass}>Status</Label>
                    <Select
                      value={formData.status?.toString() || "active"}
                      onValueChange={(v) => handleChange("status", v as Status)}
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
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 2: Endereço com ViaCEP */}
          <TabsContent value="address" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Endereço Comercial / Hospitalar
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-12 gap-3.5 min-w-0">
                <div className="sm:col-span-12 flex flex-col sm:flex-row gap-3.5">
                  <div className="space-y-1.5 sm:w-[270px]">
                    <Label className={labelClass}>
                      CEP <span className="text-destructive">*</span>
                    </Label>
                    <div className="flex gap-1.5">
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
                        className={`${inputClass} flex-1 min-w-0`}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={handleSearchCep}
                        disabled={isSearchingCep}
                        title="Buscar CEP"
                        aria-label="Buscar CEP"
                        className="h-9 w-9 rounded-lg shrink-0"
                      >
                        {isSearchingCep ? (
                          <Loader2 className="size-4 animate-spin text-primary" />
                        ) : (
                          <Search className="size-4 text-primary" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:w-[290px]">
                    <Label className={labelClass}>Código IBGE (7 dígitos)</Label>
                    <Input
                      placeholder="Ex: 2609600"
                      value={formData.municipality_code || ""}
                      onChange={(e) =>
                        handleChange(
                          "municipality_code",
                          e.target.value.replace(/\D/g, "").slice(0, 7)
                        )
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-3 min-w-0">
                  <Label className={labelClass}>
                    Tipo <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={formData.address_type || "rua"}
                    onValueChange={(v) =>
                      handleChange("address_type", v as AddressType)
                    }
                    required
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={selectContentClass}>
                      {addressTypes.map((t) => (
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

                <div className="space-y-1.5 sm:col-span-9">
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

                <div className="space-y-1.5 sm:col-span-2">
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

                <div className="space-y-1.5 sm:col-span-5">
                  <Label className={labelClass}>Complemento</Label>
                  <Input
                    value={formData.complement || ""}
                    onChange={(e) => handleChange("complement", e.target.value)}
                    className="h-9 bg-background border-border text-foreground rounded-lg text-sm"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-5">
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

                <div className="space-y-1.5 sm:col-span-7">
                  <Label className={labelClass}>
                    Município <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    value={formData.city || ""}
                    onChange={(e) => handleChange("city", e.target.value)}
                    required
                    className="h-9 bg-background border-border text-foreground rounded-lg text-sm"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-5 min-w-0">
                  <Label className={labelClass}>UF</Label>
                  <Select
                    value={formData.state || undefined}
                    onValueChange={(val) => handleChange("state", val as State)}
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue placeholder="UF" />
                    </SelectTrigger>
                    <SelectContent className={selectContentClass}>
                      {states.map((s) => (
                        <SelectItem
                          key={s.value}
                          value={s.value}
                          className="text-xs"
                        >
                          {s.value} — {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 3: Retenções Tributárias do Tomador */}
          <TabsContent value="retentions" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Retenções Tributárias do Tomador
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 space-y-3">
                <p className="text-xs text-muted-foreground">
                  Marque os tributos retidos por este tomador e defina as
                  alíquotas (%). Estes valores serão carregados automaticamente
                  ao emitir uma NFS-e para este cliente.
                </p>

                <div className="divide-y divide-border border border-border rounded-xl overflow-hidden bg-background">
                  {[
                    {
                      key: "iss",
                      label: "ISS Retido na Fonte",
                      hint: "Padrão 5% (pode variar conforme município/contrato)",
                      checked: Boolean(formData.iss_retained),
                      onChecked: (v: boolean) =>
                        handleChange("iss_retained", v),
                      rate: formData.iss_retained_rate ?? 5,
                      onRate: (n: number) =>
                        handleChange("iss_retained_rate", n),
                    },
                    {
                      key: "irrf",
                      label: "IRRF / IRPJ",
                      hint: "Padrão 1,50% (serviços médicos / profissionais)",
                      checked: Boolean(formData.retain_irrf),
                      onChecked: (v: boolean) => handleChange("retain_irrf", v),
                      rate: formData.irrf_rate ?? 1.5,
                      onRate: (n: number) => handleChange("irrf_rate", n),
                    },
                    {
                      key: "csll",
                      label: "CSLL",
                      hint: "Padrão 1,00% (compõe CSRF 4,65%)",
                      checked: Boolean(formData.retain_csll),
                      onChecked: (v: boolean) => handleChange("retain_csll", v),
                      rate: formData.csll_rate ?? 1,
                      onRate: (n: number) => handleChange("csll_rate", n),
                    },
                    {
                      key: "cofins",
                      label: "COFINS",
                      hint: "Padrão 3,00% (compõe CSRF 4,65%)",
                      checked: Boolean(formData.retain_cofins),
                      onChecked: (v: boolean) =>
                        handleChange("retain_cofins", v),
                      rate: formData.cofins_rate ?? 3,
                      onRate: (n: number) => handleChange("cofins_rate", n),
                    },
                    {
                      key: "pis",
                      label: "PIS / PASEP",
                      hint: "Padrão 0,65% (compõe CSRF 4,65%)",
                      checked: Boolean(formData.retain_pis),
                      onChecked: (v: boolean) => handleChange("retain_pis", v),
                      rate: formData.pis_rate ?? 0.65,
                      onRate: (n: number) => handleChange("pis_rate", n),
                    },
                    {
                      key: "inss",
                      label: "INSS",
                      hint: "Retenção previdenciária (quando aplicável, ex: 11%)",
                      checked: Boolean(formData.retain_inss),
                      onChecked: (v: boolean) => handleChange("retain_inss", v),
                      rate: formData.inss_rate ?? 0,
                      onRate: (n: number) => handleChange("inss_rate", n),
                    },
                  ].map((tax) => (
                    <div
                      key={tax.key}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <Checkbox
                          id={`ret_${tax.key}`}
                          checked={tax.checked}
                          onCheckedChange={(c) => tax.onChecked(Boolean(c))}
                          className="mt-0.5"
                        />
                        <div>
                          <label
                            htmlFor={`ret_${tax.key}`}
                            className="text-xs font-semibold text-foreground cursor-pointer block"
                          >
                            {tax.label}
                          </label>
                          <span className="text-[11px] text-muted-foreground">
                            {tax.hint}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                        <Label className="text-[11px] text-muted-foreground whitespace-nowrap">
                          Alíquota (%)
                        </Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          value={tax.rate}
                          onChange={(e) =>
                            tax.onRate(parseFloat(e.target.value) || 0)
                          }
                          disabled={!tax.checked}
                          className="w-24 h-8 bg-background border-border text-foreground rounded-lg text-xs tabular-nums text-right disabled:opacity-50"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 4: Contato Principal */}
          <TabsContent value="contact" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Contato Principal
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 sm:col-span-1">
                  <Label className={labelClass}>DDD</Label>
                  <Input
                    value={formData.ddd || ""}
                    onChange={(e) =>
                      handleChange(
                        "ddd",
                        e.target.value.replace(/\D/g, "").slice(0, 2)
                      )
                    }
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className={labelClass}>Telefone</Label>
                  <Input
                    value={formatPhoneLocal(formData.phone || "")}
                    onChange={(e) =>
                      handleChange(
                        "phone",
                        e.target.value.replace(/\D/g, "").slice(0, 9)
                      )
                    }
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-3">
                  <Label className={labelClass}>E-mail Comercial</Label>
                  <Input
                    type="email"
                    value={formData.email || ""}
                    onChange={(e) => handleChange("email", e.target.value)}
                    className="h-9 bg-background border-border text-foreground rounded-lg text-sm"
                  />
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 5: Contatos Adicionais */}
          <TabsContent value="additional_contacts" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Contatos Adicionais
                </FrameTitle>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addContact}
                  className="h-7 px-2.5 rounded-lg text-xs font-medium"
                >
                  <Plus className="size-3.5 mr-1 text-primary" />
                  Adicionar Contato
                </Button>
              </FrameHeader>
              <FramePanel className="p-4 space-y-3">
                {formData.contacts?.map((contact, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end p-3 bg-muted/40 border border-border rounded-lg"
                  >
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Nome
                      </Label>
                      <Input
                        value={contact.name || ""}
                        onChange={(e) =>
                          handleContactChange(index, "name", e.target.value)
                        }
                        className="h-8 bg-background border-border text-foreground rounded-lg text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Telefone
                      </Label>
                      <Input
                        value={contact.phone || ""}
                        onChange={(e) =>
                          handleContactChange(index, "phone", e.target.value)
                        }
                        className="h-8 bg-background border-border text-foreground rounded-lg text-xs tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        E-mail
                      </Label>
                      <Input
                        type="email"
                        value={contact.email || ""}
                        onChange={(e) =>
                          handleContactChange(index, "email", e.target.value)
                        }
                        className="h-8 bg-background border-border text-foreground rounded-lg text-xs"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => removeContact(index)}
                      className="h-8 w-8 rounded-lg text-destructive border-destructive/30 hover:bg-destructive/10 shrink-0"
                      title="Remover contato"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}

                {(!formData.contacts || formData.contacts.length === 0) && (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    Nenhum contato adicional registrado.
                  </p>
                )}
              </FramePanel>
            </Frame>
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
            : client?.id
              ? "Salvar Alterações"
              : "Criar Cliente"}
        </Button>
      </div>

      {/* Dialog de Aviso para Cliente com CPF/CNPJ Duplicado */}
      <Dialog open={showDuplicateDialog} onOpenChange={setShowDuplicateDialog}>
        <DialogContent className="bg-card border-border text-foreground rounded-xl max-w-md">
          <DialogHeader className="space-y-2">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold text-amber-600 dark:text-amber-400">
              <AlertTriangle className="size-4 shrink-0" />
              CPF / CNPJ Já Cadastrado
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground pt-1 leading-relaxed">
              Já existe um cliente cadastrado nesta empresa com o mesmo número
              de documento (
              <strong className="tabular-nums text-foreground">
                {duplicateDocument}
              </strong>
              ):
              <span className="font-semibold text-foreground mt-1.5 block text-sm">
                Cliente: {duplicateClientName}
              </span>
              <span className="block mt-2 text-muted-foreground">
                Deseja cancelar para corrigir ou continuar com o cadastro assim
                mesmo?
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowDuplicateDialog(false)}
              className="h-9 rounded-lg text-xs font-medium"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmDuplicateSave}
              className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs"
            >
              Continuar com o cadastro
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
}
