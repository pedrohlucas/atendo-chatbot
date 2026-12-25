import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Testes: arquivos *.test.ts ao lado do código que testam.
// npm test       -> roda uma vez (é o que o GitHub roda em cada PR)
// npm run test:ver -> fica rodando e repete a cada arquivo salvo
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
