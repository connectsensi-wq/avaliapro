"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import {
  HEALTH_TAX_CATALOG,
  NBS_CATALOG,
  findHealthTaxEntry,
  getAllowedNbsForTaxCode,
  normalizeCTribNac,
  validateHealthNbsCompatibility,
} from "@/lib/fiscal/catalog/health-service-catalog";
import { Service } from "@/src/types/entities";
import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import { toast } from "sonner";

interface ServiceFormProps {
  service?: Service | null;
  onSave: (data: Partial<Service>) => Promise<void> | void;
  onCancel: () => void;
}

const PIS_COFINS_CST_OPTIONS = [
  { value: "00", label: "00 — Nenhum" },
  { value: "01", label: "01 — Operação Tributável com Alíquota Básica" },
  { value: "02", label: "02 — Operação Tributável com Alíquota Diferenciada" },
  {
    value: "03",
    label: "03 — Operação Tributável com Alíquota por Unidade de Medida",
  },
  {
    value: "04",
    label: "04 — Operação Tributável Monofásica (Alíquota Zero)",
  },
  {
    value: "05",
    label: "05 — Operação Tributável por Substituição Tributária",
  },
  { value: "06", label: "06 — Operação Tributável a Alíquota Zero" },
  { value: "07", label: "07 — Operação Isenta da Contribuição" },
  { value: "08", label: "08 — Operação sem Incidência da Contribuição" },
  { value: "09", label: "09 — Operação com Suspensão da Contribuição" },
];

const inputClass =
  "h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm tabular-nums";
const labelClass = "text-xs font-medium text-foreground";
const selectTriggerClass =
  "h-9 w-full max-w-full min-w-0 overflow-hidden bg-background border-border text-foreground rounded-lg text-xs [&>span]:truncate [&>span]:block [&>span]:text-left [&>span]:min-w-0";
const selectContentClass =
  "bg-popover border-border text-foreground w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-2rem)] max-h-72";

function buildInitialState(service?: Service | null): Partial<Service> {
  if (service) {
    return {
      code: service.code,
      description: service.description,
      c_trib_nac: normalizeCTribNac(service.c_trib_nac),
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
    };
  }

  return {
    code: 0,
    description: "",
    c_trib_nac: "",
    c_trib_mun: "",
    c_nbs: "",
    cnae: "8630503",
    default_iss_rate: 2,
    default_iss_retained: false,
    trib_issqn: 1,
    tp_imunidade: null,
    c_pais_result: "",
    exig_susp_type: null,
    exig_susp_process: "",
    bm_code: "",
    bm_red_bc: null,
    bm_red_pct: null,
    pis_cofins_cst: "01",
    pis_rate: 0.65,
    cofins_rate: 3.0,
    c_ind_op: "100301",
    cst_ibs_cbs: "000",
    c_class_trib: "000001",
    tot_trib_mode: 4,
    tot_trib_fed: null,
    tot_trib_est: null,
    tot_trib_mun: null,
    tot_trib_sn: null,
  };
}

