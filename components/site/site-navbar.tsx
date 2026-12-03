"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Lock,
  Menu,
  Moon,
  Sun,
  X,
} from "lucide-react";

interface SiteNavbarProps {
  isAuthenticated?: boolean;
  dashboardUrl?: string;
}

const NAV_LINKS = [
  { label: "Início", href: "/" },
  { label: "Sobre", href: "/sobre" },
  { label: "Serviços", href: "/servicos" },
  { label: "Contato", href: "/contato" },
];

export function SiteNavbar({
  isAuthenticated = false,
  dashboardUrl = "/admin",
}: SiteNavbarProps) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = pathname === "/";

  useEffect(() => {
    setMounted(true);
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isSoftTop = isHome && !scrolled && !mobileOpen;

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        isSoftTop
          ? "bg-background/75 backdrop-blur-md border-b border-border/50"
          : "bg-background/92 backdrop-blur-xl border-b border-border/80 shadow-2xs"
      }`}
    >
      <nav
        aria-label="Navegação Institucional"
        className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-4"
      >
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
          onClick={() => setMobileOpen(false)}
        >
          <Image
            src="/logohorizontal.png"
            alt="VisionMED"
            width={160}
            height={40}
            className="h-7 sm:h-8 w-auto object-contain"
            priority
          />
        </Link>

        {/* Links Desktop */}
        <div className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3.5 py-2 rounded-full text-sm font-medium transition-colors ${
                  active
                    ? "bg-accent text-accent-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Ações Desktop */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          {mounted && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Alternar tema"
              className="size-9 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              {theme === "dark" ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </Button>
          )}

          <Link href={isAuthenticated ? dashboardUrl : "/sign-in"}>
            <Button
              size="sm"
              className="h-9 px-4 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs shadow-sm gap-1.5"
            >
              {isAuthenticated ? (
                <>
                  Acessar Portal
                  <ArrowRight className="size-3.5" />
                </>
              ) : (
                <>
                  <Lock className="size-3.5" />
                  Área do Cliente
                </>
              )}
            </Button>
          </Link>
        </div>

        {/* Botões Mobile */}
        <div className="flex md:hidden items-center gap-1.5">
          {mounted && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Alternar tema"
              className="size-9 rounded-full text-muted-foreground hover:text-foreground"
            >
              {theme === "dark" ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
            className="size-9 rounded-lg text-foreground hover:bg-muted"
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </nav>

      {/* Menu Mobile Expandido */}
      {mobileOpen && (
        <div className="md:hidden border-t border-border bg-background/98 backdrop-blur-xl px-4 py-4 space-y-2 shadow-lg">
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-accent text-accent-foreground font-semibold"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="pt-2 border-t border-border">
            <Link
              href={isAuthenticated ? dashboardUrl : "/sign-in"}
              onClick={() => setMobileOpen(false)}
              className="block"
            >
              <Button className="w-full h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm gap-2">
                {isAuthenticated ? (
                  <>
                    Acessar Portal
                    <ArrowRight className="size-4" />
                  </>
                ) : (
                  <>
                    <Lock className="size-4" />
                    Área do Cliente (Login)
                  </>
                )}
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
