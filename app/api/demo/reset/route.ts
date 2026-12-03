import { seedDemoInquiries } from "@/lib/repository";

export async function POST() {
  await seedDemoInquiries(true);
  return Response.json({ ok: true, inquiryId: "inq-demo-a10" });
}
