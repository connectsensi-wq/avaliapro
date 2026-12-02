"use client";

import React from "react";
import {
  ShieldAlert,
  ShieldCheck,
  FileKey,
  AlertTriangle,
  AlertCircle,
} from "lucide-react";
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import {
  EmptyState,
  LinearList,
  LinearRow,
} from "@/components/coss/linear-list";
import { Professional } from "@/src/types/professional";
import { formatCpf } from "@/lib/utils";

interface ExpiringCertificatesProps {
  data: Professional[];
  onSelectProfessional?: (professional: Professional) => void;
}

export default function ExpiringCertificates({
  data,
  onSelectProfessional,
}: ExpiringCertificatesProps) {
  const now = new Date();

  const expiringList = (data || [])
    .filter((p) => {
      if (!p.certificate_valid_to) return false;
      const validTo = new Date(p.certificate_valid_to);
      const diffDays = Math.ceil(
        (validTo.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );
      return diffDays <= 30;
    })
    .sort((a, b) => {
      const dateA = new Date(a.certificate_valid_to!).getTime();
      const dateB = new Date(b.certificate_valid_to!).getTime();
      return dateA - dateB;
    });

  const hasUrgent = expiringList.some((p) => {
    const diff = Math.ceil(
      (new Date(p.certificate_valid_to!).getTime() - now.getTime()) /
        (1000 * 60 * 60 * 24)
    );
    return diff <= 7;
  });

  return (
    <Frame className="flex flex-col">
      <FrameHeader>
        <div className="flex items-center gap-2.5">
          <div
            className={`size-8 rounded-lg border flex items-center justify-center shrink-0 ${
              expiringList.length === 0
                ? "bg-accent text-accent-foreground border-primary/20"
                : hasUrgent
                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
            }`}
          >
            <ShieldAlert className="size-4" />
          </div>
          <div>
            <FrameTitle>Certificados a Vencer</FrameTitle>
            <FrameDescription>Vencimento em até 30 dias ou expirados</FrameDescription>
          </div>
        </div>

        <StatusBadge
          tone={
            expiringList.length === 0
              ? "emerald"
              : hasUrgent
              ? "rose"
              : "amber"
          }
          className="tabular-nums shrink-0"
        >
          {expiringList.length}{" "}
          {expiringList.length === 1 ? "alerta" : "alertas"}
        </StatusBadge>
      </FrameHeader>

      <FramePanel className="flex-1 overflow-hidden">
        {expiringList.length === 0 ? (
          <EmptyState
            className="py-8"
            icon={<ShieldCheck className="size-4 text-primary" />}
            title="Certificados em dia"
            description="Todos os certificados digitais cadastrados estão dentro da validade."
          />
        ) : (
          <div className="max-h-60 overflow-y-auto">
            <LinearList>
              {expiringList.map((p) => {
                const validTo = new Date(p.certificate_valid_to!);
                const diffDays = Math.ceil(
                  (validTo.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
                );
                const isExpired = diffDays < 0;
                const isToday = diffDays === 0;

                return (
                  <LinearRow
                    key={p.id}
                    interactive={Boolean(onSelectProfessional)}
                    onClick={
                      onSelectProfessional
                        ? () => onSelectProfessional(p)
                        : undefined
                    }
                    className="py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`size-8 rounded-lg flex items-center justify-center shrink-0 border ${
                          isExpired
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                            : isToday || diffDays <= 7
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                            : "bg-muted text-primary border-border"
                        }`}
                      >
                        <FileKey className="size-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-foreground truncate">
                            {p.name}
                          </span>
                          <StatusBadge tone="slate">
                            {p.certificate_type || "A1"}
                          </StatusBadge>
                        </div>
                        <p className="text-[11px] text-muted-foreground tabular-nums truncate">
                          CPF: {formatCpf(p.cpf) || "N/A"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      {isExpired ? (
                        <StatusBadge tone="rose">
                          <AlertTriangle className="size-3 mr-0.5" />
                          Expirado
                        </StatusBadge>
                      ) : isToday ? (
                        <StatusBadge tone="amber">
                          <AlertCircle className="size-3 mr-0.5" />
                          Vence Hoje
                        </StatusBadge>
                      ) : (
                        <StatusBadge tone={diffDays <= 7 ? "rose" : "amber"}>
                          <AlertCircle className="size-3 mr-0.5" />
                          Em {diffDays}d
                        </StatusBadge>
                      )}
                      <span className="text-[10px] text-muted-foreground tabular-nums">
                        {validTo.toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                  </LinearRow>
                );
              })}
            </LinearList>
          </div>
        )}
      </FramePanel>
    </Frame>
  );
}
