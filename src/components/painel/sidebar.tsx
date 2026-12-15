"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MessagesSquare,
  Plug,
  Settings,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { usePanel } from "@/lib/store";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/painel", label: "Visão geral", icon: LayoutDashboard },
  { href: "/painel/conversas", label: "Conversas", icon: MessagesSquare, badge: "unread" as const },
  { href: "/painel/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/painel/relatorios", label: "Relatórios", icon: BarChart3 },
  { section: "Configurar seu bot" },
  { href: "/painel/conhecimento", label: "Base de conhecimento", icon: BookOpen },
  { href: "/painel/bot", label: "Personalidade do bot", icon: Bot },
  { href: "/painel/conexoes", label: "Conexões", icon: Plug },
  { href: "/painel/conta", label: "Conta", icon: Settings },
] as const;

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const unread = usePanel((s) => s.conversations.reduce((n, c) => n + c.unread, 0));
  const account = usePanel((s) => s.account);
  const businessName = usePanel((s) => s.knowledge.businessName);
  const signOut = usePanel((s) => s.signOut);

  return (
    <nav className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center gap-2 border-b border-slate-100 px-5 font-semibold">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
          <MessageCircle className="h-4 w-4" />
        </span>
        {BRAND.name}
      </div>

      <div className="flex-1 space-y-0.5 overflow-y-auto p-3">
        {NAV.map((item, i) => {
          if ("section" in item)
            return (
              <p key={i} className="px-3 pb-1 pt-5 text-xs font-medium uppercase tracking-wide text-slate-400">
                {item.section}
              </p>
            );
          const active = item.href === "/painel" ? pathname === "/painel" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1">{item.label}</span>
              {"badge" in item && unread > 0 && (
                <span className="rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-white">{unread}</span>
              )}
            </Link>
          );
        })}
      </div>

      <div className="border-t border-slate-100 p-3">
        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
            {account?.name?.[0]?.toUpperCase() ?? "?"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{account?.name}</p>
            <p className="truncate text-xs text-slate-500">{businessName || account?.email}</p>
          </div>
          <button
            title="Sair"
            onClick={() => {
              signOut();
              router.push("/login");
            }}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </nav>
  );
}
