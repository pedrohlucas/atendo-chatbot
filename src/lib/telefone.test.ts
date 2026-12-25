import { describe, expect, expectTypeOf, it } from "vitest";
import { formatarTelefone, paraWhatsapp } from "./telefone";

// Cada `it` é um caso: "dado isto, espero aquilo".
// expect(o que a função devolveu).toBe(o que deveria devolver)

describe("paraWhatsapp", () => {
  it("tira os símbolos de um número com +55", () => {
    expect(paraWhatsapp("+55 11 98888-7777")).toBe("5511988887777");
  });

  // Sua vez: troque cada it.todo por um it de verdade, como o de cima.
  it("coloca o 55 num celular digitado só com DDD: (11) 98888-7777", () => {
    expect(paraWhatsapp("(11) 98888-7777")).toBe("5511988887777");
  });
    
  it("coloca o 55 num fixo com DDD: (11) 3333-4444", () => {
    expect(paraWhatsapp("11 3333-4444")).toBe("551133334444");
  });

  it("devolve null para um número curto demais, como 123", () => {
    expect(paraWhatsapp("123")).toBeNull();
  });

  it("devolve null para texto sem número nenhum", () => {
    expect(paraWhatsapp("abc")).toBeNull();
  });
});

describe("formatarTelefone", () => {
  it("mostra 5511988887777 como +55 11 98888-7777", () => {
    expect(formatarTelefone("5511988887777")).toBe("+55 11 98888-7777")
  });
  it("mostra o fixo 551133334444 como +55 11 3333-4444", () => {
    expect(formatarTelefone("551133334444")).toBe("+55 11 3333-4444")
  });
  it("número de fora do Brasil só ganha o +", () => {
    expect(formatarTelefone("14155552671")).toBe("+14155552671");
  });
});
