"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { UserButton } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { Group } from "@/components/coss/group";
import { StatusBadge } from "@/components/coss/status-badge";
import {
  EmptyState,
  LinearList,
  LinearRow,
} from "@/components/coss/linear-list";
import { formatDate, toBRLDecimal } from "@/lib/utils";
import {
  MessageSquare,
  Moon,
  Sun,
  ChevronRight,
  FileText,
  CheckCheck,
  Wallet,
  Calendar,
  BarChart3,
  CheckCircle2,
  Clock,
  UserX,
} from "lucide-react";

interface MonthlyPoint {
  month: number;
  label: string;
  production: number;
}

interface RecentInvoiceItem {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  issueDate: string;
  clientName: string;
  companyName: string;
  productionValue: number;
  netPayableAmount: number;
  netReceivedAmount: number;
  adminFeePercentage: number;
  adminFeeAmount: number;
  payoutStatus: "pending" | "partially_paid" | "paid";
  lastPaymentDate: string | null;
}

interface DashboardPayload {
  linked: boolean;
  professionalName: string;
  specialtyName: string | null;
  selectedYear: number;
  availableYears: number[];
  annualProduction: number;
  annualNetReceived: number;
  monthlyProduction: MonthlyPoint[];
  recentInvoices: RecentInvoiceItem[];
  unreadNotificationsCount: number;
}

interface NotificationItem {
  id: string;
  type: "INVOICE_EMITTED" | "PAYABLE_PAID" | string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
}

