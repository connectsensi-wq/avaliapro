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
  Users,
  Search,
  Edit,
  Eye,
  Mail,
  Phone,
  MapPin,
  Building2,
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
import ClientForm from "@/components/clients/clientform";
import ClientDetails from "@/components/clients/clientdetails";
import { Client } from "@/src/types/client";
import { toast } from "sonner";
import { formatDocument } from "@/lib/utils";

type ClientFilter = "all" | "active" | "inactive" | "with_retentions";

function hasAnyRetention(client: Client) {
  return Boolean(
    client.iss_retained ||
      client.retain_irrf ||
      client.retain_csll ||
      client.retain_cofins ||
      client.retain_pis ||
      client.retain_inss
  );
}

export default function Clients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<ClientFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null
  );

  const loadClients = useCallback(async () => {
    setIsLoading(true);
    try {
      const companyId = localStorage.getItem("selectedCompanyId");
      if (companyId) {
        setSelectedCompanyId(companyId);

        const res = await fetch(`/api/clients?companyId=${companyId}`);
        if (!res.ok) throw new Error("Falha ao carregar clientes.");
        const data = await res.json();

        setClients(Array.isArray(data) ? data : []);
      } else {
        setClients([]);
      }
    } catch (error) {
      console.error("Erro ao carregar clientes:", error);
      toast.error("Erro ao carregar lista de clientes.");
      setClients([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const stats = useMemo(() => {
    const total = clients.length;
    const active = clients.filter((c) => c.status === "active").length;
    const inactive = total - active;
    const cnpjCount = clients.filter(
      (c) => (c.document_type || "cnpj").toLowerCase() === "cnpj"
    ).length;
    const withRetentions = clients.filter(hasAnyRetention).length;
    return { total, active, inactive, cnpjCount, withRetentions };
  }, [clients]);

  const filteredClients = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const digits = searchTerm.replace(/\D/g, "");

    return clients.filter((client) => {
      if (statusFilter === "active" && client.status !== "active") return false;
      if (statusFilter === "inactive" && client.status !== "inactive")
        return false;
      if (statusFilter === "with_retentions" && !hasAnyRetention(client))
        return false;

      if (!term) return true;
      const nameMatch = client.name?.toLowerCase().includes(term) ?? false;
      const fantasyMatch =
        client.fantasy_name?.toLowerCase().includes(term) ?? false;
      const emailMatch = client.email?.toLowerCase().includes(term) ?? false;
      const cityMatch = client.city?.toLowerCase().includes(term) ?? false;
      const docMatch =
        digits.length > 0 &&
        (client.document?.replace(/\D/g, "") ?? "").includes(digits);

      return nameMatch || fantasyMatch || docMatch || emailMatch || cityMatch;
    });
  }, [clients, searchTerm, statusFilter]);

  const handleSave = async (clientData: Partial<Client>) => {
    try {
      const dataToSave = { ...clientData, companyId: selectedCompanyId };

      const res = editingClient?.id
        ? await fetch(`/api/clients/${editingClient.id}`, {
            method: "PUT",
            body: JSON.stringify(dataToSave),
            headers: { "Content-Type": "application/json" },
          })
        : await fetch(`/api/clients`, {
            method: "POST",
            body: JSON.stringify(dataToSave),
            headers: { "Content-Type": "application/json" },
          });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || "Erro ao salvar cliente.");
      }

      toast.success(
        `Cliente ${editingClient?.id ? "atualizado" : "criado"} com sucesso!`
      );
      setShowForm(false);
      setEditingClient(null);
      loadClients();
    } catch (error: any) {
      console.error("Erro ao salvar cliente:", error);
      toast.error(error?.message || "Erro ao salvar cliente.");
    }
  };

  const handleEdit = (client: Client) => {
    setSelectedClient(null);
    setEditingClient(client);
    setShowForm(true);
  };

  const handleView = (client: Client) => {
    setSelectedClient(client);
  };

  const handleNew = async () => {
    if (!selectedCompanyId) return;

    try {
      const res = await fetch(
        `/api/clients/maxcod?companyId=${selectedCompanyId}`
      );
      const data = await res.json();

      if (!res.ok)
        throw new Error(data.error || "Erro ao buscar próximo código");

      const newClient: Partial<Client> = {
        code: data.nextCod,
      };

      setEditingClient(newClient as Client);
      setShowForm(true);
    } catch (error) {
      console.error(error);
      toast.error("Erro ao gerar código do Cliente");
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
              description="Selecione uma empresa na barra superior para gerenciar os clientes e tomadores."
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
        title="Clientes & Tomadores"
        description="Gerencie hospitais, clínicas e contratantes, endereços IBGE, contatos e perfil de retenções tributárias."
        actions={
          <Button
            onClick={handleNew}
            disabled={!selectedCompanyId}
            size="sm"
            className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 text-xs shadow-2xs"
          >
            <Plus className="size-4 mr-1.5" />
            Novo Cliente
          </Button>
        }
      />

      {/* Resumo Rápido em Frame */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-border">
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Total de Clientes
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
                Pessoa Jurídica (CNPJ)
              </span>
              <p className="text-2xl font-semibold text-foreground tabular-nums">
                {stats.cnpjCount}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Com Retenções Config.
              </span>
              <p className="text-2xl font-semibold text-foreground tabular-nums">
                {stats.withRetentions}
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
            placeholder="Buscar por nome, fantasia, CNPJ/CPF, cidade ou e-mail..."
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
              variant={
                statusFilter === "with_retentions" ? "default" : "outline"
              }
              onClick={() => setStatusFilter("with_retentions")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Retenções ({stats.withRetentions})
            </Button>
          </Group>
        </ToolbarGroup>
      </Toolbar>

      {/* Lista Linear dentro de Frame */}
      <Frame>
        <FrameHeader>
          <div>
            <FrameTitle>Clientes Cadastrados</FrameTitle>
            <FrameDescription>
              Clique em Detalhes para visualizar retenções e contatos ou Editar para atualizar o cadastro
            </FrameDescription>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            Exibindo{" "}
            <strong className="text-foreground">
              {filteredClients.length}
            </strong>{" "}
            cliente(s)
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
          ) : filteredClients.length === 0 ? (
            <EmptyState
              icon={<Users className="size-5" />}
              title="Nenhum cliente encontrado"
              description="Ajuste os filtros de busca ou cadastre um novo cliente contratante."
              action={
                <Button
                  size="sm"
                  onClick={handleNew}
                  className="h-8 rounded-lg bg-primary text-primary-foreground text-xs"
                >
                  <Plus className="size-3.5 mr-1.5" />
                  Novo Cliente
                </Button>
              }
            />
          ) : (
            <LinearList>
              {filteredClients.map((client) => {
                const docLabel = (client.document_type || "cnpj").toUpperCase();
                return (
                  <LinearRow key={client.id}>
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="size-9 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                        <Users className="size-4" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        {/* Linha 1: Nome + Fantasia + Badges */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="text-sm font-semibold text-foreground truncate"
                            title={client.name}
                          >
                            {client.name}
                          </span>
                          {client.fantasy_name &&
                            client.fantasy_name !== client.name && (
                              <span className="text-xs text-muted-foreground truncate">
                                ({client.fantasy_name})
                              </span>
                            )}
                          <StatusBadge
                            tone={
                              client.status === "active" ? "emerald" : "slate"
                            }
                            dot
                          >
                            {client.status === "active" ? "Ativo" : "Inativo"}
                          </StatusBadge>
                          {client.is_simple_national_optant && (
                            <StatusBadge tone="sky">Simples</StatusBadge>
                          )}
                          {client.iss_retained && (
                            <StatusBadge tone="amber">ISS Retido</StatusBadge>
                          )}
                        </div>

                        {/* Linha 2: Documento, Local, E-mail, Telefone */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                          <span className="font-medium text-foreground/90">
                            {docLabel}:{" "}
                            {formatDocument(
                              client.document,
                              client.document_type
                            )}
                          </span>
                          {client.city && client.state && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3 text-muted-foreground" />
                              {client.city}/{client.state}
                            </span>
                          )}
                          {client.email && (
                            <span
                              className="inline-flex items-center gap-1 truncate max-w-[240px]"
                              title={client.email}
                            >
                              <Mail className="size-3 text-muted-foreground shrink-0" />
                              <span className="truncate">{client.email}</span>
                            </span>
                          )}
                          {client.ddd && client.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="size-3 text-muted-foreground" />
                              ({client.ddd}) {client.phone}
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
                        onClick={() => handleView(client)}
                        className="h-8 px-2.5 rounded-lg text-xs border-border bg-background hover:bg-muted text-foreground"
                      >
                        <Eye className="size-3.5 mr-1.5 text-muted-foreground" />
                        Detalhes
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(client)}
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

        {!isLoading && filteredClients.length > 0 && (
          <FrameFooter>
            <span className="tabular-nums">
              {filteredClients.length} de {clients.length} cliente(s) listados
            </span>
            <span>Carteira de tomadores da empresa selecionada</span>
          </FrameFooter>
        )}
      </Frame>

      {/* Sheet Lateral de Criação / Edição */}
      <Sheet
        open={showForm}
        onOpenChange={(open) => {
          if (!open) {
            setShowForm(false);
            setEditingClient(null);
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
                <Users className="size-3.5" />
              </div>
              {editingClient?.id ? "Editar Cliente" : "Novo Cliente"}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {editingClient?.id
                ? `Atualize os dados fiscais, endereço, retenções e contatos de ${editingClient.name}.`
                : "Cadastre um novo hospital, clínica ou contratante com seu perfil tributário."}
            </SheetDescription>
          </SheetHeader>

          <ClientForm
            client={editingClient}
            onSave={handleSave}
            onCancel={() => {
              setShowForm(false);
              setEditingClient(null);
            }}
          />
        </SheetContent>
      </Sheet>

      {/* Sheet Lateral de Detalhes */}
      <Sheet
        open={!!selectedClient}
        onOpenChange={(open) => {
          if (!open) setSelectedClient(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-xl p-0 flex flex-col bg-background border-l border-border"
        >
          <SheetHeader className="px-6 py-4 border-b border-border bg-muted/40 shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <div className="size-7 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center">
                <Users className="size-3.5" />
              </div>
              Detalhes do Cliente
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Informações fiscais, retenções tributárias, contatos e endereço completo.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {selectedClient && (
              <ClientDetails
                client={selectedClient}
                onEdit={() => handleEdit(selectedClient)}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
