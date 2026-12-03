"use client";

import type { QuotePayload } from "@/lib/domain";

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 8192) binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
  return btoa(binary);
}

function faNumber(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

export async function downloadQuotePdf(quote: QuotePayload) {
  const [{ jsPDF }, fontResponse] = await Promise.all([import("jspdf"), fetch("/fonts/Vazirmatn.ttf")]);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  if (fontResponse.ok) {
    const font = arrayBufferToBase64(await fontResponse.arrayBuffer());
    doc.addFileToVFS("Vazirmatn.ttf", font);
    doc.addFont("Vazirmatn.ttf", "Vazirmatn", "normal");
    doc.setFont("Vazirmatn");
  }
  doc.setR2L(true);
  doc.setFillColor(35, 50, 45); doc.rect(0, 0, 210, 34, "F");
  doc.setTextColor(255, 255, 255); doc.setFontSize(17); doc.text("پیش‌فاکتور فروش — طرح مفهومی غیررسمی", 196, 15, { align: "right" });
  doc.setFontSize(9); doc.text(`${quote.quoteNumber}  |  نسخه ${faNumber(quote.revision)}`, 196, 25, { align: "right" });
  doc.setTextColor(31, 46, 41); doc.setFontSize(11);
  doc.text(`مشتری: ${quote.customerName}`, 196, 48, { align: "right" });
  doc.text(`شرکت: ${quote.company || "—"}`, 196, 56, { align: "right" });
  doc.setDrawColor(220, 228, 222); doc.line(14, 64, 196, 64);
  let y = 76;
  quote.lines.forEach((line) => {
    doc.setFontSize(11); doc.text(line.name, 196, y, { align: "right", maxWidth: 125 });
    doc.setFontSize(9); doc.setTextColor(92, 106, 100); doc.text(`${line.model} × ${faNumber(line.quantity)} | تحویل ${faNumber(line.deliveryDays)} روزه`, 196, y + 8, { align: "right" });
    doc.setTextColor(31, 46, 41); doc.text(`${faNumber(line.unitPrice * line.quantity)} تومان`, 14, y, { align: "left" });
    y += 24;
  });
  doc.line(14, y, 196, y); y += 11;
  const rows = [[`مالیات ${faNumber(quote.taxRate)}٪`, quote.tax], ["حمل", quote.shipping], ["جمع نهایی", quote.total]] as const;
  rows.forEach(([label, value], index) => { doc.setFontSize(index === 2 ? 13 : 10); doc.text(label, 196, y, { align: "right" }); doc.text(`${faNumber(value)} تومان`, 14, y, { align: "left" }); y += 10; });
  doc.setTextColor(186, 75, 69); doc.setFontSize(26); doc.text("دموی غیررسمی", 105, 180, { align: "center", angle: 25 });
  doc.setTextColor(92, 106, 100); doc.setFontSize(8); quote.notes.forEach((note, i) => doc.text(`• ${note}`, 196, 235 + i * 7, { align: "right" }));
  doc.save(`${quote.quoteNumber}-R${quote.revision}.pdf`);
}
