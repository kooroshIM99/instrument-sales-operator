import { getInquiryDetail } from "@/lib/repository";

export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const inquiry = await getInquiryDetail(id);
  return inquiry ? Response.json({ inquiry }) : Response.json({ error: "پرونده پیدا نشد" }, { status: 404 });
}
