"use client";

import React, { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AccountsReceivable, PaymentInstallment } from "@/src/types/payment";
import { round2, toBRLDecimal } from "@/lib/utils";
import { getReceivableSummary } from "@/lib/receivable-utils";
import { Wallet, AlertTriangle, RotateCcw, Ban } from "lucide-react";

interface PaymentFormProps {
  receivable: AccountsReceivable;
  remainingAmount: number;
  onSave: (data: Omit<PaymentInstallment, "id">) => Promise<void> | void;
  onCancel: () => void;
}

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
  }, [receivable.invoice, irrf, pis, cofins, csll, inss, iss, other, suggested]);

  const syncAmountToFullRemaining = (nextRetTotal: number, nextDiscount: number) => {
    const nextNet = round2(Math.max(0, remainingGross - nextRetTotal - nextDiscount));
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
    // Se estava quitando o saldo cheio, ajusta automaticamente o valor recebido no banco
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
        err?.message || "Ocorreu um erro ao registrar o recebimento. Tente novamente."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 font-sans text-foreground pt-2">
      {error && (
        <Alert
          variant="destructive"
          className="bg-rose-500/10 border-rose-500/30 text-rose-500 rounded-xl"
        >
          <AlertDescription className="text-xs font-semibold">{error}</AlertDescription>
        </Alert>
      )}

      {/* Resumo do Título (Bruto vs Saldo em Aberto) */}
      <div className="p-4 bg-secondary/40 border border-border rounded-xl space-y-2 text-xs">
        <h4 className="font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
          <Wallet className="w-4 h-4 text-primary" /> Resumo do Faturamento (Controle pelo Bruto)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 font-mono">
          <div>
            <span className="text-[10px] uppercase text-muted-foreground block">
              Bruto da NFS-e
            </span>
            <strong className="text-sm text-foreground">
              R$ {toBRLDecimal(summary.grossTotal.toFixed(2))}
            </strong>
          </div>
          <div>
            <span className="text-[10px] uppercase text-muted-foreground block">
              Retenções Destacadas NF
            </span>
            <strong className="text-sm text-orange-500">
              R$ {toBRLDecimal(summary.highlightedRetentions.total.toFixed(2))}
            </strong>
          </div>
          <div>
            <span className="text-[10px] uppercase text-muted-foreground block">
              Saldo Bruto em Aberto
            </span>
            <strong className="text-sm font-extrabold text-primary">
              R$ {toBRLDecimal(remainingGross.toFixed(2))}
            </strong>
          </div>
        </div>
      </div>

      {/* Data, Valor Recebido no Banco e Desconto */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="paymentDate" className="text-xs font-medium text-muted-foreground">
            Data do Recebimento *
          </Label>
          <Input
            id="paymentDate"
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            required
            className="bg-background border-border text-foreground focus:ring-1 focus:ring-ring rounded-xl text-sm font-mono"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="amount" className="text-xs font-medium text-muted-foreground">
            Recebido no Banco (R$) *
          </Label>
          <Input
            id="amount"
            type="number"
            step="0.01"
            min="0"
            value={amount}
            onChange={(e) => setAmount(round2(Math.max(0, parseFloat(e.target.value) || 0)))}
            required
            className="bg-background border-border text-foreground focus:ring-1 focus:ring-ring rounded-xl text-sm font-mono text-right font-bold"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="discount" className="text-xs font-medium text-muted-foreground">
            Desconto / Glosa (R$)
          </Label>
          <Input
            id="discount"
            type="number"
            step="0.01"
            min="0"
            value={discount}
            onChange={(e) => handleDiscountChange(e.target.value)}
            className="bg-background border-border text-foreground focus:ring-1 focus:ring-ring rounded-xl text-sm font-mono text-right"
          />
        </div>
      </div>

      {/* Retenções Efetivas Praticadas pelo Tomador */}
      <div className="p-4 bg-secondary/30 border border-border rounded-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold text-primary uppercase tracking-wider">
              Retenções Efetivas Praticadas pelo Tomador
            </h4>
            <p className="text-[11px] text-muted-foreground">
              Sugeridas conforme a NFS-e. Ajuste caso o tomador tenha pago o bruto ou alterado alíquotas.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleZeroRetentions}
              className="h-7 px-2.5 text-[11px] rounded-lg bg-background hover:bg-secondary border-border"
              title="Zerar todas as retenções (tomador pagou o valor bruto integral)"
            >
              <Ban className="w-3 h-3 mr-1" />
              Pagou Bruto (Zerar)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRestoreSuggested}
              className="h-7 px-2.5 text-[11px] rounded-lg bg-background hover:bg-secondary border-border"
              title="Restaurar valores destacados na NFS-e"
            >
              <RotateCcw className="w-3 h-3 mr-1" />
              Restaurar NF
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">IRRF (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={irrf}
              onChange={(e) => handleTaxChange(setIrrf, irrf, e.target.value)}
              className="h-8 bg-background border-border text-foreground rounded-lg text-xs font-mono text-right"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">PIS (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={pis}
              onChange={(e) => handleTaxChange(setPis, pis, e.target.value)}
              className="h-8 bg-background border-border text-foreground rounded-lg text-xs font-mono text-right"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">COFINS (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={cofins}
              onChange={(e) => handleTaxChange(setCofins, cofins, e.target.value)}
              className="h-8 bg-background border-border text-foreground rounded-lg text-xs font-mono text-right"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">CSLL (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={csll}
              onChange={(e) => handleTaxChange(setCsll, csll, e.target.value)}
              className="h-8 bg-background border-border text-foreground rounded-lg text-xs font-mono text-right"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">INSS (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={inss}
              onChange={(e) => handleTaxChange(setInss, inss, e.target.value)}
              className="h-8 bg-background border-border text-foreground rounded-lg text-xs font-mono text-right"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">ISS Retido (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={iss}
              onChange={(e) => handleTaxChange(setIss, iss, e.target.value)}
              className="h-8 bg-background border-border text-foreground rounded-lg text-xs font-mono text-right"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Outras (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={other}
              onChange={(e) => handleTaxChange(setOther, other, e.target.value)}
              className="h-8 bg-background border-border text-foreground rounded-lg text-xs font-mono text-right"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Total Retido (R$)</Label>
            <div className="h-8 px-2.5 rounded-lg bg-secondary border border-border flex items-center justify-end font-mono font-bold text-orange-500 text-xs">
              R$ {toBRLDecimal(totalRetentions.toFixed(2))}
            </div>
          </div>
        </div>
      </div>

      {/* Conferência da Equação de Quitação */}
      <div
        className={`p-3.5 rounded-xl border text-xs font-mono space-y-1 ${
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
            className={`text-sm font-extrabold ${
              exceedsRemaining ? "text-rose-600" : "text-emerald-600"
            }`}
          >
            R$ {toBRLDecimal(grossSettled.toFixed(2))} / R$ {toBRLDecimal(remainingGross.toFixed(2))}
          </strong>
        </div>
        {!exceedsRemaining && grossSettled < round2(remainingGross - 0.01) && (
          <p className="text-[11px] text-sky-600 font-sans">
            Recebimento parcial: restará{" "}
            <strong className="font-mono">
              R$ {toBRLDecimal(round2(remainingGross - grossSettled).toFixed(2))}
            </strong>{" "}
            de saldo bruto em aberto.
          </p>
        )}
      </div>

      {isDivergentFromSuggested && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Divergência detectada:</strong> as retenções efetivas informadas (R${" "}
            {toBRLDecimal(totalRetentions.toFixed(2))}) diferem do saldo destacado na NFS-e (R${" "}
            {toBRLDecimal(suggested.total.toFixed(2))}). A apuração de impostos usará os valores
            efetivos registrados aqui.
          </span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="observations" className="text-xs font-medium text-muted-foreground">
          Observações
        </Label>
        <Input
          id="observations"
          type="text"
          value={observations}
          onChange={(e) => setObservations(e.target.value)}
          placeholder="Ex: Tomador não reteve CSRF / pagou valor bruto..."
          className="bg-background border-border text-foreground focus:ring-1 focus:ring-ring rounded-xl text-sm"
        />
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSaving}
          className="bg-secondary hover:bg-secondary/80 text-foreground border-border rounded-xl text-xs font-semibold"
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={isSaving || exceedsRemaining || grossSettled <= 0}
          className="bg-sidebar-primary hover:bg-cyan-800 text-primary-foreground hover:text-white font-bold px-6 rounded-xl text-xs shadow-md border-none disabled:opacity-50"
        >
          {isSaving ? "Registrando..." : "Registrar Recebimento"}
        </Button>
      </div>
    </form>
  );
}
