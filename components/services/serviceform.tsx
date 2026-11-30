"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Service } from "@/src/types/entities";
import { toast } from "sonner";

interface ServiceFormProps {
  service?: Service | null;
  onSave: (data: Partial<Service>) => void;
  onCancel: () => void;
}

const PIS_COFINS_CST_OPTIONS = [
  { value: "", label: "Não informado" },
  { value: "00", label: "00 — Nenhum" },
  { value: "01", label: "01 — Operação Tributável com Alíquota Básica" },
  { value: "02", label: "02 — Operação Tributável com Alíquota Diferenciada" },
  { value: "03", label: "03 — Operação Tributável com Alíquota por Unidade de Medida" },
  { value: "04", label: "04 — Operação Tributável Monofásica (Alíquota Zero)" },
  { value: "05", label: "05 — Operação Tributável por Substituição Tributária" },
  { value: "06", label: "06 — Operação Tributável a Alíquota Zero" },
  { value: "07", label: "07 — Operação Isenta da Contribuição" },
  { value: "08", label: "08 — Operação sem Incidência da Contribuição" },
  { value: "09", label: "09 — Operação com Suspensão da Contribuição" },
];

export default function ServiceForm({ service, onSave, onCancel }: ServiceFormProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<Service>>({
    code: service?.code || 0,
    description: service?.description || "",
    c_trib_nac: service?.c_trib_nac || "",
    c_trib_mun: service?.c_trib_mun || "",
    c_nbs: service?.c_nbs || "123012100",
    cnae: service?.cnae || "8630503",
    default_iss_rate: service?.default_iss_rate ?? 2,
    default_iss_retained: service?.default_iss_retained ?? false,
    trib_issqn: service?.trib_issqn ?? 1,
    tp_imunidade: service?.tp_imunidade ?? null,
    c_pais_result: service?.c_pais_result || "",
    exig_susp_type: service?.exig_susp_type ?? null,
    exig_susp_process: service?.exig_susp_process || "",
    bm_code: service?.bm_code || "",
    bm_red_bc: service?.bm_red_bc ?? null,
    bm_red_pct: service?.bm_red_pct ?? null,
    pis_cofins_cst: service?.pis_cofins_cst || "01",
    pis_rate: service?.pis_rate ?? 0.65,
    cofins_rate: service?.cofins_rate ?? 3.0,
    c_ind_op: service?.c_ind_op || "100301",
    cst_ibs_cbs: service?.cst_ibs_cbs || "000",
    c_class_trib: service?.c_class_trib || "000001",
    tot_trib_mode: service?.tot_trib_mode ?? 4,
    tot_trib_fed: service?.tot_trib_fed ?? null,
    tot_trib_est: service?.tot_trib_est ?? null,
    tot_trib_mun: service?.tot_trib_mun ?? null,
    tot_trib_sn: service?.tot_trib_sn ?? null,
  });

  useEffect(() => {
    if (service) {
      setFormData({
        code: service.code,
        description: service.description,
        c_trib_nac: service.c_trib_nac || "",
        c_trib_mun: service.c_trib_mun || "",
        c_nbs: service.c_nbs || "",
        cnae: service.cnae || "",
        default_iss_rate: service.default_iss_rate ?? 2,
        default_iss_retained: service.default_iss_retained ?? false,
        trib_issqn: service.trib_issqn ?? 1,
        tp_imunidade: service.tp_imunidade ?? null,
        c_pais_result: service.c_pais_result || "",
        exig_susp_type: service.exig_susp_type ?? null,
        exig_susp_process: service.exig_susp_process || "",
        bm_code: service.bm_code || "",
        bm_red_bc: service.bm_red_bc ?? null,
        bm_red_pct: service.bm_red_pct ?? null,
        pis_cofins_cst: service.pis_cofins_cst || "",
        pis_rate: service.pis_rate ?? null,
        cofins_rate: service.cofins_rate ?? null,
        c_ind_op: service.c_ind_op || "100301",
        cst_ibs_cbs: service.cst_ibs_cbs || "000",
        c_class_trib: service.c_class_trib || "000001",
        tot_trib_mode: service.tot_trib_mode ?? 4,
        tot_trib_fed: service.tot_trib_fed ?? null,
        tot_trib_est: service.tot_trib_est ?? null,
        tot_trib_mun: service.tot_trib_mun ?? null,
        tot_trib_sn: service.tot_trib_sn ?? null,
      });
    }
  }, [service]);

  const setField = <K extends keyof Service>(key: K, value: Service[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (!formData.code) {
      toast.error("Informe o código do serviço.");
      return;
    }

    if (!formData.description?.trim()) {
      toast.error("O nome/identificação do serviço é obrigatório.");
      return;
    }

    setIsSaving(true);
    try {
      await onSave(formData);
    } catch (error) {
      console.error("Erro ao salvar serviço:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const tribIssqn = formData.trib_issqn ?? 1;
  const totTribMode = formData.tot_trib_mode ?? 4;

  return (
    <form onSubmit={handleSubmit} className="space-y-4 font-sans text-foreground pt-2">
      <Tabs defaultValue="codes" className="w-full">
        <TabsList className="grid w-full grid-cols-4 bg-background border border-border p-1 rounded-xl">
          <TabsTrigger value="codes" className="text-xs font-semibold rounded-lg">
            Códigos Fiscais
          </TabsTrigger>
          <TabsTrigger value="issqn" className="text-xs font-semibold rounded-lg">
            Tributação ISSQN
          </TabsTrigger>
          <TabsTrigger value="federal_rtc" className="text-xs font-semibold rounded-lg">
            Federal & IBS/CBS
          </TabsTrigger>
          <TabsTrigger value="tottrib" className="text-xs font-semibold rounded-lg">
            Lei 12.741/2012
          </TabsTrigger>
        </TabsList>

        {/* Aba 1: Identificação e Códigos Fiscais */}
        <TabsContent value="codes" className="pt-2 space-y-4">
          <Card className="bg-card border-border rounded-xl shadow-inner">
            <CardHeader className="pb-2 border-b border-border">
              <CardTitle className="text-xs font-bold text-primary uppercase tracking-wider">
                Identificação e Classificação Fiscal
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Código LC 116 (Interno) *
                </Label>
                <Input
                  type="number"
                  placeholder="Ex: 401"
                  value={formData.code || ""}
                  onChange={(e) => setField("code", parseInt(e.target.value, 10) || 0)}
                  required
                  disabled={!!service?.id}
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Nome do Serviço (Catálogo) *
                </Label>
                <Input
                  value={formData.description || ""}
                  onChange={(e) => setField("description", e.target.value)}
                  placeholder="Ex: Medicina e biomedicina"
                  required
                  className="bg-background border-border text-foreground rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Código de Tributação Nacional (cTribNac — 6 dígitos)
                </Label>
                <Input
                  placeholder="Ex: 040101"
                  value={formData.c_trib_nac || ""}
                  onChange={(e) =>
                    setField("c_trib_nac", e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Código Complementar do Município (cTribMun)
                </Label>
                <Input
                  placeholder="Ex: 001 (opcional)"
                  value={formData.c_trib_mun || ""}
                  onChange={(e) => setField("c_trib_mun", e.target.value)}
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Código NBS (9 dígitos)
                </Label>
                <Input
                  placeholder="Ex: 123012100"
                  value={formData.c_nbs || ""}
                  onChange={(e) =>
                    setField("c_nbs", e.target.value.replace(/\D/g, "").slice(0, 9))
                  }
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  CNAE
                </Label>
                <Input
                  placeholder="Ex: 8630503"
                  value={formData.cnae || ""}
                  onChange={(e) =>
                    setField("cnae", e.target.value.replace(/\D/g, "").slice(0, 7))
                  }
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba 2: Tributação Municipal (ISSQN) */}
        <TabsContent value="issqn" className="pt-2 space-y-4">
          <Card className="bg-card border-border rounded-xl shadow-inner">
            <CardHeader className="pb-2 border-b border-border">
              <CardTitle className="text-xs font-bold text-primary uppercase tracking-wider">
                Tributação Municipal (ISSQN)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Tributação do ISSQN (tribISSQN)
                </Label>
                <Select
                  value={String(tribIssqn)}
                  onValueChange={(v) => setField("trib_issqn", Number(v))}
                >
                  <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
                    <SelectItem value="1" className="text-xs">1 — Operação Tributável</SelectItem>
                    <SelectItem value="2" className="text-xs">2 — Imunidade</SelectItem>
                    <SelectItem value="3" className="text-xs">3 — Exportação de Serviço</SelectItem>
                    <SelectItem value="4" className="text-xs">4 — Não Incidência</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Alíquota ISS Padrão (%)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.default_iss_rate ?? ""}
                  onChange={(e) =>
                    setField(
                      "default_iss_rate",
                      e.target.value === "" ? null : parseFloat(e.target.value)
                    )
                  }
                  placeholder="Ex: 2.00"
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              {tribIssqn === 2 && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Tipo de Imunidade (tpImunidade)
                  </Label>
                  <Select
                    value={formData.tp_imunidade != null ? String(formData.tp_imunidade) : "0"}
                    onValueChange={(v) => setField("tp_imunidade", Number(v))}
                  >
                    <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-foreground">
                      <SelectItem value="0" className="text-xs">0 — Imunidade (não especificada)</SelectItem>
                      <SelectItem value="1" className="text-xs">1 — Patrimônio, renda ou serviços (entes públicos)</SelectItem>
                      <SelectItem value="2" className="text-xs">2 — Templos de qualquer culto</SelectItem>
                      <SelectItem value="3" className="text-xs">3 — Partidos políticos / sindicatos / educação / assistência</SelectItem>
                      <SelectItem value="4" className="text-xs">4 — Livros, jornais, periódicos</SelectItem>
                      <SelectItem value="5" className="text-xs">5 — Fonogramas e videofonogramas musicais</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {tribIssqn === 3 && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    País do Resultado (ISO2 — Ex: US)
                  </Label>
                  <Input
                    maxLength={2}
                    placeholder="US"
                    value={formData.c_pais_result || ""}
                    onChange={(e) => setField("c_pais_result", e.target.value.toUpperCase())}
                    className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Suspensão da Exigibilidade
                </Label>
                <Select
                  value={formData.exig_susp_type ? String(formData.exig_susp_type) : "none"}
                  onValueChange={(v) =>
                    setField("exig_susp_type", v === "none" ? null : Number(v))
                  }
                >
                  <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
                    <SelectItem value="none" className="text-xs">Sem suspensão</SelectItem>
                    <SelectItem value="1" className="text-xs">1 — Decisão Judicial</SelectItem>
                    <SelectItem value="2" className="text-xs">2 — Processo Administrativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.exig_susp_type && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Número do Processo de Suspensão
                  </Label>
                  <Input
                    value={formData.exig_susp_process || ""}
                    onChange={(e) => setField("exig_susp_process", e.target.value)}
                    className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Benefício Municipal (nBM)
                </Label>
                <Input
                  placeholder="Opcional"
                  value={formData.bm_code || ""}
                  onChange={(e) => setField("bm_code", e.target.value)}
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Redução BC (R$)
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.bm_red_bc ?? ""}
                    onChange={(e) =>
                      setField("bm_red_bc", e.target.value === "" ? null : parseFloat(e.target.value))
                    }
                    className="bg-background border-border text-foreground rounded-xl text-xs font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Redução BC (%)
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.bm_red_pct ?? ""}
                    onChange={(e) =>
                      setField("bm_red_pct", e.target.value === "" ? null : parseFloat(e.target.value))
                    }
                    className="bg-background border-border text-foreground rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2 md:col-span-2 pt-1">
                <Checkbox
                  id="default_iss_retained"
                  checked={Boolean(formData.default_iss_retained)}
                  onCheckedChange={(c) => setField("default_iss_retained", Boolean(c))}
                />
                <Label htmlFor="default_iss_retained" className="text-xs cursor-pointer">
                  ISS Retido por padrão neste serviço
                </Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba 3: Tributação Federal & IBS/CBS (RTC) */}
        <TabsContent value="federal_rtc" className="pt-2 space-y-4">
          <Card className="bg-card border-border rounded-xl shadow-inner">
            <CardHeader className="pb-2 border-b border-border">
              <CardTitle className="text-xs font-bold text-primary uppercase tracking-wider">
                Tributação Federal (PIS/COFINS) & Reforma Tributária (IBS/CBS — RTC)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5 md:col-span-3">
                <Label className="text-xs font-medium text-muted-foreground">
                  CST PIS/COFINS
                </Label>
                <Select
                  value={formData.pis_cofins_cst || "01"}
                  onValueChange={(v) => setField("pis_cofins_cst", v)}
                >
                  <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
                    {PIS_COFINS_CST_OPTIONS.filter((o) => o.value !== "").map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-xs">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Alíquota PIS (%)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.pis_rate ?? ""}
                  onChange={(e) =>
                    setField("pis_rate", e.target.value === "" ? null : parseFloat(e.target.value))
                  }
                  placeholder="0.65"
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Alíquota COFINS (%)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.cofins_rate ?? ""}
                  onChange={(e) =>
                    setField("cofins_rate", e.target.value === "" ? null : parseFloat(e.target.value))
                  }
                  placeholder="3.00"
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="hidden md:block" />

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Código Indicador da Operação (cIndOp)
                </Label>
                <Input
                  placeholder="Ex: 100301"
                  value={formData.c_ind_op || ""}
                  onChange={(e) =>
                    setField("c_ind_op", e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  CST IBS/CBS (3 dígitos)
                </Label>
                <Input
                  placeholder="Ex: 000"
                  value={formData.cst_ibs_cbs || ""}
                  onChange={(e) =>
                    setField("cst_ibs_cbs", e.target.value.replace(/\D/g, "").slice(0, 3))
                  }
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Classificação Tributária (cClassTrib — 6 dígitos)
                </Label>
                <Input
                  placeholder="Ex: 000001"
                  value={formData.c_class_trib || ""}
                  onChange={(e) =>
                    setField("c_class_trib", e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba 4: Valor Aproximado dos Tributos (Lei 12.741/2012) */}
        <TabsContent value="tottrib" className="pt-2 space-y-4">
          <Card className="bg-card border-border rounded-xl shadow-inner">
            <CardHeader className="pb-2 border-b border-border">
              <CardTitle className="text-xs font-bold text-primary uppercase tracking-wider">
                Valor Aproximado dos Tributos (Lei 12.741/2012)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  Modo de Informação (totTrib)
                </Label>
                <Select
                  value={String(totTribMode)}
                  onValueChange={(v) => setField("tot_trib_mode", Number(v))}
                >
                  <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
                    <SelectItem value="1" className="text-xs">
                      1 — Informar Valores Monetários (R$ calculados da NFS-e)
                    </SelectItem>
                    <SelectItem value="2" className="text-xs">
                      2 — Informar Percentuais (Federal / Estadual / Municipal %)
                    </SelectItem>
                    <SelectItem value="3" className="text-xs">
                      3 — Alíquota Simples Nacional (%)
                    </SelectItem>
                    <SelectItem value="4" className="text-xs">
                      4 — Não informar valor aproximado dos tributos (indTotTrib=0)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {totTribMode === 1 && (
                <div className="p-3.5 rounded-xl bg-secondary/50 border border-border text-xs text-muted-foreground space-y-1">
                  <p className="font-semibold text-foreground">
                    Cálculo automático a partir da NFS-e
                  </p>
                  <p>
                    Os valores monetários (Federais, Estaduais e Municipais) serão calculados automaticamente com base nos tributos da própria NFS-e e incluídos no campo <strong>Informações Complementares</strong>.
                  </p>
                  <p className="font-mono text-[11px] text-primary pt-1">
                    Exemplo: Totais aproximados dos Tributos cfe. Lei n° 12.741/2012: Federais: R$###,##; Estaduais: R$0,00; Municipais: R$###,##
                  </p>
                </div>
              )}

              {totTribMode === 2 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Tributos Federais (%)
                    </Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.tot_trib_fed ?? ""}
                      onChange={(e) =>
                        setField("tot_trib_fed", e.target.value === "" ? null : parseFloat(e.target.value))
                      }
                      className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Tributos Estaduais (%)
                    </Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.tot_trib_est ?? ""}
                      onChange={(e) =>
                        setField("tot_trib_est", e.target.value === "" ? null : parseFloat(e.target.value))
                      }
                      className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      Tributos Municipais (%)
                    </Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.tot_trib_mun ?? ""}
                      onChange={(e) =>
                        setField("tot_trib_mun", e.target.value === "" ? null : parseFloat(e.target.value))
                      }
                      className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                    />
                  </div>
                </div>
              )}

              {totTribMode === 3 && (
                <div className="space-y-1.5 max-w-xs">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Alíquota Total Simples Nacional (%)
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.tot_trib_sn ?? ""}
                    onChange={(e) =>
                      setField("tot_trib_sn", e.target.value === "" ? null : parseFloat(e.target.value))
                    }
                    className="bg-background border-border text-foreground rounded-xl text-sm font-mono"
                  />
                </div>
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
          {isSaving ? "Salvando..." : service?.id ? "Atualizar" : "Criar"} Serviço
        </Button>
      </div>
    </form>
  );
}
