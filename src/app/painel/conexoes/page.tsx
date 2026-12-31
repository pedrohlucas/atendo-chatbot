"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, CheckCircle2, MessageCircle, QrCode } from "lucide-react";
import { Badge, Button, Card, ConfirmDialog, Field, Input, PageHeader } from "@/components/ui";
import { conectarWhatsapp, desconectarGoogleAgenda, desconectarWhatsapp, possoLigarPeloId } from "@/lib/acoes-painel";
import { usePanel } from "@/lib/store";
import { CadastroWhatsapp } from "@/components/painel/cadastro-whatsapp";

// WhatsApp: numa conta de verdade, o cliente liga o próprio número pela janela
// da Meta (cadastro-whatsapp.tsx); a equipe ainda pode ligar pelo ID. Google Agenda: numa conta, conecta pela tela de permissão do
// Google. Na clínica de exemplo, as duas conexões são simuladas.

// Resultado da volta do Google (/api/google/callback manda ?google=...).
const AVISOS_GOOGLE: Record<string, { ok: boolean; texto: string }> = {
  ok: { ok: true, texto: "Google Agenda conectado. A assistente já confere seus compromissos antes de oferecer um horário." },
  negado: { ok: false, texto: "A conexão foi cancelada na tela do Google. Nada foi conectado." },
  "sem-permissao": { ok: false, texto: "Faltou a permissão da agenda. Conecte de novo e deixe marcada a caixa de ver e editar eventos." },
  "sem-config": { ok: false, texto: "A conexão com o Google Agenda ainda não está disponível. Tente mais tarde." },
  erro: { ok: false, texto: "Não foi possível conectar o Google Agenda. Tente de novo." },
};

function AvisoGoogle() {
  const aviso = AVISOS_GOOGLE[useSearchParams().get("google") ?? ""];
  if (!aviso) return null;
  return (
    <p role="status" className={aviso.ok ? "mb-4 rounded-[10px] border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800" : "mb-4 rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"}>
      {aviso.texto}
    </p>
  );
}

