export type InquiryStatus =
  | "received"
  | "extracting"
  | "needs_info"
  | "matched"
  | "awaiting_approval"
  | "approved"
  | "quoted"
  | "sent_simulated"
  | "deposit_received"
  | "lost"
  | "error";

export type Product = {
  id: string;
  sourceUrl: string;
  name: string;
  brand: string;
  model: string;
  category: string;
  specs: Record<string, string>;
  publicPrice: number | null;
  demoPrice: number | null;
  demoStock: number;
  leadTimeDays: number;
  imageUrl: string;
  searchableText: string;
  curated: boolean;
};

export type ExtractedRequirement = {
  productType: string;
  brand: string | null;
  model: string | null;
  quantity: number | null;
  pressureRange: string | null;
  outputSignal: string | null;
  processConnection: string | null;
  hazardousArea: boolean | null;
  medium: string | null;
  deliveryCity: string | null;
  deliveryDeadline: string | null;
  notes: string[];
};

export type RequirementField = Exclude<keyof ExtractedRequirement, "notes">;

export type RequirementSource = {
  field: RequirementField;
  sourceId: string;
  sourceType: "message" | "audio" | "image" | "pdf" | "catalog" | "expert";
  excerpt: string;
  confidence: number;
};

export type ConversationMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  engine: "customer" | "live" | "system";
  attachments: string[];
  createdAt: string;
};

export type AgentTrace = {
  runId: string;
  toolCalls: number;
  tools: string[];
  latencyMs: number;
};

export type Recommendation = {
  id: string;
  productId: string;
  tier: "exact" | "best_fit" | "fast" | "economic";
  score: number;
  rationale: string;
  evidence: string[];
  approved: boolean;
  product?: Product;
};

export type TimelineEvent = {
  id: string;
  type: string;
  label: string;
  detail: string;
  actor: string;
  createdAt: string;
};

export type QuotePayload = {
  quoteNumber: string;
  revision: number;
  customerName: string;
  company: string;
  validUntil: string;
  lines: Array<{
    productId: string;
    name: string;
    model: string;
    quantity: number;
    unitPrice: number;
    deliveryDays: number;
  }>;
  subtotal: number;
  taxRate: number;
  tax: number;
  shipping: number;
  total: number;
  notes: string[];
};

export type InquiryDetail = {
  id: string;
  customerName: string;
  company: string;
  phone: string;
  email: string;
  message: string;
  mode: "live" | "replay";
  status: InquiryStatus;
  confidence: number;
  extracted: ExtractedRequirement;
  missing: string[];
  quoteTotal: number;
  createdAt: string;
  updatedAt: string;
  recommendations: Recommendation[];
  timeline: TimelineEvent[];
  quote: QuotePayload | null;
  attachments: Array<{ id: string; kind: string; fileName: string; mimeType: string; transcript: string }>;
  messages: ConversationMessage[];
  sources: Partial<Record<RequirementField, RequirementSource>>;
  lastQuestion: string;
};
