import type { ExtractedRequirement, RequirementField, RequirementSource } from "@/lib/domain";

export type QualificationGap = { field: RequirementField; question: string; blocking: boolean };

export function qualificationGaps(requirement: ExtractedRequirement): QualificationGap[] {
  const gaps: QualificationGap[] = [];
  const knowsExactModel = Boolean(requirement.model);
  const isPressure = /فشار|pressure|ترانسمیتر/i.test(requirement.productType);
  if (!knowsExactModel && requirement.productType === "تجهیز ابزار دقیق") gaps.push({ field: "productType", question: "دقیقاً چه نوع تجهیزی و برای چه کاربردی لازم دارید؟", blocking: true });
  if (!knowsExactModel && isPressure && !requirement.pressureRange) gaps.push({ field: "pressureRange", question: "رنج فشار کاری و واحد آن چیست؟", blocking: true });
  if (!requirement.quantity) gaps.push({ field: "quantity", question: "چه تعداد نیاز دارید؟", blocking: true });
  if (!knowsExactModel && isPressure && !requirement.outputSignal) gaps.push({ field: "outputSignal", question: "سیگنال خروجی موردنیاز چیست؟", blocking: true });
  if (!knowsExactModel && isPressure && !requirement.processConnection) gaps.push({ field: "processConnection", question: "نوع و سایز اتصال فرایندی چیست؟", blocking: true });
  if (!knowsExactModel && isPressure && requirement.hazardousArea === null) gaps.push({ field: "hazardousArea", question: "محل نصب ناحیهٔ خطرناک است و گواهی ضدانفجار لازم دارد؟", blocking: true });
  if (!requirement.deliveryCity) gaps.push({ field: "deliveryCity", question: "مقصد تحویل کدام شهر است؟", blocking: false });
  return gaps;
}

export function requirementConfidence(requirement: ExtractedRequirement, sources: Partial<Record<RequirementField, RequirementSource>>) {
  const fields = Object.entries(requirement).filter(([key]) => key !== "notes") as Array<[RequirementField, unknown]>;
  const known = fields.filter(([, value]) => value !== null && value !== "");
  if (!known.length) return 10;
  const sourceAverage = known.reduce((sum, [field]) => sum + (sources[field]?.confidence ?? 0.62), 0) / known.length;
  const coverage = known.length / fields.length;
  return Math.max(10, Math.min(98, Math.round(sourceAverage * 72 + coverage * 28)));
}
