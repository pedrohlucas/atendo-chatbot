import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { BRAND } from "@/lib/brand";
import { siteUrl } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Fonte desenhada para máxima legibilidade (Braille Institute):
// combina com quem lê o painel na correria, entre um atendimento e outro.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});

// O ícone da aba, o do iPhone e a imagem de compartilhamento vêm dos arquivos
// icon.svg, apple-icon.png e opengraph-image.png desta pasta.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: `${BRAND.name} — ${BRAND.tagline}`,
  description: BRAND.description,
  applicationName: BRAND.name,
  openGraph: { type: "website", locale: "pt_BR", siteName: BRAND.name, title: `${BRAND.name} — ${BRAND.tagline}`, description: BRAND.description },
  twitter: { card: "summary_large_image" },
  // Confirma para a Meta que o domínio é nosso (verificação da empresa).
  verification: { other: { "facebook-domain-verification": "g47q55m0uv1rapchdl1242hnbqj91i" } },
};

// Cor da barra do navegador no celular acompanha o fundo de cada tema.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf7f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1514" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" data-theme="light" suppressHydrationWarning className={`${atkinson.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
