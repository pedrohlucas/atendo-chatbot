import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";
import { Logo } from "@/components/logo";

const EXAMPLE: { from: "cliente" | "assistente"; text: string; time: string }[] = [
  { from: "cliente", text: "Boa noite! Vocês têm horário amanhã pra dermatologista?", time: "22:14" },
  { from: "assistente", text: "Boa noite! Tenho amanhã às 9h40 ou às 15h. Qual fica melhor pra você?", time: "22:14" },
  { from: "cliente", text: "15h", time: "22:15" },
  { from: "assistente", text: "Pronto, marcado para amanhã às 15h com a Dra. Paula. Te mando um lembrete de manhã.", time: "22:15" },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="relative flex flex-col justify-center bg-folha px-6 py-12 sm:px-12">
        <ThemeToggle className="absolute right-4 top-4" />
        <div className="mx-auto w-full max-w-sm">
          <Link href="/" className="mb-10 inline-block rounded-md"><Logo className="h-8" /></Link>
          {children}
        </div>
      </div>

      <div className="hidden flex-col justify-center bg-[#0f4c4a] px-14 py-12 lg:flex">
        <p className="max-w-[22ch] text-[2.125rem] font-extrabold leading-tight tracking-[-0.015em] text-white">
          Enquanto a clínica dorme, a assistente marca a consulta.
        </p>
        <div className="mt-10 max-w-md space-y-2 rounded-[10px] bg-chat-fundo p-4" aria-label="Exemplo de conversa no WhatsApp">
          {EXAMPLE.map((m, i) => (
            <div key={i} className={m.from === "cliente" ? "flex justify-end" : "flex justify-start"}>
              <p className={`max-w-[85%] rounded-lg px-3 py-2 text-[0.9375rem] text-grafite shadow-sm ${m.from === "cliente" ? "bg-chat-saida" : "bg-chat-entrada"}`}>
                {m.text}
                <span className="ml-2 align-bottom text-[0.6875rem] text-chat-hora">{m.time}</span>
              </p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-md text-[#d5eae6]">
          Ela responde preços, horários e dúvidas com as informações que você passar, e chama você quando precisa de uma pessoa.
        </p>
      </div>
    </div>
  );
}
