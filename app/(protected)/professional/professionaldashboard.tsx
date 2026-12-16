"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { UserButton, useUser } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Frame, FramePanel } from "@/components/coss/frame";
import { EmptyState } from "@/components/coss/linear-list";
import { MessageSquare, Moon, Sun, UserX } from "lucide-react";
import {
  DashboardPayload,
  NotificationItem,
  RecentInvoiceItem,
} from "@/components/professional/types";
import { YearSwitcher } from "@/components/professional/year-switcher";
import { ProductionSummary } from "@/components/professional/production-summary";
import { ProductionChart } from "@/components/professional/production-chart";
import { RecentInvoicesList } from "@/components/professional/recent-invoices-list";
import { InvoiceDetailModal } from "@/components/professional/invoice-detail-modal";
import { MessagesSheet } from "@/components/professional/messages-sheet";
import { OnboardingWizard } from "@/components/professional/onboarding-wizard";

export default function ProfessionalDashboard() {
  const { user: clerkUser } = useUser();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  const [selectedYear, setSelectedYear] = useState<number>(() =>
    new Date().getFullYear()
  );
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isSwitchingYear, setIsSwitchingYear] = useState(false);

  // Cache em memória por ano para transições instantâneas sem recarregar
  const yearCacheRef = useRef<Map<number, DashboardPayload>>(new Map());
  const abortRef = useRef<AbortController | null>(null);

  // Modal de detalhes da NFS-e selecionada
  const [selectedInvoice, setSelectedInvoice] =
    useState<RecentInvoiceItem | null>(null);

  // Sheet de Mensagens / Notificações
  const [showMessages, setShowMessages] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchYearData = useCallback(async (year: number, isFirstLoad: boolean) => {
    const cached = yearCacheRef.current.get(year);
    if (cached) {
      setData(cached);
      setIsInitialLoading(false);
      setIsSwitchingYear(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (isFirstLoad) {
      setIsInitialLoading(true);
    } else {
      setIsSwitchingYear(true);
    }

    try {
      const res = await fetch(`/api/professional/dashboard?year=${year}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("Falha ao carregar portal");
      const payload: DashboardPayload = await res.json();

      yearCacheRef.current.set(year, payload);
      setData(payload);
      setUnreadCount(payload.unreadNotificationsCount || 0);
    } catch (error: any) {
      if (error?.name !== "AbortError") {
        console.error("Erro ao carregar portal do profissional:", error);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsInitialLoading(false);
        setIsSwitchingYear(false);
      }
    }
  }, []);

  // Carga inicial
  useEffect(() => {
    fetchYearData(selectedYear, true);
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectYear = useCallback(
    (year: number) => {
      if (year === selectedYear) return;
      setSelectedYear(year);
      fetchYearData(year, false);
    },
    [selectedYear, fetchYearData]
  );

  const loadNotifications = useCallback(async () => {
    setIsLoadingMessages(true);
    try {
      const res = await fetch("/api/professional/notifications");
      if (!res.ok) return;
      const payload = await res.json();
      setNotifications(
        Array.isArray(payload.notifications) ? payload.notifications : []
      );
      setUnreadCount(Number(payload.unreadCount || 0));
    } catch (err) {
      console.error("Erro ao carregar mensagens:", err);
    } finally {
      setIsLoadingMessages(false);
    }
  }, []);

  const handleOpenMessages = () => {
    setShowMessages(true);
    loadNotifications();
  };

  const handleMarkAsRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, read_at: n.read_at || new Date().toISOString() } : n
      )
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    await fetch("/api/professional/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => { });
  }, []);

  const handleMarkAllRead = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, read_at: n.read_at || nowIso }))
    );
    setUnreadCount(0);
    await fetch("/api/professional/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => { });
  }, []);

  const handleOnboardingComplete = useCallback(() => {
    yearCacheRef.current.clear();
    fetchYearData(selectedYear, true);
  }, [fetchYearData, selectedYear]);

  const displayName =
    [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ").trim() ||
    clerkUser?.fullName?.trim() ||
    clerkUser?.username ||
    data?.professionalName ||
    "Profissional";

  if (!isInitialLoading && data?.onboardingRequired) {
    return <OnboardingWizard onComplete={handleOnboardingComplete} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Header Mobile-First Exclusivo do Profissional */}
      <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 h-14 gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Image
              src="/logohorizontal.png"
              alt="VisionMED"
              width={130}
              height={32}
              className="h-6 w-auto object-contain"
              priority
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mounted && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="size-9 rounded-full text-muted-foreground hover:text-foreground transition-transform active:scale-95"
                aria-label="Alternar tema"
              >
                {theme === "dark" ? (
                  <Sun className="size-4" />
                ) : (
                  <Moon className="size-4" />
                )}
              </Button>
            )}

            {/* Ícone de Mensagens no canto superior direito */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleOpenMessages}
              className="relative size-9 rounded-full text-foreground hover:bg-muted transition-transform active:scale-95"
              aria-label="Mensagens"
              title="Mensagens"
            >
              <MessageSquare className="size-4.5" />
              {unreadCount > 0 && (
                <span
                  key={`badge-${unreadCount}`}
                  className="t-badge-pop absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold flex items-center justify-center tabular-nums"
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Button>

            <div className="pl-0.5">
              <UserButton />
            </div>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal Mobile-First */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-5 space-y-5 pb-12">
        {isInitialLoading ? (
          <div className="space-y-4 animate-pulse">
            <div className="space-y-2">
              <div className="h-6 w-2/3 bg-muted rounded-lg" />
              <div className="h-4 w-1/3 bg-muted rounded-lg" />
            </div>
            <div className="h-9 w-44 ml-auto bg-muted rounded-xl" />
            <div className="h-24 bg-muted rounded-2xl" />
            <div className="h-56 bg-muted rounded-2xl" />
            <div className="h-64 bg-muted rounded-2xl" />
          </div>
        ) : data && !data.linked ? (
          <Frame>
            <FramePanel>
              <EmptyState
                icon={<UserX className="size-5" />}
                title="Cadastro ainda não vinculado"
                description="Seu login ainda não foi associado a um profissional no sistema. Entre em contato com o setor administrativo da VisionMED."
              />
            </FramePanel>
          </Frame>
        ) : (
          <>
            {/* Saudação + Seletor de Ano (Sliding Pill alinhado à direita) */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2.5">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    Portal do Profissional
                  </p>
                  <h1 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight leading-snug">
                    Bem-vindo, {displayName}
                  </h1>
                  {data?.specialtyName && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {data.specialtyName}
                    </p>
                  )}
                </div>

                <YearSwitcher
                  years={data?.availableYears || []}
                  selectedYear={selectedYear}
                  onSelectYear={handleSelectYear}
                  isUpdating={isSwitchingYear}
                />
              </div>

              {/* Resumo Anual com Transição Suave de Valores */}
              <ProductionSummary
                selectedYear={selectedYear}
                annualProduction={data?.annualProduction || 0}
                annualNetReceived={data?.annualNetReceived || 0}
                isUpdating={isSwitchingYear}
              />
            </div>

            {/* Gráfico de Barras Verticais com Transição Suave */}
            <ProductionChart
              selectedYear={selectedYear}
              monthlyProduction={data?.monthlyProduction || []}
              isUpdating={isSwitchingYear}
            />

            {/* Lista das Últimas Notas Emitidas (não desmonta ao trocar o ano!) */}
            <RecentInvoicesList
              invoices={data?.recentInvoices || []}
              onSelectInvoice={setSelectedInvoice}
            />
          </>
        )}
      </main>

      {/* Modal de Detalhes da NFS-e (sem download de DANFSe/XML) */}
      <InvoiceDetailModal
        invoice={selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
      />

      {/* Sheet de Mensagens */}
      <MessagesSheet
        open={showMessages}
        onOpenChange={setShowMessages}
        notifications={notifications}
        unreadCount={unreadCount}
        isLoading={isLoadingMessages}
        onMarkAsRead={handleMarkAsRead}
        onMarkAllRead={handleMarkAllRead}
      />
    </div>
  );
}
