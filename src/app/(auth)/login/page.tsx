import { googleLigado } from "@/lib/supabase/google";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  return <LoginForm google={await googleLigado()} />;
}
