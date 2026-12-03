import { getFilesBucket } from "@/db";
import { addAttachmentRecord, appendConversationMessage, createInquiry } from "@/lib/repository";

const allowedTypes = new Set([
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/x-m4a",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export async function POST(request: Request) {
  const form = await request.formData();
  const customerName = String(form.get("customerName") ?? "").trim();
  const message = String(form.get("message") ?? "").trim();
  const mode = form.get("mode") === "live" ? "live" : "replay";
  if (!customerName || !message) return Response.json({ error: "نام و شرح درخواست الزامی است" }, { status: 400 });
  const files = form.getAll("files").filter((entry): entry is File => entry instanceof File && entry.size > 0);
  for (const file of files) {
    if (file.size > 10 * 1024 * 1024) return Response.json({ error: `حجم ${file.name} بیشتر از ۱۰ مگابایت است` }, { status: 400 });
    if (!allowedTypes.has(file.type)) return Response.json({ error: `فرمت ${file.name} پشتیبانی نمی‌شود` }, { status: 400 });
  }
  const inquiryId = await createInquiry({
    customerName,
    company: String(form.get("company") ?? "").trim(),
    phone: String(form.get("phone") ?? "").trim(),
    email: String(form.get("email") ?? "").trim(),
    message,
    mode,
  });
  for (const file of files) {
    const kind = file.type.startsWith("audio/") ? "audio" : file.type.startsWith("image/") ? "image" : "document";
    const key = `inquiries/${inquiryId}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
    await getFilesBucket().put(key, file.stream(), { httpMetadata: { contentType: file.type }, customMetadata: { originalName: file.name } });
    await addAttachmentRecord({ inquiryId, kind, fileName: file.name, mimeType: file.type, r2Key: key, size: file.size });
  }
  await appendConversationMessage(inquiryId, "user", message, "customer");
  return Response.json({ inquiryId }, { status: 201 });
}
