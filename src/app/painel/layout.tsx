import { PanelShell } from "@/components/painel/panel-shell";

export default function PanelLayout({ children }: LayoutProps<"/painel">) {
  return <PanelShell>{children}</PanelShell>;
}
