"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Plus, Search, Edit, Trash2, Stethoscope, FileText } from "lucide-react";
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
import {
  EmptyState,
  LinearList,
  LinearRow,
} from "@/components/coss/linear-list";
import { Specialty } from "@/lib/generated/prisma";
import { toast } from "sonner";

type DescriptionFilter = "all" | "with" | "without";

export default function Specialties() {
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [descriptionFilter, setDescriptionFilter] =
    useState<DescriptionFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingSpecialty, setEditingSpecialty] = useState<Specialty | null>(
    null
  );
  const [deletingSpecialty, setDeletingSpecialty] = useState<Specialty | null>(
    null
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
  });

  const loadSpecialties = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/specialties");
      if (!res.ok) throw new Error("Falha ao carregar especialidades.");
      const data = await res.json();
      setSpecialties(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Erro ao carregar especialidades:", error);
      toast.error("Erro ao carregar especialidades.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSpecialties();
  }, [loadSpecialties]);

  const stats = useMemo(() => {
    const total = specialties.length;
    const withDesc = specialties.filter((s) =>
      Boolean(s.description && s.description.trim())
    ).length;
    const withoutDesc = total - withDesc;
    return { total, withDesc, withoutDesc };
  }, [specialties]);

  const filteredSpecialties = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return specialties.filter((s) => {
      const hasDesc = Boolean(s.description && s.description.trim());
      if (descriptionFilter === "with" && !hasDesc) return false;
      if (descriptionFilter === "without" && hasDesc) return false;
      if (!term) return true;
      return (
        s.name.toLowerCase().includes(term) ||
        Boolean(s.description?.toLowerCase().includes(term))
      );
    });
  }, [specialties, searchTerm, descriptionFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (!formData.name.trim()) {
      toast.error("O nome da especialidade é obrigatório.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
      };

      const res = editingSpecialty
        ? await fetch(`/api/specialties/${editingSpecialty.id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
            headers: { "Content-Type": "application/json" },
          })
        : await fetch("/api/specialties", {
            method: "POST",
            body: JSON.stringify(payload),
            headers: { "Content-Type": "application/json" },
          });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || "Erro ao salvar especialidade.");
      }

      toast.success(
        `Especialidade ${editingSpecialty ? "atualizada" : "criada"} com sucesso!`
      );
      setShowForm(false);
      setEditingSpecialty(null);
      setFormData({ name: "", description: "" });
      loadSpecialties();
    } catch (error: any) {
      console.error("Erro ao salvar especialidade:", error);
      toast.error(error?.message || "Erro ao salvar especialidade.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingSpecialty || isDeleting) return;

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/specialties/${deletingSpecialty.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.error || "Erro ao excluir especialidade");
      }

      toast.success("Especialidade excluída com sucesso!");
      setDeletingSpecialty(null);
      loadSpecialties();
    } catch (error: any) {
      console.error("Erro ao excluir especialidade:", error);
      toast.error(error.message || "Erro ao excluir especialidade.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEdit = (specialty: Specialty) => {
    setEditingSpecialty(specialty);
    setFormData({
      name: specialty.name,
      description: specialty.description || "",
    });
    setShowForm(true);
  };

  const handleNew = () => {
    setEditingSpecialty(null);
    setFormData({ name: "", description: "" });
    setShowForm(true);
  };

  const handleCloseSheet = () => {
    setShowForm(false);
    setEditingSpecialty(null);
    setFormData({ name: "", description: "" });
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Cadastros & Operacional"
        title="Especialidades Médicas"
        description="Gerencie a qualificação técnica e as especialidades vinculadas aos profissionais cadastrados."
        actions={
          <Button
            onClick={handleNew}
            size="sm"
            className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 text-xs shadow-2xs"
          >
            <Plus className="size-4 mr-1.5" />
            Nova Especialidade
          </Button>
        }
      />

      {/* Resumo Rápido em Frame */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Total de Especialidades
              </span>
              <p className="text-2xl font-semibold text-foreground tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Com Descrição
              </span>
              <p className="text-2xl font-semibold text-primary tabular-nums">
                {stats.withDesc}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Sem Descrição
              </span>
              <p className="text-2xl font-semibold text-muted-foreground tabular-nums">
                {stats.withoutDesc}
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
            placeholder="Buscar especialidade por nome ou descrição..."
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
              variant={descriptionFilter === "all" ? "default" : "outline"}
              onClick={() => setDescriptionFilter("all")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Todas ({stats.total})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={descriptionFilter === "with" ? "default" : "outline"}
              onClick={() => setDescriptionFilter("with")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Com descrição ({stats.withDesc})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={descriptionFilter === "without" ? "default" : "outline"}
              onClick={() => setDescriptionFilter("without")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Sem descrição ({stats.withoutDesc})
            </Button>
          </Group>
        </ToolbarGroup>
      </Toolbar>

      {/* Lista Linear dentro de Frame */}
      <Frame>
        <FrameHeader>
          <div>
            <FrameTitle>Especialidades Cadastradas</FrameTitle>
            <FrameDescription>
              Lista alfabética de especialidades disponíveis para vinculação no cadastro de profissionais
            </FrameDescription>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            Exibindo{" "}
            <strong className="text-foreground">
              {filteredSpecialties.length}
            </strong>{" "}
            especialidade(s)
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
                      <div className="h-4 w-1/3 bg-muted rounded" />
                      <div className="h-3 w-2/3 bg-muted rounded" />
                    </div>
                  </div>
                  <div className="h-8 w-24 bg-muted rounded-lg" />
                </div>
              ))}
            </div>
          ) : filteredSpecialties.length === 0 ? (
            <EmptyState
              icon={<Stethoscope className="size-5" />}
              title="Nenhuma especialidade encontrada"
              description="Tente ajustar o termo de busca ou cadastre uma nova especialidade."
              action={
                <Button
                  size="sm"
                  onClick={handleNew}
                  className="h-8 rounded-lg bg-primary text-primary-foreground text-xs"
                >
                  <Plus className="size-3.5 mr-1.5" />
                  Nova Especialidade
                </Button>
              }
            />
          ) : (
            <LinearList>
              {filteredSpecialties.map((specialty) => (
                <LinearRow key={specialty.id}>
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="size-9 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                      <Stethoscope className="size-4" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="text-sm font-semibold text-foreground truncate"
                          title={specialty.name}
                        >
                          {specialty.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <FileText className="size-3 shrink-0 text-muted-foreground/70" />
                        <span className="truncate">
                          {specialty.description?.trim() ||
                            "Sem descrição cadastrada."}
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
                      onClick={() => handleEdit(specialty)}
                      className="h-8 px-2.5 rounded-lg text-xs border-border bg-background hover:bg-muted text-foreground"
                    >
                      <Edit className="size-3.5 mr-1.5 text-primary" />
                      Editar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeletingSpecialty(specialty)}
                      className="h-8 w-8 p-0 rounded-lg border-border bg-background hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 text-muted-foreground"
                      title="Excluir especialidade"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </LinearRow>
              ))}
            </LinearList>
          )}
        </FramePanel>

        {!isLoading && filteredSpecialties.length > 0 && (
          <FrameFooter>
            <span className="tabular-nums">
              {filteredSpecialties.length} de {specialties.length}{" "}
              especialidade(s) listadas
            </span>
            <span>Ordenadas alfabeticamente</span>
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
          className="w-full sm:max-w-lg p-0 flex flex-col bg-background border-l border-border"
        >
          <SheetHeader className="px-6 py-4 border-b border-border bg-muted/40 shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <div className="size-7 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center">
                <Stethoscope className="size-3.5" />
              </div>
              {editingSpecialty
                ? "Editar Especialidade"
                : "Nova Especialidade"}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {editingSpecialty
                ? `Atualize o nome ou a descrição da especialidade ${editingSpecialty.name}.`
                : "Cadastre uma nova especialidade médica para vincular aos profissionais."}
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleSave}
            className="flex flex-col flex-1 min-h-0"
          >
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <Frame>
                <FrameHeader className="py-2.5">
                  <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                    Dados da Especialidade
                  </FrameTitle>
                </FrameHeader>
                <FramePanel className="p-4 space-y-4">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="specialty-name"
                      className="text-xs font-medium text-foreground"
                    >
                      Nome <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="specialty-name"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      placeholder="Ex: Cardiologia, Oftalmologia, Anestesiologia..."
                      required
                      autoFocus
                      className="h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="specialty-description"
                      className="text-xs font-medium text-foreground"
                    >
                      Descrição
                    </Label>
                    <Textarea
                      id="specialty-description"
                      value={formData.description}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          description: e.target.value,
                        })
                      }
                      placeholder="Descrição opcional sobre a área de atuação ou observações internas..."
                      className="bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm min-h-[110px] resize-y"
                    />
                  </div>
                </FramePanel>
              </Frame>
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted/40 flex items-center justify-end gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCloseSheet}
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
                  : editingSpecialty
                  ? "Salvar Alterações"
                  : "Criar Especialidade"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Confirmação de Exclusão */}
      <AlertDialog
        open={!!deletingSpecialty}
        onOpenChange={(open) => {
          if (!open) setDeletingSpecialty(null);
        }}
      >
        <AlertDialogContent className="bg-card border-border text-foreground rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold text-foreground">
              Excluir Especialidade
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Tem certeza que deseja excluir a especialidade{" "}
              <strong className="text-foreground">
                {deletingSpecialty?.name}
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