export default function ConnectionsPage() {
  const { integrations, setIntegration, knowledge, account, mode, reload } = usePanel();
  const conta = mode === "conta";
  const [connecting, setConnecting] = useState(false);
  const [number, setNumber] = useState(knowledge.phone);
  const [numeroId, setNumeroId] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [equipe, setEquipe] = useState(false);
  useEffect(() => {
    if (conta) possoLigarPeloId().then(setEquipe, () => setEquipe(false));
  }, [conta]);

  async function ligar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro("");
    const r = await conectarWhatsapp(numeroId, number).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    setSalvando(false);
    if (!r.ok) return setErro(r.erro);
    setConnecting(false);
    await reload();
  }
  const [disconnecting, setDisconnecting] = useState<"whatsapp" | "googleCalendar" | null>(null);

  return (
    <>
      <PageHeader title="Conexões" description="Onde a sua assistente atende e onde ela marca os horários." />
      <Suspense>
        <AvisoGoogle />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col">
          <div className="flex items-start gap-4 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#25d366] text-white"><MessageCircle className="h-5 w-5" /></div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-slate-900">WhatsApp</h2>
                {integrations.whatsapp.connected ? <Badge color="green"><CheckCircle2 className="h-3 w-3" /> Conectado</Badge> : <Badge>Desconectado</Badge>}
              </div>
              <p className="mt-1 text-sm text-slate-500">O número em que seus clientes conversam com a assistente.</p>
            </div>
          </div>
          <div className="flex-1 border-t border-slate-100 p-5">
            {integrations.whatsapp.connected ? (
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-700">Número: <span className="font-medium">{integrations.whatsapp.number}</span></p>
                <Button variant="danger" size="sm" onClick={() => setDisconnecting("whatsapp")}>Desconectar</Button>
              </div>
            ) : conta ? (
              <div className="space-y-4">
                <CadastroWhatsapp aoConectar={reload} />
                {equipe && (
                  <details open={connecting} onToggle={(e) => setConnecting(e.currentTarget.open)} className="text-sm">
                    <summary className="cursor-pointer text-grafite-2">Equipe Atenddo: ligar pelo ID do número</summary>
                    <form className="mt-3 space-y-4" onSubmit={ligar}>
                      <p className="text-sm text-grafite-2">
                        No painel da Meta, abra o app e vá em WhatsApp, Configuração da API. Copie o número que aparece em
                        &quot;ID do número de telefone&quot;.
                      </p>
                      <Field label="ID do número de telefone">
                        <Input name="phone-number-id" inputMode="numeric" autoComplete="off" spellCheck={false} required placeholder="Ex.: 123456789012345" value={numeroId} onChange={(e) => setNumeroId(e.target.value)} />
                      </Field>
                      <p aria-live="polite" className="text-sm text-red-600">{erro}</p>
                      <div className="flex justify-end">
                        <Button type="submit" disabled={salvando}>{salvando ? "Ligando…" : "Ligar o número"}</Button>
                      </div>
                    </form>
                  </details>
                )}
              </div>
            ) : connecting ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-36 w-36 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-slate-400"><QrCode className="h-16 w-16" /></div>
                <p className="text-sm text-slate-500">Na versão final, você confirma o número pela conta Meta Business. Por enquanto, a conexão é simulada.</p>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => setConnecting(false)}>Cancelar</Button>
                  <Button onClick={() => { setIntegration("whatsapp", { connected: true, number }); setConnecting(false); }}>Simular conexão</Button>
                </div>
              </div>
            ) : (
              <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setConnecting(true); }}>
                <Field label="Número do WhatsApp do negócio" className="flex-1">
                  <Input type="tel" name="whatsapp" autoComplete="tel" inputMode="tel" required placeholder="(11) 90000-0000…" value={number} onChange={(e) => setNumber(e.target.value)} />
                </Field>
                <Button type="submit">Conectar</Button>
              </form>
            )}
          </div>
        </Card>

        <Card className="flex flex-col">
          <div className="flex items-start gap-4 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-sky-600 text-white"><CalendarDays className="h-5 w-5" /></div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-slate-900">Google Agenda</h2>
                {integrations.googleCalendar.connected ? <Badge color="green"><CheckCircle2 className="h-3 w-3" /> Conectado</Badge> : <Badge>Opcional</Badge>}
              </div>
              <p className="mt-1 text-sm text-slate-500">A assistente consulta seus horários livres e cria o evento quando o cliente agenda.</p>
            </div>
          </div>
          <div className="flex-1 border-t border-slate-100 p-5">
            {integrations.googleCalendar.connected ? (
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-700">Conta: <span className="font-medium">{integrations.googleCalendar.email}</span></p>
                <Button variant="danger" size="sm" onClick={() => setDisconnecting("googleCalendar")}>Desconectar</Button>
              </div>
            ) : conta ? (
              <div className="space-y-4">
                <p className="text-sm text-grafite-2">
                  A assistente passa a evitar os horários em que você já tem compromisso no Google, e cada horário marcado
                  vira um evento na sua agenda. Ela só mexe nos eventos que ela mesma criou.
                </p>
                <a
                  href="/api/google/conectar"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-pauta bg-folha px-4 text-sm font-bold text-brand-700 transition-colors hover:border-brand-200 hover:bg-brand-50"
                >
                  Conectar Google Agenda
                </a>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-slate-500">Sem o Google Agenda, a assistente usa a agenda interna do painel.</p>
                <Button variant="secondary" onClick={() => setIntegration("googleCalendar", { connected: true, email: account?.email ?? "" })}>Simular conexão</Button>
              </div>
            )}
          </div>
        </Card>
      </div>

      {disconnecting === "whatsapp" && (
        <ConfirmDialog
          title="Desconectar o WhatsApp?"
          description="A assistente para de responder seus clientes na hora. As conversas que já aconteceram continuam salvas."
          confirmLabel="Desconectar WhatsApp"
          onCancel={() => setDisconnecting(null)}
          onConfirm={async () => {
            setDisconnecting(null);
            if (conta) {
              await desconectarWhatsapp().catch(() => null);
              await reload();
            } else setIntegration("whatsapp", { connected: false, number: null });
          }}
        />
      )}
      {disconnecting === "googleCalendar" && (
        <ConfirmDialog
          title="Desconectar o Google Agenda?"
          description="A assistente deixa de ver seus compromissos no Google e passa a usar só a agenda do painel. Os eventos já criados continuam na sua agenda."
          confirmLabel="Desconectar Google Agenda"
          onCancel={() => setDisconnecting(null)}
          onConfirm={async () => {
            setDisconnecting(null);
            if (conta) {
              await desconectarGoogleAgenda().catch(() => null);
              await reload();
            } else setIntegration("googleCalendar", { connected: false, email: null });
          }}
        />
      )}
    </>
  );
}
