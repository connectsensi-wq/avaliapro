"use client";

import React, { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { AccountsReceivable, PaymentInstallment } from "@/src/types/payment";
import { round2, toBRLDecimal } from "@/lib/utils";
import { getReceivableSummary } from "@/lib/receivable-utils";
import { AlertTriangle, RotateCcw, Ban } from "lucide-react";

interface PaymentFormProps {
  receivable: AccountsReceivable;
  remainingAmount: number;
  onSave: (data: Omit<PaymentInstallment, "id">) => Promise<void> | void;
  onCancel: () => void;
}

const inputClass =
  "h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm tabular-nums";
const taxInputClass =
  "h-8 bg-background border-border text-foreground rounded-lg text-xs tabular-nums text-right";
const labelClass = "text-xs font-medium text-foreground";

export default function ReceivableForm({
  receivable,
  remainingAmount,
  onSave,
  onCancel,
}: PaymentFormProps) {
  const summary = useMemo(() => getReceivableSummary(receivable), [receivable]);
  const remainingGross = round2(remainingAmount);
  const suggested = summary.remainingSuggestedRetentions;

  const [isSaving, setIsSaving] = useState(false);
  const [paymentDate, setPaymentDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [error, setError] = useState("");
  const [discount, setDiscount] = useState<number>(0);
  const [observations, setObservations] = useState<string>("");

  const [irrf, setIrrf] = useState<number>(suggested.irrf);
  const [pis, setPis] = useState<number>(suggested.pis);
  const [cofins, setCofins] = useState<number>(suggested.cofins);
  const [csll, setCsll] = useState<number>(suggested.csll);
  const [inss, setInss] = useState<number>(suggested.inss);
  const [iss, setIss] = useState<number>(suggested.iss);
  const [other, setOther] = useState<number>(suggested.other);

  const initialNet = round2(Math.max(0, remainingGross - suggested.total));
  const [amount, setAmount] = useState<number>(initialNet);

  const totalRetentions = useMemo(
    () => round2(irrf + pis + cofins + csll + inss + iss + other),
    [irrf, pis, cofins, csll, inss, iss, other]
  );

  const grossSettled = useMemo(
    () => round2(amount + totalRetentions + discount),
    [amount, totalRetentions, discount]
  );

  const exceedsRemaining = grossSettled > round2(remainingGross + 0.01);

  const isDivergentFromSuggested = useMemo(() => {
    if (!receivable.invoice) return false;
    return (
      Math.abs(irrf - suggested.irrf) > 0.01 ||
      Math.abs(pis - suggested.pis) > 0.01 ||
      Math.abs(cofins - suggested.cofins) > 0.01 ||
      Math.abs(csll - suggested.csll) > 0.01 ||
      Math.abs(inss - suggested.inss) > 0.01 ||
      Math.abs(iss - suggested.iss) > 0.01 ||
      Math.abs(other - suggested.other) > 0.01
    );
  }, [
    receivable.invoice,
    irrf,
    pis,
    cofins,
    csll,
    inss,
    iss,
    other,
    suggested,
  ]);

  const syncAmountToFullRemaining = (
    nextRetTotal: number,
    nextDiscount: number
  ) => {
    const nextNet = round2(
      Math.max(0, remainingGross - nextRetTotal - nextDiscount)
    );
    setAmount(nextNet);
  };

  const handleZeroRetentions = () => {
    setIrrf(0);
    setPis(0);
    setCofins(0);
    setCsll(0);
    setInss(0);
    setIss(0);
    setOther(0);
    syncAmountToFullRemaining(0, discount);
  };

  const handleRestoreSuggested = () => {
    setIrrf(suggested.irrf);
    setPis(suggested.pis);
    setCofins(suggested.cofins);
    setCsll(suggested.csll);
    setInss(suggested.inss);
    setIss(suggested.iss);
    setOther(suggested.other);
    syncAmountToFullRemaining(suggested.total, discount);
  };

  const handleTaxChange = (
    setter: React.Dispatch<React.SetStateAction<number>>,
    currentVal: number,
    rawInput: string
  ) => {
    const nextVal = round2(Math.max(0, parseFloat(rawInput) || 0));
    setter(nextVal);
    const nextTotalRet = round2(totalRetentions - currentVal + nextVal);
    if (Math.abs(grossSettled - remainingGross) <= 0.02) {
      syncAmountToFullRemaining(nextTotalRet, discount);
    }
  };

  const handleDiscountChange = (rawInput: string) => {
    const nextDiscount = round2(Math.max(0, parseFloat(rawInput) || 0));
    setDiscount(nextDiscount);
    if (Math.abs(grossSettled - remainingGross) <= 0.02) {
      syncAmountToFullRemaining(totalRetentions, nextDiscount);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (amount < 0) {
      setError("O valor recebido no banco não pode ser negativo.");
      return;
    }
    if (discount < 0) {
      setError("O desconto não pode ser negativo.");
      return;
    }
    if (grossSettled <= 0) {
      setError("O valor bruto quitado deve ser maior que zero.");
      return;
    }
    if (exceedsRemaining) {
      setError(
        `Bruto quitado (R$ ${toBRLDecimal(grossSettled.toFixed(2))}) excede o saldo bruto em aberto de R$ ${toBRLDecimal(remainingGross.toFixed(2))}.`
      );
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await onSave({
        accounts_receivable_id: receivable.id!,
        amount_paid: round2(amount),
        payment_date: paymentDate,
        discount: round2(discount),
        observations,
        retention: {
          gross_settled: grossSettled,
          irrf: round2(irrf),
          pis: round2(pis),
          cofins: round2(cofins),
          csll: round2(csll),
          inss: round2(inss),
          iss: round2(iss),
          other: round2(other),
          total_retentions: totalRetentions,
        },
      });
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message ||
          "Ocorreu um erro ao registrar o recebimento. Tente novamente."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-xs font-medium">
            {error}
          </div>
        )}

        {/* Resumo do Título (Controle pelo Bruto) */}
        <Frame>
          <FrameHeader className="py-2.5">
            <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
              Resumo do Título (Controle pelo Bruto)
            </FrameTitle>
          </FrameHeader>
          <FramePanel className="overflow-hidden">
            <div className="grid grid-cols-3 divide-x divide-border">
              <div className="p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  Bruto NFS-e
                </span>
                <strong className="text-sm font-semibold text-foreground tabular-nums">
                  R$ {toBRLDecimal(summary.grossTotal.toFixed(2))}
                </strong>
              </div>
              <div className="p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  Retenções NF
                </span>
                <strong className="text-sm font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  R${" "}
                  {toBRLDecimal(summary.highlightedRetentions.total.toFixed(2))}
                </strong>
              </div>
              <div className="p-3 space-y-0.5">
                <span className="text-[11px] text-muted-foreground block">
                  Saldo em Aberto
                </span>
                <strong className="text-sm font-semibold text-primary tabular-nums">
                  R$ {toBRLDecimal(remainingGross.toFixed(2))}
                </strong>
              </div>
            </div>
          </FramePanel>
        </Frame>

        {/* Data, Valor Recebido no Banco e Desconto */}
        <Frame>
          <FrameHeader className="py-2.5">
            <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
              Dados da Baixa
            </FrameTitle>
          </FrameHeader>
          <FramePanel className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="paymentDate" className={labelClass}>
                Data do Recebimento <span className="text-destructive">*</span>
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

            <div className="space-y-1.5">
              <Label htmlFor="amount" className={labelClass}>
                Recebido no Banco (R$){" "}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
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
                Desconto / Glosa (R$)
              </Label>
              <Input
                id="discount"
                type="number"
                step="0.01"
                min="0"
                value={discount}
                onChange={(e) => handleDiscountChange(e.target.value)}
                className={`${inputClass} text-right`}
              />
            </div>
          </FramePanel>
        </Frame>

        {/* Retenções Efetivas Praticadas pelo Tomador */}
        <Frame>
          <FrameHeader className="py-2.5">
            <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
              Retenções Efetivas do Tomador
            </FrameTitle>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleZeroRetentions}
                className="h-7 px-2 text-[11px] rounded-md"
                title="Zerar todas as retenções (tomador pagou o valor bruto integral)"
              >
                <Ban className="size-3 mr-1" />
                Pagou Bruto
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRestoreSuggested}
                className="h-7 px-2 text-[11px] rounded-md"
                title="Restaurar valores destacados na NFS-e"
              >
                <RotateCcw className="size-3 mr-1" />
                Restaurar NF
              </Button>
            </div>
          </FrameHeader>

          <FramePanel className="p-4 space-y-3">
            <p className="text-[11px] text-muted-foreground">
              Sugeridas conforme a NFS-e. Ajuste caso o tomador tenha pago o
              bruto integral ou praticado alíquotas diferentes.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  IRRF (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={irrf}
                  onChange={(e) =>
                    handleTaxChange(setIrrf, irrf, e.target.value)
                  }
                  className={taxInputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  PIS (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={pis}
                  onChange={(e) => handleTaxChange(setPis, pis, e.target.value)}
                  className={taxInputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  COFINS (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={cofins}
                  onChange={(e) =>
                    handleTaxChange(setCofins, cofins, e.target.value)
                  }
                  className={taxInputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  CSLL (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={csll}
                  onChange={(e) =>
                    handleTaxChange(setCsll, csll, e.target.value)
                  }
                  className={taxInputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  INSS (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={inss}
                  onChange={(e) =>
                    handleTaxChange(setInss, inss, e.target.value)
                  }
                  className={taxInputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  ISS Retido (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={iss}
                  onChange={(e) => handleTaxChange(setIss, iss, e.target.value)}
                  className={taxInputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Outras (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={other}
                  onChange={(e) =>
                    handleTaxChange(setOther, other, e.target.value)
                  }
                  className={taxInputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Total Retido
                </Label>
                <div className="h-8 px-2.5 rounded-lg bg-muted border border-border flex items-center justify-end font-semibold text-amber-600 dark:text-amber-400 text-xs tabular-nums">
                  R$ {toBRLDecimal(totalRetentions.toFixed(2))}
                </div>
              </div>
            </div>
          </FramePanel>
        </Frame>

        {/* Conferência da Equação de Quitação */}
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-1 ${
            exceedsRemaining
              ? "bg-rose-500/10 border-rose-500/30"
              : "bg-emerald-500/10 border-emerald-500/30"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground">
              Bruto Quitado (Banco + Retenções + Desconto):
            </span>
            <strong
              className={`text-sm font-semibold tabular-nums ${
                exceedsRemaining
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              R$ {toBRLDecimal(grossSettled.toFixed(2))} / R${" "}
              {toBRLDecimal(remainingGross.toFixed(2))}
            </strong>
          </div>
          {!exceedsRemaining &&
            grossSettled < round2(remainingGross - 0.01) && (
              <p className="text-[11px] text-sky-600 dark:text-sky-400">
                Recebimento parcial: restará{" "}
                <strong className="tabular-nums">
                  R${" "}
                  {toBRLDecimal(
                    round2(remainingGross - grossSettled).toFixed(2)
                  )}
                </strong>{" "}
                de saldo bruto em aberto.
              </p>
            )}
        </div>

        {isDivergentFromSuggested && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <span>
              <strong>Divergência detectada:</strong> as retenções efetivas
              informadas (
              <span className="tabular-nums">
                R$ {toBRLDecimal(totalRetentions.toFixed(2))}
              </span>
              ) diferem do saldo destacado na NFS-e (
              <span className="tabular-nums">
                R$ {toBRLDecimal(suggested.total.toFixed(2))}
              </span>
              ). A apuração de impostos usará os valores efetivos registrados
              aqui.
            </span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="observations" className={labelClass}>
            Observações
          </Label>
          <Input
            id="observations"
            type="text"
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            placeholder="Ex: Tomador não reteve CSRF / pagou valor bruto..."
            className="h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-sm"
          />
        </div>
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
          disabled={isSaving || exceedsRemaining}
          className="h-9 px-5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs"
        >
          {isSaving ? "Registrando..." : "Confirmar Recebimento"}
        </Button>
      </div>
    </form>
  );
}
