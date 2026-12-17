"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  UserCheck,
  MapPin,
  KeyRound,
  Loader2,
  ShieldCheck,
  Edit,
  UserPlus,
  Link2,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  FileText,
  Download,
  ExternalLink,
} from "lucide-react";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import { LinearList, LinearRow } from "@/components/coss/linear-list";
import { Professional } from "@/src/types/professional";
import { Specialty } from "@/lib/generated/prisma";
import {
  addressTypes,
  formatCpf,
  formatPhone,
  pixKeyTypes,
  states,
} from "@/lib/utils";
import { toast } from "sonner";

interface ClerkAccountStatus {
  configured: boolean;
  clerkUserId: string | null;
  email: string | null;
  username: string | null;
  banned: boolean;
  lastSignInAt: string | null;
  createdAt: string | null;
  role: string | null;
  existingByEmail: boolean;
}

interface GeneratedCredentials {
  email: string;
  password: string;
  origin: "created" | "reset";
}

interface ProfessionalDetailsProps {
  professional: Professional;
  specialties: Specialty[];
  onEdit?: () => void;
  onClerkLinked?: (professionalId: string, clerkUserId: string) => void;
}

export default function ProfessionalDetails({
  professional,
  specialties,
  onEdit,
  onClerkLinked,
}: ProfessionalDetailsProps) {
  const [clerkStatus, setClerkStatus] = useState<ClerkAccountStatus | null>(
    null
  );
  const [isLoadingClerk, setIsLoadingClerk] = useState(true);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [generatedCreds, setGeneratedCreds] =
    useState<GeneratedCredentials | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const loadClerkStatus = useCallback(async () => {
    setIsLoadingClerk(true);
    try {
      const res = await fetch(
        `/api/professionals/${professional.id}/clerk-account`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Erro ao verificar status no Clerk");
      }
      const data: ClerkAccountStatus = await res.json();
      setClerkStatus(data);
    } catch (error: any) {
      console.error("Erro ao consultar Clerk:", error);
      setClerkStatus({
        configured: Boolean(professional.clerkUserId),
        clerkUserId: professional.clerkUserId || null,
        email: professional.email || null,
        username: null,
        banned: false,
        lastSignInAt: null,
        createdAt: null,
        role: null,
        existingByEmail: false,
      });
    } finally {
      setIsLoadingClerk(false);
    }
  }, [professional.id, professional.clerkUserId, professional.email]);

  useEffect(() => {
    setGeneratedCreds(null);
    setCopiedCreds(false);
    loadClerkStatus();
  }, [loadClerkStatus]);

  const getSpecialtyName = (id?: string | null) => {
    if (!id) return "Não informada";
    return specialties.find((s) => s.id === id)?.name || "Não informada";
  };

  const getFullAddress = () => {
    const typeLabel =
      addressTypes.find((a) => a.value === professional.address_type)?.label ||
      "";
    const stateLabel =
      states.find((s) => s.value === professional.state)?.label ||
      professional.state ||
      "";

    const parts = [
      typeLabel,
      professional.street,
      professional.number,
      professional.complement,
      professional.neighborhood,
      professional.cep,
      professional.city,
      stateLabel,
    ]
      .filter(Boolean)
      .join(", ");
    return parts || "Endereço não informado";
  };

  const handleCreateOrLinkClerkAccount = async () => {
    if (!professional.email) {
      toast.error(
        "Cadastre um e-mail no profissional antes de criar a conta no Clerk."
      );
      return;
    }

    setIsCreatingAccount(true);
    try {
      const res = await fetch(
        `/api/professionals/${professional.id}/clerk-account`,
        {
          method: "POST",
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao configurar conta no Clerk");
      }

      if (data.clerkUserId) {
        onClerkLinked?.(professional.id, data.clerkUserId);
      }

      if (data.temporaryPassword) {
        setGeneratedCreds({
          email: data.email || professional.email,
          password: data.temporaryPassword,
          origin: "created",
        });
      }

      toast.success(data.message || "Conta configurada no Clerk com sucesso!");
      await loadClerkStatus();
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Falha ao criar conta no Clerk.");
    } finally {
      setIsCreatingAccount(false);
    }
  };

  const handleResetPassword = async () => {
    setIsResettingPassword(true);
    try {
      const res = await fetch(
        `/api/professionals/${professional.id}/clerk-account`,
        {
          method: "PATCH",
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao redefinir senha no Clerk");
      }

      if (data.temporaryPassword) {
        setGeneratedCreds({
          email: data.email || clerkStatus?.email || professional.email || "",
          password: data.temporaryPassword,
          origin: "reset",
        });
      }

      toast.success("Nova senha temporária gerada com sucesso!");
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Falha ao redefinir senha no Clerk.");
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!generatedCreds) return;
    const text = `Acesso ao Portal VisionMED\nE-mail: ${generatedCreds.email}\nSenha temporária: ${generatedCreds.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      toast.success("Credenciais copiadas para a área de transferência.");
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
  };

  const certValidTo = professional.certificate_valid_to
    ? new Date(professional.certificate_valid_to)
    : null;
  const certDiffDays = certValidTo
    ? Math.ceil((certValidTo.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const pixTypeLabel =
    (professional.pix_key_type &&
      pixKeyTypes.find((p) => p.value === professional.pix_key_type)?.label) ||
    professional.pix_key_type ||
    "Chave";

  const isConfigured = Boolean(clerkStatus?.configured);

  return (
    <div className="space-y-5">
      {/* Cabeçalho do Profissional */}
      <Frame>
        <FramePanel className="p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="size-10 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0">
              <UserCheck className="size-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground truncate">
                  {professional.name}
                </h3>
                <StatusBadge
                  tone={professional.status === "active" ? "emerald" : "slate"}
                  dot
                >
                  {professional.status === "active" ? "Ativo" : "Inativo"}
                </StatusBadge>
              </div>
              <p className="text-xs font-medium text-primary truncate">
                {getSpecialtyName(professional.specialtyId)}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                Código:{" "}
                <strong className="text-foreground">#{professional.code}</strong>{" "}
                · CRM/Reg:{" "}
                <strong className="text-foreground">
                  {professional.registration_number || "N/A"}
                </strong>
              </p>
            </div>
          </div>

          {onEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onEdit}
              className="h-8 px-2.5 rounded-lg text-xs shrink-0"
            >
              <Edit className="size-3.5 mr-1.5 text-primary" />
              Editar
            </Button>
          )}
        </FramePanel>
      </Frame>

      {/* Integração & Acesso ao Portal (Clerk) */}
      <Frame>
        <FrameHeader className="py-2.5 !flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <KeyRound className="size-3.5 text-primary shrink-0" />
            <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground truncate">
              Acesso ao Portal (Clerk)
            </FrameTitle>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isLoadingClerk ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Loader2 className="size-3 animate-spin" />
                Verificando...
              </span>
            ) : isConfigured ? (
              clerkStatus?.banned ? (
                <StatusBadge tone="rose" dot>
                  Bloqueado
                </StatusBadge>
              ) : (
                <StatusBadge tone="emerald" dot>
                  Configurado
                </StatusBadge>
              )
            ) : clerkStatus?.existingByEmail ? (
              <StatusBadge tone="amber" dot>
                Conta encontrada
              </StatusBadge>
            ) : (
              <StatusBadge tone="slate" dot>
                Não configurado
              </StatusBadge>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={loadClerkStatus}
              disabled={isLoadingClerk}
              className="size-6 rounded-md text-muted-foreground hover:text-foreground"
              title="Atualizar status no Clerk"
              aria-label="Atualizar status no Clerk"
            >
              <RefreshCw
                className={`size-3 ${isLoadingClerk ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        </FrameHeader>

        <FramePanel className="overflow-hidden">
          {isConfigured && clerkStatus ? (
            <>
              <LinearList>
                <LinearRow interactive={false} className="!flex-row py-2.5">
                  <span className="text-xs text-muted-foreground">
                    E-mail de acesso
                  </span>
                  <span
                    className="text-xs font-medium text-foreground truncate max-w-[240px]"
                    title={clerkStatus.email || undefined}
                  >
                    {clerkStatus.email || professional.email || "N/A"}
                  </span>
                </LinearRow>
                {clerkStatus.username && (
                  <LinearRow interactive={false} className="!flex-row py-2.5">
                    <span className="text-xs text-muted-foreground">
                      Usuário
                    </span>
                    <span className="text-xs font-medium text-foreground tabular-nums">
                      {clerkStatus.username}
                    </span>
                  </LinearRow>
                )}
                <LinearRow interactive={false} className="!flex-row py-2.5">
                  <span className="text-xs text-muted-foreground">
                    Último acesso
                  </span>
                  <span className="text-xs font-medium text-foreground tabular-nums">
                    {clerkStatus.lastSignInAt
                      ? new Date(clerkStatus.lastSignInAt).toLocaleString(
                          "pt-BR",
                          {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )
                      : "Nunca acessou"}
                  </span>
                </LinearRow>
              </LinearList>

              <div className="p-3.5 border-t border-border/70 bg-muted/20 space-y-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetPassword}
                  disabled={isResettingPassword}
                  className="w-full h-9 rounded-lg text-xs font-medium bg-background hover:bg-muted"
                >
                  {isResettingPassword ? (
                    <>
                      <Loader2 className="size-3.5 mr-2 animate-spin text-primary" />
                      Gerando nova senha...
                    </>
                  ) : (
                    <>
                      <KeyRound className="size-3.5 mr-2 text-primary" />
                      Redefinir Senha de Acesso
                    </>
                  )}
                </Button>
              </div>
            </>
          ) : (
            <div className="p-4 space-y-3">
              {!professional.email ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <div className="space-y-2 flex-1">
                    <p className="leading-relaxed">
                      Este profissional ainda não possui e-mail cadastrado.
                      Informe um e-mail no cadastro para habilitar a criação da
                      conta no Clerk.
                    </p>
                    {onEdit && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onEdit}
                        className="h-7 px-2.5 text-xs rounded-md bg-background"
                      >
                        <Edit className="size-3 mr-1.5" />
                        Cadastrar E-mail
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {clerkStatus?.existingByEmail ? (
                      <>
                        Já existe uma conta no Clerk para{" "}
                        <strong className="text-foreground">
                          {professional.email}
                        </strong>
                        . Clique abaixo para vincular ao perfil deste
                        profissional.
                      </>
                    ) : (
                      <>
                        Nenhuma conta vinculada ao portal. Crie o acesso do
                        profissional usando o e-mail{" "}
                        <strong className="text-foreground">
                          {professional.email}
                        </strong>
                        .
                      </>
                    )}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleCreateOrLinkClerkAccount}
                    disabled={isCreatingAccount || isLoadingClerk}
                    className="w-full h-9 rounded-lg text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground"
                  >
                    {isCreatingAccount ? (
                      <>
                        <Loader2 className="size-3.5 mr-2 animate-spin" />
                        {clerkStatus?.existingByEmail
                          ? "Vinculando conta..."
                          : "Criando conta no Clerk..."}
                      </>
                    ) : clerkStatus?.existingByEmail ? (
                      <>
                        <Link2 className="size-3.5 mr-2" />
                        Vincular Conta Existente no Clerk
                      </>
                    ) : (
                      <>
                        <UserPlus className="size-3.5 mr-2" />
                        Criar Conta no Clerk a partir do E-mail
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          )}

          {/* Credenciais Temporárias Geradas */}
          {generatedCreds && (
            <div className="p-3.5 border-t border-emerald-500/30 bg-emerald-500/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  {generatedCreds.origin === "created"
                    ? "Conta criada — credenciais de acesso"
                    : "Senha redefinida — nova senha temporária"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyCredentials}
                  className="h-7 px-2.5 rounded-md text-[11px] bg-background border-emerald-500/30"
                >
                  {copiedCreds ? (
                    <>
                      <Check className="size-3 mr-1 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="size-3 mr-1" />
                      Copiar
                    </>
                  )}
                </Button>
              </div>
              <div className="rounded-lg bg-background/85 border border-emerald-500/20 p-2.5 space-y-1 text-xs tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">E-mail:</span>
                  <span className="font-medium text-foreground truncate">
                    {generatedCreds.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Senha:</span>
                  <span className="font-semibold text-foreground select-all">
                    {generatedCreds.password}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                Envie esta senha ao profissional. Por segurança, ela não ficará
                salva para consulta posterior.
              </p>
            </div>
          )}
        </FramePanel>
      </Frame>

      {/* Dados Pessoais */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Dados Pessoais
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          <LinearList>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">CPF</span>
              <span className="text-xs font-medium text-foreground tabular-nums">
                {formatCpf(professional.cpf) || "N/A"}
              </span>
            </LinearRow>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">E-mail</span>
              <span
                className="text-xs font-medium text-foreground truncate max-w-[260px]"
                title={professional.email || undefined}
              >
                {professional.email || "N/A"}
              </span>
            </LinearRow>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">Telefone</span>
              <span className="text-xs font-medium text-foreground tabular-nums">
                {formatPhone(professional.phone || "") || "N/A"}
              </span>
            </LinearRow>
            {professional.birthday && (
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  Data de Nascimento
                </span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {new Date(professional.birthday).toLocaleDateString("pt-BR", {
                    timeZone: "UTC",
                  })}
                </span>
              </LinearRow>
            )}
          </LinearList>
        </FramePanel>
      </Frame>

      {/* Dados Financeiros & PIX */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Dados Financeiros & Repasse
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          <LinearList>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">
                Taxa Administrativa
              </span>
              <span className="text-xs font-semibold text-primary tabular-nums">
                {professional.admin_fee_percentage}%
              </span>
            </LinearRow>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">Banco</span>
              <span className="text-xs font-medium text-foreground">
                {professional.bank || "N/A"}
              </span>
            </LinearRow>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">
                Agência / Conta
              </span>
              <span className="text-xs font-medium text-foreground tabular-nums">
                Ag: {professional.agency || "N/A"} · CC:{" "}
                {professional.account || "N/A"}
              </span>
            </LinearRow>
            {professional.pix_key && (
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  PIX ({pixTypeLabel})
                </span>
                <span
                  className="text-xs font-medium text-foreground tabular-nums truncate max-w-[240px]"
                  title={professional.pix_key}
                >
                  {professional.pix_key}
                </span>
              </LinearRow>
            )}
          </LinearList>
        </FramePanel>
      </Frame>

      {/* Endereço */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Endereço
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="p-4">
          <div className="flex items-start gap-2.5 text-xs text-foreground">
            <MapPin className="size-3.5 text-primary mt-0.5 shrink-0" />
            <p className="leading-relaxed">{getFullAddress()}</p>
          </div>
        </FramePanel>
      </Frame>

      {/* Certificado Digital ICP-Brasil */}
      <Frame>
        <FrameHeader className="py-2.5">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-primary" />
            <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
              Certificado Digital (ICP-Brasil)
            </FrameTitle>
          </div>
          {certValidTo && certDiffDays !== null ? (
            <div className="flex items-center gap-1.5">
              <StatusBadge tone="slate">
                Tipo {professional.certificate_type || "A1"}
              </StatusBadge>
              {certDiffDays < 0 ? (
                <StatusBadge tone="rose">Expirado</StatusBadge>
              ) : certDiffDays <= 30 ? (
                <StatusBadge tone="amber" className="tabular-nums">
                  Expira em {certDiffDays}d
                </StatusBadge>
              ) : (
                <StatusBadge tone="emerald">Válido</StatusBadge>
              )}
            </div>
          ) : (
            <StatusBadge tone="slate">Não cadastrado</StatusBadge>
          )}
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          {certValidTo ? (
            <LinearList>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">Titular</span>
                <span
                  className="text-xs font-medium text-foreground truncate max-w-[260px]"
                  title={professional.certificate_subject || undefined}
                >
                  {professional.certificate_subject || "N/A"}
                </span>
              </LinearRow>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  CPF Certificado
                </span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {formatCpf(professional.certificate_cpf || "") || "N/A"}
                </span>
              </LinearRow>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  Emissor (AC)
                </span>
                <span
                  className="text-xs font-medium text-foreground truncate max-w-[260px]"
                  title={professional.certificate_issuer || undefined}
                >
                  {professional.certificate_issuer || "N/A"}
                </span>
              </LinearRow>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">Nº Série</span>
                <span
                  className="text-xs font-medium text-foreground tabular-nums truncate max-w-[240px]"
                  title={professional.certificate_serial_number || undefined}
                >
                  {professional.certificate_serial_number || "N/A"}
                </span>
              </LinearRow>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">Validade</span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {professional.certificate_valid_from
                    ? new Date(
                        professional.certificate_valid_from
                      ).toLocaleDateString("pt-BR")
                    : "N/A"}{" "}
                  até {certValidTo.toLocaleDateString("pt-BR")}
                  {certDiffDays !== null && certDiffDays >= 0 && (
                    <span className="text-muted-foreground ml-1.5">
                      ({certDiffDays}d restantes)
                    </span>
                  )}
                </span>
              </LinearRow>
            </LinearList>
          ) : (
            <p className="p-4 text-xs text-muted-foreground">
              Nenhum certificado digital A1 ou A3 vinculado a este profissional.
            </p>
          )}
        </FramePanel>
      </Frame>

      {/* Documentação enviada no Onboarding */}
      <Frame>
        <FrameHeader className="py-2.5 flex-row items-center justify-between gap-2">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <FileText className="size-3.5 text-primary" />
            Documentação (PDF)
          </FrameTitle>
          <StatusBadge
            tone={
              professional.doc_residence_key &&
              professional.doc_cnh_key &&
              professional.doc_council_key
                ? "emerald"
                : "amber"
            }
          >
            {[
              professional.doc_residence_key,
              professional.doc_cnh_key,
              professional.doc_council_key,
            ].filter(Boolean).length}{" "}
            / 3 enviados
          </StatusBadge>
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          <LinearList>
            {(
              [
                {
                  type: "residence",
                  label: "Comprovante de Residência",
                  key: professional.doc_residence_key,
                },
                {
                  type: "cnh",
                  label: "CNH (Habilitação)",
                  key: professional.doc_cnh_key,
                },
                {
                  type: "council",
                  label: "Carteira do Conselho",
                  key: professional.doc_council_key,
                },
              ] as const
            ).map((doc) => (
              <LinearRow
                key={doc.type}
                interactive={false}
                className="py-2.5 flex-row items-center justify-between gap-3"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="text-xs font-medium text-foreground truncate">
                    {doc.label}
                  </span>
                  {!doc.key && (
                    <StatusBadge tone="slate">Pendente</StatusBadge>
                  )}
                </div>
                {doc.key ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      asChild
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 rounded-lg text-[11px]"
                    >
                      <a
                        href={`/api/professionals/${professional.id}/documents/${doc.type}?mode=view`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="size-3 mr-1 text-primary" />
                        Ver
                      </a>
                    </Button>
                    <Button
                      asChild
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 rounded-lg text-[11px]"
                    >
                      <a
                        href={`/api/professionals/${professional.id}/documents/${doc.type}?mode=download`}
                      >
                        <Download className="size-3 mr-1 text-primary" />
                        Baixar
                      </a>
                    </Button>
                  </div>
                ) : (
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    —
                  </span>
                )}
              </LinearRow>
            ))}
          </LinearList>
        </FramePanel>
      </Frame>
    </div>
  );
}
