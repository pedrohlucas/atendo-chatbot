import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";

// Fonte desenhada para máxima legibilidade (Braille Institute):
// combina com quem lê o painel na correria, entre um atendimento e outro.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
});

export const metadata: Metadata = {
  title: `${BRAND.name} — ${BRAND.tagline}`,
  description: BRAND.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${atkinson.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
