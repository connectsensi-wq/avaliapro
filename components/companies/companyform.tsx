"use client";

import React, { useState, useEffect } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import {
  Company,
  CompanyCertificateSummary,
  FiscalEnvironment,
  FiscalProvider,
} from "@/src/types/company";
import { AddressType, DocumentType, State, Status } from "@/src/types/enums";
import { addressTypes, states } from "@/lib/utils";
import { toast } from "sonner";
import { Search, Loader2, ShieldCheck, Upload, Trash2 } from "lucide-react";

interface CompanyFormProps {
  company?: Company | null;
  onSave: (data: Partial<Company>) => void;
  onCancel: () => void;
}

const inputClass =
  "h-9 bg-background border-border text-foreground rounded-lg text-sm tabular-nums";
const labelClass = "text-xs font-medium text-muted-foreground";

export default function CompanyForm({
  company,
  onSave,
  onCancel,
}: CompanyFormProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [certificates, setCertificates] = useState<CompanyCertificateSummary[]>(
    company?.certificates || []
  );
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certPassphrase, setCertPassphrase] = useState("");
  const [isUploadingCert, setIsUploadingCert] = useState(false);
  const [deletingCertId, setDeletingCertId] = useState<string | null>(null);

  const [formData, setFormData] = useState<Partial<Company>>({
    code: company?.code || "",
    document: company?.document || "",
    document_type: company?.document_type as DocumentType,
    name: company?.name || "",
    fantasy_name: company?.fantasy_name || "",
    address_type: company?.address_type as AddressType,
    street: company?.street || "",
    number: company?.number || "",
    complement: company?.complement || "",
    neighborhood: company?.neighborhood || "",
    city: company?.city || "",
    state: company?.state || undefined,
    cep: company?.cep || "",
    ddd: company?.ddd || "",
    phone: company?.phone || "",
    email: company?.email || "",
    municipal_registration: company?.municipal_registration || "",
    municipality_code: company?.municipality_code || "",
    fiscal_provider:
      (company?.fiscal_provider as FiscalProvider) || "TINUS_OLINDA",
    fiscal_environment:
      (company?.fiscal_environment as FiscalEnvironment) || "homologacao",
    simples_optant: company?.simples_optant ?? false,
    simples_regime: company?.simples_regime ?? null,
    special_tax_regime: company?.special_tax_regime ?? 0,
    cnae: company?.cnae || "8630503",
    rps_series: company?.rps_series || "1",
    last_rps_number: company?.last_rps_number ?? 0,
    enable_ibs_cbs: company?.enable_ibs_cbs ?? true,
    constitution_date: (company?.constitution_date as Date) || new Date(),
    status: (company?.status as Status) || ("active" as Status),
  });

  const loadCertificates = async (companyId: string) => {
    try {
      const res = await fetch(`/api/companies/${companyId}/certificates`);
      if (res.ok) {
        const data = await res.json();
        setCertificates(data);
      }
    } catch (err) {
      console.error("Erro ao carregar certificados:", err);
    }
  };

  useEffect(() => {
    if (company?.id) {
      loadCertificates(company.id);
    }
  }, [company?.id]);

  const handleUploadCert = async () => {
    if (!company?.id) {
      toast.error("Salve a empresa antes de enviar o certificado digital.");
      return;
    }
    if (!certFile || !certPassphrase.trim()) {
      toast.error("Selecione o arquivo .pfx/.p12 e informe a senha.");
      return;
    }
    setIsUploadingCert(true);
    try {
      const fd = new FormData();
      fd.append("file", certFile);
      fd.append("passphrase", certPassphrase.trim());
      const res = await fetch(`/api/companies/${company.id}/certificates`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao salvar certificado A1.");
        return;
      }
      toast.success("Certificado digital A1 salvo com sucesso!");
      setCertFile(null);
      setCertPassphrase("");
      await loadCertificates(company.id);
    } catch {
      toast.error("Erro ao enviar certificado digital.");
    } finally {
      setIsUploadingCert(false);
    }
  };

  const handleDeleteCert = async (certId: string) => {
    if (!company?.id) return;
    if (
      !window.confirm(
        "Tem certeza que deseja excluir este Certificado Digital A1?"
      )
    ) {
      return;
    }
    setDeletingCertId(certId);
    try {
      const res = await fetch(
        `/api/companies/${company.id}/certificates/${certId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Erro ao remover certificado.");
        return;
      }
      toast.success("Certificado removido.");
      await loadCertificates(company.id);
    } catch {
      toast.error("Erro ao remover certificado.");
    } finally {
      setDeletingCertId(null);
    }
  };

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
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
      (f) => !formData[f as keyof Partial<Company>]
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
    if (company) {
      setFormData({ ...company });
    }
  }, [company]);

  const constitutionDateStr = (() => {
    if (!formData.constitution_date) return "";
    const d = new Date(formData.constitution_date as Date);
    return isNaN(d.getTime()) ? "" : d.toISOString().split("T")[0];
  })();

  return (
    <form onSubmit={handleSubmit} className="space-y-5 text-foreground">
      <Tabs defaultValue="basic" className="w-full">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto bg-frame border border-border p-1 rounded-xl gap-1">
          <TabsTrigger
            value="basic"
            className="text-xs font-medium py-1.5 rounded-lg data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-2xs"
          >
            Dados Principais
          </TabsTrigger>
          <TabsTrigger
            value="address"
            className="text-xs font-medium py-1.5 rounded-lg data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-2xs"
          >
            Endereço
          </TabsTrigger>
          <TabsTrigger
            value="contact"
            className="text-xs font-medium py-1.5 rounded-lg data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-2xs"
          >
            Contato & Fiscal
          </TabsTrigger>
          <TabsTrigger
            value="nfse"
            className="text-xs font-medium py-1.5 rounded-lg data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-2xs"
          >
            NFS-e & A1
          </TabsTrigger>
        </TabsList>

        {/* Aba 1: Dados Principais */}
        <TabsContent value="basic" className="pt-3">
          <Frame>
            <FrameHeader className="py-2.5">
              <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                Identificação da Empresa
              </FrameTitle>
            </FrameHeader>
            <FramePanel className="p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                <div className="space-y-1.5">
                  <Label className={labelClass}>Código *</Label>
                  <Input
                    type="number"
                    value={formData.code || ""}
                    onChange={(e) => handleChange("code", e.target.value)}
                    required
                    disabled={!!company?.code}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={labelClass}>Documento</Label>
                  <Select
                    value={formData.document_type?.toString() || "cnpj"}
                    onValueChange={(v) =>
                      handleChange("document_type", v as DocumentType)
                    }
                  >
                    <SelectTrigger className={inputClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-popover-foreground">
                      <SelectItem value="cnpj" className="text-xs">
                        CNPJ
                      </SelectItem>
                      <SelectItem value="cpf" className="text-xs">
                        CPF
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className={labelClass}>CNPJ / CPF *</Label>
                  <Input
                    value={formData.document || ""}
                    onChange={(e) =>
                      handleChange("document", e.target.value.replace(/\D/g, ""))
                    }
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>Razão Social *</Label>
                <Input
                  value={formData.name || ""}
                  onChange={(e) => handleChange("name", e.target.value)}
                  required
                  className={`${inputClass} font-medium`}
                />
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>Nome Fantasia</Label>
                <Input
                  value={formData.fantasy_name || ""}
                  onChange={(e) => handleChange("fantasy_name", e.target.value)}
                  className={inputClass}
                />
              </div>
            </FramePanel>
          </Frame>
        </TabsContent>

        {/* Aba 2: Endereço */}
        <TabsContent value="address" className="pt-3">
          <Frame>
            <FrameHeader className="py-2.5">
              <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                Endereço Sede
              </FrameTitle>
            </FrameHeader>
            <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className={labelClass}>CEP *</Label>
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
                    onClick={handleSearchCep}
                    disabled={isSearchingCep}
                    className="h-9 px-3.5 rounded-lg border-border bg-card hover:bg-muted text-xs font-medium shrink-0"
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

              <div className="space-y-1.5">
                <Label className={labelClass}>Tipo de Endereço *</Label>
                <Select
                  value={formData.address_type?.toString() || "rua"}
                  onValueChange={(v) =>
                    handleChange("address_type", v as AddressType)
                  }
                >
                  <SelectTrigger className={inputClass}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-popover-foreground">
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
                <Label className={labelClass}>Logradouro *</Label>
                <Input
                  value={formData.street || ""}
                  onChange={(e) => handleChange("street", e.target.value)}
                  required
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>Número *</Label>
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
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>Bairro *</Label>
                <Input
                  value={formData.neighborhood || ""}
                  onChange={(e) => handleChange("neighborhood", e.target.value)}
                  required
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>Cidade *</Label>
                <Input
                  value={formData.city || ""}
                  onChange={(e) => handleChange("city", e.target.value)}
                  required
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label className={labelClass}>Estado (UF) *</Label>
                <Select
                  value={formData.state?.toString() || undefined}
                  onValueChange={(v) => handleChange("state", v as State)}
                >
                  <SelectTrigger className={inputClass}>
                    <SelectValue placeholder="Selecione um estado..." />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-popover-foreground">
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

        {/* Aba 3: Contato & Inscrições */}
        <TabsContent value="contact" className="pt-3">
          <Frame>
            <FrameHeader className="py-2.5">
              <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                Contato Comercial & Registro
              </FrameTitle>
            </FrameHeader>
            <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label className={labelClass}>E-mail Comercial</Label>
                <Input
                  type="email"
                  value={formData.email || ""}
                  onChange={(e) => handleChange("email", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="flex gap-2">
                <div className="space-y-1.5 w-20 shrink-0">
                  <Label className={labelClass}>DDD</Label>
                  <Input
                    value={formData.ddd || ""}
                    onChange={(e) => handleChange("ddd", e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5 flex-1">
                  <Label className={labelClass}>Telefone</Label>
                  <Input
                    value={formData.phone || ""}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    className={inputClass}
                  />
                </div>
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

              <div className="space-y-1.5">
                <Label className={labelClass}>Data de Constituição</Label>
                <Input
                  type="date"
                  value={constitutionDateStr}
                  onChange={(e) =>
                    handleChange("constitution_date", new Date(e.target.value))
                  }
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>Status</Label>
                <Select
                  value={formData.status?.toString() || "active"}
                  onValueChange={(v) => handleChange("status", v as Status)}
                >
                  <SelectTrigger className={inputClass}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-popover-foreground">
                    <SelectItem value="active" className="text-xs">
                      Ativa
                    </SelectItem>
                    <SelectItem value="inactive" className="text-xs">
                      Inativa
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </FramePanel>
          </Frame>
        </TabsContent>

        {/* Aba 4: NFS-e & Certificado A1 */}
        <TabsContent value="nfse" className="pt-3 space-y-4">
          <Frame>
            <FrameHeader className="py-2.5">
              <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                Configuração de Emissão NFS-e
              </FrameTitle>
            </FrameHeader>
            <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className={labelClass}>Provedor Fiscal</Label>
                <Select
                  value={formData.fiscal_provider || "TINUS_OLINDA"}
                  onValueChange={(v) =>
                    handleChange("fiscal_provider", v as FiscalProvider)
                  }
                >
                  <SelectTrigger className={inputClass}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-popover-foreground">
                    <SelectItem value="TINUS_OLINDA" className="text-xs">
                      TINUS — Prefeitura de Olinda/PE (ABRASF 2.03 + RTC)
                    </SelectItem>
                    <SelectItem value="SEFIN_NACIONAL" className="text-xs">
                      Padrão Nacional (Sefin Nacional — DPS v1.01)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>Ambiente</Label>
                <Select
                  value={formData.fiscal_environment || "homologacao"}
                  onValueChange={(v) =>
                    handleChange("fiscal_environment", v as FiscalEnvironment)
                  }
                >
                  <SelectTrigger className={inputClass}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-popover-foreground">
                    <SelectItem value="homologacao" className="text-xs">
                      Homologação (Testes)
                    </SelectItem>
                    <SelectItem value="producao" className="text-xs">
                      Produção (Validade Jurídica)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>
                  Inscrição Municipal (TINUS)
                </Label>
                <Input
                  placeholder="Ex: 123456"
                  value={formData.municipal_registration || ""}
                  onChange={(e) =>
                    handleChange("municipal_registration", e.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>
                  Código IBGE do Município (7 dígitos)
                </Label>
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

              <div className="space-y-1.5">
                <Label className={labelClass}>CNAE Padrão</Label>
                <Input
                  placeholder="Ex: 8630503"
                  value={formData.cnae || ""}
                  onChange={(e) =>
                    handleChange("cnae", e.target.value.replace(/\D/g, ""))
                  }
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>Série do RPS</Label>
                <Input
                  placeholder="1"
                  value={formData.rps_series || "1"}
                  onChange={(e) => handleChange("rps_series", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <Label className={labelClass}>Último Nº de RPS Emitido</Label>
                <Input
                  type="number"
                  value={formData.last_rps_number ?? 0}
                  onChange={(e) =>
                    handleChange(
                      "last_rps_number",
                      parseInt(e.target.value, 10) || 0
                    )
                  }
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2 flex flex-col gap-2.5 pt-2 border-t border-border">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="simples_optant"
                    checked={Boolean(formData.simples_optant)}
                    onCheckedChange={(checked) =>
                      handleChange("simples_optant", Boolean(checked))
                    }
                  />
                  <Label
                    htmlFor="simples_optant"
                    className="text-xs text-foreground cursor-pointer"
                  >
                    Optante pelo Simples Nacional
                  </Label>
                </div>

                <div className="flex items-center gap-2">
                  <Checkbox
                    id="enable_ibs_cbs"
                    checked={formData.enable_ibs_cbs !== false}
                    onCheckedChange={(checked) =>
                      handleChange("enable_ibs_cbs", Boolean(checked))
                    }
                  />
                  <Label
                    htmlFor="enable_ibs_cbs"
                    className="text-xs text-foreground cursor-pointer"
                  >
                    Incluir grupo IBS/CBS (Reforma Tributária 2026)
                  </Label>
                </div>
              </div>
            </FramePanel>
          </Frame>

          <Frame>
            <FrameHeader className="py-2.5">
              <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-primary" />
                Certificado Digital A1 (.pfx / .p12)
              </FrameTitle>
            </FrameHeader>
            <FramePanel className="p-4 space-y-4">
              {!company?.id ? (
                <p className="text-xs text-muted-foreground">
                  Salve o cadastro da empresa primeiro para enviar o Certificado
                  Digital A1.
                </p>
              ) : (
                <>
                  {certificates.length > 0 && (
                    <div className="space-y-2">
                      {certificates.map((cert) => (
                        <div
                          key={cert.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg bg-muted/50 border border-border text-xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-foreground truncate">
                                {cert.subject_cn}
                              </span>
                              {cert.is_active && (
                                <StatusBadge tone="emerald" dot>
                                  Ativo
                                </StatusBadge>
                              )}
                            </div>
                            <p className="text-muted-foreground text-[11px] tabular-nums">
                              Validade:{" "}
                              {new Date(cert.valid_to).toLocaleDateString(
                                "pt-BR"
                              )}{" "}
                              · Série: {cert.serial_number}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={deletingCertId === cert.id}
                            onClick={() => handleDeleteCert(cert.id)}
                            className="h-8 px-2.5 rounded-lg text-destructive border-destructive/30 hover:bg-destructive hover:text-destructive-foreground text-xs shrink-0"
                          >
                            <Trash2 className="size-3.5 mr-1" />
                            {deletingCertId === cert.id
                              ? "Excluindo..."
                              : "Excluir"}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div className="space-y-1.5">
                      <Label className={labelClass}>
                        Arquivo (.pfx / .p12)
                      </Label>
                      <Input
                        type="file"
                        accept=".pfx,.p12"
                        onChange={(e) =>
                          setCertFile(e.target.files?.[0] || null)
                        }
                        className="h-9 bg-background border-border text-foreground rounded-lg text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className={labelClass}>Senha do Certificado</Label>
                      <Input
                        type="password"
                        value={certPassphrase}
                        onChange={(e) => setCertPassphrase(e.target.value)}
                        placeholder="Senha do arquivo A1"
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleUploadCert}
                        disabled={
                          isUploadingCert ||
                          !certFile ||
                          !certPassphrase.trim()
                        }
                        className="h-9 w-full sm:w-auto px-4 rounded-lg border-border bg-card hover:bg-accent hover:text-accent-foreground text-xs font-medium"
                      >
                        {isUploadingCert ? (
                          <>
                            <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                            Enviando...
                          </>
                        ) : (
                          <>
                            <Upload className="size-3.5 mr-1.5 text-primary" />
                            Enviar Certificado A1
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </FramePanel>
          </Frame>
        </TabsContent>
      </Tabs>

      {/* Rodapé de Ações */}
      <div className="flex justify-end gap-2 pt-4 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="h-9 px-4 rounded-lg bg-card hover:bg-muted text-foreground border-border text-xs font-medium"
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="h-9 px-5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-2xs"
        >
          {isSaving
            ? "Salvando..."
            : company?.id
              ? "Atualizar Empresa"
              : "Criar Empresa"}
        </Button>
      </div>
    </form>
  );
}
