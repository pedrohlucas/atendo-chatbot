import { MessageCircle } from "lucide-react";
import { BRAND } from "@/lib/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <MessageCircle className="h-4 w-4" />
            </span>
            {BRAND.name}
          </div>
          {children}
        </div>
      </div>
      <div className="hidden flex-col justify-center bg-brand-900 px-12 text-brand-50 lg:flex">
        <p className="max-w-md text-3xl font-semibold leading-tight text-white">
          Seu negócio atendendo no WhatsApp 24 horas por dia — sem contratar mais ninguém.
        </p>
        <ul className="mt-8 space-y-3 text-brand-100">
          <li>✓ Responde preços, horários e dúvidas frequentes</li>
          <li>✓ Agenda clientes direto na sua agenda</li>
          <li>✓ Passa para você quando precisa de um humano</li>
        </ul>
      </div>
    </div>
  );
}