export default function ProfessionalDashboard() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  const [selectedYear, setSelectedYear] = useState<number>(() =>
    new Date().getFullYear()
  );
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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

  const loadDashboard = useCallback(async (year: number) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/professional/dashboard?year=${year}`);
      if (!res.ok) throw new Error("Falha ao carregar portal");
      const payload: DashboardPayload = await res.json();
      setData(payload);
      setUnreadCount(payload.unreadNotificationsCount || 0);
    } catch (error) {
      console.error("Erro ao carregar portal do profissional:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(selectedYear);
  }, [loadDashboard, selectedYear]);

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

  const handleMarkAsRead = async (id: string) => {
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
    }).catch(() => {});
  };

  const handleMarkAllRead = async () => {
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, read_at: n.read_at || nowIso }))
    );
    setUnreadCount(0);
    await fetch("/api/professional/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => {});
  };

  const firstName =
    (data?.professionalName || "Profissional").split(" ")[0] || "Profissional";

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
                className="size-9 rounded-full text-muted-foreground hover:text-foreground"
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
              className="relative size-9 rounded-full text-foreground hover:bg-muted"
              aria-label="Mensagens"
              title="Mensagens"
            >
              <MessageSquare className="size-4.5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Button>

            <div className="pl-0.5">
              <UserButton afterSignOutUrl="/sign-in" />
            </div>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal Mobile-First */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-5 space-y-5 pb-12">
        {isLoading ? (
          <div className="space-y-4 animate-pulse">
            <div className="space-y-2">
              <div className="h-6 w-2/3 bg-muted rounded-lg" />
              <div className="h-4 w-1/3 bg-muted rounded-lg" />
            </div>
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
            {/* Saudação + Seletor de Ano */}
            <div className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                    Portal do Profissional
                  </p>
                  <h1 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight truncate">
                    Bem-vindo, {data?.professionalName || firstName}
                  </h1>
                  {data?.specialtyName && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {data.specialtyName}
                    </p>
                  )}
                </div>

                {data?.availableYears && data.availableYears.length > 0 && (
                  <Group className="shrink-0">
                    {data.availableYears.map((yr) => (
                      <Button
                        key={yr}
                        type="button"
                        size="sm"
                        variant={selectedYear === yr ? "default" : "outline"}
                        onClick={() => setSelectedYear(yr)}
                        className="h-7 px-2.5 text-xs tabular-nums"
                      >
                        {yr}
                      </Button>
                    ))}
                  </Group>
                )}
              </div>

              {/* Resumo Anual Compacto */}
              <Frame>
                <FramePanel className="overflow-hidden">
                  <div className="grid grid-cols-2 divide-x divide-border">
                    <div className="p-3.5 space-y-0.5">
                      <span className="text-[11px] text-muted-foreground block">
                        Produção ({selectedYear})
                      </span>
                      <p className="text-lg sm:text-xl font-semibold text-foreground tabular-nums">
                        R$ {toBRLDecimal((data?.annualProduction || 0).toFixed(2))}
                      </p>
                    </div>
                    <div className="p-3.5 space-y-0.5">
                      <span className="text-[11px] text-muted-foreground block">
                        Líquido Recebido ({selectedYear})
                      </span>
                      <p className="text-lg sm:text-xl font-semibold text-primary tabular-nums">
                        R$ {toBRLDecimal((data?.annualNetReceived || 0).toFixed(2))}
                      </p>
                    </div>
                  </div>
                </FramePanel>
              </Frame>
            </div>

            {/* Gráfico de Barras Verticais da Produção do Ano */}
            <Frame>
              <FrameHeader className="py-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="size-4 text-primary" />
                  <div>
                    <FrameTitle>Produção em {selectedYear}</FrameTitle>
                    <FrameDescription>
                      Sua participação mensal nas NFS-e emitidas
                    </FrameDescription>
                  </div>
                </div>
              </FrameHeader>

              <FramePanel className="p-3 sm:p-4">
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data?.monthlyProduction || []}
                      margin={{ top: 8, right: 4, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                        tickFormatter={(v) =>
                          v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)
                        }
                      />
                      <Tooltip
                        cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                        contentStyle={{
                          backgroundColor: "var(--popover)",
                          border: "1px solid var(--border)",
                          borderRadius: "10px",
                          fontSize: "12px",
                          color: "var(--popover-foreground)",
                        }}
                        formatter={(value: any) => [
                          `R$ ${toBRLDecimal(Number(value || 0).toFixed(2))}`,
                          "Produção",
                        ]}
                      />
                      <Bar
                        dataKey="production"
                        fill="var(--primary)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </FramePanel>
            </Frame>

            {/* Lista das Últimas Notas Emitidas */}
            <Frame>
              <FrameHeader className="py-3">
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-primary" />
                  <div>
                    <FrameTitle>Últimas Notas Emitidas</FrameTitle>
                    <FrameDescription>
                      Toque em uma nota para ver sua produção e o valor líquido recebido
                    </FrameDescription>
                  </div>
                </div>
                <StatusBadge tone="slate" className="tabular-nums">
                  {data?.recentInvoices.length || 0}
                </StatusBadge>
              </FrameHeader>

              <FramePanel className="overflow-hidden">
                {!data?.recentInvoices || data.recentInvoices.length === 0 ? (
                  <EmptyState
                    className="py-10"
                    icon={<FileText className="size-5" />}
                    title="Nenhuma nota emitida"
                    description="Quando uma NFS-e for emitida com sua participação, ela aparecerá aqui."
                  />
                ) : (
                  <LinearList>
                    {data.recentInvoices.map((inv) => (
                      <LinearRow
                        key={inv.id}
                        interactive
                        onClick={() => setSelectedInvoice(inv)}
                        className="py-3.5 cursor-pointer active:bg-muted/70"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {inv.clientName}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                            <span className="font-medium text-foreground/90">
                              NFS-e #{inv.invoiceNumber}
                            </span>
                            <span>·</span>
                            <span>{formatDate(inv.issueDate)}</span>
                            {inv.payoutStatus === "paid" ? (
                              <StatusBadge tone="emerald">Recebido</StatusBadge>
                            ) : inv.payoutStatus === "partially_paid" ? (
                              <StatusBadge tone="sky">Parcial</StatusBadge>
                            ) : (
                              <StatusBadge tone="amber">A receber</StatusBadge>
                            )}
                          </div>
                        </div>

                        <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                      </LinearRow>
                    ))}
                  </LinearList>
                )}
              </FramePanel>
            </Frame>
          </>
        )}
      </main>

      {/* Modal de Detalhes da NFS-e (Centralizado, sem download de DANFSe/XML) */}
      <Dialog
        open={!!selectedInvoice}
        onOpenChange={(open) => {
          if (!open) setSelectedInvoice(null);
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-w-sm bg-card border-border text-foreground rounded-2xl p-6">
          {selectedInvoice && (
            <div className="space-y-5">
              <DialogHeader className="text-center sm:text-center space-y-1.5">
                <div className="mx-auto">
                  <StatusBadge tone="slate" className="tabular-nums">
                    NFS-e #{selectedInvoice.invoiceNumber}
                  </StatusBadge>
                </div>
                <DialogTitle className="text-base font-semibold text-foreground text-center leading-snug pt-1">
                  {selectedInvoice.clientName}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground text-center tabular-nums flex items-center justify-center gap-1.5">
                  <Calendar className="size-3.5" />
                  Emissão: {formatDate(selectedInvoice.issueDate)}
                </DialogDescription>
              </DialogHeader>

              <Frame>
                <FramePanel className="overflow-hidden">
                  <LinearList>
                    <LinearRow interactive={false} className="py-3">
                      <span className="text-xs text-muted-foreground">
                        Sua Produção na Nota
                      </span>
                      <strong className="text-sm font-semibold text-foreground tabular-nums">
                        R${" "}
                        {toBRLDecimal(
                          selectedInvoice.productionValue.toFixed(2)
                        )}
                      </strong>
                    </LinearRow>

                    {selectedInvoice.adminFeePercentage > 0 && (
                      <LinearRow interactive={false} className="py-2.5">
                        <span className="text-xs text-muted-foreground">
                          Taxa Admin ({selectedInvoice.adminFeePercentage}%)
                        </span>
                        <span className="text-xs font-medium text-muted-foreground tabular-nums">
                          - R${" "}
                          {toBRLDecimal(
                            selectedInvoice.adminFeeAmount.toFixed(2)
                          )}
                        </span>
                      </LinearRow>
                    )}

                    <LinearRow
                      interactive={false}
                      className="py-3.5 bg-muted/40"
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-semibold text-foreground block">
                          Valor Líquido Recebido
                        </span>
                        {selectedInvoice.lastPaymentDate ? (
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            Pago em {formatDate(selectedInvoice.lastPaymentDate)}
                          </span>
                        ) : (
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            Previsto: R${" "}
                            {toBRLDecimal(
                              selectedInvoice.netPayableAmount.toFixed(2)
                            )}
                          </span>
                        )}
                      </div>
                      <strong className="text-base font-semibold text-primary tabular-nums">
                        R${" "}
                        {toBRLDecimal(
                          selectedInvoice.netReceivedAmount.toFixed(2)
                        )}
                      </strong>
                    </LinearRow>
                  </LinearList>
                </FramePanel>
              </Frame>

              <div className="flex items-center justify-center">
                {selectedInvoice.payoutStatus === "paid" ? (
                  <StatusBadge tone="emerald">
                    <CheckCircle2 className="size-3 mr-1" />
                    Repasse concluído
                  </StatusBadge>
                ) : selectedInvoice.payoutStatus === "partially_paid" ? (
                  <StatusBadge tone="sky">
                    <Clock className="size-3 mr-1" />
                    Repasse parcial registrado
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="amber">
                    <Clock className="size-3 mr-1" />
                    Aguardando repasse
                  </StatusBadge>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedInvoice(null)}
                className="w-full h-9 rounded-xl text-xs font-medium"
              >
                Fechar
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Sheet de Mensagens / Notificações */}
      <Sheet open={showMessages} onOpenChange={setShowMessages}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-md p-0 flex flex-col bg-background border-l border-border"
        >
          <SheetHeader className="px-5 py-4 border-b border-border bg-muted/40 shrink-0">
            <div className="flex items-center justify-between gap-2 pr-6">
              <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
                <MessageSquare className="size-4 text-primary" />
                Mensagens
              </SheetTitle>
              {unreadCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleMarkAllRead}
                  className="h-7 px-2 text-[11px] text-primary hover:text-primary"
                >
                  <CheckCheck className="size-3.5 mr-1" />
                  Marcar lidas
                </Button>
              )}
            </div>
            <SheetDescription className="text-xs text-muted-foreground">
              Avisos automáticos sobre notas emitidas e repasses baixados.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-4">
            {isLoadingMessages ? (
              <div className="space-y-3 animate-pulse">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-20 bg-muted rounded-xl" />
                ))}
              </div>
            ) : notifications.length === 0 ? (
              <EmptyState
                className="py-12"
                icon={<MessageSquare className="size-5" />}
                title="Nenhuma mensagem ainda"
                description="Você receberá avisos curtos aqui sempre que uma NFS-e for emitida ou um repasse for baixado."
              />
            ) : (
              <Frame>
                <FramePanel className="overflow-hidden">
                  <LinearList>
                    {notifications.map((notif) => {
                      const isUnread = !notif.read_at;
                      const isPayout = notif.type === "PAYABLE_PAID";

                      return (
                        <LinearRow
                          key={notif.id}
                          interactive={isUnread}
                          onClick={
                            isUnread
                              ? () => handleMarkAsRead(notif.id)
                              : undefined
                          }
                          className={`items-start py-3 ${
                            isUnread ? "bg-primary/5" : ""
                          }`}
                        >
                          <div
                            className={`size-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                              isPayout
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                : "bg-accent text-accent-foreground border-primary/20"
                            }`}
                          >
                            {isPayout ? (
                              <Wallet className="size-4" />
                            ) : (
                              <FileText className="size-4" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-foreground truncate">
                                {notif.title}
                              </span>
                              {isUnread && (
                                <span className="size-2 rounded-full bg-primary shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              {notif.message}
                            </p>
                            <span className="text-[10px] text-muted-foreground/80 tabular-nums block">
                              {new Date(notif.created_at).toLocaleString(
                                "pt-BR",
                                {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }
                              )}
                            </span>
                          </div>
                        </LinearRow>
                      );
                    })}
                  </LinearList>
                </FramePanel>
              </Frame>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
