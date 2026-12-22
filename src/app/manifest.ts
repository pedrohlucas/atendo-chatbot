import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

// Permite instalar o painel como app (no iPhone, é o que libera os avisos).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.name,
    short_name: BRAND.name,
    description: BRAND.description,
    start_url: "/painel",
    display: "standalone",
    background_color: "#fbf7f0",
    theme_color: "#12605a",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icones/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/512.png", sizes: "512x512", type: "image/png" },
      // O balão ocupa o meio da imagem: serve também para ícone recortado (Android).
      { src: "/icones/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
