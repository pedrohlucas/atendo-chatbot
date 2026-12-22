import type { NextConfig } from "next";

// Cabeçalhos de segurança em todas as páginas.
const dev = process.env.NODE_ENV !== "production";
// A barra de ferramentas da Vercel só aparece nas prévias (não na produção).
const previa = process.env.VERCEL_ENV === "preview";
const vercelLive = previa ? " https://vercel.live" : "";

const csp = [
  "default-src 'self'",
  // O Next.js coloca scripts inline (dados da página e o tema claro/escuro).
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}${vercelLive}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // O navegador só conversa com o próprio site; Supabase, IA e pagamentos são chamados pelo servidor.
  `connect-src 'self'${dev ? " ws: wss:" : ""}${previa ? " https://vercel.live wss://ws-us3.pusher.com" : ""}`,
  `frame-src ${previa ? "https://vercel.live" : "'none'"}`,
  "frame-ancestors 'none'", // ninguém coloca o site dentro de um iframe (clickjacking)
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const cabecalhos = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // não conta para ninguém que o site é Next.js
  async headers() {
    return [
      { source: "/:path*", headers: cabecalhos },
      // O service worker precisa estar sempre atualizado.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
