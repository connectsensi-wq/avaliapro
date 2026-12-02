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
  Building2,
  Search,
  Edit,
  Eye,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import CompanyForm from "@/components/companies/companyform";
import CompanyDetails from "@/components/companies/companydetails";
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
import { Company } from "@/src/types/company";
import { toast } from "sonner";
import { formatDocument } from "@/lib/utils";

type StatusFilter = "all" | "active" | "inactive";

export default function Companies() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  const loadCompanies = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/companies");
      const data = await res.json();
      setCompanies(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Erro ao carregar empresas:", error);
      toast.error("Falha ao carregar lista de empresas.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const filteredCompanies = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const digits = searchTerm.replace(/\D/g, "");

    return companies.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!term) return true;
      const nameMatch = c.name?.toLowerCase().includes(term);
      const fantasyMatch = c.fantasy_name?.toLowerCase().includes(term);
      const docMatch = digits.length > 0 && c.document?.includes(digits);
      return Boolean(nameMatch || fantasyMatch || docMatch);
    });
  }, [companies, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    const total = companies.length;
    const active = companies.filter((c) => c.status === "active").length;
    const producao = companies.filter(
      (c) => c.fiscal_environment === "producao"
    ).length;
    const homologacao = total - producao;
    return { total, active, producao, homologacao };
  }, [companies]);

  const handleSave = async (companyData: Partial<Company>) => {
    try {
      const res = editingCompany?.id
        ? await fetch(`/api/companies/${editingCompany.id}`, {
            method: "PUT",
            body: JSON.stringify(companyData),
            headers: { "Content-Type": "application/json" },
          })
        : await fetch("/api/companies", {
            method: "POST",
            body: JSON.stringify(companyData),
            headers: { "Content-Type": "application/json" },
          });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || "Erro ao salvar dados da empresa.");
      }

      toast.success(
        `Empresa ${editingCompany ? "atualizada" : "criada"} com sucesso!`
      );
      setShowForm(false);
      setEditingCompany(null);
      loadCompanies();
    } catch (error: any) {
      console.error("Erro ao salvar empresa:", error);
      toast.error(error?.message || "Erro ao salvar dados da empresa.");
    }
  };

  const handleEdit = (company: Company) => {
    setSelectedCompany(null);
    setEditingCompany(company);
    setShowForm(true);
  };

  const handleView = (company: Company) => {
    setSelectedCompany(company);
  };

  const handleNew = () => {
    setEditingCompany(null);
    setShowForm(true);
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Cadastros & Operacional"
        title="Empresas"
        description="Gerencie a estrutura societária, configurações fiscais de NFS-e e certificados digitais A1."
        actions={
          <Button
            onClick={handleNew}
            size="sm"
            className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 text-xs shadow-2xs"
          >
            <Plus className="size-4 mr-1.5" />
            Nova Empresa
          </Button>
        }
      />

      {/* Resumo Rápido em Frame Unificado */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-border">
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Total de Empresas
              </span>
              <p className="text-2xl font-semibold text-foreground tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">Ativas</span>
              <p className="text-2xl font-semibold text-primary tabular-nums">
                {stats.active}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                NFS-e em Produção
              </span>
              <p className="text-2xl font-semibold text-foreground tabular-nums">
                {stats.producao}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                NFS-e em Homologação
              </span>
              <p className="text-2xl font-semibold text-muted-foreground tabular-nums">
                {stats.homologacao}
              </p>
            </div>
          </div>
        </FramePanel>
      </Frame>

      {/* Toolbar de Busca e Filtro */}
      <Toolbar className="justify-between">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
          <Input
            placeholder="Buscar por razão social, fantasia ou CNPJ..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-8 pl-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-xs"
          />
        </div>

        <ToolbarGroup>
          <Group>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "all" ? "default" : "outline"}
              onClick={() => setStatusFilter("all")}
              className="h-8 rounded-lg text-xs"
            >
              Todas ({stats.total})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "active" ? "default" : "outline"}
              onClick={() => setStatusFilter("active")}
              className="h-8 rounded-lg text-xs"
            >
              Ativas ({stats.active})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "inactive" ? "default" : "outline"}
              onClick={() => setStatusFilter("inactive")}
              className="h-8 rounded-lg text-xs"
            >
              Inativas ({stats.total - stats.active})
            </Button>
          </Group>
        </ToolbarGroup>
      </Toolbar>

      {/* Lista em Linhas estilo Linear dentro de Frame */}
      <Frame>
        <FrameHeader>
          <div>
            <FrameTitle>Empresas Cadastradas</FrameTitle>
            <FrameDescription>
              Clique em Detalhes para visualizar o cadastro completo ou Editar para ajustar dados e certificado A1
            </FrameDescription>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            Exibindo <strong className="text-foreground">{filteredCompanies.length}</strong>{" "}
            empresa(s)
          </span>
        </FrameHeader>

        <FramePanel className="overflow-hidden">
          {isLoading ? (
            <div className="divide-y divide-border">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="p-4 flex items-center justify-between gap-4 animate-pulse">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="size-9 rounded-lg bg-muted" />
                    <div className="space-y-2 flex-1 max-w-md">
                      <div className="h-4 w-2/3 bg-muted rounded" />
                      <div className="h-3 w-1/2 bg-muted rounded" />
                    </div>
                  </div>
                  <div className="h-8 w-28 bg-muted rounded-lg" />
                </div>
              ))}
            </div>
          ) : filteredCompanies.length === 0 ? (
            <EmptyState
              icon={<Building2 className="size-5" />}
              title="Nenhuma empresa encontrada"
              description="Ajuste os filtros de busca ou cadastre uma nova empresa para começar."
              action={
                <Button
                  size="sm"
                  onClick={handleNew}
                  className="h-8 rounded-lg bg-primary text-primary-foreground text-xs"
                >
                  <Plus className="size-3.5 mr-1.5" />
                  Nova Empresa
                </Button>
              }
            />
          ) : (
            <LinearList>
              {filteredCompanies.map((company) => {
                const isProd = company.fiscal_environment === "producao";
                const providerLabel =
                  company.fiscal_provider === "SEFIN_NACIONAL"
                    ? "Sefin Nacional"
                    : "TINUS Olinda";

                return (
                  <LinearRow key={company.id}>
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="size-9 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                        <Building2 className="size-4" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        {/* Linha 1: Nome + Fantasia + Badges */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="text-sm font-semibold text-foreground truncate"
                            title={company.name}
                          >
                            {company.name}
                          </span>
                          {company.fantasy_name &&
                            company.fantasy_name !== company.name && (
                              <span className="text-xs text-muted-foreground truncate">
                                ({company.fantasy_name})
                              </span>
                            )}
                          <StatusBadge
                            tone={company.status === "active" ? "emerald" : "slate"}
                            dot
                          >
                            {company.status === "active" ? "Ativa" : "Inativa"}
                          </StatusBadge>
                          <StatusBadge tone={isProd ? "sky" : "amber"}>
                            {isProd ? "Produção" : "Homologação"}
                          </StatusBadge>
                        </div>

                        {/* Linha 2: CNPJ, Contato, Local e Provedor */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                          <span className="font-medium text-foreground/90">
                            CNPJ: {formatDocument(company.document, "CNPJ")}
                          </span>
                          {company.city && company.state && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3 text-muted-foreground" />
                              {company.city}/{company.state}
                            </span>
                          )}
                          {company.email && (
                            <span className="inline-flex items-center gap-1 truncate max-w-[240px]">
                              <Mail className="size-3 text-muted-foreground shrink-0" />
                              <span className="truncate">{company.email}</span>
                            </span>
                          )}
                          {company.ddd && company.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="size-3 text-muted-foreground" />
                              ({company.ddd}) {company.phone}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <ShieldCheck className="size-3 text-primary" />
                            {providerLabel}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Ações */}
                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleView(company)}
                        className="h-8 px-3 rounded-lg bg-card hover:bg-muted text-foreground border-border text-xs font-medium"
                      >
                        <Eye className="size-3.5 mr-1.5 text-muted-foreground" />
                        Detalhes
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(company)}
                        className="h-8 px-3 rounded-lg bg-card hover:bg-accent hover:text-accent-foreground hover:border-primary/30 text-foreground border-border text-xs font-medium"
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

        <FrameFooter>
          <span>Estrutura societária e emissores de NFS-e</span>
          <span className="tabular-nums">{stats.total} empresa(s) no total</span>
        </FrameFooter>
      </Frame>

      {/* Sheet Lateral: Formulário de Empresa (estilo Linear) */}
      <Sheet
        open={showForm}
        onOpenChange={(open) => {
          if (!open) {
            setShowForm(false);
            setEditingCompany(null);
          }
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 bg-background border-l border-border flex flex-col gap-0"
        >
          <SheetHeader className="px-6 py-4 border-b border-border bg-card shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Building2 className="size-4 text-primary" />
              {editingCompany ? "Editar Empresa" : "Nova Empresa"}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {editingCompany
                ? `Editando cadastro e configurações fiscais de ${editingCompany.name}`
                : "Preencha os dados cadastrais, endereço e configuração fiscal NFS-e."}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            <CompanyForm
              company={editingCompany}
              onSave={handleSave}
              onCancel={() => {
                setShowForm(false);
                setEditingCompany(null);
              }}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Sheet Lateral: Detalhes da Empresa */}
      <Sheet
        open={!!selectedCompany}
        onOpenChange={(open) => {
          if (!open) setSelectedCompany(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-xl p-0 bg-background border-l border-border flex flex-col gap-0"
        >
          <SheetHeader className="px-6 py-4 border-b border-border bg-card shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Building2 className="size-4 text-primary" />
              Detalhes da Empresa
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Visão consolidada do cadastro societário e fiscal
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {selectedCompany && (
              <CompanyDetails
                company={selectedCompany}
                onEdit={() => handleEdit(selectedCompany)}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
