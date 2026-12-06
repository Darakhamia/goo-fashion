import { NextResponse } from "next/server";
import OpenAI from "openai";
import { requireAdmin } from "@/lib/server/admin-auth";
import { getOpenAIKey } from "@/lib/server/get-openai-key";
import { getPrompt } from "@/lib/server/get-prompt";
import { slugify } from "@/lib/blog-render";
import { fetchPublicUrl, validateTargetUrl } from "@/lib/server/parser/fetch";
import {
  DEFAULT_BLOG_SYSTEM_PROMPT,
  DEFAULT_BLOG_USER_PROMPT,
  DEFAULT_BLOG_BRIEF_PROMPT,
} from "@/lib/server/prompt-defaults";

/** Enough for a paragraph of notes, short of a prompt-injection payload. */
const BRIEF_MIN = 12;
const BRIEF_MAX = 4000;

/**
 * Response budget. The URL prompt asks for 500–800 words of HTML plus six
 * JSON fields; at 1500 a longer article got its JSON cut mid-string.
 */
const MAX_COMPLETION_TOKENS = 3000;

/**
 * Download the source page. Same address guard as the parser (`fetch.ts`):
 * public http(s) only, the name is resolved, and every redirect hop is
 * checked again, so neither an internal name nor a "302 → internal address"
 * gets dialled.
 */
async function fetchPageText(url: string): Promise<{ text: string }> {
  const res = await fetchPublicUrl(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; GOO-Bot/1.0)" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Failed to fetch URL: ${res.status}`);
  const html = await res.text();

  // Strip scripts, styles, nav, footer, ads
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[\s\S]*?<\/footer>/gi, "")
    .replace(/<header[\s\S]*?<\/header>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 6000); // Keep within token limits

  return { text: stripped };
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { url, brief } = await req.json();

    // Two modes. `url` rewrites someone else's article into an editorial post;
    // `brief` turns a few lines from the team into a product post, where there
    // is no page to scrape.
    const hasUrl = typeof url === "string" && url.trim().length > 0;
    const hasBrief = typeof brief === "string" && brief.trim().length > 0;

    if (hasUrl === hasBrief) {
      return NextResponse.json(
        { error: "Send either url or brief, not both and not neither" },
        { status: 400 }
      );
    }
    if (hasUrl && "error" in validateTargetUrl(url)) {
      return NextResponse.json({ error: "url must be a public http(s) address" }, { status: 400 });
    }
    if (hasBrief) {
      const len = brief.trim().length;
      if (len < BRIEF_MIN) {
        return NextResponse.json(
          { error: `brief is too short — at least ${BRIEF_MIN} characters` },
          { status: 400 }
        );
      }
      if (len > BRIEF_MAX) {
        return NextResponse.json(
          { error: `brief is too long — at most ${BRIEF_MAX} characters` },
          { status: 413 }
        );
      }
    }

    const apiKey = await getOpenAIKey();
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 503 });
    }

    // Only the URL mode reaches out to the network.
    let scraped = { text: "" };
    if (hasUrl) {
      try {
        scraped = await fetchPageText(url);
      } catch (err) {
        // The address guard (or a redirect to an internal address) said no:
        // that is a bad request, not a server failure.
        const msg = err instanceof Error ? err.message : "";
        if (/^Refusing to fetch|^Too many redirects/.test(msg)) {
          return NextResponse.json({ error: `url refused: ${msg}` }, { status: 400 });
        }
        throw err;
      }
    }

    // 60s cap so a stuck completion can't hold the serverless function open
    const client = new OpenAI({ apiKey, timeout: 60_000 });

    const [systemPrompt, userPromptTemplate] = await Promise.all([
      getPrompt("prompt_blog_system", DEFAULT_BLOG_SYSTEM_PROMPT),
      hasUrl
        ? getPrompt("prompt_blog_user", DEFAULT_BLOG_USER_PROMPT)
        : getPrompt("prompt_blog_brief", DEFAULT_BLOG_BRIEF_PROMPT),
    ]);

    const userPrompt = hasUrl
      ? userPromptTemplate.replace("{{url}}", url).replace("{{content}}", scraped.text)
      : userPromptTemplate.replace("{{brief}}", brief.trim());

    // JSON mode rejects the request unless the messages say "JSON". The stock
    // prompts do; a prompt rewritten in Settings may not, and then plain text
    // with the extraction fallback below beats a hard 400.
    const mentionsJson = /json/i.test(systemPrompt) || /json/i.test(userPrompt);

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: MAX_COMPLETION_TOKENS,
      ...(mentionsJson ? { response_format: { type: "json_object" as const } } : {}),
    });

    const choice = completion.choices[0];
    if (choice?.finish_reason === "length") {
      // A cut-off reply is half a JSON object — say so instead of "could not parse".
      return NextResponse.json(
        { error: "The AI response was cut off before the post was finished. Try again, or use a shorter source." },
        { status: 502 }
      );
    }

    const raw = choice?.message?.content ?? "";
    let parsed: Record<string, string>;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Try to extract JSON from the response if it contains extra text
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("Could not parse AI response as JSON");
      parsed = JSON.parse(match[0]);
    }

    return NextResponse.json({
      title: parsed.title ?? "",
      slug: parsed.slug ? slugify(parsed.slug) : slugify(parsed.title ?? ""),
      excerpt: parsed.excerpt ?? "",
      body: parsed.body ?? "",
      category: parsed.category ?? "",
      metaTitle: parsed.metaTitle ?? "",
      metaDescription: parsed.metaDescription ?? "",
      // Never the source's own picture: it belongs to the publication we are
      // writing from (two posts went out with Vogue's photos as covers). The
      // admin picks a cover — a catalogue photo or a generated outfit image.
      coverImageUrl: "",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
