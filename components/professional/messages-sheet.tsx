"use client";

import React from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Frame, FramePanel } from "@/components/coss/frame";
import {
  EmptyState,
  LinearList,
  LinearRow,
} from "@/components/coss/linear-list";
import {
  CheckCheck,
  FileText,
  MessageSquare,
  Wallet,
} from "lucide-react";
import { NotificationItem } from "./types";
import { MessageEmptyIllustration } from "./empty-state-illustrations";

interface MessagesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notifications: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  onMarkAsRead: (id: string) => void;
  onMarkAllRead: () => void;
}

export function MessagesSheet({
  open,
  onOpenChange,
  notifications,
  unreadCount,
  isLoading,
  onMarkAsRead,
  onMarkAllRead,
}: MessagesSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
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
                onClick={onMarkAllRead}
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
          {isLoading ? (
            <div className="space-y-3 animate-pulse">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 bg-muted rounded-xl" />
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState
              className="py-12"
              illustration={<MessageEmptyIllustration className="w-32 h-32" />}
              title="Nenhuma mensagem ainda"
              description="Você receberá avisos curtos aqui sempre que uma NFS-e for emitida ou um repasse for baixado."
            />
          ) : (
            <Frame>
              <FramePanel className="overflow-hidden">
                <LinearList>
                  {notifications.map((notif, idx) => {
                    const isUnread = !notif.read_at;
                    const isPayout = notif.type === "PAYABLE_PAID";

                    return (
                      <LinearRow
                        key={notif.id}
                        interactive={isUnread}
                        onClick={
                          isUnread ? () => onMarkAsRead(notif.id) : undefined
                        }
                        style={
                          {
                            "--stagger-index": Math.min(idx, 10),
                          } as React.CSSProperties
                        }
                        className={`t-row-press t-stagger-in !flex-row items-start py-3 transition-colors duration-200 ${
                          isUnread ? "bg-primary/5 cursor-pointer" : ""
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
                              <span className="t-badge-pop size-2 rounded-full bg-primary shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {notif.message}
                          </p>
                          <span className="text-[10px] text-muted-foreground/80 tabular-nums block">
                            {new Date(notif.created_at).toLocaleString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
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
  );
}
