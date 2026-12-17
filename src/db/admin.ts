import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { supabaseServer } from "@/lib/supabase/server";

// Painel do dono do Atenddo (/admin): todas as contas, separadas pela etapa
// do funil em que estão. Só entra quem está em ADMIN_EMAILS e entrou pelo Google.

export async function souAdmin() {
  const permitidos = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (!permitidos.length) return false;
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (!email || !permitidos.includes(email)) return false;
  // Precisa ter entrado com o Google nesta sessão. Com a confirmação de e-mail
  // desligada, qualquer um poderia criar uma conta com senha usando o e-mail
  // de um admin; entrar pelo Google prova que a pessoa é dona do e-mail.
  const { data: sessao } = await supabase.auth.getClaims();
  const amr = (sessao?.claims as { amr?: { method?: string }[] } | undefined)?.amr ?? [];
  return amr.some((m) => m.method === "oauth");
}

// Cada conta está em uma etapa só, na ordem do funil.
export const ETAPAS = [
  { id: "criou", nome: "Criou a conta", dica: "Ainda não contou nada sobre o negócio." },
  { id: "configurou", nome: "Configurou", dica: "Preencheu o negócio, mas não começou o teste grátis." },
  { id: "em-teste", nome: "Em teste", dica: "Teste grátis correndo. Os que acabam primeiro aparecem antes." },
  { id: "teste-acabou", nome: "Parou no teste", dica: "O teste acabou e a pessoa não assinou." },
  { id: "aguardando", nome: "Fatura em aberto", dica: "Clicou em assinar, mas o pagamento ainda não caiu." },
  { id: "assinante", nome: "Assinantes", dica: "Pagando em dia." },
  { id: "saiu", nome: "Cancelou", dica: "Já pagou e cancelou ou deixou vencer." },
] as const;

export type Etapa = (typeof ETAPAS)[number]["id"];

export interface ContaDoFunil {
  id: string;
  negocio: string;
  pessoa: string;
  email: string;
  contatoEmail: string | null;
  whatsapp: string | null; // só dígitos, com 55
  criadaEm: Date;
  ultimoAcesso: Date | null;
  testeAte: Date | null;
  assinaturaAte: Date | null;
  cobranca: boolean;
  configurou: boolean;
  whatsappConectado: boolean;
  googleConectado: boolean;
  conversasReais: number;
  etapa: Etapa;
}

function etapaDe(c: Omit<ContaDoFunil, "etapa">, agora: Date): Etapa {
  const pago = c.assinaturaAte && c.assinaturaAte > agora;
  if (pago) return c.cobranca ? "assinante" : "saiu";
  if (c.cobranca) return "aguardando";
  if (c.assinaturaAte) return "saiu";
  if (c.testeAte && c.testeAte > agora) return "em-teste";
  if (c.testeAte) return "teste-acabou";
  return c.configurou ? "configurou" : "criou";
}

type Linha = {
  id: string;
  negocio: string;
  pessoa: string | null;
  email: string | null;
  contato_email: string | null;
  contato_whatsapp: string | null;
  criada_em: string;
  ultimo_acesso: string | null;
  teste_ate: string | null;
  assinatura_ate: string | null;
  cobranca: boolean;
  configurou: boolean;
  whatsapp_conectado: boolean;
  google_conectado: boolean;
  conversas_reais: number;
};

const data = (v: string | null) => (v ? new Date(v) : null);

export async function contasDoFunil(): Promise<ContaDoFunil[]> {
  const linhas = (await db().execute(sql`
    select n.id, n.nome as negocio,
      coalesce(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name') as pessoa,
      u.email, n.contato_email, n.contato_whatsapp,
      u.created_at as criada_em, u.last_sign_in_at as ultimo_acesso,
      n.teste_ate, n.assinatura_ate,
      n.asaas_assinatura_id is not null as cobranca,
      n.conhecimento is not null as configurou,
      n.whatsapp_numero_id is not null as whatsapp_conectado,
      n.google_token is not null as google_conectado,
      (select count(*)::int from conversas c where c.negocio_id = n.id and c.wa_id is not null) as conversas_reais
    from negocios n
    join auth.users u on u.id = n.dono_id
    order by u.created_at desc
    limit 2000
  `)) as unknown as Linha[];

  const agora = new Date();
  return linhas.map((l) => {
    const c = {
      id: l.id,
      negocio: l.negocio,
      pessoa: l.pessoa ?? "",
      email: l.email ?? "",
      contatoEmail: l.contato_email,
      whatsapp: l.contato_whatsapp,
      criadaEm: new Date(l.criada_em),
      ultimoAcesso: data(l.ultimo_acesso),
      testeAte: data(l.teste_ate),
      assinaturaAte: data(l.assinatura_ate),
      cobranca: l.cobranca,
      configurou: l.configurou,
      whatsappConectado: l.whatsapp_conectado,
      googleConectado: l.google_conectado,
      conversasReais: l.conversas_reais,
    };
    return { ...c, etapa: etapaDe(c, agora) };
  });
}
