import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Cifra o token do Google antes de ir para o banco (AES-256-GCM). Quem ler o
// banco sem a chave ATENDDO_CHAVE não consegue usar o token.

function chave() {
  const k = Buffer.from(process.env.ATENDDO_CHAVE ?? "", "base64");
  if (k.length !== 32) throw new Error("ATENDDO_CHAVE precisa ter 32 bytes em base64.");
  return k;
}

export const temChave = () => Buffer.from(process.env.ATENDDO_CHAVE ?? "", "base64").length === 32;

export function cifrar(texto: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), dados.toString("base64url")].join(":");
}

export function decifrar(guardado: string) {
  const [v, iv, tag, dados] = guardado.split(":");
  if (v !== "v1" || !iv || !tag || !dados) throw new Error("Token em formato desconhecido.");
  const d = createDecipheriv("aes-256-gcm", chave(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(dados, "base64url")), d.final()]).toString("utf8");
}
