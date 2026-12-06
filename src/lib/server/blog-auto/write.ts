/**
 * The writer of automatic Journal articles (G2-29): one OpenAI call with a
 * strict answer schema, checked by `checkDraft`, and one more try with the
 * problems listed if the check fails.
 *
 * Model: gpt-4.1-mini, the same one that writes outfit copy
 * (docs/wiki/looks-ai.md). An article is ~3k tokens in and ~2k out, so a run
 * costs about half a cent; the exact figure is computed from the usage the API
 * reports and saved with the run.
 */
import type OpenAI from "openai";
import { getPrompt } from "@/lib/server/get-prompt";
import { DEFAULT_BLOG_SYSTEM_PROMPT, DEFAULT_BLOG_AUTO_PROMPT } from "@/lib/server/prompt-defaults";
import type { ArticleProduct } from "./products";
import type { BlogTopic } from "./topics";
import { checkDraft, type ArticleDraft, type DraftCheck } from "./validate";

export const BLOG_AUTO_MODEL = "gpt-4.1-mini";
/** USD per 1M tokens, OpenAI list price for gpt-4.1-mini. */
const PRICE_IN_PER_M = 0.4;
const PRICE_OUT_PER_M = 1.6;
const MAX_COMPLETION_TOKENS = 4000;

export interface WriteUsage {
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  attempts: number;
}

export type WriteResult =
  | { ok: true; check: DraftCheck; usage: WriteUsage }
  | { ok: false; problems: string[]; usage: WriteUsage };

const ANSWER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "metaTitle", "metaDescription", "excerpt", "body"],
  properties: {
    title: { type: "string" },
    metaTitle: { type: "string" },
    metaDescription: { type: "string" },
    excerpt: { type: "string" },
    body: { type: "string" },
  },
} as const;

export function productList(products: ArticleProduct[]): string {
  return products
    .map((p) => `- ${p.path} | ${p.brand} — ${p.name} | ${p.category} | ${p.priceLabel} at ${p.store}`)
    .join("\n");
}

export function fillPrompt(template: string, topic: BlogTopic, products: ArticleProduct[]): string {
  return template
    .replaceAll("{{topic}}", topic.topic)
    .replaceAll("{{keyword}}", topic.keyword)
    .replaceAll("{{category}}", topic.category)
    .replaceAll("{{products}}", productList(products));
}

export function costUsd(inputTokens: number, outputTokens: number): number {
  return Number(((inputTokens * PRICE_IN_PER_M + outputTokens * PRICE_OUT_PER_M) / 1_000_000).toFixed(6));
}

/** The part of the OpenAI client this needs — a stand-in in scripts/blog-auto-check.ts. */
export type ChatClient = Pick<OpenAI, "chat">;

export async function writeArticle(
  client: ChatClient,
  topic: BlogTopic,
  products: ArticleProduct[],
): Promise<WriteResult> {
  const [system, template] = await Promise.all([
    getPrompt("prompt_blog_system", DEFAULT_BLOG_SYSTEM_PROMPT),
    getPrompt("prompt_blog_auto", DEFAULT_BLOG_AUTO_PROMPT),
  ]);
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: system },
    { role: "user", content: fillPrompt(template, topic, products) },
  ];

  const usage: WriteUsage = { inputTokens: 0, outputTokens: 0, costUsd: 0, attempts: 0 };
  let problems: string[] = [];

  for (let attempt = 1; attempt <= 2; attempt++) {
    usage.attempts = attempt;
    const completion = await client.chat.completions.create({
      model: BLOG_AUTO_MODEL,
      messages,
      temperature: 0.7,
      max_tokens: MAX_COMPLETION_TOKENS,
      response_format: {
        type: "json_schema",
        json_schema: { name: "journal_article", strict: true, schema: ANSWER_SCHEMA },
      },
    });
    usage.inputTokens += completion.usage?.prompt_tokens ?? 0;
    usage.outputTokens += completion.usage?.completion_tokens ?? 0;
    usage.costUsd = costUsd(usage.inputTokens, usage.outputTokens);

    const choice = completion.choices[0];
    const content = choice?.message?.content ?? "";
    let parsed: ArticleDraft | null = null;
    if (choice?.finish_reason === "length") {
      problems = ["the answer was cut off — write it shorter"];
    } else {
      try {
        parsed = JSON.parse(content) as ArticleDraft;
      } catch {
        problems = ["the answer was not valid JSON"];
      }
    }

    if (parsed) {
      const check = checkDraft(parsed, topic, products);
      if (!check.problems.length) return { ok: true, check, usage };
      problems = check.problems;
    }

    messages.push(
      { role: "assistant", content },
      {
        role: "user",
        content: `The article does not pass the checks:\n${problems.map((p) => `- ${p}`).join("\n")}\n\nReturn the whole article again, fixed, in the same JSON shape.`,
      },
    );
  }
  return { ok: false, problems, usage };
}
