"use client";

import React from "react";
import { Cake, User, Calendar, Sparkles } from "lucide-react";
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

interface BirthdayProps {
  data: Professional[];
  onSelectProfessional?: (professional: Professional) => void;
}

export default function MonthBirthday({
  data,
  onSelectProfessional,
}: BirthdayProps) {
  const now = new Date();
  const currentMonth = now.getUTCMonth();
  const currentDay = now.getUTCDate();

  const currentMonthName = now.toLocaleString("pt-BR", { month: "long" });
  const capitalizedMonth =
    currentMonthName.charAt(0).toUpperCase() + currentMonthName.slice(1);

  const birthdayList = (data || [])
    .filter((p) => {
      if (!p.birthday) return false;
      const bDate = new Date(p.birthday);
      return bDate.getUTCMonth() === currentMonth;
    })
    .sort((a, b) => {
      const dayA = new Date(a.birthday!).getUTCDate();
      const dayB = new Date(b.birthday!).getUTCDate();
      return dayA - dayB;
    });

  return (
    <Frame className="flex flex-col">
      <FrameHeader>
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0">
            <Cake className="size-4" />
          </div>
          <div>
            <FrameTitle>Aniversariantes do Mês</FrameTitle>
            <FrameDescription>
              {capitalizedMonth} de {now.getFullYear()}
            </FrameDescription>
          </div>
        </div>

        <StatusBadge
          tone={birthdayList.length > 0 ? "emerald" : "slate"}
          className="tabular-nums shrink-0"
        >
          {birthdayList.length}{" "}
          {birthdayList.length === 1 ? "aniversariante" : "aniversariantes"}
        </StatusBadge>
      </FrameHeader>

      <FramePanel className="flex-1 overflow-hidden">
        {birthdayList.length === 0 ? (
          <EmptyState
            className="py-8"
            icon={<Calendar className="size-4" />}
            title={`Sem aniversariantes em ${capitalizedMonth}`}
            description="Nenhum profissional cadastrado faz aniversário neste mês."
          />
        ) : (
          <div className="max-h-60 overflow-y-auto">
            <LinearList>
              {birthdayList.map((p) => {
                const bDate = new Date(p.birthday!);
                const birthDay = bDate.getUTCDate();
                const isToday = birthDay === currentDay;

                return (
                  <LinearRow
                    key={p.id}
                    interactive={Boolean(onSelectProfessional)}
                    onClick={
                      onSelectProfessional
                        ? () => onSelectProfessional(p)
                        : undefined
                    }
                    className={
                      isToday
                        ? "bg-primary/5 hover:bg-primary/10 py-2.5"
                        : "py-2.5"
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`size-8 rounded-lg flex items-center justify-center font-semibold text-xs shrink-0 border ${
                          isToday
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted text-foreground border-border"
                        }`}
                      >
                        {p.name ? (
                          p.name.charAt(0).toUpperCase()
                        ) : (
                          <User className="size-3.5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-foreground truncate">
                            {p.name}
                          </span>
                          {p.status === "inactive" && (
                            <StatusBadge tone="slate">Inativo</StatusBadge>
                          )}
                          {isToday && (
                            <StatusBadge tone="emerald">
                              <Sparkles className="size-3 mr-0.5" />
                              Hoje!
                            </StatusBadge>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {p.specialty?.name || "Especialidade não informada"}
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-semibold text-primary bg-muted/60 px-2.5 py-1 rounded-md border border-border shrink-0 tabular-nums">
                      {bDate.toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        timeZone: "UTC",
                      })}
                    </span>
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
