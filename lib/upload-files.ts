import { getFilesBucket } from "@/db";
import { addAttachmentRecord } from "@/lib/repository";

const allowedTypes = new Set(["audio/mpeg", "audio/mp4", "audio/wav", "audio/x-m4a", "image/jpeg", "image/png", "image/webp", "application/pdf"]);
const maxFileSize = 10 * 1024 * 1024;
const maxTotalSize = 25 * 1024 * 1024;

function hasValidSignature(bytes: Uint8Array, mime: string) {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  if (mime === "application/pdf") return ascii(0, 5) === "%PDF-";
  if (mime === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") return bytes[0] === 0x89 && ascii(1, 4) === "PNG";
  if (mime === "image/webp") return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
  if (mime === "audio/wav") return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE";
  if (mime === "audio/mpeg") return ascii(0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  if (mime === "audio/mp4" || mime === "audio/x-m4a") return ascii(4, 8) === "ftyp";
  return false;
}

export async function storeInquiryFiles(inquiryId: string, entries: FormDataEntryValue[]) {
  const files = validateInquiryFileMetadata(entries);
  const ids: string[] = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasValidSignature(bytes.slice(0, 16), file.type)) throw new Error(`محتوای ${file.name} با نوع فایل اعلام‌شده هم‌خوان نیست`);
    const kind = file.type.startsWith("audio/") ? "audio" : file.type.startsWith("image/") ? "image" : "document";
    const key = `inquiries/${inquiryId}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
    await getFilesBucket().put(key, bytes, { httpMetadata: { contentType: file.type }, customMetadata: { originalName: file.name } });
    ids.push(await addAttachmentRecord({ inquiryId, kind, fileName: file.name, mimeType: file.type, r2Key: key, size: file.size }));
  }
  return ids;
}

export function validateInquiryFileMetadata(entries: FormDataEntryValue[]) {
  const files = entries.filter((entry): entry is File => entry instanceof File && entry.size > 0);
  if (files.length > 5) throw new Error("در هر پیام حداکثر ۵ فایل قابل ارسال است");
  if (files.reduce((sum, file) => sum + file.size, 0) > maxTotalSize) throw new Error("حجم مجموع فایل‌های پیام بیشتر از ۲۵ مگابایت است");
  for (const file of files) {
    if (file.size > maxFileSize) throw new Error(`حجم ${file.name} بیشتر از ۱۰ مگابایت است`);
    if (!allowedTypes.has(file.type)) throw new Error(`فرمت ${file.name} پشتیبانی نمی‌شود`);
    if (file.type.startsWith("image/") && file.size > 750_000) throw new Error(`تصویر ${file.name} برای تحلیل مستقیم بزرگ است؛ از رابط مشتری بفرستید تا خودکار بهینه شود`);
  }
  return files;
}
