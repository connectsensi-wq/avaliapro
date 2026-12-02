"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import InvoiceForm from "@/components/invoices/invoiceform";
import { Button } from "@/components/ui/button";
import {
  Frame,
  FramePanel,
} from "@/components/coss/frame";
import { PageHeader } from "@/components/coss/page-header";
import { EmptyState } from "@/components/coss/linear-list";
import { Client } from "@/src/types/client";
import { Service } from "@/src/types/entities";
import { Invoice } from "@/src/types/invoice";
import { Professional } from "@/src/types/professional";
import { ArrowLeft, Building2, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface InvoiceEditorPageProps {
  invoiceId?: string;
}

export default function InvoiceEditorPage({
  invoiceId,
}: InvoiceEditorPageProps) {
  const router = useRouter();
  const isEditMode = Boolean(invoiceId);

  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null
  );
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  const [busyOverlay, setBusyOverlay] = useState<{
    active: boolean;
    title: string;
    subtitle?: string;
  }>({ active: false, title: "" });

  useEffect(() => {
    if (!busyOverlay.active) return;
    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", blockEscape, { capture: true });
    return () => {
      window.removeEventListener("keydown", blockEscape, { capture: true });
    };
  }, [busyOverlay.active]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setNotFoundError(false);
    try {
      const companyId = localStorage.getItem("selectedCompanyId");
      setSelectedCompanyId(companyId);

      if (!companyId) {
        setIsLoading(false);
        return;
      }

      const requests: Promise<any>[] = [
        fetch(`/api/invoice/clients?companyId=${companyId}`).then((r) =>
          r.json()
        ),
        fetch(`/api/invoice/professionals?companyId=${companyId}`).then((r) =>
          r.json()
        ),
        fetch(`/api/services`).then((r) => r.json()),
      ];

      if (invoiceId) {
        requests.push(
          fetch(`/api/invoice/${invoiceId}`).then(async (r) => {
            if (!r.ok) return null;
            return r.json();
          })
        );
      }

      const [clientsData, professionalsData, servicesData, invoiceData] =
        await Promise.all(requests);

      setClients(Array.isArray(clientsData) ? clientsData : []);
      setProfessionals(
        Array.isArray(professionalsData) ? professionalsData : []
      );
      setServices(Array.isArray(servicesData) ? servicesData : []);

      if (invoiceId) {
        if (!invoiceData) {
          setNotFoundError(true);
          setInvoice(null);
        } else {
          setInvoice(invoiceData as Invoice);
        }
      }
    } catch (error) {
      console.error("Erro ao carregar dados da NFS-e:", error);
      toast.error("Erro ao carregar dados do formulário de NFS-e.");
    } finally {
      setIsLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (invoiceData: Partial<Invoice>) => {
    try {
      const dataToSave = {
        ...invoiceData,
        companyId: selectedCompanyId,
      };

      const res = invoiceId
        ? await fetch(`/api/invoice/${invoiceId}`, {
            method: "PUT",
            body: JSON.stringify(dataToSave),
            headers: { "Content-Type": "application/json" },
          })
        : await fetch(`/api/invoice`, {
            method: "POST",
            body: JSON.stringify(dataToSave),
            headers: { "Content-Type": "application/json" },
          });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || "Erro ao salvar nota fiscal");
      }

      const fiscalResult = payload?.fiscal_result;
      if (fiscalResult) {
        if (fiscalResult.fiscalStatus === "authorized") {
          toast.success(
            `NFS-e #${fiscalResult.nfseNumber} autorizada pela Prefeitura! Contas a Receber e Pagar geradas.`
          );
        } else if (fiscalResult.fiscalStatus === "rejected") {
          toast.error(
            `Nota salva como REJEITADA (sem gerar AR/AP): ${
              fiscalResult.rejectionMessage ||
              "Verifique os dados e clique em Reenviar."
            }`,
            { duration: 9000 }
          );
        } else if (fiscalResult.fiscalStatus === "draft") {
          toast.success("Rascunho salvo com sucesso (sem gerar AR/AP).");
        }
      } else {
        toast.success(
          `Nota Fiscal de Serviço ${isEditMode ? "atualizada" : "salva"} com sucesso!`
        );
      }

      router.push("/invoices");
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Erro ao salvar nota fiscal.");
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
              description="Selecione uma empresa na barra superior para emitir ou editar uma NFS-e."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push("/invoices")}
                  className="h-8 rounded-lg text-xs"
                >
                  <ArrowLeft className="size-3.5 mr-1.5" />
                  Voltar para Notas Fiscais
                </Button>
              }
            />
          </FramePanel>
        </Frame>
      </div>
    );
  }

  if (notFoundError && !isLoading) {
    return (
      <div className="py-10">
        <Frame>
          <FramePanel>
            <EmptyState
              icon={<FileText className="size-5" />}
              title="Nota fiscal não encontrada"
              description="A NFS-e solicitada não existe ou foi removida."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push("/invoices")}
                  className="h-8 rounded-lg text-xs"
                >
                  <ArrowLeft className="size-3.5 mr-1.5" />
                  Voltar para Notas Fiscais
                </Button>
              }
            />
          </FramePanel>
        </Frame>
      </div>
    );
  }

  const isAuthorizedEdit = invoice?.fiscal_status === "authorized";

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Notas Fiscais de Serviço"
        title={
          isEditMode
            ? isAuthorizedEdit
              ? `Edição Gerencial — NFS-e #${invoice?.invoice_number || ""}`
              : `Editar NFS-e #${invoice?.invoice_number || ""}`
            : "Nova Nota Fiscal de Serviço (NFS-e)"
        }
        description={
          isAuthorizedEdit
            ? "Nota já autorizada na Prefeitura: ajuste apenas os itens de serviço e o rateio por profissional na aba Descrição."
            : "Preencha os dados da nota com calma em página dedicada — sem risco de perder o preenchimento ao pressionar Esc."
        }
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push("/invoices")}
            disabled={busyOverlay.active}
            className="h-9 rounded-lg text-xs font-medium"
          >
            <ArrowLeft className="size-4 mr-1.5" />
            Voltar para Notas Fiscais
          </Button>
        }
      />

      <Frame>
        <FramePanel className="p-4 sm:p-6">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-primary" />
              <span className="text-xs font-medium">
                Carregando dados do formulário de NFS-e...
              </span>
            </div>
          ) : (
            <InvoiceForm
              invoice={invoice}
              clients={clients}
              professionals={professionals}
              services={services}
              onSave={handleSave}
              onCancel={() => router.push("/invoices")}
              onBusyChange={setBusyOverlay}
            />
          )}
        </FramePanel>
      </Frame>

      {/* Portal Blocking Overlay durante transmissão à Prefeitura */}
      {busyOverlay.active &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            role="alertdialog"
            aria-modal="true"
          >
            <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl text-center space-y-3">
              <div className="mx-auto size-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Loader2 className="size-6 text-primary animate-spin" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                {busyOverlay.title || "Transmitindo NFS-e à Prefeitura..."}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {busyOverlay.subtitle ||
                  "Aguarde a conclusão da operação. Não feche ou recarregue esta página."}
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
