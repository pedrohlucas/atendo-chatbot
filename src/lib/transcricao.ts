import "server-only";

// Áudio vira texto com o Whisper no Groq (tem plano gratuito).
// GROQ_API_KEY: chave em console.groq.com. Sem ela, o áudio continua como
// antes: a assistente pede para o cliente escrever.

const URL_GROQ = process.env.GROQ_URL || "https://api.groq.com/openai/v1"; // a troca serve só para testes
const MODELO = process.env.GROQ_MODELO_AUDIO || "whisper-large-v3-turbo";

// O WhatsApp aceita áudios de até 16 MB; o Groq gratuito, até 25 MB.
export const MAX_AUDIO_BYTES = 16 * 1024 * 1024;

export const transcricaoConfigurada = () => Boolean(process.env.GROQ_API_KEY);

const extensao = (tipo: string) => {
  const t = tipo.split(";")[0].trim();
  return ({ "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "m4a", "audio/amr": "amr", "audio/webm": "webm", "audio/wav": "wav" } as Record<string, string>)[t] ?? "ogg";
};

export async function transcrever(audio: Blob, tipo: string): Promise<string | null> {
  const chave = process.env.GROQ_API_KEY;
  if (!chave) return null;
  const form = new FormData();
  form.append("file", audio, `audio.${extensao(tipo)}`);
  form.append("model", MODELO);
  form.append("language", "pt");
  form.append("response_format", "json");
  try {
    const r = await fetch(`${URL_GROQ}/audio/transcriptions`, {
      method: "POST",
      headers: { authorization: `Bearer ${chave}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) {
      console.error("[transcricao] Groq respondeu", r.status, (await r.text().catch(() => "")).slice(0, 200));
      return null;
    }
    const { text } = (await r.json()) as { text?: string };
    return text?.trim() || null;
  } catch (e) {
    console.error("[transcricao] falhou", e instanceof Error ? e.message : e);
    return null;
  }
}
