"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Upload,
  FileCode2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  UserPlus,
  UserCheck,
  Copy,
  Trash2,
  Plus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { formatDocument, round2, toBRLDecimal } from "@/lib/utils";
import type {
  ImportAllocationInput,
  ImportXmlItemResult,
} from "@/app/api/invoice/import-xml/route";

interface XmlImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string | null;
  companyName?: string;
  onImported: () => Promise<void> | void;
}

interface LoadedXmlFile {
  fileName: string;
  xml: string;
}

interface ProfessionalOption {
  id: string;
  name: string;
  admin_fee_percentage: number;
}

interface EditableAllocationRow {
  rowId: string;
  professional_id: string;
  service_value: number;
  description: string;
}

interface ImportResponse {
  dryRun: boolean;
  professional?: ProfessionalOption;
  availableProfessionals?: ProfessionalOption[];
  summary: {
    totalFiles: number;
    totalRecords: number;
    ready: number;
    imported: number;
    duplicates: number;
    skipped: number;
    errors: number;
    newClients: number;
  };
  results: ImportXmlItemResult[];
  error?: string;
}

export default function XmlImportModal({
  open,
  onOpenChange,
  companyId,
  companyName,
  onImported,
}: XmlImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<LoadedXmlFile[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [preview, setPreview] = useState<ImportResponse | null>(null);
  const [importDone, setImportDone] = useState(false);
  const [allocationsByKey, setAllocationsByKey] = useState<
    Record<string, EditableAllocationRow[]>
  >({});

  const availableProfessionals = useMemo(
    () => preview?.availableProfessionals ?? (preview?.professional ? [preview.professional] : []),
    [preview]
  );

  const profById = useMemo(
    () => new Map(availableProfessionals.map((p) => [p.id, p])),
    [availableProfessionals]
  );

  const resetState = () => {
    setFiles([]);
    setPreview(null);
    setAllocationsByKey({});
    setImportDone(false);
    setIsAnalyzing(false);
    setIsImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen && !isImporting && !isAnalyzing) {
      resetState();
      onOpenChange(false);
    }
  };

  const buildInitialAllocations = (data: ImportResponse) => {
    const defaultProfId = data.professional?.id || "";
    const map: Record<string, EditableAllocationRow[]> = {};
    data.results.forEach((item, idx) => {
      if (item.status === "ready" && item.recordKey) {
        map[item.recordKey] = [
          {
            rowId: `${item.recordKey}-0-${idx}`,
            professional_id: defaultProfId,
            service_value: round2(item.serviceValue ?? 0),
            description:
              item.defaultDescription ||
              `Serviços referentes à NFS-e ${item.nfseNumber || ""}`.trim(),
          },
        ];
      }
    });
    return map;
  };

  const runAnalysis = async (loadedFiles: LoadedXmlFile[]) => {
    if (!companyId || loadedFiles.length === 0) return;
    setIsAnalyzing(true);
    setImportDone(false);
    try {
      const res = await fetch("/api/invoice/import-xml", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          dryRun: true,
          files: loadedFiles,
        }),
      });

      const data = (await res.json()) as ImportResponse;
      if (!res.ok) {
        toast.error(data.error || "Erro ao analisar arquivos XML.");
        setPreview(null);
        setAllocationsByKey({});
        return;
      }

      setPreview(data);
      setAllocationsByKey(buildInitialAllocations(data));
    } catch (err) {
      console.error("Erro ao analisar XMLs:", err);
      toast.error("Falha ao comunicar com o servidor para análise dos XMLs.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const xmlFiles = Array.from(fileList).filter((f) =>
      f.name.toLowerCase().endsWith(".xml")
    );

    if (xmlFiles.length === 0) {
      toast.error("Selecione apenas arquivos com extensão .xml.");
      return;
    }

    try {
      const loaded: LoadedXmlFile[] = await Promise.all(
        xmlFiles.map(
          (file) =>
            new Promise<LoadedXmlFile>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  fileName: file.name,
                  xml: String(reader.result || ""),
                });
              reader.onerror = () => reject(new Error(`Erro ao ler ${file.name}`));
              reader.readAsText(file, "UTF-8");
            })
        )
      );

      setFiles(loaded);
      await runAnalysis(loaded);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao ler um ou mais arquivos XML.");
    }
  };

  const updateAllocationRow = (
    recordKey: string,
    rowId: string,
    patch: Partial<EditableAllocationRow>
  ) => {
    setAllocationsByKey((prev) => ({
      ...prev,
      [recordKey]: (prev[recordKey] || []).map((row) =>
        row.rowId === rowId ? { ...row, ...patch } : row
      ),
    }));
  };

  const addAllocationRow = (item: ImportXmlItemResult) => {
    if (!item.recordKey) return;
    const current = allocationsByKey[item.recordKey] || [];
    const currentSum = round2(
      current.reduce((acc, r) => acc + round2(r.service_value || 0), 0)
    );
    const remaining = round2(Math.max(0, (item.serviceValue ?? 0) - currentSum));

    setAllocationsByKey((prev) => ({
      ...prev,
      [item.recordKey!]: [
        ...current,
        {
          rowId: `${item.recordKey}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          professional_id: preview?.professional?.id || availableProfessionals[0]?.id || "",
          service_value: remaining,
          description:
            item.defaultDescription ||
            `Serviços referentes à NFS-e ${item.nfseNumber || ""}`.trim(),
        },
      ],
    }));
  };

  const removeAllocationRow = (recordKey: string, rowId: string) => {
    setAllocationsByKey((prev) => {
      const list = prev[recordKey] || [];
      if (list.length <= 1) return prev;
      return {
        ...prev,
        [recordKey]: list.filter((r) => r.rowId !== rowId),
      };
    });
  };

  const getItemAllocationStatus = (item: ImportXmlItemResult) => {
    if (item.status !== "ready" || !item.recordKey) {
      return { valid: true, sum: 0, diff: 0, netPayable: item.payableNet ?? 0 };
    }
    const rows = allocationsByKey[item.recordKey] || [];
    const expected = round2(item.serviceValue ?? 0);
    const sum = round2(
      rows.reduce((acc, r) => acc + round2(r.service_value || 0), 0)
    );
    const diff = round2(sum - expected);
    const allRowsValid =
      rows.length > 0 &&
      rows.every((r) => Boolean(r.professional_id) && round2(r.service_value) > 0);
    const valid = allRowsValid && Math.abs(diff) <= 0.009;

    const netPayable = round2(
      rows.reduce((acc, r) => {
        const prof = profById.get(r.professional_id);
        const pct = round2(prof?.admin_fee_percentage ?? 0);
        const fee = round2((round2(r.service_value || 0) * pct) / 100);
        return acc + round2(round2(r.service_value || 0) - fee);
      }, 0)
    );

    return { valid, sum, diff, netPayable };
  };

  const readyItems = useMemo(
    () => (preview?.results || []).filter((r) => r.status === "ready"),
    [preview]
  );

  const allReadyAllocationsValid = useMemo(
    () => readyItems.every((item) => getItemAllocationStatus(item).valid),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [readyItems, allocationsByKey, profById]
  );

  const handleConfirmImport = async () => {
    if (!companyId || files.length === 0) return;

    if (!allReadyAllocationsValid) {
      toast.error(
        "Verifique o rateio de profissionais: a soma dos valores em cada NFS-e deve ser exatamente igual ao valor total da nota."
      );
      return;
    }

    const payloadAllocations: Record<string, ImportAllocationInput[]> = {};
    for (const [key, rows] of Object.entries(allocationsByKey)) {
      payloadAllocations[key] = rows.map((r) => ({
        professional_id: r.professional_id,
        service_value: round2(r.service_value),
        description: r.description,
      }));
    }

    setIsImporting(true);
    try {
      const res = await fetch("/api/invoice/import-xml", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          dryRun: false,
          files,
          allocationsByKey: payloadAllocations,
        }),
      });

      const data = (await res.json()) as ImportResponse;
      if (!res.ok) {
        toast.error(data.error || "Erro ao importar XMLs.");
        return;
      }

      setPreview(data);
      setImportDone(true);

      if (data.summary.imported > 0) {
        toast.success(
          `${data.summary.imported} NFS-e importada(s) com sucesso!` +
          (data.summary.newClients > 0
            ? ` ${data.summary.newClients} novo(s) cliente(s) cadastrado(s).`
            : "")
        );
        await onImported();
      } else {
        toast.warning("Nenhuma nova NFS-e foi importada.");
      }
    } catch (err) {
      console.error("Erro na importação de XML:", err);
      toast.error("Falha ao importar arquivos XML.");
    } finally {
      setIsImporting(false);
    }
  };

  const formatIssueDate = (iso?: string) => {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(
      d.getUTCMonth() + 1
    ).padStart(2, "0")}/${d.getUTCFullYear()}`;
  };

  const readyCount = preview?.summary.ready ?? 0;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-5xl max-h-[90vh] flex flex-col bg-card border-border text-foreground shadow-2xl rounded-2xl overflow-hidden p-5 sm:p-6">
        <DialogHeader className="border-b border-border pb-3 shrink-0">
          <DialogTitle className="text-lg font-bold text-foreground flex items-center gap-2">
            <FileCode2 className="w-5 h-5 text-primary" />
            Importar XML de NFS-e
            {companyName && (
              <Badge className="ml-2 bg-primary/10 text-primary border-primary/20 text-[11px] font-semibold">
                {companyName}
              </Badge>
            )}
          </DialogTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Importe notas fiscais emitidas fora do sistema (Padrão Nacional ou ABRASF). O profissional
            padrão vem sugerido, mas você pode alterá-lo ou ratear entre vários profissionais antes de confirmar.
          </p>
        </DialogHeader>

        <div className="overflow-y-auto pr-1 flex-1 space-y-4 py-2 custom-scrollbar">
          {/* Área de Upload Drag & Drop */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => !isAnalyzing && !isImporting && fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-2xl p-6 text-center transition-all ${isDragging
              ? "border-primary bg-primary/10"
              : "border-border bg-secondary/30 hover:border-primary/60 hover:bg-secondary/50"
              }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xml,text/xml,application/xml"
              multiple
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <div className="flex flex-col items-center gap-2">
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-8 h-8 text-primary animate-spin" />
                  <p className="text-sm font-semibold text-foreground">
                    Analisando arquivos XML...
                  </p>
                </>
              ) : (
                <>
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    Clique ou arraste um ou mais arquivos <span className="text-primary">.xml</span> aqui
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Compatível com XML Padrão Nacional (ADN/Sefin) e ABRASF (TINUS, Ginfes, etc.)
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Info do Profissional Sugerido e Resumo */}
          {preview && (
            <div className="space-y-3">

              {/* Cards de Resumo */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <span className="text-[10px] uppercase font-bold text-emerald-600 block">
                    {importDone ? "Importadas" : "Prontas p/ Importar"}
                  </span>
                  <span className="text-xl font-black text-emerald-700 tabular-nums">
                    {importDone ? preview.summary.imported : preview.summary.ready}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/20">
                  <span className="text-[10px] uppercase font-bold text-sky-600 block">
                    {importDone ? "Clientes Cadastrados" : "Novos Clientes"}
                  </span>
                  <span className="text-xl font-black text-sky-700 tabular-nums">
                    {preview.summary.newClients}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                  <span className="text-[10px] uppercase font-bold text-amber-600 block">
                    Duplicadas / Ignoradas
                  </span>
                  <span className="text-xl font-black text-amber-700 tabular-nums">
                    {preview.summary.duplicates + preview.summary.skipped}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                  <span className="text-[10px] uppercase font-bold text-rose-600 block">
                    Erros
                  </span>
                  <span className="text-xl font-black text-rose-700 tabular-nums">
                    {preview.summary.errors}
                  </span>
                </div>
              </div>

              {/* Lista de Notas Encontradas */}
              <div className="space-y-3">
                {preview.results.map((item, idx) => {
                  const statusConfig = {
                    ready: {
                      icon: CheckCircle2,
                      color: "text-emerald-600",
                      badge: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
                      label: "Pronta",
                    },
                    imported: {
                      icon: CheckCircle2,
                      color: "text-emerald-600",
                      badge: "bg-emerald-500/20 text-emerald-700 border-emerald-500/40",
                      label: "Importada",
                    },
                    duplicate: {
                      icon: Copy,
                      color: "text-amber-600",
                      badge: "bg-amber-500/15 text-amber-700 border-amber-500/30",
                      label: "Duplicada",
                    },
                    skipped: {
                      icon: AlertTriangle,
                      color: "text-amber-600",
                      badge: "bg-amber-500/15 text-amber-700 border-amber-500/30",
                      label: "Ignorada",
                    },
                    error: {
                      icon: XCircle,
                      color: "text-rose-600",
                      badge: "bg-rose-500/15 text-rose-700 border-rose-500/30",
                      label: "Erro",
                    },
                  }[item.status];

                  const StatusIcon = statusConfig.icon;
                  const allocStatus = getItemAllocationStatus(item);
                  const rows = item.recordKey ? allocationsByKey[item.recordKey] || [] : [];

                  return (
                    <div
                      key={`${item.fileName}-${item.nfseNumber ?? idx}-${idx}`}
                      className="p-3.5 rounded-xl bg-background border border-border space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <StatusIcon className={`w-4 h-4 shrink-0 ${statusConfig.color}`} />
                          <span className="font-bold text-foreground tabular-nums">
                            {item.nfseNumber ? `NFS-e #${item.nfseNumber}` : item.fileName}
                          </span>
                          {item.format && (
                            <Badge className="bg-secondary text-muted-foreground border-border text-[10px]">
                              {item.format}
                            </Badge>
                          )}
                          {item.issueDate && (
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              Emissão: {formatIssueDate(item.issueDate)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {item.clientAction === "create" && (
                            <Badge className="bg-sky-500/15 text-sky-700 border-sky-500/30 text-[10px] flex items-center gap-1">
                              <UserPlus className="w-3 h-3" />
                              Novo Cliente
                            </Badge>
                          )}
                          {item.clientAction === "existing" && (
                            <Badge className="bg-secondary text-muted-foreground border-border text-[10px] flex items-center gap-1">
                              <UserCheck className="w-3 h-3" />
                              Cliente Existente
                            </Badge>
                          )}
                          <Badge className={`text-[10px] border ${statusConfig.badge}`}>
                            {statusConfig.label}
                          </Badge>
                        </div>
                      </div>

                      {item.tomadorNome && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span className="truncate">
                            Tomador: <strong className="text-foreground">{item.tomadorNome}</strong>
                            {item.tomadorDocument && (
                              <span className="ml-1.5 tabular-nums">
                                ({formatDocument(
                                  item.tomadorDocument,
                                  item.tomadorDocument.length === 11 ? "CPF" : "CNPJ"
                                )})
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] tabular-nums text-muted-foreground truncate">
                            {item.fileName}
                          </span>
                        </div>
                      )}

                      {item.serviceValue !== undefined &&
                        (item.status === "ready" || item.status === "imported") && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 border-t border-border/60 tabular-nums text-[11px]">
                            <div>
                              <span className="text-muted-foreground block text-[10px]">Valor Bruto</span>
                              <strong className="text-foreground">
                                R$ {toBRLDecimal(item.serviceValue.toFixed(2))}
                              </strong>
                            </div>
                            <div>
                              <span className="text-muted-foreground block text-[10px]">
                                Retenções {item.issRetained ? "+ ISS Ret." : ""}
                              </span>
                              <strong className="text-rose-500">
                                R${" "}
                                {toBRLDecimal(
                                  (
                                    (item.totalRetentions ?? 0) +
                                    (item.issRetained ? item.issValue ?? 0 : 0)
                                  ).toFixed(2)
                                )}
                              </strong>
                            </div>
                            <div>
                              <span className="text-muted-foreground block text-[10px]">
                                A Receber (Líq.)
                              </span>
                              <strong className="text-emerald-600">
                                R$ {toBRLDecimal((item.receivableAmount ?? 0).toFixed(2))}
                              </strong>
                            </div>
                            <div>
                              <span className="text-muted-foreground block text-[10px]">
                                A Pagar (Líq. Rateio)
                              </span>
                              <strong className="text-sky-600">
                                R${" "}
                                {toBRLDecimal(
                                  (item.status === "ready"
                                    ? allocStatus.netPayable
                                    : item.payableNet ?? 0
                                  ).toFixed(2)
                                )}
                              </strong>
                            </div>
                          </div>
                        )}

                      {/* Editor de Profissionais / Rateio (apenas no preview de notas prontas) */}
                      {item.status === "ready" && item.recordKey && !importDone && (
                        <div className="pt-2 border-t border-border/60 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5" />
                              Profissionais & Rateio ({rows.length})
                            </span>

                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[11px] tabular-nums font-bold px-2 py-0.5 rounded border ${allocStatus.valid
                                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                  : "bg-rose-500/10 text-rose-600 border-rose-500/30"
                                  }`}
                              >
                                Rateado: R$ {toBRLDecimal(allocStatus.sum.toFixed(2))}
                                {allocStatus.valid
                                  ? " (OK)"
                                  : ` (Dif: ${allocStatus.diff > 0 ? "+" : ""}R$ ${toBRLDecimal(
                                    allocStatus.diff.toFixed(2)
                                  )})`}
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => addAllocationRow(item)}
                                className="h-7 px-2.5 rounded-lg text-[11px] bg-secondary hover:bg-secondary/80 text-primary border-border"
                              >
                                <Plus className="w-3 h-3 mr-1" />
                                Adicionar Profissional
                              </Button>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            {rows.map((row) => {
                              const prof = profById.get(row.professional_id);
                              return (
                                <div
                                  key={row.rowId}
                                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 rounded-lg bg-secondary/40 border border-border/70"
                                >
                                  <div className="sm:col-span-6">
                                    <Select
                                      value={row.professional_id}
                                      onValueChange={(val) =>
                                        updateAllocationRow(item.recordKey!, row.rowId, {
                                          professional_id: val,
                                        })
                                      }
                                    >
                                      <SelectTrigger className="h-8 bg-background border-border text-foreground rounded-lg text-xs">
                                        <SelectValue placeholder="Selecione o profissional..." />
                                      </SelectTrigger>
                                      <SelectContent className="bg-popover border-border text-foreground rounded-xl">
                                        {availableProfessionals.map((p) => (
                                          <SelectItem key={p.id} value={p.id} className="text-xs">
                                            {p.name} ({p.admin_fee_percentage}%)
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>

                                  <div className="sm:col-span-3">
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={row.service_value || ""}
                                      onChange={(e) =>
                                        updateAllocationRow(item.recordKey!, row.rowId, {
                                          service_value: round2(parseFloat(e.target.value) || 0),
                                        })
                                      }
                                      placeholder="0,00"
                                      className="h-8 bg-background border-border text-foreground rounded-lg text-xs tabular-nums text-right"
                                    />
                                  </div>

                                  <div className="sm:col-span-2 text-right tabular-nums text-[11px] text-muted-foreground">
                                    Taxa: <strong className="text-foreground">{prof?.admin_fee_percentage ?? 0}%</strong>
                                  </div>

                                  <div className="sm:col-span-1 flex justify-end">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      disabled={rows.length <= 1}
                                      onClick={() =>
                                        removeAllocationRow(item.recordKey!, row.rowId)
                                      }
                                      className="h-7 w-7 p-0 text-rose-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg disabled:opacity-30"
                                      title="Remover profissional"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <p
                        className={`text-[11px] ${item.status === "error"
                          ? "text-rose-600 font-medium"
                          : item.status === "duplicate" || item.status === "skipped"
                            ? "text-amber-600"
                            : "text-muted-foreground"
                          }`}
                      >
                        {item.message}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé de Ações */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border shrink-0">
          <div>
            {files.length > 0 && !isImporting && !isAnalyzing && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetState}
                className="bg-secondary hover:bg-secondary/80 text-muted-foreground border-border rounded-xl text-xs"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                Limpar Seleção
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isImporting || isAnalyzing}
              onClick={() => handleClose(false)}
              className="bg-secondary hover:bg-secondary/80 text-foreground border-border rounded-xl text-xs font-semibold"
            >
              {importDone ? "Fechar" : "Cancelar"}
            </Button>

            {!importDone && (
              <Button
                type="button"
                disabled={
                  isImporting ||
                  isAnalyzing ||
                  readyCount === 0 ||
                  !allReadyAllocationsValid
                }
                onClick={handleConfirmImport}
                className="bg-sidebar-primary hover:bg-sidebar-primary/90 text-primary-foreground font-bold px-5 rounded-xl text-xs shadow-md border-none disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Importando...
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 mr-1.5" />
                    Confirmar Importação ({readyCount})
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
