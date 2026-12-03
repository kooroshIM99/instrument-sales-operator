import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import catalog from "../../data/catalog.json";
import type { Product } from "../../lib/domain";
import { curatedProducts } from "../../lib/catalog/curated";
import { replayExtract, missingQuestions } from "../../lib/agent";
import { recommendProducts } from "../../lib/matcher";
import { calculateQuote } from "../../lib/pricing";
import { qualificationGaps, requirementConfidence } from "../../lib/qualification";

const products = (catalog as Product[]).map((item) => {
  const override = curatedProducts[item.id] ?? {};
  return { ...item, ...override, specs: { ...item.specs, ...(override.specs ?? {}) }, curated: Boolean(override.curated) } as Product;
});

test("catalog contains all 164 public product pages and nine curated transmitters", () => {
  assert.equal(products.length, 164);
  assert.equal(products.filter((p) => p.curated).length, 9);
  assert.ok(products.every((p) => p.sourceUrl.startsWith("https://onlineinstrument.ir/p/")));
});

test("thirty golden pressure-transmitter requests rank the correct model first", () => {
  const models = ["A-10", "S-10", "S-20", "E-10", "IS-20", "VEGABAR 18", "VEGABAR 81", "Deltabar PMD75B", "SDM18"];
  const requests = models.flatMap((model) => [
    `یک عدد ترانسمیتر فشار مدل ${model} می خواهم`,
    `قیمت و موجودی ${model} برای ترانسمیتر فشار`,
    `pressure transmitter ${model} 4-20 mA`,
  ]).concat(["سه عدد WIKA A-10 رنج 250 بار", "دو عدد VEGABAR 81", "یک عدد IS-20 ضد انفجار"]);
  assert.equal(requests.length, 30);
  let correct = 0;
  for (const text of requests) {
    const requirement = replayExtract(text);
    const expected = models.find((model) => text.toLowerCase().replace(/\s+/g, "").includes(model.toLowerCase().replace(/\s+/g, "")));
    const top = recommendProducts(requirement, products)[0]?.product?.model;
    if (expected && top?.toLowerCase().replace(/\s+/g, "").includes(expected.toLowerCase().replace(/\s+/g, ""))) correct += 1;
  }
  assert.ok(correct >= 27, `top-1 accuracy was ${correct}/30`);
});

test("incomplete request asks for required fields", () => {
  const requirement = replayExtract("یک ترانسمیتر فشار برای خط لازم دارم");
  const questions = missingQuestions(requirement);
  assert.ok(questions.length >= 4);
  assert.ok(questions.some((q) => q.includes("اتصال")));
});

test("pressure range and model number never overwrite requested quantity", () => {
  const requirement = replayExtract("سه عدد WIKA A-10 رنج ۰ تا ۲۵۰ بار لازم دارم");
  assert.equal(requirement.quantity, 3);
  assert.equal(requirement.model, "A-10");
  assert.equal(requirement.pressureRange, "250 بار");
});

test("quote arithmetic is deterministic and clamps unsafe inputs", () => {
  assert.deepEqual(calculateQuote({ unitPrice: 42_000_000, quantity: 3, taxRate: 10, shipping: 1_200_000 }), { unitPrice: 42_000_000, quantity: 3, taxRate: 10, shipping: 1_200_000, subtotal: 126_000_000, tax: 12_600_000, total: 139_800_000 });
  assert.equal(calculateQuote({ unitPrice: 100, quantity: 0, taxRate: 999, shipping: -20 }).total, 120);
});

test("repository never contains a committed model secret", async () => {
  const files = ["../../lib/agent.ts", "../../README.md", "../../.openai/hosting.json"];
  for (const file of files) {
    const content = await readFile(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(content, /sk-[A-Za-z0-9_-]{20,}/);
  }
});

test("qualification is contextual instead of a fixed questionnaire", () => {
  const exactModel = replayExtract("سه عدد WIKA A-10 برای تهران می‌خواهم");
  const exactGaps = qualificationGaps(exactModel);
  assert.ok(!exactGaps.some((gap) => gap.field === "outputSignal"));
  assert.ok(!exactGaps.some((gap) => gap.field === "processConnection"));
  const unknownModel = replayExtract("دو عدد ترانسمیتر فشار برای تهران می‌خواهم");
  const unknownGaps = qualificationGaps(unknownModel);
  assert.ok(unknownGaps.some((gap) => gap.field === "pressureRange"));
  assert.ok(unknownGaps.some((gap) => gap.field === "hazardousArea"));
});

test("confidence is driven by coverage and field evidence", () => {
  const requirement = replayExtract("سه عدد WIKA A-10 برای تهران می‌خواهم");
  const withoutEvidence = requirementConfidence(requirement, {});
  const withEvidence = requirementConfidence(requirement, {
    model: { field: "model", sourceId: "message-1", sourceType: "message", excerpt: "A-10", confidence: 0.98 },
    quantity: { field: "quantity", sourceId: "message-1", sourceType: "message", excerpt: "سه عدد", confidence: 0.98 },
  });
  assert.ok(withEvidence > withoutEvidence);
});
