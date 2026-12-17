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
  Plus,
  UserCheck,
  Search,
  Edit,
  Eye,
  ShieldCheck,
  Mail,
  Percent,
  AlertTriangle,
  Building2,
  KeyRound,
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
import ProfessionalForm from "@/components/professionals/professionalform";
import ProfessionalDetails from "@/components/professionals/professionaldetails";
import MonthBirthday from "@/components/professionals/monthbirthday";
import ExpiringCertificates from "@/components/professionals/expiringcertificates";
import { Professional } from "@/src/types/professional";
import { Specialty } from "@/lib/generated/prisma";
import { toast } from "sonner";
import { formatCpf } from "@/lib/utils";

type StatusFilter = "all" | "active" | "inactive" | "cert_alert";

function getCertStatus(validTo?: string | Date | null) {
  if (!validTo) return { kind: "none" as const, diffDays: null };
  const diffDays = Math.ceil(
    (new Date(validTo).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays < 0) return { kind: "expired" as const, diffDays };
  if (diffDays <= 30) return { kind: "expiring" as const, diffDays };
  return { kind: "valid" as const, diffDays };
}

export default function ProfessionalsPage() {
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingProfessional, setEditingProfessional] =
    useState<Professional | null>(null);
  const [selectedProfessional, setSelectedProfessional] =
    useState<Professional | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null
  );

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const companyId = localStorage.getItem("selectedCompanyId");
      if (companyId) {
        setSelectedCompanyId(companyId);

        const [profRes, specRes] = await Promise.all([
          fetch(`/api/professionals?companyId=${companyId}`),
          fetch(`/api/specialties`),
        ]);

        let profData: any[] = [];
        let specData: any[] = [];

        if (profRes.ok) {
          try {
            const text = await profRes.text();
            profData = text ? JSON.parse(text) : [];
          } catch (e) {
            console.error("Erro ao ler JSON de profissionais:", e);
          }
        }

        if (specRes.ok) {
          try {
            const text = await specRes.text();
            specData = text ? JSON.parse(text) : [];
          } catch (e) {
            console.error("Erro ao ler JSON de especialidades:", e);
          }
        }

        setProfessionals(Array.isArray(profData) ? profData : []);
        setSpecialties(Array.isArray(specData) ? specData : []);

        // Abre automaticamente o detalhe se vier ?id=... (ex: clique em notificação de onboarding)
        if (typeof window !== "undefined") {
          const targetId = new URLSearchParams(window.location.search).get("id");
          if (targetId && Array.isArray(profData)) {
            const match = profData.find((p: Professional) => p.id === targetId);
            if (match) {
              setSelectedProfessional(match);
              window.history.replaceState({}, "", "/professionals");
            }
          }
        }
      } else {
        setProfessionals([]);
      }
    } catch (error) {
      console.error("Erro ao carregar dados:", error);
      setProfessionals([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const total = professionals.length;
    const active = professionals.filter((p) => p.status === "active").length;
    const inactive = total - active;
    let validCert = 0;
    let alertCert = 0;

    for (const p of professionals) {
      const c = getCertStatus(p.certificate_valid_to);
      if (c.kind === "valid") validCert += 1;
      if (c.kind === "expired" || c.kind === "expiring") alertCert += 1;
    }

    return { total, active, inactive, validCert, alertCert };
  }, [professionals]);

  const filteredProfessionals = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const digits = searchTerm.replace(/\D/g, "");

    return professionals.filter((p) => {
      if (statusFilter === "active" && p.status !== "active") return false;
      if (statusFilter === "inactive" && p.status !== "inactive") return false;
      if (statusFilter === "cert_alert") {
        const c = getCertStatus(p.certificate_valid_to);
        if (c.kind !== "expired" && c.kind !== "expiring") return false;
      }

      if (!term) return true;

      const nameMatch = p.name?.toLowerCase().includes(term) ?? false;
      const emailMatch = p.email?.toLowerCase().includes(term) ?? false;
      const regMatch =
        p.registration_number?.toLowerCase().includes(term) ?? false;
      const cpfMatch =
        digits.length > 0 &&
        (p.cpf?.replace(/\D/g, "") ?? "").includes(digits);
      const specialtyMatch = p.specialty?.name
        ? p.specialty.name.toLowerCase().includes(term)
        : false;

      return nameMatch || cpfMatch || specialtyMatch || emailMatch || regMatch;
    });
  }, [professionals, searchTerm, statusFilter]);

  const handleSave = async (professionalData: Partial<Professional>) => {
    try {
      const dataToSave = {
        ...professionalData,
        companyId: selectedCompanyId,
      };

      if (editingProfessional?.id) {
        const res = await fetch(
          `/api/professionals/${editingProfessional.id}`,
          {
            method: "PUT",
            body: JSON.stringify(dataToSave),
            headers: { "Content-Type": "application/json" },
          }
        );

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Erro ao atualizar profissional");
        }
      } else {
        const res = await fetch(`/api/professionals`, {
          method: "POST",
          body: JSON.stringify(dataToSave),
          headers: { "Content-Type": "application/json" },
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Erro ao criar profissional");
        }
      }

      toast.success(
        `Profissional ${editingProfessional?.id ? "atualizado" : "criado"} com sucesso!`
      );

      setShowForm(false);
      setEditingProfessional(null);
      await loadData();
    } catch (error: any) {
      console.error("Erro ao salvar profissional:", error);
      toast.error(error.message || "Erro ao salvar profissional.");
    }
  };

  const handleEdit = (professional: Professional) => {
    setSelectedProfessional(null);
    setEditingProfessional(professional);
    setShowForm(true);
  };

  const handleView = (professional: Professional) => {
    setSelectedProfessional(professional);
  };

  const handleClerkLinked = (professionalId: string, clerkUserId: string) => {
    setProfessionals((prev) =>
      prev.map((p) => (p.id === professionalId ? { ...p, clerkUserId } : p))
    );
    setSelectedProfessional((prev) =>
      prev && prev.id === professionalId ? { ...prev, clerkUserId } : prev
    );
  };

  const handleNew = async () => {
    if (!selectedCompanyId) return;

    try {
      const res = await fetch(
        `/api/professionals/maxcod?companyId=${selectedCompanyId}`
      );
      const data = await res.json();

      if (!res.ok)
        throw new Error(data.error || "Erro ao buscar próximo código");

      const newProf: Partial<Professional> = {
        code: data.nextCod,
      };

      setEditingProfessional(newProf as Professional);
      setShowForm(true);
    } catch (error) {
      console.error(error);
      toast.error("Erro ao gerar código do Profissional");
    }
  };

  if (!selectedCompanyId && !isLoading) {
    return (
      <div className="py-10">
        <Frame>
          <FramePanel>
            <EmptyState
              icon={<Building2 className="size-5" />}
              title="Nenhuma empresa selecionada"
              description="Selecione uma empresa na barra superior para gerenciar o corpo médico e os profissionais."
            />
          </FramePanel>
        </Frame>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Cadastros & Operacional"
        title="Corpo Médico & Profissionais"
        description="Gerencie médicos, especialidades, dados bancários/PIX, taxas administrativas e certificados digitais ICP-Brasil."
        actions={
          <Button
            onClick={handleNew}
            disabled={!selectedCompanyId}
            size="sm"
            className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 text-xs shadow-2xs"
          >
            <Plus className="size-4 mr-1.5" />
            Novo Profissional
          </Button>
        }
      />

      {/* Resumo Rápido em Frame */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-border">
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Total de Profissionais
              </span>
              <p className="text-2xl font-semibold text-foreground tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">Ativos</span>
              <p className="text-2xl font-semibold text-primary tabular-nums">
                {stats.active}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Certificado Válido
              </span>
              <p className="text-2xl font-semibold text-foreground tabular-nums">
                {stats.validCert}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Certificados em Alerta
              </span>
              <p
                className={`text-2xl font-semibold tabular-nums ${
                  stats.alertCert > 0
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground"
                }`}
              >
                {stats.alertCert}
              </p>
            </div>
          </div>
        </FramePanel>
      </Frame>

      {/* Widgets: Aniversariantes do Mês & Certificados a Vencer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <MonthBirthday
          data={professionals}
          onSelectProfessional={handleView}
        />
        <ExpiringCertificates
          data={professionals}
          onSelectProfessional={handleView}
        />
      </div>

      {/* Toolbar de Busca e Filtros */}
      <Toolbar className="justify-between">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, CPF, especialidade, CRM ou e-mail..."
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
              variant={statusFilter === "all" ? "default" : "outline"}
              onClick={() => setStatusFilter("all")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Todos ({stats.total})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "active" ? "default" : "outline"}
              onClick={() => setStatusFilter("active")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Ativos ({stats.active})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "inactive" ? "default" : "outline"}
              onClick={() => setStatusFilter("inactive")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Inativos ({stats.inactive})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "cert_alert" ? "default" : "outline"}
              onClick={() => setStatusFilter("cert_alert")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Alertas Cert. ({stats.alertCert})
            </Button>
          </Group>
        </ToolbarGroup>
      </Toolbar>

      {/* Lista Linear dentro de Frame */}
      <Frame>
        <FrameHeader>
          <div>
            <FrameTitle>Profissionais Cadastrados</FrameTitle>
            <FrameDescription>
              Clique em Detalhes para consultar dados bancários, certificado e redefinição de senha Clerk
            </FrameDescription>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            Exibindo{" "}
            <strong className="text-foreground">
              {filteredProfessionals.length}
            </strong>{" "}
            profissional(is)
          </span>
        </FrameHeader>

        <FramePanel className="overflow-hidden">
          {isLoading ? (
            <div className="divide-y divide-border">
              {Array.from({ length: 5 }).map((_, i) => (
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
                  <div className="h-8 w-32 bg-muted rounded-lg" />
                </div>
              ))}
            </div>
          ) : filteredProfessionals.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="size-5" />}
              title="Nenhum profissional encontrado"
              description="Ajuste os filtros de busca ou cadastre um novo profissional para começar."
              action={
                <Button
                  size="sm"
                  onClick={handleNew}
                  className="h-8 rounded-lg bg-primary text-primary-foreground text-xs"
                >
                  <Plus className="size-3.5 mr-1.5" />
                  Novo Profissional
                </Button>
              }
            />
          ) : (
            <LinearList>
              {filteredProfessionals.map((professional) => {
                const cert = getCertStatus(professional.certificate_valid_to);

                return (
                  <LinearRow key={professional.id}>
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="size-9 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                        <UserCheck className="size-4" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        {/* Linha 1: Nome + Especialidade + Badges */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="text-sm font-semibold text-foreground truncate"
                            title={professional.name}
                          >
                            {professional.name}
                          </span>
                          <span className="text-xs font-medium text-primary truncate">
                            {professional.specialty?.name || "Sem especialidade"}
                          </span>
                          <StatusBadge
                            tone={
                              professional.status === "active"
                                ? "emerald"
                                : "slate"
                            }
                            dot
                          >
                            {professional.status === "active"
                              ? "Ativo"
                              : "Inativo"}
                          </StatusBadge>

                          {professional.clerkUserId ? (
                            <StatusBadge tone="emerald">
                              <KeyRound className="size-3 mr-1" />
                              Portal Clerk
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="slate">
                              <KeyRound className="size-3 mr-1" />
                              Sem acesso
                            </StatusBadge>
                          )}

                          {cert.kind === "valid" && (
                            <StatusBadge tone="emerald">
                              <ShieldCheck className="size-3 mr-1" />
                              {professional.certificate_type || "A1"} Válido
                            </StatusBadge>
                          )}
                          {cert.kind === "expiring" && (
                            <StatusBadge tone="amber" className="tabular-nums">
                              <AlertTriangle className="size-3 mr-1" />
                              Cert. {cert.diffDays}d
                            </StatusBadge>
                          )}
                          {cert.kind === "expired" && (
                            <StatusBadge tone="rose">
                              <AlertTriangle className="size-3 mr-1" />
                              Cert. Expirado
                            </StatusBadge>
                          )}
                        </div>

                        {/* Linha 2: Código, CPF, Registro, Taxa Adm e E-mail */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                          <span>
                            Cód:{" "}
                            <strong className="text-foreground/90">
                              #{professional.code}
                            </strong>
                          </span>
                          <span>
                            CPF:{" "}
                            <strong className="text-foreground/90">
                              {formatCpf(professional.cpf) || "N/A"}
                            </strong>
                          </span>
                          {professional.registration_number && (
                            <span>
                              Reg:{" "}
                              <strong className="text-foreground/90">
                                {professional.registration_number}
                              </strong>
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Percent className="size-3 text-muted-foreground" />
                            Taxa:{" "}
                            <strong className="text-foreground/90">
                              {professional.admin_fee_percentage}%
                            </strong>
                          </span>
                          {professional.email && (
                            <span
                              className="inline-flex items-center gap-1 truncate max-w-[240px]"
                              title={professional.email}
                            >
                              <Mail className="size-3 text-muted-foreground shrink-0" />
                              <span className="truncate">
                                {professional.email}
                              </span>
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
                        onClick={() => handleView(professional)}
                        className="h-8 px-2.5 rounded-lg text-xs border-border bg-background hover:bg-muted text-foreground"
                      >
                        <Eye className="size-3.5 mr-1.5 text-muted-foreground" />
                        Detalhes
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(professional)}
                        className="h-8 px-2.5 rounded-lg text-xs border-border bg-background hover:bg-muted text-foreground"
                      >
                        <Edit className="size-3.5 mr-1.5 text-primary" />
                        Editar
                      </Button>
                    </div>
                  </LinearRow>
                );
              })}
            </LinearList>
          )}
        </FramePanel>

        {!isLoading && filteredProfessionals.length > 0 && (
          <FrameFooter>
            <span className="tabular-nums">
              {filteredProfessionals.length} de {professionals.length}{" "}
              profissional(is) listados
            </span>
            <span>Quadro societário & corpo médico da empresa selecionada</span>
          </FrameFooter>
        )}
      </Frame>

      {/* Sheet Lateral de Criação / Edição */}
      <Sheet
        open={showForm}
        onOpenChange={(open) => {
          if (!open) {
            setShowForm(false);
            setEditingProfessional(null);
          }
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 flex flex-col bg-background border-l border-border"
        >
          <SheetHeader className="px-6 py-4 border-b border-border bg-muted/40 shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <div className="size-7 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center">
                <UserCheck className="size-3.5" />
              </div>
              {editingProfessional?.id
                ? "Editar Profissional"
                : "Novo Profissional"}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {editingProfessional?.id
                ? `Atualize os dados cadastrais, bancários e certificado digital de ${editingProfessional.name}.`
                : "Preencha os dados pessoais, endereço, dados bancários/PIX e certificado digital do profissional."}
            </SheetDescription>
          </SheetHeader>

          <ProfessionalForm
            professional={editingProfessional}
            onSave={handleSave}
            onCancel={() => {
              setShowForm(false);
              setEditingProfessional(null);
            }}
            specialties={specialties}
            existingProfessionals={professionals}
          />
        </SheetContent>
      </Sheet>

      {/* Sheet Lateral de Detalhes */}
      <Sheet
        open={!!selectedProfessional}
        onOpenChange={(open) => {
          if (!open) setSelectedProfessional(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-xl p-0 flex flex-col bg-background border-l border-border"
        >
          <SheetHeader className="px-6 py-4 border-b border-border bg-muted/40 shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <div className="size-7 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center">
                <UserCheck className="size-3.5" />
              </div>
              Detalhes do Profissional
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Cadastro completo, dados bancários, certificado ICP-Brasil e segurança de acesso.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {selectedProfessional && (
              <ProfessionalDetails
                professional={selectedProfessional}
                specialties={specialties}
                onEdit={() => handleEdit(selectedProfessional)}
                onClerkLinked={handleClerkLinked}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
