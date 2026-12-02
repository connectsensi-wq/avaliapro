"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Percent,
} from "lucide-react";
import {
  Frame,
  FrameDescription,
  FrameFooter,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { Group, Toolbar, ToolbarGroup } from "@/components/coss/group";
import { PageHeader } from "@/components/coss/page-header";
import { StatusBadge } from "@/components/coss/status-badge";
import {
  EmptyState,
  LinearList,
  LinearRow,
} from "@/components/coss/linear-list";
import {
  NBS_CATALOG,
  normalizeCTribNac,
  validateHealthNbsCompatibility,
} from "@/lib/fiscal/catalog/health-service-catalog";
import { toast } from "sonner";
import { Service } from "@/src/types/entities";
import ServiceForm from "@/components/services/serviceform";

type NbsFilter = "all" | "compatible" | "incompatible";

export default function Services() {
  const [services, setServices] = useState<Service[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [nbsFilter, setNbsFilter] = useState<NbsFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [deletingService, setDeletingService] = useState<Service | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null
  );

  const loadServices = useCallback(async () => {
    setIsLoading(true);
    try {
      const companyId = localStorage.getItem("selectedCompanyId");
      if (companyId) {
        setSelectedCompanyId(companyId);
      }

      const url = companyId
        ? `/api/services?companyId=${companyId}`
        : "/api/services";
      const res = await fetch(url);
      if (!res.ok) throw new Error("Falha ao carregar serviços.");
      const data = await res.json();
      setServices(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Erro ao carregar serviços:", error);
      toast.error("Erro ao carregar lista de serviços.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const stats = useMemo(() => {
    const total = services.length;
    let compatible = 0;
    let incompatible = 0;
    let retainedIss = 0;

    for (const s of services) {
      const status = validateHealthNbsCompatibility(s.c_trib_nac, s.c_nbs);
      if (status === "compatible") compatible += 1;
      if (status === "incompatible") incompatible += 1;
      if (s.default_iss_retained) retainedIss += 1;
    }

    return { total, compatible, incompatible, retainedIss };
  }, [services]);

  const filteredServices = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return services.filter((s) => {
      const compat = validateHealthNbsCompatibility(s.c_trib_nac, s.c_nbs);
      if (nbsFilter === "compatible" && compat !== "compatible") return false;
      if (nbsFilter === "incompatible" && compat !== "incompatible")
        return false;

      if (!term) return true;
      return (
        s.description.toLowerCase().includes(term) ||
        s.code.toString().includes(term) ||
        Boolean(s.c_trib_nac?.toLowerCase().includes(term)) ||
        Boolean(s.c_nbs?.toLowerCase().includes(term)) ||
        Boolean(s.cnae?.toLowerCase().includes(term))
      );
    });
  }, [services, searchTerm, nbsFilter]);

  const handleSave = async (serviceData: Partial<Service>) => {
    try {
      const dataToSave = { ...serviceData, companyId: selectedCompanyId };

      const res = editingService?.id
        ? await fetch(`/api/services/${editingService.id}`, {
            method: "PUT",
            body: JSON.stringify(dataToSave),
            headers: { "Content-Type": "application/json" },
          })
        : await fetch("/api/services", {
            method: "POST",
            body: JSON.stringify(dataToSave),
            headers: { "Content-Type": "application/json" },
          });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || "Erro ao salvar serviço.");
      }

      toast.success(
        `Serviço ${editingService ? "atualizado" : "criado"} com sucesso!`
      );
      setShowForm(false);
      setEditingService(null);
      loadServices();
    } catch (error: any) {
      console.error("Erro ao salvar serviço:", error);
      toast.error(error?.message || "Erro ao salvar serviço.");
    }
  };

  const handleDelete = async () => {
    if (!deletingService || isDeleting) return;

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/services/${deletingService.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.error || "Erro ao excluir serviço");
      }

      toast.success("Serviço excluído com sucesso!");
      setDeletingService(null);
      loadServices();
    } catch (error: any) {
      console.error("Erro ao excluir serviço:", error);
      toast.error(error.message || "Erro ao excluir serviço.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleNew = () => {
    setEditingService(null);
    setShowForm(true);
  };

  const handleEdit = (service: Service) => {
    setEditingService(service);
    setShowForm(true);
  };

  const handleCloseSheet = () => {
    setShowForm(false);
    setEditingService(null);
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Cadastros & Operacional"
        title="Catálogo de Serviços"
        description="Gerencie serviços de saúde, Tributação Nacional, NBS correlacionada e parâmetros fiscais para TINUS e Emissor Nacional."
        actions={
          <Button
            onClick={handleNew}
            size="sm"
            className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 text-xs shadow-2xs"
          >
            <Plus className="size-4 mr-1.5" />
            Novo Serviço
          </Button>
        }
      />

      {/* Resumo Rápido em Frame */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-border">
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Total de Serviços
              </span>
              <p className="text-2xl font-semibold text-foreground tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                NBS Correlacionada OK
              </span>
              <p className="text-2xl font-semibold text-primary tabular-nums">
                {stats.compatible}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Revisar NBS
              </span>
              <p
                className={`text-2xl font-semibold tabular-nums ${
                  stats.incompatible > 0
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground"
                }`}
              >
                {stats.incompatible}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                ISS Retido Padrão
              </span>
              <p className="text-2xl font-semibold text-foreground tabular-nums">
                {stats.retainedIss}
              </p>
            </div>
          </div>
        </FramePanel>
      </Frame>

      {/* Toolbar de Busca e Filtros */}
      <Toolbar className="justify-between">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por código, descrição, Tributação Nacional, NBS ou CNAE..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-xs"
          />
        </div>

        <ToolbarGroup>
          <Group>
            <Button
              type="button"
              size="sm"
              variant={nbsFilter === "all" ? "default" : "outline"}
              onClick={() => setNbsFilter("all")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Todos ({stats.total})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={nbsFilter === "compatible" ? "default" : "outline"}
              onClick={() => setNbsFilter("compatible")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              NBS OK ({stats.compatible})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={nbsFilter === "incompatible" ? "default" : "outline"}
              onClick={() => setNbsFilter("incompatible")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Revisar NBS ({stats.incompatible})
            </Button>
          </Group>
        </ToolbarGroup>
      </Toolbar>

      {/* Lista Linear dentro de Frame */}
      <Frame>
        <FrameHeader>
          <div>
            <FrameTitle>Serviços Cadastrados</FrameTitle>
            <FrameDescription>
              Clique em Editar para ajustar Tributação Nacional, NBS correlacionada, ISSQN, IBS/CBS e Lei 12.741/2012
            </FrameDescription>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            Exibindo{" "}
            <strong className="text-foreground">
              {filteredServices.length}
            </strong>{" "}
            serviço(s)
          </span>
        </FrameHeader>

        <FramePanel className="overflow-hidden">
          {isLoading ? (
            <div className="divide-y divide-border">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="p-4 flex items-center justify-between gap-4 animate-pulse"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div className="size-9 rounded-lg bg-muted" />
                    <div className="space-y-2 flex-1 max-w-md">
                      <div className="h-4 w-1/2 bg-muted rounded" />
                      <div className="h-3 w-3/4 bg-muted rounded" />
                    </div>
                  </div>
                  <div className="h-8 w-24 bg-muted rounded-lg" />
                </div>
              ))}
            </div>
          ) : filteredServices.length === 0 ? (
            <EmptyState
              icon={<FileText className="size-5" />}
              title="Nenhum serviço encontrado"
              description="Ajuste os filtros de busca ou cadastre um novo serviço para emissão de NFS-e."
              action={
                <Button
                  size="sm"
                  onClick={handleNew}
                  className="h-8 rounded-lg bg-primary text-primary-foreground text-xs"
                >
                  <Plus className="size-3.5 mr-1.5" />
                  Novo Serviço
                </Button>
              }
            />
          ) : (
            <LinearList>
              {filteredServices.map((service) => {
                const cTribNac = normalizeCTribNac(service.c_trib_nac);
                const compat = validateHealthNbsCompatibility(
                  service.c_trib_nac,
                  service.c_nbs
                );
                const nbsInfo = service.c_nbs
                  ? NBS_CATALOG[service.c_nbs]
                  : undefined;

                return (
                  <LinearRow key={service.id}>
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="size-9 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="size-4" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        {/* Linha 1: Código + Nome + Badges */}
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge tone="slate" className="tabular-nums">
                            Cód. {service.code}
                          </StatusBadge>
                          <span
                            className="text-sm font-semibold text-foreground truncate"
                            title={service.description}
                          >
                            {service.description}
                          </span>
                          {compat === "compatible" && (
                            <StatusBadge tone="emerald">
                              <CheckCircle2 className="size-3 mr-1" />
                              NBS OK
                            </StatusBadge>
                          )}
                          {compat === "incompatible" && (
                            <StatusBadge tone="amber">
                              <AlertTriangle className="size-3 mr-1" />
                              Revisar NBS
                            </StatusBadge>
                          )}
                          {service.default_iss_retained && (
                            <StatusBadge tone="sky">ISS Retido</StatusBadge>
                          )}
                        </div>

                        {/* Linha 2: Metadados Fiscais */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                          <span>
                            Trib. Nac:{" "}
                            <strong className="text-foreground/90">
                              {cTribNac || "—"}
                            </strong>
                            {cTribNac.length === 6 && (
                              <span className="text-muted-foreground">
                                {" "}
                                (TINUS {cTribNac}000)
                              </span>
                            )}
                          </span>
                          <span title={nbsInfo?.description}>
                            NBS:{" "}
                            <strong className="text-foreground/90">
                              {service.c_nbs || "—"}
                            </strong>
                          </span>
                          {service.cnae && (
                            <span>
                              CNAE:{" "}
                              <strong className="text-foreground/90">
                                {service.cnae}
                              </strong>
                            </span>
                          )}
                          {service.default_iss_rate != null && (
                            <span className="inline-flex items-center gap-1">
                              <Percent className="size-3 text-muted-foreground" />
                              ISS {Number(service.default_iss_rate).toFixed(2)}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Ações */}
                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(service)}
                        className="h-8 px-2.5 rounded-lg text-xs border-border bg-background hover:bg-muted text-foreground"
                      >
                        <Edit className="size-3.5 mr-1.5 text-primary" />
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDeletingService(service)}
                        className="h-8 w-8 p-0 rounded-lg border-border bg-background hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 text-muted-foreground"
                        title="Excluir serviço"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </LinearRow>
                );
              })}
            </LinearList>
          )}
        </FramePanel>

        {!isLoading && filteredServices.length > 0 && (
          <FrameFooter>
            <span className="tabular-nums">
              {filteredServices.length} de {services.length} serviço(s) listados
            </span>
            <span>Compatível com TINUS (ABRASF 2.03) e Emissor Nacional</span>
          </FrameFooter>
        )}
      </Frame>

      {/* Sheet Lateral de Criação / Edição */}
      <Sheet
        open={showForm}
        onOpenChange={(open) => {
          if (!open) handleCloseSheet();
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 flex flex-col bg-background border-l border-border"
        >
          <SheetHeader className="px-6 py-4 border-b border-border bg-muted/40 shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <div className="size-7 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center">
                <FileText className="size-3.5" />
              </div>
              {editingService?.id
                ? "Editar Serviço & Parâmetros Fiscais"
                : "Novo Serviço & Parâmetros Fiscais"}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {editingService?.id
                ? `Ajuste os códigos fiscais, NBS correlacionada e tributação de ${editingService.description}.`
                : "Selecione a Tributação Nacional de saúde para filtrar automaticamente as NBS válidas na TINUS e no Emissor Nacional."}
            </SheetDescription>
          </SheetHeader>

          <ServiceForm
            service={editingService}
            onSave={handleSave}
            onCancel={handleCloseSheet}
          />
        </SheetContent>
      </Sheet>

      {/* Confirmação de Exclusão */}
      <AlertDialog
        open={!!deletingService}
        onOpenChange={(open) => {
          if (!open) setDeletingService(null);
        }}
      >
        <AlertDialogContent className="bg-card border-border text-foreground rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold text-foreground">
              Excluir Serviço
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Tem certeza que deseja excluir o serviço{" "}
              <strong className="text-foreground">
                Cód. {deletingService?.code} — {deletingService?.description}
              </strong>
              ? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel
              disabled={isDeleting}
              className="h-9 rounded-lg text-xs font-medium"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="h-9 rounded-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-semibold"
            >
              {isDeleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
