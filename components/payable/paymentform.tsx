"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { LinearList, LinearRow } from "@/components/coss/linear-list";
import {
  AccountsPayable,
  PaymentPayableInstallment,
} from "@/src/types/payment";
import { pixKeyTypes, round2, toBRLDecimal } from "@/lib/utils";

interface PaymentFormProps {
  payable: AccountsPayable;
  remainingAmount: number;
  onSave: (data: Omit<PaymentPayableInstallment, "id">) => Promise<void> | void;
  onCancel: () => void;
}

const inputClass =
  "h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm tabular-nums";
const labelClass = "text-xs font-medium text-foreground";

export function PaymentForm({
  payable,
  remainingAmount,
  onSave,
  onCancel,
}: PaymentFormProps) {
  const safeRemaining = round2(Math.max(0, remainingAmount));
  const [isSaving, setIsSaving] = useState(false);
  const [amount, setAmount] = useState<number>(safeRemaining);
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [error, setError] = useState("");
  const [discount, setDiscount] = useState<number>(0);
  const [observations, setObservations] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (amount <= 0) {
      setError("O valor deve ser maior que zero.");
      return;
    }
    if (amount > round2(safeRemaining + 0.01)) {
      setError(
        `O valor não pode ser maior que o saldo restante de R$ ${toBRLDecimal(safeRemaining.toFixed(2))}.`
      );
      return;
    }
    if (discount < 0) {
      setError("O desconto não pode ser negativo.");
      return;
    }

    const totalWithDiscount = round2(amount + discount);
    if (totalWithDiscount > round2(safeRemaining + 0.01)) {
      setError(
        `Total (valor + desconto) de R$ ${toBRLDecimal(totalWithDiscount.toFixed(2))} excede o saldo de R$ ${toBRLDecimal(safeRemaining.toFixed(2))}.`
      );
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await onSave({
        accounts_payable_id: payable.id!,
        amount_paid: round2(amount),
        payment_date: paymentDate,
        discount: round2(discount),
        observations,
      });
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message ||
          "Ocorreu um erro ao registrar o pagamento. Tente novamente."
      );
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    const newAmount = round2(safeRemaining - discount);
    setAmount(newAmount >= 0 ? newAmount : 0);
  }, [discount, safeRemaining]);

  useEffect(() => {
    const installments = payable.installments || [];
    if (installments.length === 0) {
      setObservations(payable.description || "");
    } else {
      const firstInstallment = installments[0];
      setObservations(firstInstallment?.observations || "");
    }
  }, [payable]);

  const prof = payable.professional;
  const pixLabel =
    (prof?.pix_key_type &&
      pixKeyTypes.find((p) => p.value === prof.pix_key_type)?.label) ||
    prof?.pix_key_type ||
    "Chave";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-xs font-medium">
            {error}
          </div>
        )}

        {/* Resumo do Repasse */}
        <Frame>
          <FrameHeader className="py-2.5">
            <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
              Resumo do Repasse
            </FrameTitle>
          </FrameHeader>
          <FramePanel className="overflow-hidden">
            <div className="grid grid-cols-3 divide-x divide-border">
              <div className="p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  Valor Bruto
                </span>
                <strong className="text-sm font-semibold text-foreground tabular-nums">
                  R$ {toBRLDecimal((payable.gross_amount || 0).toFixed(2))}
                </strong>
              </div>
              <div className="p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  Taxa Adm ({payable.admin_fee_percentage}%)
                </span>
                <strong className="text-sm font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  R$ {toBRLDecimal((payable.admin_fee_amount || 0).toFixed(2))}
                </strong>
              </div>
              <div className="p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  Saldo a Pagar
                </span>
                <strong className="text-sm font-semibold text-primary tabular-nums">
                  R$ {toBRLDecimal(safeRemaining.toFixed(2))}
                </strong>
              </div>
            </div>
          </FramePanel>
        </Frame>

        {/* Dados Bancários / PIX do Profissional (para facilitar transferência) */}
        {prof && (prof.pix_key || prof.bank) && (
          <Frame>
            <FrameHeader className="py-2.5">
              <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                Dados de Repasse do Profissional
              </FrameTitle>
            </FrameHeader>
            <FramePanel className="overflow-hidden">
              <LinearList>
                {prof.pix_key && (
                  <LinearRow interactive={false} className="py-2">
                    <span className="text-xs text-muted-foreground">
                      PIX ({pixLabel})
                    </span>
                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {prof.pix_key}
                    </span>
                  </LinearRow>
                )}
                {prof.bank && (
                  <LinearRow interactive={false} className="py-2">
                    <span className="text-xs text-muted-foreground">
                      Banco / Ag / CC
                    </span>
                    <span className="text-xs font-medium text-foreground tabular-nums">
                      {prof.bank} · Ag {prof.agency || "—"} · CC{" "}
                      {prof.account || "—"}
                    </span>
                  </LinearRow>
                )}
              </LinearList>
            </FramePanel>
          </Frame>
        )}

        {/* Campos do Pagamento */}
        <Frame>
          <FrameHeader className="py-2.5">
            <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
              Dados da Baixa
            </FrameTitle>
          </FrameHeader>
          <FramePanel className="p-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="paymentDate" className={labelClass}>
                Data do Pagamento <span className="text-destructive">*</span>
              </Label>
              <Input
                id="paymentDate"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="amount" className={labelClass}>
                  Valor Pago (R$) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) =>
                    setAmount(round2(Math.max(0, parseFloat(e.target.value) || 0)))
                  }
                  required
                  className={`${inputClass} text-right font-semibold`}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="discount" className={labelClass}>
                  Desconto (R$)
                </Label>
                <Input
                  id="discount"
                  type="number"
                  step="0.01"
                  value={discount}
                  onChange={(e) =>
                    setDiscount(
                      round2(Math.max(0, parseFloat(e.target.value) || 0))
                    )
                  }
                  className={`${inputClass} text-right`}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="observations" className={labelClass}>
                Observações
              </Label>
              <Input
                id="observations"
                type="text"
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Observações do repasse..."
                className="h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm"
              />
            </div>
          </FramePanel>
        </Frame>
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
          {isSaving ? "Registrando..." : "Confirmar Pagamento"}
        </Button>
      </div>
    </form>
  );
}
