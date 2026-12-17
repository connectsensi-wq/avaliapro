"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Bell,
  Check,
  CheckCheck,
  Loader2,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

interface AdminNotificationItem {
  id: string;
  companyId: string | null;
  professional_id: string | null;
  type: string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
  professional?: {
    id: string;
    name: string;
    companyId: string;
  } | null;
}

interface AdminNotificationsBellProps {
  companyId?: string | null;
}

export function AdminNotificationsBell({
  companyId,
}: AdminNotificationsBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>(
    []
  );
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  const loadNotifications = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const qs = companyId
          ? `?companyId=${encodeURIComponent(companyId)}`
          : "";
        const res = await fetch(`/api/admin/notifications${qs}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        setNotifications(
          Array.isArray(data.notifications) ? data.notifications : []
        );
        setUnreadCount(Number(data.unreadCount || 0));
        setHasLoaded(true);
      } catch (err) {
        console.error("Erro ao carregar notificações:", err);
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [companyId]
  );

  // Carrega contagem inicial e atualiza ao voltar o foco para a aba
  useEffect(() => {
    loadNotifications(true);
    const onFocus = () => loadNotifications(true);
    window.addEventListener("focus", onFocus);
    const interval = setInterval(() => loadNotifications(true), 60_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(interval);
    };
  }, [loadNotifications]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      loadNotifications(!hasLoaded);
    }
  };

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const target = notifications.find((n) => n.id === id);
    if (!target || target.read_at) return;

    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: nowIso } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));

    try {
      const res = await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error();
    } catch {
      loadNotifications(true);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, read_at: n.read_at || nowIso }))
    );
    setUnreadCount(0);

    try {
      const res = await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true, companyId: companyId || null }),
      });
      if (!res.ok) throw new Error();
    } catch {
      loadNotifications(true);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = notifications.find((n) => n.id === id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (target && !target.read_at) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }

    try {
      const res = await fetch(
        `/api/admin/notifications?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error();
    } catch {
      toast.error("Não foi possível excluir a notificação.");
      loadNotifications(true);
    }
  };

  const handleOpenNotification = async (notif: AdminNotificationItem) => {
    if (!notif.read_at) {
      await handleMarkAsRead(notif.id);
    }
    setOpen(false);
    if (notif.professional_id) {
      router.push(
        `/professionals?id=${encodeURIComponent(notif.professional_id)}`
      );
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative size-9 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted"
          title="Notificações"
          aria-label="Notificações"
        >
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold flex items-center justify-center tabular-nums">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[340px] sm:w-[380px] p-0 rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border bg-muted/40">
          <div className="flex items-center gap-2">
            <Bell className="size-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">
              Notificações
            </h3>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-bold tabular-nums">
                {unreadCount}
              </span>
            )}
          </div>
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

        <div className="max-h-96 overflow-y-auto divide-y divide-border/70">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" />
              <span>Carregando...</span>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 px-6 gap-1.5">
              <div className="size-9 rounded-xl bg-muted border border-border flex items-center justify-center text-muted-foreground mb-1">
                <Bell className="size-4" />
              </div>
              <p className="text-xs font-semibold text-foreground">
                Nenhuma notificação
              </p>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Quando um profissional concluir o onboarding no portal, você será avisado aqui.
              </p>
            </div>
          ) : (
            notifications.map((notif) => {
              const isUnread = !notif.read_at;
              return (
                <div
                  key={notif.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenNotification(notif)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleOpenNotification(notif);
                    }
                  }}
                  className={`flex items-start gap-3 px-4 py-3 text-left transition-colors cursor-pointer hover:bg-muted/60 ${
                    isUnread ? "bg-primary/5" : ""
                  }`}
                >
                  <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
                    <UserCheck className="size-4" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {notif.title}
                      </span>
                      {isUnread && (
                        <span className="size-1.5 rounded-full bg-primary shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {notif.message}
                    </p>
                    <span className="text-[10px] text-muted-foreground/80 tabular-nums block pt-0.5">
                      {new Date(notif.created_at).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    {isUnread && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={(e) => handleMarkAsRead(notif.id, e)}
                        title="Marcar como lida"
                        aria-label="Marcar como lida"
                        className="size-7 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10"
                      >
                        <Check className="size-3.5" />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={(e) => handleDelete(notif.id, e)}
                      title="Excluir notificação"
                      aria-label="Excluir notificação"
                      className="size-7 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
