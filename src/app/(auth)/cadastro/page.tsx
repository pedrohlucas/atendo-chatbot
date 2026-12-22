import { googleLigado } from "@/lib/supabase/google";
import { CadastroForm } from "./cadastro-form";

export default async function CadastroPage() {
  return <CadastroForm google={await googleLigado()} />;
}