export default function ServiceForm({
  service,
  onSave,
  onCancel,
}: ServiceFormProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<Service>>(() =>
    buildInitialState(service)
  );
  const [manualNbsMode, setManualNbsMode] = useState(false);

  useEffect(() => {
    setFormData(buildInitialState(service));
    setManualNbsMode(false);
  }, [service]);

  const setField = <K extends keyof Service>(key: K, value: Service[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const matchedCatalog = useMemo(
    () => findHealthTaxEntry(formData.c_trib_nac),
    [formData.c_trib_nac]
  );

  const allowedNbsList = useMemo(
    () => getAllowedNbsForTaxCode(formData.c_trib_nac),
    [formData.c_trib_nac]
  );

  const nbsCompatibility = useMemo(
    () => validateHealthNbsCompatibility(formData.c_trib_nac, formData.c_nbs),
    [formData.c_trib_nac, formData.c_nbs]
  );

  const lc116Preview = useMemo(() => {
    const clean = normalizeCTribNac(formData.c_trib_nac);
    if (clean.length < 4) return "—";
    return `${clean.slice(0, 2)}.${clean.slice(2, 4)}`;
  }, [formData.c_trib_nac]);

  const tinusPreview = useMemo(() => {
    const clean = normalizeCTribNac(formData.c_trib_nac);
    if (clean.length !== 6) return "—";
    return `${clean}000`;
  }, [formData.c_trib_nac]);

  const handleCatalogSelect = (value: string) => {
    if (value === "__custom__") {
      setManualNbsMode(true);
      return;
    }

    const entry = HEALTH_TAX_CATALOG.find((item) => item.cTribNac === value);
    if (!entry) return;

    setManualNbsMode(false);

    setFormData((prev) => {
      const prevEntry = findHealthTaxEntry(prev.c_trib_nac);
      const shouldAutoFillCode =
        !service?.id &&
        (!prev.code || prev.code === prevEntry?.suggestedCode);
      const shouldAutoFillDescription =
        !prev.description?.trim() ||
        prev.description === prevEntry?.description;

      const currentNbsClean = (prev.c_nbs || "").replace(/\D/g, "");
      const keepCurrentNbs =
        currentNbsClean && entry.allowedNbs.includes(currentNbsClean);

      return {
        ...prev,
        c_trib_nac: entry.cTribNac,
        code: shouldAutoFillCode ? entry.suggestedCode : prev.code,
        description: shouldAutoFillDescription
          ? entry.description
          : prev.description,
        c_nbs: keepCurrentNbs ? currentNbsClean : entry.allowedNbs[0] || "",
      };
    });
  };

  const handleManualCTribNacChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    const normalized =
      digits.length === 9 && digits.endsWith("000")
        ? digits.slice(0, 6)
        : digits.slice(0, 6);
    setField("c_trib_nac", normalized);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (!formData.code) {
      toast.error("Informe o código interno do serviço.");
      return;
    }

    if (!formData.description?.trim()) {
      toast.error("O nome/identificação do serviço é obrigatório.");
      return;
    }

    const cleanCTribNac = normalizeCTribNac(formData.c_trib_nac);
    if (cleanCTribNac && cleanCTribNac.length !== 6) {
      toast.error(
        "O Código de Tributação Nacional (cTribNac) deve ter exatamente 6 dígitos."
      );
      return;
    }

    const cleanNbs = (formData.c_nbs || "").replace(/\D/g, "");
    if (cleanNbs && cleanNbs.length !== 9) {
      toast.error("O Código NBS deve ter exatamente 9 dígitos.");
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        ...formData,
        c_trib_nac: cleanCTribNac || "",
        c_nbs: cleanNbs || "",
      });
    } catch (error) {
      console.error("Erro ao salvar serviço:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const tribIssqn = formData.trib_issqn ?? 1;
  const totTribMode = formData.tot_trib_mode ?? 4;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <Tabs defaultValue="codes" className="w-full space-y-4">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto bg-muted/60 border border-border p-1 rounded-xl gap-1">
            <TabsTrigger
              value="codes"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Códigos & NBS
            </TabsTrigger>
            <TabsTrigger
              value="issqn"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              ISSQN
            </TabsTrigger>
            <TabsTrigger
              value="federal_rtc"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Federal & IBS/CBS
            </TabsTrigger>
            <TabsTrigger
              value="tottrib"
              className="text-xs font-medium rounded-lg py-1.5"
            >
              Lei 12.741/2012
            </TabsTrigger>
          </TabsList>

          {/* Aba 1: Identificação, Tributação Nacional e NBS Correlacionada */}
          <TabsContent value="codes" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-primary" />
                  <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                    Tributação Nacional & NBS Correlacionada (Saúde)
                  </FrameTitle>
                </div>
                {nbsCompatibility === "compatible" && (
                  <StatusBadge tone="emerald">
                    <CheckCircle2 className="size-3 mr-1" />
                    TINUS + Nacional OK
                  </StatusBadge>
                )}
                {nbsCompatibility === "incompatible" && (
                  <StatusBadge tone="amber">
                    <AlertTriangle className="size-3 mr-1" />
                    NBS fora da correlação
                  </StatusBadge>
                )}
              </FrameHeader>

              <FramePanel className="p-4 space-y-4 min-w-0 overflow-hidden">
                <div className="space-y-1.5 min-w-0">
                  <Label className={labelClass}>
                    Tributação Nacional — Catálogo de Saúde (Grupo 04)
                  </Label>
                  <Select
                    value={matchedCatalog ? matchedCatalog.cTribNac : "__custom__"}
                    onValueChange={handleCatalogSelect}
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue placeholder="Selecione a Tributação Nacional..." />
                    </SelectTrigger>
                    <SelectContent className={selectContentClass}>
                      {HEALTH_TAX_CATALOG.map((item) => (
                        <SelectItem
                          key={item.cTribNac}
                          value={item.cTribNac}
                          className="text-xs whitespace-normal leading-snug py-2"
                        >
                          <span className="font-semibold tabular-nums">
                            {item.cTribNac}
                          </span>{" "}
                          <span className="text-muted-foreground tabular-nums">
                            ({item.tinusCode})
                          </span>{" "}
                          — {item.description}
                        </SelectItem>
                      ))}
                      <SelectItem value="__custom__" className="text-xs">
                        Outro código (informar manualmente)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Ao selecionar um código de saúde, o sistema filtra automaticamente as NBS válidas para o portal da{" "}
                    <strong className="text-foreground">TINUS</strong> e para o{" "}
                    <strong className="text-foreground">Emissor Nacional</strong>.
                  </p>
                </div>

                {/* Alerta quando serviço antigo tem NBS incompatível */}
                {nbsCompatibility === "incompatible" && matchedCatalog && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-semibold">
                        NBS atual incompatível com {matchedCatalog.cTribNac} ({matchedCatalog.description})
                      </p>
                      <p className="text-[11px] opacity-90">
                        NBS atual:{" "}
                        <strong className="tabular-nums">
                          {formData.c_nbs || "não informada"}
                        </strong>
                        . Escolha uma das NBS correlacionadas abaixo para evitar rejeição na emissão.
                      </p>
                    </div>
                  </div>
                )}

                {/* Seletor de NBS Correlacionada */}
                {matchedCatalog && !manualNbsMode ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label className={labelClass}>
                        Código NBS Correlacionado ({allowedNbsList.length}{" "}
                        {allowedNbsList.length === 1 ? "opção" : "opções"})
                      </Label>
                      <button
                        type="button"
                        onClick={() => setManualNbsMode(true)}
                        className="text-[11px] font-medium text-primary hover:underline"
                      >
                        Digitar NBS manual
                      </button>
                    </div>

                    <Select
                      value={
                        allowedNbsList.some(
                          (n) => n.code === (formData.c_nbs || "")
                        )
                          ? formData.c_nbs || ""
                          : ""
                      }
                      onValueChange={(v) => setField("c_nbs", v)}
                    >
                      <SelectTrigger className={selectTriggerClass}>
                        <SelectValue placeholder="Selecione a NBS correlacionada..." />
                      </SelectTrigger>
                      <SelectContent className={selectContentClass}>
                        {allowedNbsList.map((nbs) => (
                          <SelectItem
                            key={nbs.code}
                            value={nbs.code}
                            className="text-xs whitespace-normal leading-snug py-2"
                          >
                            <span className="font-semibold tabular-nums">
                              {nbs.code}
                            </span>{" "}
                            — {nbs.description}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label className={labelClass}>
                        Código NBS (9 dígitos — Manual)
                      </Label>
                      {matchedCatalog && (
                        <button
                          type="button"
                          onClick={() => setManualNbsMode(false)}
                          className="text-[11px] font-medium text-primary hover:underline"
                        >
                          Voltar para lista correlacionada
                        </button>
                      )}
                    </div>
                    <Input
                      placeholder="Ex: 123012200"
                      value={formData.c_nbs || ""}
                      onChange={(e) =>
                        setField(
                          "c_nbs",
                          e.target.value.replace(/\D/g, "").slice(0, 9)
                        )
                      }
                      className={inputClass}
                    />
                    {formData.c_nbs && NBS_CATALOG[formData.c_nbs] && (
                      <p className="text-[11px] text-muted-foreground">
                        {NBS_CATALOG[formData.c_nbs].description}
                      </p>
                    )}
                  </div>
                )}

                {/* Preview Dual: Emissor Nacional × TINUS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 space-y-0.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Emissor Nacional (DPS)
                    </span>
                    <p className="text-xs text-foreground tabular-nums">
                      cTribNac:{" "}
                      <strong>{normalizeCTribNac(formData.c_trib_nac) || "—"}</strong>{" "}
                      · cNBS: <strong>{formData.c_nbs || "—"}</strong>
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 space-y-0.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      TINUS (ABRASF 2.03)
                    </span>
                    <p className="text-xs text-foreground tabular-nums">
                      Portal: <strong>{tinusPreview}</strong> · LC 116:{" "}
                      <strong>{lc116Preview}</strong> · NBS:{" "}
                      <strong>{formData.c_nbs || "—"}</strong>
                    </p>
                  </div>
                </div>
              </FramePanel>
            </Frame>

            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Identificação & Códigos Complementares
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Código Interno (Ref. NFS-e){" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    type="number"
                    placeholder="Ex: 40101"
                    value={formData.code || ""}
                    onChange={(e) =>
                      setField("code", parseInt(e.target.value, 10) || 0)
                    }
                    required
                    disabled={!!service?.id}
                    className={inputClass}
                  />
                  {!service?.id && (
                    <p className="text-[11px] text-muted-foreground">
                      Use códigos distintos para subitens do mesmo LC 116 (ex: 40101 Medicina, 40102 Biomedicina).
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Nome do Serviço (Catálogo){" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    value={formData.description || ""}
                    onChange={(e) => setField("description", e.target.value)}
                    placeholder="Ex: Medicina"
                    required
                    className="h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Tributação Nacional (cTribNac — 6 dígitos)
                  </Label>
                  <Input
                    placeholder="Ex: 040101 (ou cole 040101000)"
                    value={formData.c_trib_nac || ""}
                    onChange={(e) => handleManualCTribNacChange(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Código Complementar Município (cTribMun)
                  </Label>
                  <Input
                    placeholder="Ex: 001 (opcional)"
                    value={formData.c_trib_mun || ""}
                    onChange={(e) => setField("c_trib_mun", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label className={labelClass}>CNAE (7 dígitos)</Label>
                  <Input
                    placeholder="Ex: 8630503"
                    value={formData.cnae || ""}
                    onChange={(e) =>
                      setField(
                        "cnae",
                        e.target.value.replace(/\D/g, "").slice(0, 7)
                      )
                    }
                    className={inputClass}
                  />
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 2: Tributação Municipal (ISSQN) */}
          <TabsContent value="issqn" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Tributação Municipal (ISSQN)
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Tributação do ISSQN (tribISSQN)
                  </Label>
                  <Select
                    value={String(tribIssqn)}
                    onValueChange={(v) => setField("trib_issqn", Number(v))}
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-foreground">
                      <SelectItem value="1" className="text-xs">
                        1 — Operação Tributável
                      </SelectItem>
                      <SelectItem value="2" className="text-xs">
                        2 — Imunidade
                      </SelectItem>
                      <SelectItem value="3" className="text-xs">
                        3 — Exportação de Serviço
                      </SelectItem>
                      <SelectItem value="4" className="text-xs">
                        4 — Não Incidência
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>Alíquota ISS Padrão (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.default_iss_rate ?? ""}
                    onChange={(e) =>
                      setField(
                        "default_iss_rate",
                        e.target.value === ""
                          ? null
                          : parseFloat(e.target.value)
                      )
                    }
                    placeholder="Ex: 2.00"
                    className={inputClass}
                  />
                </div>

                {tribIssqn === 2 && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className={labelClass}>
                      Tipo de Imunidade (tpImunidade)
                    </Label>
                    <Select
                      value={
                        formData.tp_imunidade != null
                          ? String(formData.tp_imunidade)
                          : "0"
                      }
                      onValueChange={(v) =>
                        setField("tp_imunidade", Number(v))
                      }
                    >
                      <SelectTrigger className={selectTriggerClass}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border text-foreground">
                        <SelectItem value="0" className="text-xs">
                          0 — Imunidade (não especificada)
                        </SelectItem>
                        <SelectItem value="1" className="text-xs">
                          1 — Patrimônio, renda ou serviços (entes públicos)
                        </SelectItem>
                        <SelectItem value="2" className="text-xs">
                          2 — Templos de qualquer culto
                        </SelectItem>
                        <SelectItem value="3" className="text-xs">
                          3 — Partidos políticos / sindicatos / educação / assistência
                        </SelectItem>
                        <SelectItem value="4" className="text-xs">
                          4 — Livros, jornais, periódicos
                        </SelectItem>
                        <SelectItem value="5" className="text-xs">
                          5 — Fonogramas e videofonogramas musicais
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {tribIssqn === 3 && (
                  <div className="space-y-1.5">
                    <Label className={labelClass}>
                      País do Resultado (ISO2 — Ex: US)
                    </Label>
                    <Input
                      maxLength={2}
                      placeholder="US"
                      value={formData.c_pais_result || ""}
                      onChange={(e) =>
                        setField("c_pais_result", e.target.value.toUpperCase())
                      }
                      className={inputClass}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Suspensão da Exigibilidade
                  </Label>
                  <Select
                    value={
                      formData.exig_susp_type
                        ? String(formData.exig_susp_type)
                        : "none"
                    }
                    onValueChange={(v) =>
                      setField(
                        "exig_susp_type",
                        v === "none" ? null : Number(v)
                      )
                    }
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-foreground">
                      <SelectItem value="none" className="text-xs">
                        Sem suspensão
                      </SelectItem>
                      <SelectItem value="1" className="text-xs">
                        1 — Decisão Judicial
                      </SelectItem>
                      <SelectItem value="2" className="text-xs">
                        2 — Processo Administrativo
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.exig_susp_type && (
                  <div className="space-y-1.5">
                    <Label className={labelClass}>
                      Número do Processo de Suspensão
                    </Label>
                    <Input
                      value={formData.exig_susp_process || ""}
                      onChange={(e) =>
                        setField("exig_susp_process", e.target.value)
                      }
                      className={inputClass}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Benefício Municipal (nBM)
                  </Label>
                  <Input
                    placeholder="Opcional"
                    value={formData.bm_code || ""}
                    onChange={(e) => setField("bm_code", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className={labelClass}>Redução BC (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.bm_red_bc ?? ""}
                      onChange={(e) =>
                        setField(
                          "bm_red_bc",
                          e.target.value === ""
                            ? null
                            : parseFloat(e.target.value)
                        )
                      }
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={labelClass}>Redução BC (%)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.bm_red_pct ?? ""}
                      onChange={(e) =>
                        setField(
                          "bm_red_pct",
                          e.target.value === ""
                            ? null
                            : parseFloat(e.target.value)
                        )
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2 sm:col-span-2 pt-1">
                  <Checkbox
                    id="default_iss_retained"
                    checked={Boolean(formData.default_iss_retained)}
                    onCheckedChange={(c) =>
                      setField("default_iss_retained", Boolean(c))
                    }
                  />
                  <Label
                    htmlFor="default_iss_retained"
                    className="text-xs cursor-pointer text-foreground"
                  >
                    ISS Retido por padrão neste serviço
                  </Label>
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 3: Tributação Federal & IBS/CBS (RTC) */}
          <TabsContent value="federal_rtc" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  PIS/COFINS & Reforma Tributária (IBS/CBS — RTC)
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className={labelClass}>CST PIS/COFINS</Label>
                  <Select
                    value={formData.pis_cofins_cst || "01"}
                    onValueChange={(v) => setField("pis_cofins_cst", v)}
                  >
                    <SelectTrigger className={selectTriggerClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-foreground">
                      {PIS_COFINS_CST_OPTIONS.map((opt) => (
                        <SelectItem
                          key={opt.value}
                          value={opt.value}
                          className="text-xs"
                        >
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>Alíquota PIS (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.pis_rate ?? ""}
                    onChange={(e) =>
                      setField(
                        "pis_rate",
                        e.target.value === ""
                          ? null
                          : parseFloat(e.target.value)
                      )
                    }
                    placeholder="0.65"
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>Alíquota COFINS (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.cofins_rate ?? ""}
                    onChange={(e) =>
                      setField(
                        "cofins_rate",
                        e.target.value === ""
                          ? null
                          : parseFloat(e.target.value)
                      )
                    }
                    placeholder="3.00"
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Indicador da Operação (cIndOp)
                  </Label>
                  <Input
                    placeholder="Ex: 100301"
                    value={formData.c_ind_op || ""}
                    onChange={(e) =>
                      setField(
                        "c_ind_op",
                        e.target.value.replace(/\D/g, "").slice(0, 6)
                      )
                    }
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className={labelClass}>CST IBS/CBS (3 dígitos)</Label>
                  <Input
                    placeholder="Ex: 000"
                    value={formData.cst_ibs_cbs || ""}
                    onChange={(e) =>
                      setField(
                        "cst_ibs_cbs",
                        e.target.value.replace(/\D/g, "").slice(0, 3)
                      )
                    }
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label className={labelClass}>
                    Classificação Tributária (cClassTrib — 6 dígitos)
                  </Label>
                  <Input
                    placeholder="Ex: 000001"
                    value={formData.c_class_trib || ""}
                    onChange={(e) =>
                      setField(
                        "c_class_trib",
                        e.target.value.replace(/\D/g, "").slice(0, 6)
                      )
                    }
                    className={inputClass}
                  />
                </div>
              </FramePanel>
            </Frame>
          </TabsContent>

          {/* Aba 4: Valor Aproximado dos Tributos (Lei 12.741/2012) */}
          <TabsContent value="tottrib" className="space-y-4 mt-0">
            <Frame>
              <FrameHeader className="py-2.5">
                <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                  Valor Aproximado dos Tributos (Lei 12.741/2012)
                </FrameTitle>
              </FrameHeader>
              <FramePanel className="p-4 space-y-4">
                <div className="space-y-1.5">
                  <Label className={labelClass}>
                    Modo de Informação (totTrib)
                  </Label>
                  <Select
                    value={String(totTribMode)}
                    onValueChange={(v) => setField("tot_trib_mode", Number(v))}
                  >
                    <SelectTrigger className={selectTriggerClass}>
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
                  <div className="p-3.5 rounded-lg bg-muted/50 border border-border text-xs text-muted-foreground space-y-1">
                    <p className="font-semibold text-foreground">
                      Cálculo automático a partir da NFS-e
                    </p>
                    <p>
                      Os valores monetários (Federais, Estaduais e Municipais)
                      serão calculados automaticamente com base nos tributos da
                      própria NFS-e e incluídos no campo{" "}
                      <strong className="text-foreground">
                        Informações Complementares
                      </strong>
                      .
                    </p>
                    <p className="text-[11px] text-primary pt-1 tabular-nums">
                      Exemplo: Totais aproximados dos Tributos cfe. Lei n°
                      12.741/2012: Federais: R$###,##; Estaduais: R$0,00;
                      Municipais: R$###,##
                    </p>
                  </div>
                )}

                {totTribMode === 2 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label className={labelClass}>
                        Tributos Federais (%)
                      </Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={formData.tot_trib_fed ?? ""}
                        onChange={(e) =>
                          setField(
                            "tot_trib_fed",
                            e.target.value === ""
                              ? null
                              : parseFloat(e.target.value)
                          )
                        }
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className={labelClass}>
                        Tributos Estaduais (%)
                      </Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={formData.tot_trib_est ?? ""}
                        onChange={(e) =>
                          setField(
                            "tot_trib_est",
                            e.target.value === ""
                              ? null
                              : parseFloat(e.target.value)
                          )
                        }
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className={labelClass}>
                        Tributos Municipais (%)
                      </Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={formData.tot_trib_mun ?? ""}
                        onChange={(e) =>
                          setField(
                            "tot_trib_mun",
                            e.target.value === ""
                              ? null
                              : parseFloat(e.target.value)
                          )
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}

                {totTribMode === 3 && (
                  <div className="space-y-1.5 max-w-xs">
                    <Label className={labelClass}>
                      Alíquota Total Simples Nacional (%)
                    </Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.tot_trib_sn ?? ""}
                      onChange={(e) =>
                        setField(
                          "tot_trib_sn",
                          e.target.value === ""
                            ? null
                            : parseFloat(e.target.value)
                        )
                      }
                      className={inputClass}
                    />
                  </div>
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
            : service?.id
            ? "Salvar Alterações"
            : "Criar Serviço"}
        </Button>
      </div>
    </form>
  );
}
