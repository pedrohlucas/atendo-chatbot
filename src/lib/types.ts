// Tipos de domínio do produto. Quando o backend existir, estes mesmos
// formatos viram as tabelas/DTOs da API — o painel não precisa mudar.

export type SegmentId =
  | "clinica"
  | "odontologia"
  | "advocacia"
  | "estetica"
  | "contabilidade"
  | "petshop"
  | "outro";

export interface Service {
  id: string;
  name: string;
  price: string; // texto livre: "R$ 250", "a partir de R$ 90", "sob consulta"
  durationMin: number;
  description: string;
}

export interface DayHours {
  open: boolean;
  start: string; // "08:00"
  end: string; // "18:00"
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
}

export interface KnowledgeBase {
  businessName: string;
  segment: SegmentId;
  description: string;
  address: string;
  phone: string;
  website: string;
  services: Service[];
  hours: DayHours[]; // índice 0 = domingo
  faqs: Faq[];
  policies: string; // pagamento, cancelamento, convênios...
  updatedAt: string | null;
}

export type Tone = "formal" | "amigavel" | "descontraido";

export interface BotPersona {
  name: string;
  avatar: string; // emoji
  color: string; // hex
  tone: Tone;
  greeting: string;
  useEmojis: boolean;
  allowedTopics: string[];
  forbiddenTopics: string[];
  handoffRule: string; // quando passar para um humano
  updatedAt: string | null;
}

export type MessageAuthor = "cliente" | "bot" | "atendente";

export interface Message {
  id: string;
  from: MessageAuthor;
  text: string;
  at: string; // ISO
}

export type ConversationStatus = "bot" | "humano" | "encerrada";

export interface Conversation {
  id: string;
  contactName: string;
  phone: string;
  status: ConversationStatus;
  unread: number;
  tags: string[];
  messages: Message[];
}

export type AppointmentStatus = "confirmado" | "pendente" | "cancelado";

export interface Appointment {
  id: string;
  clientName: string;
  phone: string;
  serviceName: string;
  start: string; // ISO
  durationMin: number;
  status: AppointmentStatus;
  source: "bot" | "manual";
  notes: string;
}

export interface Account {
  name: string;
  email: string;
  plan: "essencial" | "profissional";
}

export interface Integrations {
  whatsapp: { connected: boolean; number: string | null };
  googleCalendar: { connected: boolean; email: string | null };
}
