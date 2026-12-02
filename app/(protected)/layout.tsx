"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Building2,
  LayoutDashboard,
  Users,
  UserCheck,
  FileText,
  TrendingUp,
  TrendingDown,
  Bell,
  ChevronDownIcon,
  Menu,
  Grid2x2Plus,
  ArrowLeftRight,
  Percent,
  Stethoscope,
  Receipt,
  BarChart3,
  Sun,
  Moon,
} from "lucide-react";

const registerItems = [
  {
    name: "Empresas",
    description: "Estrutura societária, dados fiscais e certificados A1",
    href: "/companies",
    icon: Building2,
  },
  {
    name: "Especialidades",
    description: "Qualificação técnica e especialidades médicas",
    href: "/specialties",
    icon: Stethoscope,
  },
  {
    name: "Serviços",
    description: "Procedimentos e códigos fiscais para emissão de NFS-e",
    href: "/services",
    icon: FileText,
  },
  {
    name: "Profissionais",
    description: "Médicos, taxas administrativas e certificados digitais",
    href: "/professionals",
    icon: UserCheck,
  },
  {
    name: "Clientes",
    description: "Carteira de hospitais, clínicas e perfil de retenções",
    href: "/clients",
    icon: Users,
  },
];

const financialItems = [
  {
    name: "Notas Fiscais",
    description: "Emissão, importação de XML e acompanhamento de NFS-e",
    href: "/invoices",
    icon: Receipt,
  },
  {
    name: "Contas a Receber",
    description: "Liquidação de NFS-e e retenções efetivas por recebimento",
    href: "/accountsreceivable",
    icon: TrendingUp,
  },
  {
    name: "Contas a Pagar",
    description: "Repasses médicos com cálculo de taxa administrativa",
    href: "/accountspayable",
    icon: TrendingDown,
  },
];

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [companies, setCompanies] = useState<any[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openRegisterPopover, setOpenRegisterPopover] = useState(false);
  const [openFinancialPopover, setOpenFinancialPopover] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const loadCompanies = useCallback(async () => {
    try {
      const res = await fetch("/api/companies");
      const data = await res.json();
      setCompanies(Array.isArray(data) ? data : []);

      if (Array.isArray(data) && data.length > 0) {
        const storedCompanyId = localStorage.getItem("selectedCompanyId");
        let initialCompany = data[0];
        if (storedCompanyId) {
          const foundCompany = data.find((c: any) => c.id === storedCompanyId);
          if (foundCompany) initialCompany = foundCompany;
        }
        setSelectedCompany(initialCompany);
        localStorage.setItem("selectedCompanyId", initialCompany.id);
      }
    } catch (error) {
      console.error("Erro ao carregar empresas:", error);
    }
  }, []);

  const isProfessionalPortal =
    pathname === "/professional" || pathname.startsWith("/professional/");

  useEffect(() => {
    if (!isProfessionalPortal) {
      loadCompanies();
    }
  }, [loadCompanies, isProfessionalPortal]);

  if (isProfessionalPortal) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground font-sans antialiased">
        {children}
      </div>
    );
  }

  const handleCompanyChange = (companyId: string) => {
    const company = companies.find((c) => c.id === companyId);
    setSelectedCompany(company);
    localStorage.setItem("selectedCompanyId", companyId);
    window.location.reload();
  };

  const isRegisterActive = registerItems.some((item) =>
    pathname.startsWith(item.href)
  );
  const isFinancialActive = financialItems.some((item) =>
    pathname.startsWith(item.href)
  );

  const navLinkClass = (active: boolean) =>
    `inline-flex items-center gap-1 rounded-full px-2.5 xl:px-3.5 py-1.5 text-xs xl:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
      active
        ? "bg-accent text-accent-foreground font-semibold"
        : "text-muted-foreground hover:bg-muted hover:text-foreground"
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans antialiased">
      {/* Top Navbar (mantida no estilo horizontal limpo, compatível Light + Dark) */}
      <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-card/85 backdrop-blur-md">
        <nav
          aria-label="Global"
          className="flex w-full items-center justify-between px-4 sm:px-6 lg:px-8 h-16 gap-4"
        >
          {/* Logo & Seletor de Empresa */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link href="/admin" className="-m-1.5 p-1.5 flex items-center shrink-0">
              <span className="sr-only">VisionMED</span>
              <Image
                src="/logohorizontal.png"
                alt="VisionMED"
                width={150}
                height={38}
                className="h-6 xl:h-7 w-auto object-contain"
                priority
              />
            </Link>

            {companies.length > 0 && (
              <div className="hidden lg:flex items-center gap-2 shrink-0">
                <span className="h-4 w-px bg-border shrink-0" />
                <div className="w-44 xl:w-64">
                  <Select
                    value={selectedCompany?.id || ""}
                    onValueChange={handleCompanyChange}
                  >
                    <SelectTrigger className="h-8 w-full text-xs bg-transparent border-transparent hover:bg-muted rounded-lg focus:ring-1 focus:ring-ring shadow-none text-foreground font-medium [&>span]:truncate">
                      <SelectValue placeholder="Selecionar empresa" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-popover-foreground shadow-lg rounded-xl">
                      {companies.map((c) => (
                        <SelectItem
                          key={c.id}
                          value={c.id}
                          className="text-xs rounded-lg focus:bg-accent focus:text-accent-foreground"
                        >
                          <span className="font-medium">{c.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>

          {/* Menus Desktop (LG+) */}
          <div className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0">
            <Link href="/admin" className={navLinkClass(pathname === "/admin")}>
              Painel
            </Link>

            <Popover
              open={openRegisterPopover}
              onOpenChange={setOpenRegisterPopover}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className={navLinkClass(isRegisterActive)}
                >
                  Cadastros & Operacional
                  <ChevronDownIcon
                    aria-hidden="true"
                    className="size-3.5 opacity-70"
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-80 bg-popover border border-border rounded-2xl p-1.5 shadow-lg"
              >
                <div className="space-y-0.5">
                  {registerItems.map((item) => {
                    const active = pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={() => setOpenRegisterPopover(false)}
                        className={`group flex items-center gap-3 rounded-xl p-2.5 text-sm transition-colors ${
                          active
                            ? "bg-accent text-accent-foreground"
                            : "hover:bg-muted text-foreground"
                        }`}
                      >
                        <div
                          className={`flex size-8 flex-none items-center justify-center rounded-lg border transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-card border-border text-muted-foreground group-hover:text-primary group-hover:border-primary/40"
                          }`}
                        >
                          <item.icon aria-hidden="true" className="size-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-medium leading-tight">
                            {item.name}
                          </span>
                          <p className="text-muted-foreground text-xs line-clamp-1 mt-0.5">
                            {item.description}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>

            <Popover
              open={openFinancialPopover}
              onOpenChange={setOpenFinancialPopover}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className={navLinkClass(isFinancialActive)}
                >
                  Financeiro & Repasses
                  <ChevronDownIcon
                    aria-hidden="true"
                    className="size-3.5 opacity-70"
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-80 bg-popover border border-border rounded-2xl p-1.5 shadow-lg"
              >
                <div className="space-y-0.5">
                  {financialItems.map((item) => {
                    const active = pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={() => setOpenFinancialPopover(false)}
                        className={`group flex items-center gap-3 rounded-xl p-2.5 text-sm transition-colors ${
                          active
                            ? "bg-accent text-accent-foreground"
                            : "hover:bg-muted text-foreground"
                        }`}
                      >
                        <div
                          className={`flex size-8 flex-none items-center justify-center rounded-lg border transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-card border-border text-muted-foreground group-hover:text-primary group-hover:border-primary/40"
                          }`}
                        >
                          <item.icon aria-hidden="true" className="size-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-medium leading-tight">
                            {item.name}
                          </span>
                          <p className="text-muted-foreground text-xs line-clamp-1 mt-0.5">
                            {item.description}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>

            <Link
              href="/analytics"
              className={navLinkClass(pathname.startsWith("/analytics"))}
            >
              Analytics
            </Link>

            <Link
              href="/taxes"
              className={navLinkClass(pathname.startsWith("/taxes"))}
            >
              Projeção de Impostos
            </Link>
          </div>

          {/* Ações à Direita (Tema + Notificações + Conta) */}
          <div className="hidden lg:flex items-center justify-end gap-1 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="size-9 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted"
              title={
                mounted && theme === "dark"
                  ? "Mudar para modo claro"
                  : "Mudar para modo escuro"
              }
              aria-label="Alternar tema"
            >
              {mounted && theme === "dark" ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="relative size-9 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted"
              title="Notificações"
            >
              <Bell className="size-4" />
            </Button>

            <div className="flex items-center justify-center size-9 rounded-full">
              <UserButton />
            </div>
          </div>

          {/* Menu Mobile */}
          <div className="flex lg:hidden items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="size-9 rounded-full text-muted-foreground hover:text-foreground"
              aria-label="Alternar tema"
            >
              {mounted && theme === "dark" ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </Button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex items-center justify-center rounded-lg p-2 text-foreground hover:bg-muted"
            >
              <span className="sr-only">Abrir menu principal</span>
              <Menu className="size-5" />
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Drawer */}
      <Drawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        direction="right"
      >
        <DrawerContent className="lg:hidden p-4 max-w-xs ml-auto bg-card border-l border-border">
          <DrawerHeader className="px-2 pt-2 pb-4 border-b border-border flex items-start mb-4">
            <DrawerTitle className="text-base font-semibold text-foreground">
              Navegação
            </DrawerTitle>
          </DrawerHeader>

          {companies.length > 0 && (
            <div className="mb-3">
              <Select
                value={selectedCompany?.id || ""}
                onValueChange={handleCompanyChange}
              >
                <SelectTrigger className="w-full h-9 text-xs bg-muted/60 border-border rounded-lg">
                  <SelectValue placeholder="Selecionar empresa" />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border">
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      <span className="font-medium">{c.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="py-2 space-y-1.5 overflow-y-auto max-h-[calc(100vh-140px)]">
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              <LayoutDashboard className="size-4 text-primary" />
              <span>Painel</span>
            </Link>

            <Accordion type="single" collapsible className="w-full border-none">
              <AccordionItem value="register" className="border-none">
                <AccordionTrigger className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted hover:no-underline">
                  <div className="flex items-center gap-3">
                    <Grid2x2Plus className="size-4 text-primary" />
                    <span>Cadastros & Operacional</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pt-1 pb-2 pl-4 pr-2 space-y-1">
                  {registerItems.map((item) => (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 rounded-lg p-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                      <item.icon aria-hidden="true" className="size-4 text-primary" />
                      <span className="truncate">{item.name}</span>
                    </Link>
                  ))}
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <Accordion type="single" collapsible className="w-full border-none">
              <AccordionItem value="financial" className="border-none">
                <AccordionTrigger className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted hover:no-underline">
                  <div className="flex items-center gap-3">
                    <ArrowLeftRight className="size-4 text-primary" />
                    <span>Financeiro & Repasses</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pt-1 pb-2 pl-4 pr-2 space-y-1">
                  {financialItems.map((item) => (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 rounded-lg p-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                      <item.icon aria-hidden="true" className="size-4 text-primary" />
                      <span className="truncate">{item.name}</span>
                    </Link>
                  ))}
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <Link
              href="/analytics"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              <BarChart3 className="size-4 text-primary" />
              <span>Analytics</span>
            </Link>

            <Link
              href="/taxes"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              <Percent className="size-4 text-primary" />
              <span>Projeção de Impostos</span>
            </Link>
          </div>

          <div className="mt-auto border-t border-border pt-4 px-2 flex items-center gap-3">
            <UserButton />
            <span className="text-sm font-medium text-foreground">
              Minha Conta
            </span>
          </div>
        </DrawerContent>
      </Drawer>

      {/* Área Principal limpa (sem blobs/ruído visual) */}
      <main className="flex-1 overflow-auto bg-background px-4 sm:px-6 py-6 md:py-8">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
