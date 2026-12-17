"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Plug,
  Settings,
  Sparkles,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { usePanel } from "@/lib/store";
import { atendendo } from "@/lib/assinatura";
import { sair } from "@/lib/acoes-conta";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";

type Item = { href: string; label: string; icon: React.ElementType; badge?: "unread" };

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const unread = usePanel((s) => s.conversations.reduce((n, c) => n + c.unread, 0));
  const account = usePanel((s) => s.account);
  const businessName = usePanel((s) => s.knowledge.businessName);
  const persona = usePanel((s) => s.persona);
  const whatsapp = usePanel((s) => s.integrations.whatsapp);
  const assinatura = usePanel((s) => s.assinatura);
  const ativa = whatsapp.connected && atendendo(assinatura);
  const signOut = usePanel((s) => s.signOut);

  const groups: { title: string; items: Item[] }[] = [
    {
      title: "Dia a dia",
      items: [
        { href: "/painel", label: "Visão geral", icon: LayoutDashboard },
        { href: "/painel/conversas", label: "Conversas", icon: MessagesSquare, badge: "unread" },
        { href: "/painel/agenda", label: "Agenda", icon: CalendarDays },
        { href: "/painel/relatorios", label: "Relatórios", icon: BarChart3 },
      ],
    },
    {
      title: `Ensinar a ${persona.name || "assistente"}`,
      items: [
        { href: "/painel/conhecimento", label: "Sobre o seu negócio", icon: BookOpen },
        { href: "/painel/bot", label: "Jeito de falar", icon: Sparkles },
      ],
    },
    {
      title: "Ajustes",
      items: [
        { href: "/painel/conexoes", label: "Conexões", icon: Plug },
        { href: "/painel/conta", label: "Conta", icon: Settings },
      ],
    },
  ];

  return (
    <nav aria-label="Painel" className="flex h-full flex-col bg-folha">
      <div className="px-5 pb-4 pt-5">
        <p translate="no" className="text-lg font-extrabold tracking-[-0.02em] text-brand-700">{BRAND.name}</p>
        <Link
          href="/painel/bot"
          onClick={onNavigate}
          className="mt-4 flex items-center gap-3 rounded-[10px] border border-pauta p-3 hover:border-brand-200"
        >
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl"
            style={{ background: `${persona.color}1a` }}
            aria-hidden
          >
            {persona.avatar}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-bold text-grafite">{persona.name}</span>
            <span className="flex items-center gap-1.5 text-xs text-grafite-2">
              <span className={cn("h-2 w-2 rounded-full", ativa ? "bg-emerald-500" : "bg-slate-300")} />
              {ativa ? "Atendendo no WhatsApp" : "Ainda não está atendendo"}
            </span>
          </span>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {groups.map((g) => (
          <div key={g.title} className="mt-3">
            <p className="px-3 pb-1 text-[0.8125rem] text-grafite-2">{g.title}</p>
            {g.items.map((item) => {
              const active = item.href === "/painel" ? pathname === "/painel" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-3 rounded-md py-2 pl-4 pr-3 text-[0.9375rem]",
                    active ? "font-bold text-brand-700" : "text-grafite hover:bg-papel",
                  )}
                >
                  {active && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-brand-600" aria-hidden />}
                  <Icon className={cn("h-4 w-4", active ? "text-brand-600" : "text-grafite-2")} />
                  <span className="flex-1">{item.label}</span>
                  {item.badge && unread > 0 && (
                    <span className="marca-texto text-sm font-bold text-grafite" aria-label={`${unread} não lidas`}>
                      {unread}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 border-t border-pauta px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-grafite">{account?.name}</p>
          <p className="truncate text-xs text-grafite-2">{businessName || account?.email}</p>
        </div>
        <ThemeToggle />
        <button
          title="Sair"
          aria-label="Sair"
          onClick={async () => {
            await sair().catch(() => undefined);
            signOut();
            router.push("/login");
          }}
          className="rounded-md p-1.5 text-grafite-2 hover:bg-papel hover:text-brand-700"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
