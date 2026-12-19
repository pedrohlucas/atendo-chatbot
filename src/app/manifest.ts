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
    background_color: "#f8f5ef",
    theme_color: "#0f5f5c",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
