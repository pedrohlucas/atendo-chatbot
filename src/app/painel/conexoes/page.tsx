"use client";

import { useState } from "react";
import { CalendarDays, CheckCircle2, MessageCircle, QrCode } from "lucide-react";
import { Badge, Button, Card, ConfirmDialog, Field, Input, PageHeader } from "@/components/ui";
import { usePanel } from "@/lib/store";

// As conexões reais (API oficial do WhatsApp e OAuth do Google) entram na fase
// do motor. Aqui fica a interface pronta, com conexão simulada.

export default function ConnectionsPage() {
  const { integrations, setIntegration, knowledge, account } = usePanel();
  const [connecting, setConnecting] = useState(false);
  const [number, setNumber] = useState(knowledge.phone);
  const [disconnecting, setDisconnecting] = useState<"whatsapp" | "googleCalendar" | null>(null);

  return (
    <>
      <PageHeader title="Conexões" description="Onde a sua assistente atende e onde ela marca os horários." />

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
          onConfirm={() => {
            setIntegration("whatsapp", { connected: false, number: null });
            setDisconnecting(null);
          }}
        />
      )}
      {disconnecting === "googleCalendar" && (
        <ConfirmDialog
          title="Desconectar o Google Agenda?"
          description="A assistente deixa de ver seus horários livres no Google e passa a usar só a agenda do painel."
          confirmLabel="Desconectar Google Agenda"
          onCancel={() => setDisconnecting(null)}
          onConfirm={() => {
            setIntegration("googleCalendar", { connected: false, email: null });
            setDisconnecting(null);
          }}
        />
      )}
    </>
  );
}
