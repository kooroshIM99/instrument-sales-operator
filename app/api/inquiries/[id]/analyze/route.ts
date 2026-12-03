import { processInquiry } from "@/lib/workflow";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return Response.json(await processInquiry(id));
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "تحلیل ناموفق بود" }, { status: 500 });
  }
}
