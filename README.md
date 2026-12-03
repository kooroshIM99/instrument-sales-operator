![Instrument Sales Operator: architecture overview](docs/assets/overview.svg)

# Instrument Sales Operator

**Turn a technical sales inquiry into an evidence-backed recommendation and a reviewable quote.**

TypeScript · React · Vinext · Cloudflare D1/R2 · Drizzle · Zod

A Persian sales-operations prototype for industrial instrumentation. It connects a customer intake experience to a structured inquiry record, catalog recommendations, human review, and PDF quotation. The live request path uses typed case tools and stored conversation state; the guided demo has a separately labeled replay mode.

## Architecture

```mermaid
flowchart TD
  Customer[Customer request and attachments] --> Intake[Inquiry and conversation state]
  Intake --> Agent[Tool-using sales agent]
  Agent --> Catalog[Catalog lookup and specification evidence]
  Agent --> Case[Structured inquiry tools]
  Case --> Gate[Completeness and approval checks]
  Catalog --> Gate
  Gate --> Quote[Deterministic quote calculation]
  Quote --> PDF[Reviewable PDF quotation]
  Case --> Ops[Operations workspace]
```

## Product surfaces

| Route | Purpose |
| --- | --- |
| `/demo` | Guided replay from inquiry to simulated deposit. |
| `/request` | Live customer conversation with text, voice, image, and PDF inputs. |
| `/ops` | Inquiry inbox and operations overview. |
| `/ops/inquiries/[id]` | Evidence, recommendations, approval, and quotation. |
| `/catalog` | Search across 164 imported public product pages. |

The agent proposes and retrieves. Application code controls pricing arithmetic and state transitions. The API blocks quote generation for an incomplete inquiry.

## Run the demo

Requires Node.js 22.13+.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000/demo`. Replay mode works without a model key. For live AI, copy `.env.example` to `.env.local` and set `LLM_API_KEY`, `LLM_BASE_URL`, and `LLM_MODEL_NAME`. The `/request` path does not fabricate a live AI answer when no provider is configured.

The current demo uses nine curated core transmitters within a broader imported catalog. Prices, stock, supply times, payment, and message sending in the guided scenario are explicitly simulated. A real CRM, warehouse, accounting system, or payment provider is outside the present integration scope.

## Verification

```bash
npm run test:unit
npm test
```

`npm test` also runs lint and build. **Recorded local audit — 2026-12-03:** the 8 unit tests passed; the full lint/build pipeline was not rerun in that audit. One unit test checks ranking on 30 golden transmitter requests. Other cases cover missing requirements, quantity parsing, quote arithmetic, evidence-driven confidence, and a source credential check.

## Code to inspect

- [Inquiry API](app/api/inquiries/) and [request intake](app/api/intake/).
- [Inquiry workspace](components/inquiry-workspace.tsx) and [shared libraries](lib/).
- [Database schema](db/schema.ts) and [migrations](drizzle/).
- [Core tests](tests/unit/core.test.ts).

## Engineering decisions

**Evidence stays with each specification.** A recommendation should be reviewable against the customer's actual requirement.

**Arithmetic stays outside the model.** Quote totals follow deterministic application rules.

**Replay and live operation stay visible.** A reviewer can inspect the guided product flow without mistaking saved demo behavior for a completed live transaction.
