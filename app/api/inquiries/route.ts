import { listInquiries } from "@/lib/repository";

export async function GET() {
  return Response.json({ inquiries: await listInquiries() });
}
