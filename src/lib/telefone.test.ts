import { describe, expect, it } from "vitest";
import { formatarTelefone, paraWhatsapp } from "./telefone";

// Cada `it` é um caso: "dado isto, espero aquilo".
// expect(o que a função devolveu).toBe(o que deveria devolver)

describe("paraWhatsapp", () => {
  it("tira os símbolos de um número com +55", () => {
    expect(paraWhatsapp("+55 11 98888-7777")).toBe("5511988887777");
  });

  // Sua vez: troque cada it.todo por um it de verdade, como o de cima.
  it.todo("coloca o 55 num celular digitado só com DDD: (11) 98888-7777");
  it.todo("coloca o 55 num fixo com DDD: (11) 3333-4444");
  it.todo("devolve null para um número curto demais, como 123");
  it.todo("devolve null para texto sem número nenhum");
});

describe("formatarTelefone", () => {
  it.todo("mostra 5511988887777 como +55 11 98888-7777");
  it.todo("mostra o fixo 551133334444 como +55 11 3333-4444");
  it.todo("número de fora do Brasil só ganha o +");
});
