"use client";

import React, { useState, useEffect, useCallback } from "react";
import TaxProjection from "@/components/taxes/taxprojection";
import { Frame, FramePanel } from "@/components/coss/frame";
import { EmptyState } from "@/components/coss/linear-list";
import { Building2, Loader2 } from "lucide-react";

export default function TaxesPage() {
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null
  );
  const [companyName, setCompanyName] = useState<string>("");
  const [invoices, setInvoices] = useState<any[]>([]);
  const [installments, setInstallments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const companyId = localStorage.getItem("selectedCompanyId");
      setSelectedCompanyId(companyId);

      if (!companyId) {
        setIsLoading(false);
        return;
      }

      const [companyRes, taxRes] = await Promise.all([
        fetch(`/api/companies/${companyId}`),
        fetch(`/api/taxes?companyId=${companyId}`),
      ]);

      if (companyRes.ok) {
        const compData = await companyRes.json();
        setCompanyName(
          compData.name || compData.fantasy_name || "Empresa Ativa"
        );
      }

      if (taxRes.ok) {
        const taxData = await taxRes.json();
        setInstallments(taxData.installments || []);
        setInvoices(taxData.invoices || []);
      }
    } catch (error) {
      console.error("Erro ao carregar dados fiscais:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!selectedCompanyId && !isLoading) {
    return (
      <div className="py-10">
        <Frame>
          <FramePanel>
            <EmptyState
              icon={<Building2 className="size-5" />}
              title="Nenhuma empresa selecionada"
              description="Selecione uma empresa na barra superior para visualizar a projeção de impostos."
            />
          </FramePanel>
        </Frame>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="py-10">
        <Frame>
          <FramePanel className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="size-6 text-primary animate-spin" />
            <p className="text-xs font-medium">
              Carregando projeção e apuração tributária...
            </p>
          </FramePanel>
        </Frame>
      </div>
    );
  }

  return (
    <div className="pb-10">
      <TaxProjection
        invoices={invoices}
        installments={installments}
        companyName={companyName}
      />
    </div>
  );
}
