"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Company, CompanyCertificateSummary, FiscalEnvironment, FiscalProvider } from "@/src/types/company";
import { AddressType, DocumentType, State, Status } from "@/src/types/enums";
import { addressTypes, states } from "@/lib/utils";
import { toast } from "sonner";
import { Search, Loader2, ShieldCheck, Upload, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

interface CompanyFormProps {
  company?: Company | null;
  onSave: (data: Partial<Company>) => void;
  onCancel: () => void;
}

export default function CompanyForm({ company, onSave, onCancel }: CompanyFormProps) {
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
    fiscal_provider: (company?.fiscal_provider as FiscalProvider) || "TINUS_OLINDA",
    fiscal_environment: (company?.fiscal_environment as FiscalEnvironment) || "homologacao",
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
    if (!window.confirm("Tem certeza que deseja excluir este Certificado Digital A1?")) {
      return;
    }
    setDeletingCertId(certId);
    try {
      const res = await fetch(`/api/companies/${company.id}/certificates/${certId}`, {
        method: "DELETE",
      });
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
    const requiredFields = ["code", "document", "name", "street", "number", "neighborhood", "city", "cep"];
    const emptyField = requiredFields.find((f) => !formData[f as keyof Partial<Company>]);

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

  return (
    <form onSubmit={handleSubmit} className="space-y-4 font-sans text-foreground">
      <Tabs defaultValue="basic" className="w-full">
        <TabsList className="grid w-full grid-cols-4 bg-card border border-border p-1 rounded-xl">
          <TabsTrigger value="basic" className="text-xs font-semibold text-foreground data-[state=active]:bg-input data-[state=active]:text-sidebar-primary rounded-lg">
            Dados Principais
          </TabsTrigger>
          <TabsTrigger value="address" className="text-xs font-semibold text-foreground data-[state=active]:bg-input data-[state=active]:text-sidebar-primary rounded-lg">
            Endereço Sede
          </TabsTrigger>
          <TabsTrigger value="contact" className="text-xs font-semibold text-foreground data-[state=active]:bg-input data-[state=active]:text-sidebar-primary rounded-lg">
            Contato
          </TabsTrigger>
          <TabsTrigger value="nfse" className="text-xs font-semibold text-foreground data-[state=active]:bg-input data-[state=active]:text-sidebar-primary rounded-lg">
            NFS-e & Certificado A1
          </TabsTrigger>
        </TabsList>

        <TabsContent value="basic" className="space-y-4 pt-2">
          <Card className="bg-card border-border rounded-xl shadow-inner">
            <CardHeader className="pb-2 border-b border-border">
              <CardTitle className="text-xs font-bold text-primary uppercase tracking-wider">Identificação da Empresa</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-1.5 col-span-1">
                  <Label className="text-xs font-medium text-muted-foreground">Código *</Label>
                  <Input
                    type="number"
                    value={formData.code || ""}
                    onChange={(e) => handleChange("code", e.target.value)}
                    required
                    disabled={!!company?.code}
                    className="bg-background border-border text-foreground focus:ring-1 focus:ring-ring rounded-xl text-sm font-mono"
                  />
                </div>
                <div className="space-y-1.5 col-span-1">
                  <Label className="text-xs font-medium text-muted-foreground">Tipo de Documento</Label>
                  <Select
                    value={formData.document_type?.toString() || "cnpj"}
                    onValueChange={(v) => handleChange("document_type", v as DocumentType)}
                  >
                    <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-foreground">
                      <SelectItem value="cnpj" className="focus:bg-primary focus:text-white text-xs">CNPJ</SelectItem>
                      <SelectItem value="cpf" className="focus:bg-primary focus:text-white text-xs">CPF</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label className="text-xs font-medium text-muted-foreground">CNPJ/CPF *</Label>
                  <Input
                    value={formData.document || ""}
                    onChange={(e) => handleChange("document", e.target.value.replace(/\D/g, ""))}
                    required
                    className="bg-background border-border text-foreground focus:ring-1 focus:ring-ring rounded-xl text-sm font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Razão Social *</Label>
                <Input
                  value={formData.name || ""}
                  onChange={(e) => handleChange("name", e.target.value)}
                  required
                  className="bg-background border-border text-foreground focus:ring-1 focus:ring-ring rounded-xl text-sm font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Nome Fantasia</Label>
                <Input
                  value={formData.fantasy_name || ""}
                  onChange={(e) => handleChange("fantasy_name", e.target.value)}
                  className="bg-background border-border text-foreground rounded-xl text-sm"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="address" className="space-y-4 pt-2">
          <Card className="bg-card border-border rounded-xl shadow-inner">
            <CardHeader className="pb-2 border-b border-border">
              <CardTitle className="text-xs font-bold text-primary uppercase tracking-wider">Endereço Registrado</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-medium text-muted-foreground">CEP *</Label>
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
                    className="bg-background border-border text-foreground focus:ring-1 focus:ring-ring rounded-xl text-sm font-mono flex-1"
                  />
                  <Button
                    type="button"
                    onClick={handleSearchCep}
                    disabled={isSearchingCep}
                    className="bg-secondary hover:bg-cyan-800 text-primary hover:text-white border border-primary/30 rounded-xl px-4 text-xs font-semibold shrink-0 transition-all"
                  >
                    {isSearchingCep ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin text-primary" />
                        Buscando...
                      </>
                    ) : (
                      <>
                        <Search className="w-3.5 h-3.5 mr-1.5 text-primary" />
                        Buscar CEP
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Tipo de Endereço *</Label>
                <Select value={formData.address_type?.toString() || "rua"} onValueChange={(v) => handleChange("address_type", v as AddressType)}>
                  <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
                    {addressTypes.map((a) => (
                      <SelectItem key={a.value} value={a.value} className="focus:bg-primary focus:text-white text-xs">
                        {a.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Logradouro *</Label>
                <Input
                  value={formData.street || ""}
                  onChange={(e) => handleChange("street", e.target.value)}
                  required
                  className="bg-background border-border text-foreground rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Número *</Label>
                <Input
                  value={formData.number || ""}
                  onChange={(e) => handleChange("number", e.target.value)}
                  required
                  className="bg-background border-border text-foreground rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Complemento</Label>
                <Input
                  value={formData.complement || ""}
                  onChange={(e) => handleChange("complement", e.target.value)}
                  className="bg-background border-border text-foreground rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Bairro *</Label>
                <Input
                  value={formData.neighborhood || ""}
                  onChange={(e) => handleChange("neighborhood", e.target.value)}
                  required
                  className="bg-background border-border text-foreground rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Cidade *</Label>
                <Input
                  value={formData.city || ""}
                  onChange={(e) => handleChange("city", e.target.value)}
                  required
                  className="bg-background border-border text-foreground rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-medium text-muted-foreground">Estado (UF) *</Label>
                <Select value={formData.state?.toString() || undefined} onValueChange={(v) => handleChange("state", v as State)}>
                  <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-sm">
                    <SelectValue placeholder="Selecione um estado..." />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
                    {states.map((s) => (
                      <SelectItem key={s.value} value={s.value} className="focus:bg-primary focus:text-white text-xs">
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contact" className="space-y-4 pt-2">
          <Card className="bg-card border-border rounded-xl shadow-inner">
            <CardHeader className="pb-2 border-b border-border">
              <CardTitle className="text-xs font-bold text-primary uppercase tracking-wider">Contato</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">E-mail Comercial</Label>
                <Input
                  type="email"
                  value={formData.email || ""}
                  onChange={(e) => handleChange("email", e.target.value)}
                  className="bg-background border-border text-foreground rounded-xl text-sm"
                />
              </div>
              <div className="flex flex-row gap-2">
                <div className="space-y-1.5 max-w-[80px]">
                  <Label className="text-xs font-medium text-muted-foreground">DDD</Label>
                  <Input
                    value={formData.ddd || ""}
                    onChange={(e) => handleChange("ddd", e.target.value)}
                    className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                  />
                </div>

                <div className="space-y-1.5 w-full">
                  <Label className="text-xs font-medium text-muted-foreground">Telefone</Label>
                  <Input
                    value={formData.phone || ""}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                  />
                </div>
              </div>

              <div className="max-w-[170px]">
                <Label className="text-xs font-medium text-muted-foreground">Data de Constituição</Label>
                <Input
                  type="date"
                  value={new Date(formData.constitution_date as Date).toISOString().split("T")[0] || ""}
                  onChange={(e) => handleChange("constitution_date", new Date(e.target.value))}
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5 md:col-span-1">
                <Label className="text-xs font-medium text-muted-foreground">Status</Label>
                <Select value={formData.status?.toString() || "active"} onValueChange={(v) => handleChange("status", v as Status)}>
                  <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
                    <SelectItem value="active" className="focus:bg-primary focus:text-white text-xs">Ativo</SelectItem>
                    <SelectItem value="inactive" className="focus:bg-primary focus:text-white text-xs">Inativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>

            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="nfse" className="space-y-4 pt-2">
          <Card className="bg-card border-border rounded-xl shadow-inner">
            <CardHeader className="pb-2 border-b border-border">
              <CardTitle className="text-xs font-bold text-primary uppercase tracking-wider">
                Configuração de Emissão NFS-e
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Provedor Fiscal</Label>
                <Select
                  value={formData.fiscal_provider || "TINUS_OLINDA"}
                  onValueChange={(v) => handleChange("fiscal_provider", v as FiscalProvider)}
                >
                  <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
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
                <Label className="text-xs font-medium text-muted-foreground">Ambiente</Label>
                <Select
                  value={formData.fiscal_environment || "homologacao"}
                  onValueChange={(v) => handleChange("fiscal_environment", v as FiscalEnvironment)}
                >
                  <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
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
                <Label className="text-xs font-medium text-muted-foreground">
                  Inscrição Municipal (Obrigatória na TINUS)
                </Label>
                <Input
                  placeholder="Ex: 123456"
                  value={formData.municipal_registration || ""}
                  onChange={(e) => handleChange("municipal_registration", e.target.value)}
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Código IBGE do Município (7 dígitos)
                </Label>
                <Input
                  placeholder="Ex: 2609600 (Olinda/PE)"
                  value={formData.municipality_code || ""}
                  onChange={(e) => handleChange("municipality_code", e.target.value.replace(/\D/g, "").slice(0, 7))}
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">CNAE Padrão</Label>
                <Input
                  placeholder="Ex: 8630503"
                  value={formData.cnae || ""}
                  onChange={(e) => handleChange("cnae", e.target.value.replace(/\D/g, ""))}
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Série do RPS</Label>
                <Input
                  placeholder="1"
                  value={formData.rps_series || "1"}
                  onChange={(e) => handleChange("rps_series", e.target.value)}
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Último Nº de RPS Emitido</Label>
                <Input
                  type="number"
                  value={formData.last_rps_number ?? 0}
                  onChange={(e) => handleChange("last_rps_number", parseInt(e.target.value, 10) || 0)}
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="simples_optant"
                  checked={Boolean(formData.simples_optant)}
                  onCheckedChange={(checked) => handleChange("simples_optant", Boolean(checked))}
                />
                <Label htmlFor="simples_optant" className="text-xs text-foreground cursor-pointer">
                  Optante pelo Simples Nacional
                </Label>
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="enable_ibs_cbs"
                  checked={formData.enable_ibs_cbs !== false}
                  onCheckedChange={(checked) => handleChange("enable_ibs_cbs", Boolean(checked))}
                />
                <Label htmlFor="enable_ibs_cbs" className="text-xs text-foreground cursor-pointer">
                  Incluir grupo IBS/CBS (Reforma Tributária 2026)
                </Label>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border rounded-xl shadow-inner">
            <CardHeader className="pb-2 border-b border-border">
              <CardTitle className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary" />
                Certificado Digital A1 (.pfx / .p12)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {!company?.id ? (
                <p className="text-xs text-muted-foreground">
                  Salve o cadastro da empresa primeiro para enviar o Certificado Digital A1.
                </p>
              ) : (
                <>
                  {certificates.length > 0 && (
                    <div className="space-y-2">
                      {certificates.map((cert) => (
                        <div
                          key={cert.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-secondary/60 border border-border text-xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-semibold text-foreground truncate">
                              {cert.subject_cn}
                              {cert.is_active && (
                                <span className="ml-2 px-2 py-0.5 text-[10px] rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                                  Ativo
                                </span>
                              )}
                            </p>
                            <p className="text-muted-foreground font-mono text-[11px]">
                              Validade: {new Date(cert.valid_to).toLocaleDateString("pt-BR")} • Série: {cert.serial_number}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={deletingCertId === cert.id}
                            onClick={() => handleDeleteCert(cert.id)}
                            className="text-destructive border-destructive/40 hover:bg-destructive hover:text-white rounded-xl text-xs font-semibold h-8 px-3 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                            {deletingCertId === cert.id ? "Excluindo..." : "Excluir Certificado"}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end pt-1">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">Arquivo (.pfx / .p12)</Label>
                      <Input
                        type="file"
                        accept=".pfx,.p12"
                        onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                        className="bg-background border-border text-foreground rounded-xl text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">Senha do Certificado</Label>
                      <Input
                        type="password"
                        value={certPassphrase}
                        onChange={(e) => setCertPassphrase(e.target.value)}
                        placeholder="Senha do arquivo A1"
                        className="bg-background border-border text-foreground rounded-xl text-xs"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={handleUploadCert}
                      disabled={isUploadingCert || !certFile || !certPassphrase.trim()}
                      className="bg-secondary hover:bg-cyan-800 text-primary hover:text-white border border-primary/30 rounded-xl text-xs font-semibold h-10"
                    >
                      {isUploadingCert ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                          Enviando...
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5 mr-1.5" />
                          Enviar Certificado A1
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end gap-3 pt-4 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="bg-secondary hover:bg-secondary/80 text-foreground border-border rounded-xl text-xs font-semibold"
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="bg-sidebar-primary hover:bg-cyan-800 text-primary-foreground hover:text-white font-bold px-6 rounded-xl text-xs shadow-md border-none"
        >
          {isSaving ? "Salvando..." : company?.id ? "Atualizar" : "Criar"} Empresa
        </Button>
      </div>
    </form>
  );
}
