import { Buffer } from "node:buffer";
import { getFilesBucket } from "@/db";
import { analyzeRequirement, transcribeAudio } from "@/lib/agent";
import { addTimeline, getAttachmentRows, getInquiryDetail, logAgentRun, setAttachmentTranscript, updateInquiryAnalysis } from "@/lib/repository";

const replayTranscript = "سه عدد ترانسمیتر فشار ویکا مدل A ده برای یونیت هیدرولیک می‌خواهم؛ رنج صفر تا دویست و پنجاه بار، خروجی چهار تا بیست میلی‌آمپر، اتصال یک چهارم ان پی تی، تحویل تهران حداکثر یک هفته.";

export async function processInquiry(inquiryId: string, extraText = "") {
  const inquiry = await getInquiryDetail(inquiryId);
  if (!inquiry) throw new Error("پرونده پیدا نشد");
  const rows = await getAttachmentRows(inquiryId);
  const transcripts: string[] = [];
  const imageDataUrls: string[] = [];
  const documentFiles: Array<{ name: string; dataUrl: string }> = [];
  for (const attachment of rows) {
    const object = await getFilesBucket().get(attachment.r2Key);
    if (!object) continue;
    if (attachment.kind === "audio") {
      let transcript = attachment.transcript;
      if (!transcript) {
        transcript = inquiry.mode === "live"
          ? await transcribeAudio(await object.blob(), attachment.fileName)
          : replayTranscript;
        await setAttachmentTranscript(attachment.id, transcript);
      }
      transcripts.push(transcript);
    }
    if (attachment.kind === "image" && inquiry.mode === "live") {
      const bytes = Buffer.from(await object.arrayBuffer()).toString("base64");
      imageDataUrls.push(`data:${attachment.mimeType};base64,${bytes}`);
    }
    if (attachment.kind === "document") {
      const bytes = Buffer.from(await object.arrayBuffer()).toString("base64");
      documentFiles.push({ name: attachment.fileName, dataUrl: `data:${attachment.mimeType};base64,${bytes}` });
      transcripts.push(`فایل PDF با نام ${attachment.fileName} برای تحلیل مدل پیوست شده است.`);
    }
  }
  const combinedText = [inquiry.message, extraText, ...transcripts].filter(Boolean).join("\n");
  const analysis = await analyzeRequirement({ text: combinedText, mode: inquiry.mode, imageDataUrls, files: documentFiles });
  const filled = Object.entries(analysis.requirement).filter(([key, value]) => key !== "notes" && value !== null && value !== "").length;
  const confidence = Math.max(18, Math.min(98, Math.round((filled / 11) * 100 + (analysis.requirement.model ? 12 : 0))));
  const status = analysis.missing.length ? "needs_info" : "matched";
  await updateInquiryAnalysis(inquiryId, { status, confidence, extracted: analysis.requirement, missing: analysis.missing, message: combinedText });
  await logAgentRun(inquiryId, "extract", analysis.liveUsed ? "live" : "replay", "success", analysis.latencyMs, analysis.warning ?? "استخراج ساختاریافته تکمیل شد");
  await addTimeline(inquiryId, "analysis", "تحلیل درخواست تکمیل شد", analysis.warning ?? `${filled} مشخصه قطعی استخراج شد.`, "agent");
  return analysis;
}
