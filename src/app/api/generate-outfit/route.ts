import { NextResponse } from "next/server";
import { requirePlan } from "@/lib/server/require-plan";
import { generateOutfitImage, IMAGE_MODEL, type ImageStyle, type SlotProduct } from "@/lib/server/outfit-image";
import {
  imagesResetAt,
  nextImagePlan,
  finishFreeOutfitImage,
  returnFreeOutfitImage,
  returnOutfitImage,
  takeFreeOutfitImage,
  takeOutfitImage,
} from "@/lib/server/image-usage";
import { PLANS } from "@/lib/plans";

export async function POST(req: Request) {
  const gate = await requirePlan("imageGeneration");
  // A signed-in user without the plan may still have the free first image
  // (G2-24, David 2026-12-07). It is taken only once the request is known to
  // be good, below; until then `freeUserId` just marks the request.
  const freeUserId = !gate.ok && gate.userId ? gate.userId : null;
  if (!gate.ok && !freeUserId) return gate.response;

  const apiToken = process.env.REPLICATE_API_TOKEN?.trim();
  if (!apiToken) {
    return NextResponse.json(
      {
        error:
          "Replicate API token not configured. Add REPLICATE_API_TOKEN to your environment.",
        code: "not_configured",
      },
      { status: 501 }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body?.pieces || !Array.isArray(body.pieces) || body.pieces.length < 1) {
    return NextResponse.json({ error: "No pieces provided.", code: "no_pieces" }, { status: 400 });
  }

  const pieces = body.pieces as SlotProduct[];
  const style: ImageStyle =
    body.style === "flatlay" ? "flatlay" : body.style === "tryon" ? "tryon" : "mannequin";

  // For try-on: caller supplies the user's photo as a base64 data-URI.
  // It becomes the first reference so the model knows whose body to dress.
  const userPhotoDataUri: string | undefined =
    style === "tryon" && typeof body.userPhotoDataUri === "string" && body.userPhotoDataUri.startsWith("data:")
      ? body.userPhotoDataUri
      : undefined;

  if (style === "tryon" && !userPhotoDataUri) {
    return NextResponse.json({ error: "A photo is required for the try-on style.", code: "photo_required" }, { status: 400 });
  }

  // The free first image: held before the model runs, marked used once the
  // picture is made, given back if it fails (a hold left behind lapses in ten
  // minutes). Already used or held — the plan's own 402 upgrade prompt.
  if (!gate.ok) {
    const userId = freeUserId!;
    if (!(await takeFreeOutfitImage(userId))) return gate.response;
    const result = await generateOutfitImage({ apiToken, pieces, style, owner: userId, userPhotoDataUri });
    if (!result.ok) {
      await returnFreeOutfitImage(userId);
      return NextResponse.json(
        { error: result.error, code: result.code, failedUrls: result.failedUrls, ...(result.debug && { debug: result.debug }) },
        { status: 500 }
      );
    }
    await finishFreeOutfitImage(userId);
    return NextResponse.json({
      imageUrl: result.imageUrl,
      persisted: result.persisted,
      prompt: result.prompt,
      model: IMAGE_MODEL,
      style,
      referencesUsed: result.referencesUsed,
      referencesFailed: result.referencesFailed,
      freeImage: true,
    });
  }

  // The month's images (G2-25): counted before the model runs, given back if
  // it fails. Over the limit — the same 402 upgrade prompt as a missing plan.
  const take = await takeOutfitImage(gate.userId, gate.plan);
  if (!take.ok) {
    const next = nextImagePlan(gate.plan);
    const resets = new Date(imagesResetAt()).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    return NextResponse.json(
      {
        error:
          `You have used all ${take.limit} outfit images for this month. They come back on ${resets}.` +
          (next ? ` ${PLANS[next].name} has more.` : ""),
        feature: "imageGeneration",
        reason: "monthly_limit",
        currentPlan: gate.plan,
        requiredPlan: next,
        upgradeUrl: next ? `/plans?highlight=${next}` : "/plans",
        limit: take.limit,
        resetsAt: imagesResetAt(),
      },
      { status: 402 }
    );
  }

  // The picture itself — references, prompt, model, Storage — is made in
  // lib/server/outfit-image, shared with the studio's AI outfit generator.
  const result = await generateOutfitImage({ apiToken, pieces, style, owner: gate.userId, userPhotoDataUri });
  if (!result.ok) {
    if (take.counted) await returnOutfitImage(gate.userId, take.month);
    return NextResponse.json(
      { error: result.error, code: result.code, failedUrls: result.failedUrls, ...(result.debug && { debug: result.debug }) },
      { status: 500 }
    );
  }

  return NextResponse.json({
    imageUrl: result.imageUrl,
    persisted: result.persisted,
    prompt: result.prompt,
    model: IMAGE_MODEL,
    style,
    referencesUsed: result.referencesUsed,
    referencesFailed: result.referencesFailed,
    ...(take.counted && { imagesUsed: take.used, imagesLimit: take.limit }),
  });
}
