import { liveAiConfigured, llmConfig } from "@/lib/llm";

export async function GET() {
  const config = llmConfig();
  return Response.json({ configured: liveAiConfigured(), architecture: "single-agent-tool-loop", model: config.model, multimodal: true, audio: "whisper-1", embeddings: "optional" });
}
