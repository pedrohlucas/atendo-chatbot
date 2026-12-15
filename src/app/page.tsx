import { redirect } from "next/navigation";

// A landing page entra aqui na fase 2. Por enquanto, a raiz leva ao painel.
export default function Home() {
  redirect("/painel");
}
