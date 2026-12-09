"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Search, X, Check, Loader2, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InlineComboboxItem {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  /** Texto adicional para busca local (ex: CNPJ sem pontuação, código IBGE, etc.) */
  searchText?: string;
}

interface InlineComboboxProps {
  items: InlineComboboxItem[];
  value: string;
  displayValue: string;
  onSelect: (item: InlineComboboxItem) => void;
  onClear?: () => void;
  onQueryChange?: (query: string) => void;
  onOpenChange?: (open: boolean) => void;
  shouldFilter?: boolean;
  isLoading?: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}

function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function InlineCombobox({
  items,
  value,
  displayValue,
  onSelect,
  onClear,
  onQueryChange,
  onOpenChange,
  shouldFilter = true,
  isLoading = false,
  loadingMessage = "Buscando...",
  emptyMessage = "Nenhum resultado encontrado.",
  placeholder = "Buscar...",
  disabled = false,
  className,
  id,
}: InlineComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const setOpenState = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  // Fecha ao clicar fora
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenState(false);
        setQuery("");
        onQueryChange?.("");
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [open]);

  const filteredItems = useMemo(() => {
    if (!shouldFilter) return items;
    const trimmed = query.trim();
    if (!trimmed) return items;
    const needle = normalizeText(trimmed);
    const digitsNeedle = trimmed.replace(/\D/g, "");
    return items.filter((item) => {
      const haystack = normalizeText(
        `${item.label} ${item.sublabel ?? ""} ${item.badge ?? ""} ${item.searchText ?? ""}`
      );
      if (haystack.includes(needle)) return true;
      if (digitsNeedle.length >= 2) {
        const digitsHaystack = `${item.sublabel ?? ""} ${item.badge ?? ""} ${item.searchText ?? ""}`.replace(
          /\D/g,
          ""
        );
        if (digitsHaystack.includes(digitsNeedle)) return true;
      }
      return false;
    });
  }, [items, query, shouldFilter]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query, open, filteredItems.length]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-index="${highlightedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex, open]);

  const handleFocus = () => {
    if (disabled) return;
    if (!open) {
      setQuery("");
      onQueryChange?.("");
      setOpenState(true);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setQuery(next);
    onQueryChange?.(next);
    if (!open) {
      setOpenState(true);
    }
  };

  const handleSelectItem = (item: InlineComboboxItem) => {
    onSelect(item);
    setQuery("");
    onQueryChange?.("");
    setOpenState(false);
    inputRef.current?.blur();
  };

  const handleClear = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setQuery("");
    onQueryChange?.("");
    onClear?.();
    inputRef.current?.focus();
    setOpenState(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        setOpenState(true);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredItems.length > 0
          ? (prev - 1 + filteredItems.length) % filteredItems.length
          : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredItems[highlightedIndex];
      if (target) {
        handleSelectItem(target);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setQuery("");
      onQueryChange?.("");
      setOpenState(false);
      inputRef.current?.blur();
    }
  };

  const inputValue = open ? query : displayValue;
  const inputPlaceholder = open && displayValue ? displayValue : placeholder;

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <div className="relative flex items-center w-full">
        <Search className="pointer-events-none absolute left-3 w-4 h-4 text-primary/80 shrink-0" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          value={inputValue}
          onFocus={handleFocus}
          onClick={handleFocus}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={inputPlaceholder}
          className={cn(
            "w-full h-10 pl-9 pr-14 rounded-xl border border-border bg-background text-sm text-foreground",
            "placeholder:text-muted-foreground transition-colors outline-none",
            "hover:border-primary/50 focus:border-primary focus:ring-1 focus:ring-ring",
            "disabled:opacity-50 disabled:cursor-not-allowed truncate",
            !open && displayValue && "font-medium"
          )}
        />
        <div className="absolute right-2.5 flex items-center gap-1">
          {isLoading ? (
            <Loader2 className="w-4 h-4 text-primary animate-spin" />
          ) : (
            <>
              {(query || (value && onClear)) && !disabled && (
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={handleClear}
                  className="p-0.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  aria-label="Limpar seleção"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                disabled={disabled}
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (open) {
                    setQuery("");
                    onQueryChange?.("");
                    setOpenState(false);
                  } else {
                    inputRef.current?.focus();
                    setOpenState(true);
                  }
                }}
                className="p-0.5 rounded-md text-muted-foreground hover:text-foreground transition-colors"
                aria-label={open ? "Fechar lista" : "Abrir lista"}
              >
                <ChevronDown
                  className={cn(
                    "w-4 h-4 transition-transform duration-150",
                    open && "rotate-180 text-primary"
                  )}
                />
              </button>
            </>
          )}
        </div>
      </div>

      {open && (
        <div
          ref={listRef}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 max-h-72 overflow-y-auto rounded-xl border border-border bg-popover text-popover-foreground shadow-xl py-1"
        >
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 p-4 text-xs text-muted-foreground">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              <span>{loadingMessage}</span>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-4 text-xs text-muted-foreground text-center">
              {emptyMessage}
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = item.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <div
                  key={item.value}
                  data-index={idx}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectItem(item);
                  }}
                  className={cn(
                    "flex items-center justify-between gap-2 px-3 py-2 cursor-pointer transition-colors border-b border-border/40 last:border-b-0",
                    isHighlighted
                      ? "bg-[#003833] text-white"
                      : "hover:bg-[#003833] hover:text-white"
                  )}
                >
                  <div className="flex flex-col min-w-0 flex-1">
                    <span
                      className={cn(
                        "text-xs sm:text-sm font-medium truncate",
                        isHighlighted ? "text-white" : "text-foreground"
                      )}
                    >
                      {item.label}
                    </span>
                    {item.sublabel && (
                      <span
                        className={cn(
                          "text-[11px] tabular-nums truncate",
                          isHighlighted ? "text-[#00F5A0]" : "text-primary"
                        )}
                      >
                        {item.sublabel}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.badge && (
                      <span
                        className={cn(
                          "text-[11px] tabular-nums",
                          isHighlighted ? "text-[#00F5A0]" : "text-primary"
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                    {isSelected && (
                      <Check
                        className={cn(
                          "w-4 h-4 shrink-0",
                          isHighlighted ? "text-[#00F5A0]" : "text-primary"
                        )}
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
