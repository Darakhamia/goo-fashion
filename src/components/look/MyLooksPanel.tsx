"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { useCurrency, useToUsd } from "@/lib/context/currency-context";
import { useCart } from "@/lib/context/cart-context";
import { toCartItem } from "@/lib/cart-item";
import type { Gender, Product } from "@/lib/types";
import { normalizeStyleKeywords } from "@/lib/style-keywords";
import { suggestLookCopy } from "@/lib/suggest-look-copy";
import { normalizeSeasons, seasonsLabel } from "@/lib/seasons";
import { genderLabel, genderOfPieces } from "@/lib/outfit-gender";
import { LookDetailsFields, type LookDetails } from "@/components/look/LookDetailsFields";
import { LookDrawing } from "@/components/look/LookDrawing";
import { LookPhotoMenu } from "@/components/look/LookPhotoMenu";
import { useMoneyText } from "@/components/ui/MoneyText";
import { generationPieces, generationStyleLabel } from "@/lib/look-generation";
import { StylePicker, type GenerationStyle } from "@/components/look/StylePicker";
import { StatusDot, BagIcon, NewLookIcon, PhoneEmpty } from "@/components/look/CardBits";
import { useBackdropDismiss } from "@/lib/use-backdrop-dismiss";
import { fetchProductsByIds } from "@/lib/products-by-ids";
import { downloadLookPhoto } from "@/lib/download-look-photo";
import { isProductAvailable } from "@/lib/availability";
import { UpgradeModal, parseUpgradePrompt, type UpgradePrompt } from "@/components/upgrade/UpgradeModal";
import { track } from "@/lib/analytics/track";
import { useDict, useLocale } from "@/lib/context/locale-context";
import { SAVED } from "@/lib/i18n/saved";
import { LOOK } from "@/lib/i18n/look";
import { ukColor, ukStyle, isBasicColor } from "@/lib/i18n/catalog-uk";
import {
  loadLocalLooks,
  saveLocalLooks,
  pushLook,
  deleteLookFromServer,
  syncLooks,
  type SavedLook,
} from "@/lib/looks-storage";

type PublicationStatus = "pending" | "approved" | "rejected";

interface LookSubmission {
  id: string;
  lookId: string | null;
  generatedImage: string | null;
  status: PublicationStatus;
}

// ── Popover menu (anchored above the actions row) ─────────────────────────────
function ActionMenu({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop: dims on mobile so the menu reads as a sheet; an invisible
              click-catcher on desktop. */}
          <div
            className="fixed inset-0 z-[55] bg-black/40 sm:bg-transparent sm:z-40"
            onClick={onClose}
          />
          {/* On phones the menu is a bottom sheet pinned to the viewport, so it
              can never clip off-screen for cards in the left column. From sm: up
              it returns to an anchored dropdown above the trigger. */}
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
            className="fixed left-3 right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[56] w-auto rounded-2xl border border-[var(--border)] bg-[var(--background)] shadow-xl py-1.5 sm:absolute sm:left-auto sm:right-0 sm:bottom-full sm:mb-2 sm:w-60 sm:rounded-xl sm:z-50"
          >
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function MenuItem({
  onClick,
  disabled,
  danger,
  icon,
  children,
}: {
  onClick?: () => void;
  disabled?: boolean;
  danger?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-left text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-default ${
        danger
          ? "text-red-500 hover:bg-red-500/10"
          : "text-[var(--foreground)] hover:bg-[var(--surface)]"
      }`}
    >
      {icon && <span className="shrink-0 text-[var(--foreground-muted)]">{icon}</span>}
      <span className="truncate">{children}</span>
    </button>
  );
}

function MenuCaption({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-4 pt-2 pb-1 text-[10px] leading-relaxed text-[var(--foreground-subtle)] border-t border-[var(--border)] mt-1.5">
      {children}
    </p>
  );
}
// ── Builder look card ─────────────────────────────────────────────────────────
function LookCard({
  look,
  onDelete,
  onUpdate,
  allProducts,
  publication,
  onSubmitted,
  onUpgradePrompt,
  isAdmin,
}: {
  look: SavedLook;
  onDelete: () => void;
  onUpdate: (
    id: string,
    patch: Partial<Pick<SavedLook, "name" | "description" | "styleKeywords" | "seasons" | "gender" | "generatedImage" | "generatedStyle">>,
  ) => void;
  allProducts: Product[];
  publication: PublicationStatus | null;
  onSubmitted: (lookId: string, generatedImage: string | null, status?: PublicationStatus) => void;
  onUpgradePrompt: (prompt: UpgradePrompt) => void;
  /** An admin publishes straight to the catalogue instead of submitting. */
  isAdmin: boolean;
}) {
  const t = useDict(SAVED);
  const lk = useDict(LOOK);
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { formatPrice } = useCurrency();
  const toUsd = useToUsd();
  const toReader = useMoneyText();
  const { addManyToCart } = useCart();
  const [submitState, setSubmitState] = useState<"idle" | "submitting">("idle");
  /** Why the last submission failed. */
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [bagAdded, setBagAdded] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [modalEditingName, setModalEditingName] = useState(false);
  const [modalShare, setModalShare] = useState(false);
  const [photoMenu, setPhotoMenu] = useState(false);
  // Which photo action is running, so the menu can say so and refuse a second
  // one — regenerating takes long enough that a double click is likely.
  const [photoBusy, setPhotoBusy] = useState<"download" | "regenerate" | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [stylePicker, setStylePicker] = useState(false);
  // The style being drawn, for the animation over the picture (LookDrawing).
  const [drawingStyle, setDrawingStyle] = useState<GenerationStyle | null>(null);

  // Dismiss on a backdrop click, but not when a text selection merely *ended*
  // out there — see the hook. The details editor is full of fields, which is
  // where this was losing edits.
  const editorBackdrop = useBackdropDismiss(() => setEditing(false));
  const deleteBackdrop = useBackdropDismiss(() => setConfirmDelete(false));
  const [shareState, setShareState] = useState<"idle" | "working" | "copied" | "error">("idle");

  // ── Details editor ──────────────────────────────────────────────────────
  // Held as a draft rather than written on each keystroke: every write pushes
  // the look to the account, and a request per character is not a save, it is a
  // flood. The draft is seeded when the sheet opens so Cancel really cancels.
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<LookDetails>({
    name: "",
    description: "",
    styleKeywords: [],
    seasons: [],
    gender: "unisex",
  });
  // Who the look is for: its own choice, else what its pieces add up to.
  const lookGender: Gender =
    look.gender ?? genderOfPieces(look.pieces.map((pc) => allProducts.find((prod) => prod.id === pc.productId)?.gender));

  /**
   * Fill the draft's name and description from the site's copywriter — the
   * one the studio writes its outfits with (lib/suggest-look-copy). It was a
   * template of brands, style and price, and read nothing like the studio's
   * (CEO, 2026-10-31). It writes from the draft as it stands: the styles,
   * seasons and "For" chosen here, the colours the pieces were saved in.
   */
  const suggestCopy = async (): Promise<string | null> => {
    const result = await suggestLookCopy({
      productIds: look.pieces.map((pc) => pc.variantId || pc.productId),
      name: draft.name,
      description: draft.description,
      styleKeywords: draft.styleKeywords,
      seasons: draft.seasons,
      gender: draft.gender,
    });
    if ("error" in result) return t.suggestFailed(result.error);
    setDraft((d) => ({ ...d, name: result.name, description: result.description }));
    return null;
  };

  const openEditor = () => {
    setDraft({
      name: look.name ?? "",
      description: look.description ?? "",
      styleKeywords: look.styleKeywords ?? [],
      seasons: look.seasons ?? [],
      gender: lookGender,
    });
    setEditing(true);
  };

  const commitDetails = () => {
    onUpdate(look.id, {
      // An empty name means "no name", not the literal empty string — the card
      // falls back to autoName, and the catalogue to its own default.
      name: draft.name.trim() || undefined,
      description: draft.description.trim() || undefined,
      // Normalised so the stored order matches the vocabulary rather than the
      // order the chips happened to be clicked in.
      styleKeywords: normalizeStyleKeywords(draft.styleKeywords),
      seasons: normalizeSeasons(draft.seasons),
      gender: draft.gender,
    });
    setEditing(false);
  };

  // System name by content type — used whenever the user hasn't named the look
  const autoName = !look.generatedImage
    ? t.autoName.created
    : look.generatedStyle === "tryon"
    ? t.autoName.tryon
    : look.generatedStyle === "flatlay"
    ? t.autoName.flatlay
    : t.autoName.mannequin;
  const displayName = look.name || autoName;
  const [nameValue, setNameValue] = useState(look.name || autoName);

  // Availability — a piece counts only when we know it's sold out everywhere
  const totalPieces = look.pieces.length;
  const availablePieces = look.pieces.filter((p) =>
    isProductAvailable(allProducts.find((x) => x.id === p.productId))
  );
  const availableCount = availablePieces.length;
  const partial = availableCount < totalPieces;

  const handleAddToBag = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (bagAdded) return;
    const items = availablePieces.map((piece) => {
      const product = allProducts.find((p) => p.id === piece.productId);
      // The price the card and the product page show (lib/price, G2-82).
      if (product) {
        return toCartItem(product, { id: piece.productId, name: piece.name ?? product.name, imageUrl: piece.imageUrl ?? product.imageUrl }, toUsd);
      }
      // A piece no longer in the catalogue: no stores, no price to show.
      return {
        id: piece.productId,
        name: piece.name ?? piece.slot,
        brand: "",
        imageUrl: piece.imageUrl ?? "",
        price: 0,
        currency: undefined,
        retailerUrl: null,
        retailers: [],
      };
    });
    if (items.length === 0) return;
    addManyToCart(items);
    setBagAdded(true);
    setTimeout(() => setBagAdded(false), 2000);
  };

  const commitName = () => {
    const trimmed = nameValue.trim() || autoName;
    setNameValue(trimmed);
    setEditingName(false);
    setModalEditingName(false);
    if (trimmed !== (look.name || autoName)) {
      onUpdate(look.id, { name: trimmed === autoName ? undefined : trimmed });
    }
  };

  // Every look goes to the moderation queue (Outfits → Pending) and reaches
  // the catalogue only when an admin approves it — an admin's own look too
  // (CEO, 2026-10-27). A shopper's look needs its picture; an admin's may go
  // without one, and is then shown as a collage of its pieces.
  const canSubmit =
    (isAdmin || !!look.generatedImage) && publication !== "pending" && publication !== "approved";

  const handleSubmitForPublication = async () => {
    if (!canSubmit || submitState !== "idle") return;
    setSubmitState("submitting");
    setSubmitError(null);
    try {
      const res = await fetch("/api/looks/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lookId: look.id,
          generatedImage: look.generatedImage,
          generatedStyle: look.generatedStyle,
          pieces: look.pieces,
          totalPrice: look.totalPrice,
          styleKeywords: look.styleKeywords,
          seasons: look.seasons ?? [],
          gender: lookGender,
          // A saved look has carried a name and description all along; they
          // just were not being sent, so the catalogue never saw them.
          name: look.name,
          description: look.description,
        }),
      });
      // Only a submission the server took shows as pending: this used to mark
      // the look submitted whatever the answer was.
      if (res.ok) onSubmitted(look.id, look.generatedImage ?? null);
      else {
        const err = await res.json().catch(() => ({}));
        setSubmitError(t.submitError(err.error, res.status));
      }
    } catch {
      setSubmitError(t.submitNetwork);
    }
    setSubmitState("idle");
  };

  // Priority order for display layout
  const SLOT_PRIORITY: Record<string, number> = {
    outerwear: 0, top: 1, bottom: 2, shoes: 3, accessories: 4, accessories2: 5,
  };

  const pieces = [...look.pieces]
    .sort((a, b) => (SLOT_PRIORITY[a.slot] ?? 99) - (SLOT_PRIORITY[b.slot] ?? 99))
    .map((piece) => {
      const product = allProducts.find((p) => p.id === piece.productId);
      return {
        slot: piece.slot,
        imageUrl: piece.imageUrl ?? product?.imageUrl ?? null,
        name: piece.name ?? product?.name ?? piece.slot,
        productId: piece.productId,
        price: product?.priceMin ?? null,
        color: product?.colors?.[0] ?? null,
      };
    });

  const pieceParams = look.pieces
    .flatMap((p) => {
      const params = [`${p.slot}=${p.productId}`];
      if (p.variantId) params.push(`${p.slot}_variant=${p.variantId}`);
      return params;
    })
    .join("&");

  const builderUrl = "/builder?editId=" + look.id + "&" + pieceParams;

  // ── Photo actions ────────────────────────────────────────────────────────
  //
  // Download, through our own origin (lib/download-look-photo).
  const downloadPhoto = async () => {
    if (!look.generatedImage || photoBusy) return;
    setPhotoBusy("download");
    setPhotoError(null);
    const failed = await downloadLookPhoto(look.generatedImage);
    if (failed) setPhotoError(t.downloadFailed(failed));
    else setPhotoMenu(false);
    setPhotoBusy(null);
  };

  // Regenerate. This used to `router.push(builderUrl)` — the same thing "Edit
  // pieces" does — so the menu item named an action it never performed. Then it
  // fired a generation straight off the menu item, which decided the style on
  // the shopper's behalf. It now opens the builder's own style sheet, so the
  // shot is chosen the same way it is chosen when a look is first saved: as a
  // collage, a mannequin, a flat lay, or on a photo of you.
  const openRegenerate = () => {
    if (photoBusy) return;
    setPhotoMenu(false);
    setPhotoError(null);
    setStylePicker(true);
  };

  // Chosen "without generation": the look keeps its pieces and drops the AI
  // photo, so the card falls back to the collage of those pieces.
  const clearPhoto = () => {
    if (!look.generatedImage) return;
    onUpdate(look.id, { generatedImage: null });
  };

  const regeneratePhoto = async (style: GenerationStyle, userPhotoDataUri?: string) => {
    if (photoBusy) return;

    const payload = generationPieces(look.pieces, allProducts);

    if (!payload.length) {
      setPhotoError(t.noPiecesToShoot);
      return;
    }

    setPhotoBusy("regenerate");
    setDrawingStyle(style);
    setPhotoError(null);
    track("generate_start", { source: "my_looks", style, targetId: look.id });
    try {
      const res = await fetch("/api/generate-outfit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pieces: payload,
          style,
          ...(style === "tryon" && userPhotoDataUri ? { userPhotoDataUri } : {}),
        }),
      });

      // A plan limit comes back as 402 with the details of the upgrade; show
      // that rather than reporting it as a failure, exactly as the builder does.
      const upgrade = await parseUpgradePrompt(res);
      if (upgrade) {
        track("generate_error", { source: "my_looks", reason: "plan", targetId: look.id });
        setPhotoMenu(false);
        onUpgradePrompt(upgrade);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json?.imageUrl) {
        track("generate_error", { source: "my_looks", reason: "failed", targetId: look.id });
        // English keeps the server's sentence; Ukrainian says it by the reply's code (G2-114).
        setPhotoError(lk.photoError(json?.code, json?.error) ?? t.photoFailed(json?.error));
        return;
      }

      // The style is part of the look: the card's badge and the next
      // regeneration both read it, so a look shot as a flat lay must stop
      // calling itself a mannequin.
      track("generate_success", { source: "my_looks", style, targetId: look.id });
      onUpdate(look.id, { generatedImage: json.imageUrl, generatedStyle: style });
      // `persisted: false` means the picture is Replicate's temporary copy and
      // stops loading within the hour. Saying so beats finding out tomorrow.
      if (json.persisted === false) {
        setPhotoError(t.notStored);
      }
    } catch {
      track("generate_error", { source: "my_looks", reason: "network", targetId: look.id });
      setPhotoError(t.networkError);
    } finally {
      setPhotoBusy(null);
      setDrawingStyle(null);
    }
  };

  const drawing = photoBusy === "regenerate";

  // "Share link" publishes a snapshot of this look and points at its public
  // /look/[id] page — image on the left, the list of pieces on the right, the
  // same format as published / default looks. The link opens for anyone, even
  // when the look was never published to the catalog.
  //
  // Producing a link can never fail: the server confirms the snapshot row and
  // we hand out the clean /look/{id} URL; if persisting didn't work (DB down,
  // schema drift, network error) we fall back to a self-contained link that
  // carries the look in the URL, which the /look page renders without a row.
  // Generated images are hosted http(s) URLs, so the payload stays small.
  const sharePayload = () => ({
    name: look.name,
    description: look.description,
    pieces: look.pieces.map((p) => ({
      slot: p.slot,
      productId: p.productId,
      ...(p.variantId ? { variantId: p.variantId } : {}),
      ...(p.imageUrl && /^https?:\/\//.test(p.imageUrl) ? { imageUrl: p.imageUrl } : {}),
      ...(p.name ? { name: p.name } : {}),
    })),
    totalPrice: look.totalPrice,
    styleKeywords: look.styleKeywords,
    ...(look.generatedImage && /^https?:\/\//.test(look.generatedImage)
      ? { generatedImage: look.generatedImage }
      : {}),
    generatedStyle: look.generatedStyle,
  });

  // base64url with unicode support (look names can be any language)
  const encodeShareData = (payload: unknown): string => {
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };

  const selfContainedLink = (id: string) =>
    `${window.location.origin}/look/${id}?d=${encodeShareData(sharePayload())}`;

  // The request is kicked off as soon as the share UI opens, so by the time
  // the user taps "Share link" it has usually resolved and navigator.share()/
  // clipboard stay within the user-gesture window.
  const shareRequest = useRef<Promise<string> | null>(null);
  useEffect(() => {
    // A rename/edit invalidates the cached link — re-publish on next share.
    shareRequest.current = null;
  }, [look]);

  /** Resolves to a working share URL — never rejects. */
  const ensureShared = (): Promise<string> => {
    if (!shareRequest.current) {
      shareRequest.current = fetch("/api/looks/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: look.id,
          savedAt: look.savedAt,
          name: look.name,
          description: look.description,
          pieces: look.pieces,
          totalPrice: look.totalPrice,
          styleKeywords: look.styleKeywords,
          // A hosted URL only, as in the link payload: the endpoint drops
          // anything else (an old data-URL preview) rather than store it.
          generatedImage:
            look.generatedImage && /^https?:\/\//.test(look.generatedImage) ? look.generatedImage : null,
          generatedStyle: look.generatedStyle,
        }),
      })
        .then(async (res) => {
          const data = await res.json().catch(() => null);
          const id = typeof data?.id === "string" ? data.id : look.id;
          if (res.ok && data?.persisted) {
            return `${window.location.origin}/look/${id}`;
          }
          return selfContainedLink(id);
        })
        .catch(() => selfContainedLink(look.id));
    }
    return shareRequest.current;
  };

  const closeShareUi = () => {
    setModalShare(false);
  };

  const copyToClipboard = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
    // Legacy path — the clipboard API can be unavailable or denied.
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const shareLink = async () => {
    if (shareState === "working") return;
    setShareState("working");
    const url = await ensureShared();
    if (navigator.share) {
      try {
        await navigator.share({ title: displayName, url });
        setShareState("idle");
        closeShareUi();
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          // user dismissed the native sheet — nothing to report
          setShareState("idle");
          return;
        }
        // fall through to clipboard
      }
    }
    if (await copyToClipboard(url)) {
      setShareState("copied");
      setTimeout(() => { setShareState("idle"); closeShareUi(); }, 1500);
    } else {
      setShareState("error");
      setTimeout(() => setShareState("idle"), 2500);
    }
  };

  const shareLabel =
    shareState === "working"
      ? t.preparingLink
      : shareState === "copied"
      ? t.linkCopied
      : shareState === "error"
      ? t.copyFailed
      : t.shareLink;

  // Metadata segment: publication status > availability > origin. The origin
  // is the shopper, picture or not: it read "AI generated" for a look with a
  // generated photo, though the shopper chose every piece (CEO, 2026-10-29).
  const statusSegment =
    publication === "approved"
      ? { label: t.published, dot: "bg-green-500" }
      : publication === "pending"
      ? { label: t.pending, dot: "bg-orange-400" }
      : publication === "rejected"
      ? { label: t.rejected, dot: "bg-red-400" }
      : partial
      ? { label: t.available(availableCount, totalPieces), dot: "bg-orange-400" }
      : { label: t.createdByYou, dot: null };
  // A style the shopper picked, in the reader's language ("minimal" → "мінімалізм").
  const styleText = (kw: string) => (locale === "uk" ? ukStyle(kw) : kw);
  // A piece's colour: a basic one in the reader's language, a store's own name as it is.
  const colorText = (c: string) => (locale === "uk" ? ukColor(c) : c);

  return (
    <>
      <div className="group relative flex flex-col max-md:h-full rounded-2xl md:border md:border-[var(--border)] bg-[var(--surface)]">
        {/* Main image — click opens detail modal */}
        <button data-look-card onClick={() => setOpen(true)} className="img-zoom block w-full text-left relative overflow-hidden rounded-t-2xl aspect-[3/4]">
          {look.generatedImage ? (
            <div className="absolute inset-0 overflow-hidden bg-[var(--surface)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={look.generatedImage}
                alt={displayName}
                className="w-full h-full object-cover"
              />
            </div>
          ) : pieces.length > 0 ? (
            /* Collage grid — same layout as OutfitCollage and builder preview */
            <div className="absolute inset-0 flex flex-col gap-px bg-white md:bg-gray-200">
              {(() => {
                const frames = pieces.slice(0, 6);
                const n = frames.length;

                const cell = (piece: typeof pieces[0], key: string, pad = "p-2") => (
                  <div key={key} className="relative overflow-hidden flex-1 bg-white">
                    {piece.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={piece.imageUrl} alt={piece.name ?? ""} className={`absolute inset-0 w-full h-full object-contain ${pad}`} />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#f0f0f0]">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" className="opacity-30">
                          <rect x="3" y="3" width="18" height="18" rx="1" stroke="currentColor" strokeWidth="1.5" />
                          <path d="M8 12h8M12 8v8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                      </div>
                    )}
                  </div>
                );

                if (n === 1) return (
                  <div className="absolute inset-0 flex">{cell(frames[0], "f0", "p-3")}</div>
                );

                if (n === 2) return (
                  <div className="absolute inset-0 flex gap-px bg-white md:bg-gray-200">
                    {frames.map((f, i) => cell(f, `f${i}`))}
                  </div>
                );

                if (n === 3) return (
                  <div className="absolute inset-0 flex flex-col gap-px bg-white md:bg-gray-200">
                    <div className="flex gap-px bg-white md:bg-gray-200" style={{ flex: "0 0 60%" }}>
                      {frames.slice(0, 2).map((f, i) => cell(f, `f${i}`))}
                    </div>
                    <div className="relative overflow-hidden flex-1 bg-white">
                      {frames[2].imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={frames[2].imageUrl} alt={frames[2].name ?? ""} className="absolute inset-0 w-full h-full object-contain p-2" />
                      )}
                    </div>
                  </div>
                );

                if (n === 4) return (
                  <div className="absolute inset-0 flex flex-col gap-px bg-white md:bg-gray-200">
                    <div className="flex gap-px flex-1 bg-white md:bg-gray-200">
                      {frames.slice(0, 2).map((f, i) => cell(f, `f${i}`))}
                    </div>
                    <div className="flex gap-px flex-1 bg-white md:bg-gray-200">
                      {frames.slice(2, 4).map((f, i) => cell(f, `f${i + 2}`))}
                    </div>
                  </div>
                );

                if (n === 5) return (
                  <div className="absolute inset-0 flex flex-col gap-px bg-white md:bg-gray-200">
                    <div className="flex gap-px bg-white md:bg-gray-200" style={{ flex: "0 0 57%" }}>
                      {frames.slice(0, 2).map((f, i) => cell(f, `f${i}`))}
                    </div>
                    <div className="flex gap-px bg-white md:bg-gray-200" style={{ flex: "0 0 43%" }}>
                      {frames.slice(2, 5).map((f, i) => cell(f, `f${i + 2}`, "p-1.5"))}
                    </div>
                  </div>
                );

                // 6 pieces
                return (
                  <div className="absolute inset-0 flex flex-col gap-px bg-white md:bg-gray-200">
                    <div className="flex gap-px bg-white md:bg-gray-200" style={{ flex: "0 0 40%" }}>
                      {frames.slice(0, 2).map((f, i) => cell(f, `f${i}`))}
                    </div>
                    <div className="flex gap-px bg-white md:bg-gray-200" style={{ flex: "0 0 33%" }}>
                      {frames.slice(2, 5).map((f, i) => cell(f, `f${i + 2}`, "p-1.5"))}
                    </div>
                    <div className="relative overflow-hidden bg-white" style={{ flex: "0 0 27%" }}>
                      {frames[5].imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={frames[5].imageUrl} alt={frames[5].name ?? ""} className="absolute inset-0 w-full h-full object-contain p-1.5" />
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            /* No pieces yet */
            <div className="absolute inset-0 bg-[var(--surface)] flex flex-col items-center justify-center gap-2">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="opacity-20">
                <rect x="3" y="3" width="18" height="18" rx="1" stroke="currentColor" strokeWidth="1.2" />
                <path d="M8 12h8M12 8v8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
              <span className="text-[12px] md:font-mono md:text-[9px] md:uppercase text-[var(--foreground-subtle)] opacity-50">{t.emptyLook}</span>
            </div>
          )}
          {/* Type badge */}
          {look.generatedImage && (
            // Phones: a light pill, like every control on the photo (docs/wiki/design-system.md §12.6)
            <span className="absolute top-2.5 left-2.5 z-10 text-[11px] font-semibold bg-white/80 text-black px-[9px] py-1 rounded-full md:font-mono md:text-[8px] md:font-normal md:tracking-[0.18em] md:uppercase md:bg-black/55 md:text-white md:px-2 md:py-0.5 md:rounded-md backdrop-blur-sm">
              {lk.style[(look.generatedStyle ?? "mannequin") as GenerationStyle] ?? generationStyleLabel(look.generatedStyle)}
            </span>
          )}
          <div className="absolute inset-0 bg-transparent group-hover:bg-[var(--fg-overlay-08)] transition-colors duration-500 z-10" />
          {drawing && <LookDrawing style={drawingStyle} compact />}
        </button>

        {/* Info */}
        <div className="px-3 pt-2.5 pb-3 md:px-4 md:pt-3.5 md:pb-4 flex flex-col max-md:flex-1">
          {editingName ? (
            <input
              type="text"
              value={nameValue}
              onChange={e => setNameValue(e.target.value)}
              onBlur={commitName}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); commitName(); } if (e.key === "Escape") { setNameValue(look.name || autoName); setEditingName(false); } }}
              className="w-full text-base md:text-[15px] font-semibold bg-transparent outline-none border-b border-[var(--foreground)] pb-0.5 text-[var(--foreground)] leading-snug"
              autoFocus
            />
          ) : (
            <button
              onClick={() => { setNameValue(look.name || autoName); setEditingName(true); }}
              className="text-[14px] md:text-[15px] font-semibold text-[var(--foreground)] truncate leading-snug w-full text-left hover:opacity-70 transition-opacity"
              title={t.clickToRename}
            >
              <span translate={look.name ? "no" : undefined}>{toReader(displayName)}</span>
            </button>
          )}

          {/* Metadata */}
          <p className="text-[13px] text-[var(--foreground-muted)] mt-0.5 md:mt-1 truncate">
            {t.total(formatPrice(look.totalPrice))}
          </p>
          <p className="flex items-center gap-1.5 text-[12px] md:text-[11px] text-[var(--foreground-subtle)] mt-0.5 truncate">
            <span className="shrink-0">{t.pieces(totalPieces)}</span>
            <span className="opacity-50">•</span>
            {statusSegment.dot && <StatusDot className={statusSegment.dot} />}
            <span className="truncate">{statusSegment.label}</span>
          </p>

          {/* The card's one action. Cards sit two-up on phones (~160px of row
              width), so the mobile label is shorter and the bag icon is
              desktop-only. On a phone it is a soft pill: a grid of primaries
              would be a screen of accents (docs/wiki/design-system.md §12.1). */}
          <button
            onClick={handleAddToBag}
            disabled={availableCount === 0}
            className={`mt-2.5 md:mt-3 w-full h-11 md:h-10 rounded-full md:rounded-xl flex items-center justify-center gap-2 text-[13px] font-medium md:text-[11px] md:tracking-[0.1em] md:uppercase md:font-semibold transition-opacity disabled:opacity-30 disabled:cursor-default ${
              bagAdded
                ? "bg-[var(--foreground)] text-[var(--background)] md:bg-green-600 md:text-white"
                : "bg-[var(--fg-overlay-08)] text-[var(--foreground)] md:bg-[var(--foreground)] md:text-[var(--background)] md:hover:opacity-90"
            }`}
          >
            {bagAdded ? (
              <>
                <span className="md:hidden">{t.added}</span>
                <span className="hidden md:inline">{t.addedToBag}</span>
              </>
            ) : (
              <>
                <span className="md:hidden">{partial ? t.addAvailable : t.addToBag}</span>
                <span className="hidden md:inline">{partial ? t.addAvailableItems : t.addAllToBag}</span>
                <span className="hidden md:inline-flex"><BagIcon /></span>
              </>
            )}
          </button>

        </div>
      </div>

      {/* ── Details editor ──
          Name, description and style tags: the three things that used to be
          decided for the shopper. They travel with a publication submission and
          become the catalogue outfit's own name, description and filters. */}
      <AnimatePresence>
      {editing && (
        <div
          className="fixed inset-0 z-[60] flex items-end md:items-center justify-center md:p-4 bg-black/60 md:bg-black/50 backdrop-blur-sm"
          {...editorBackdrop}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.15 }}
            className="bg-[var(--surface)] md:bg-[var(--background)] md:border md:border-[var(--border)] rounded-t-3xl md:rounded-2xl px-5 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)] md:p-6 md:max-w-md w-full max-h-[calc(100%-56px)] md:max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t.editLookLabel}
          >
            {/* Phones: a sheet from the bottom (docs/wiki/design-system.md §12.7). */}
            <div aria-hidden="true" className="md:hidden mx-auto -mt-2 mb-3 w-9 h-1 rounded-full bg-[var(--border-strong)]" />
            <p className="text-[18px] md:text-sm font-semibold md:font-medium text-[var(--foreground)] mb-4 md:mb-5">{t.editLook}</p>

            <LookDetailsFields
              value={draft}
              onChange={setDraft}
              onSuggest={suggestCopy}
              namePlaceholder={autoName}
            />

            {publication === "pending" && (
              <p className="text-[11px] text-[var(--foreground-subtle)] mb-4">
                {t.alreadySubmitted}
              </p>
            )}

            <div className="flex gap-2">
              <button
                onClick={commitDetails}
                className="flex-1 h-12 md:h-9 text-[15px] md:text-[11px] md:tracking-[0.1em] md:uppercase font-semibold md:font-medium rounded-full md:rounded-xl bg-[var(--foreground)] text-[var(--background)] hover:opacity-80 transition-opacity"
              >
                {t.save}
              </button>
              <button
                onClick={() => setEditing(false)}
                className="flex-1 h-12 md:h-9 text-[15px] md:text-[11px] md:tracking-[0.1em] md:uppercase font-medium rounded-full md:rounded-xl bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] text-[var(--foreground)] md:text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors"
              >
                {t.cancel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      </AnimatePresence>

      {/* ── Delete confirmation modal ── */}
      <AnimatePresence>
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-end md:items-center justify-center md:p-4 bg-black/60 md:bg-black/50 backdrop-blur-sm"
          {...deleteBackdrop}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.15 }}
            className="bg-[var(--surface)] md:bg-[var(--background)] md:border md:border-[var(--border)] rounded-t-3xl md:rounded-2xl px-5 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)] md:p-6 md:max-w-xs w-full"
            onClick={(e) => e.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
            aria-label={t.deleteQuestion}
          >
            <div aria-hidden="true" className="md:hidden mx-auto -mt-2 mb-3 w-9 h-1 rounded-full bg-[var(--border-strong)]" />
            <p className="text-[18px] md:text-sm font-semibold md:font-medium text-[var(--foreground)] mb-1">{t.deleteQuestion}</p>
            <p className="text-[14px] md:text-[11px] text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)] mb-5">{t.cannotUndo}</p>
            <div className="flex gap-2">
              <button
                onClick={() => { onDelete(); setConfirmDelete(false); }}
                className="flex-1 h-12 md:h-9 text-[15px] md:text-[11px] md:tracking-[0.1em] md:uppercase font-semibold md:font-medium rounded-full md:rounded-xl bg-[var(--foreground)] text-[var(--background)] hover:opacity-80 transition-opacity"
              >
                <span className="md:hidden">{t.delete}</span>
                <span className="hidden md:inline">{t.yes}</span>
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="flex-1 h-12 md:h-9 text-[15px] md:text-[11px] md:tracking-[0.1em] md:uppercase font-medium rounded-full md:rounded-xl bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] text-[var(--foreground)] md:text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors"
              >
                <span className="md:hidden">{t.cancel}</span>
                <span className="hidden md:inline">{t.no}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
      </AnimatePresence>

      {/* ── Look preview modal ── */}
      <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4 bg-black/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={() => { setOpen(false); setModalEditingName(false); }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.2 }}
            className="bg-[var(--surface)] md:bg-[var(--background)] w-full overflow-hidden flex flex-col rounded-t-3xl md:rounded-2xl md:max-w-3xl max-h-[calc(100%-56px)] md:max-h-none md:h-[min(90vh,680px)]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={displayName}
          >
            {/* Phones: a sheet from the bottom — photo, pieces, then the actions
                pinned to its foot (docs/wiki/design-system.md §12.7). Desktop keeps two columns. */}
            <div aria-hidden="true" className="md:hidden mx-auto mt-2 w-9 h-1 shrink-0 rounded-full bg-[var(--border-strong)]" />
            {/* Modal header — name + metadata only, actions live in the right column */}
            <div className="flex items-start justify-between px-5 pt-2 pb-3 md:py-4 md:border-b md:border-[var(--border)] shrink-0">
              <div className="flex-1 min-w-0 mr-4">
                {modalEditingName ? (
                  <input
                    type="text"
                    value={nameValue}
                    onChange={e => setNameValue(e.target.value)}
                    onBlur={commitName}
                    onKeyDown={e => {
                      if (e.key === "Enter") { e.preventDefault(); commitName(); }
                      if (e.key === "Escape") { setNameValue(look.name || autoName); setModalEditingName(false); }
                    }}
                    className="w-full text-base md:text-[17px] font-semibold md:font-bold bg-transparent outline-none border-b border-[var(--foreground)] pb-0.5 text-[var(--foreground)] leading-snug"
                    placeholder={t.namePlaceholder}
                    autoFocus
                  />
                ) : (
                  <button
                    onClick={(e) => { e.stopPropagation(); setNameValue(look.name || autoName); setModalEditingName(true); }}
                    className="flex items-center gap-2 group/rename max-w-full"
                    title={t.rename}
                  >
                    <span translate={look.name ? "no" : undefined} className="text-[18px] md:text-[17px] font-semibold md:font-bold text-[var(--foreground)] leading-snug truncate">
                      {toReader(displayName)}
                    </span>
                    <svg
                      width="11" height="11" viewBox="0 0 16 16" fill="currentColor"
                      className="shrink-0 text-[var(--foreground-subtle)] opacity-40 group-hover/rename:opacity-90 transition-opacity"
                    >
                      <path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 0 1-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.609Z" />
                    </svg>
                  </button>
                )}
                <p className="flex items-center gap-1.5 text-[12px] text-[var(--foreground-muted)] mt-1 truncate">
                  <span>{t.total(formatPrice(look.totalPrice))}</span>
                  <span className="opacity-50">•</span>
                  <span>{t.pieces(totalPieces)}</span>
                  {partial && (
                    <>
                      <span className="opacity-50">•</span>
                      <StatusDot className="bg-orange-400" />
                      <span>{t.available(availableCount, totalPieces)}</span>
                    </>
                  )}
                </p>

                {/* The look's own words and filters. Blank until someone fills
                    them in, so the absence is visible rather than papered over
                    with a placeholder that reads like real copy. */}
                {look.description && (
                  <p translate="no" className="text-[12px] text-[var(--foreground-muted)] mt-2.5 whitespace-pre-line">
                    {toReader(look.description)}
                  </p>
                )}
                {(look.styleKeywords?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {look.styleKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="inline-flex md:inline items-center h-7 md:h-auto px-3 md:px-2.5 md:py-1 rounded-full bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] text-[12px] md:text-[9px] md:tracking-[0.12em] capitalize md:uppercase md:font-medium text-[var(--foreground)] md:text-[var(--foreground-muted)]"
                      >
                        {styleText(kw)}
                      </span>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-[12px] md:text-[11px] text-[var(--foreground-muted)]">
                  {locale === "uk"
                    ? `${lk.gender[lookGender] ?? genderLabel(lookGender)} · ${
                        (look.seasons ?? []).length ? (look.seasons ?? []).map((s) => lk.season[s] ?? s).join(", ") : lk.allSeasons
                      }`
                    : `${genderLabel(lookGender)} · ${seasonsLabel(look.seasons ?? [])}`}
                </p>
              </div>
              <button
                onClick={() => { setOpen(false); setModalEditingName(false); setModalShare(false); }}
                aria-label={t.close}
                className="max-md:-mr-3 max-md:-mt-1.5 max-md:w-11 max-md:h-11 max-md:flex max-md:items-center max-md:justify-center md:mt-1 text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)] hover:text-[var(--foreground)] transition-colors"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="max-md:w-4 max-md:h-4">
                  <path d="M1 1L11 11M11 1L1 11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="flex flex-col md:flex-row min-h-0 flex-1 max-md:overflow-y-auto max-md:overscroll-contain">
              {/* Left: single look image (or collage when no image) — no carousel */}
              <div className="relative w-full aspect-square md:aspect-auto md:w-[56%] shrink-0 md:border-r md:border-[var(--border)] overflow-hidden bg-[var(--surface)]">
                {look.generatedImage ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={look.generatedImage}
                      alt={displayName}
                      className="w-full h-full object-cover object-top"
                    />
                    {look.generatedStyle && (
                      <span className="absolute top-3 left-3 md:font-mono text-[11px] md:text-[8px] font-semibold md:font-normal md:tracking-[0.18em] md:uppercase bg-white/80 md:bg-black/55 text-black md:text-white px-[9px] md:px-2 py-1 rounded-full md:rounded-md md:backdrop-blur-sm">
                        {lk.style[(look.generatedStyle ?? "mannequin") as GenerationStyle] ?? generationStyleLabel(look.generatedStyle)}
                      </span>
                    )}
                  </>
                ) : (
                  <div className="absolute inset-0 bg-white md:bg-gray-200 flex flex-col gap-px">
                    {(() => {
                      const n = pieces.length;
                      const cell = (piece: typeof pieces[0], pad = "p-3") => (
                        <div key={piece.slot} className="relative flex-1 overflow-hidden bg-white min-w-0">
                          {piece.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={piece.imageUrl} alt={piece.name} className={`absolute inset-0 w-full h-full object-contain ${pad}`} />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="font-mono text-[8px] uppercase text-gray-400 capitalize">{t.slot(piece.slot)}</span>
                            </div>
                          )}
                        </div>
                      );
                      if (n === 0) return <div className="flex-1 flex items-center justify-center"><p className="font-mono text-[9px] uppercase text-gray-400">{t.noPieces2}</p></div>;
                      if (n === 1) return cell(pieces[0], "p-8");
                      if (n === 2) return <div className="flex gap-px flex-1">{pieces.slice(0, 2).map(p => cell(p))}</div>;
                      if (n === 3) return (
                        <>
                          <div className="flex gap-px" style={{ flex: "0 0 60%" }}>{pieces.slice(0, 2).map(p => cell(p))}</div>
                          <div className="flex" style={{ flex: "0 0 40%" }}>{cell(pieces[2], "p-2")}</div>
                        </>
                      );
                      if (n === 4) return (
                        <>
                          <div className="flex gap-px flex-1">{pieces.slice(0, 2).map(p => cell(p))}</div>
                          <div className="flex gap-px flex-1">{pieces.slice(2, 4).map(p => cell(p))}</div>
                        </>
                      );
                      if (n === 5) return (
                        <>
                          <div className="flex gap-px" style={{ flex: "0 0 57%" }}>{pieces.slice(0, 2).map(p => cell(p))}</div>
                          <div className="flex gap-px" style={{ flex: "0 0 43%" }}>{pieces.slice(2, 5).map(p => cell(p, "p-2"))}</div>
                        </>
                      );
                      return (
                        <>
                          <div className="flex gap-px" style={{ flex: "0 0 40%" }}>{pieces.slice(0, 2).map(p => cell(p))}</div>
                          <div className="flex gap-px" style={{ flex: "0 0 33%" }}>{pieces.slice(2, 5).map(p => cell(p, "p-2"))}</div>
                          <div className="flex" style={{ flex: "0 0 27%" }}>{cell(pieces[5], "p-2")}</div>
                        </>
                      );
                    })()}
                  </div>
                )}
                {/* Photo actions — a collage look's too, as "Generate photo".
                    Was a bare download icon; the photo also needs redoing, and
                    two icons stacked over the image is one more than it can carry. */}
                <LookPhotoMenu
                  open={photoMenu}
                  onOpenChange={setPhotoMenu}
                  hasImage={!!look.generatedImage}
                  busy={photoBusy}
                  error={photoError}
                  onDownload={downloadPhoto}
                  onRegenerate={openRegenerate}
                />
                {drawing && <LookDrawing style={drawingStyle} />}
                {/* The menu is closed by the time a photo fails; the reason
                    shows on the picture instead of nowhere. */}
                {photoError && !photoMenu && !drawing && (
                  <p
                    role="alert"
                    className="absolute bottom-3 inset-x-3 z-20 rounded-xl bg-[var(--background)]/90 backdrop-blur-sm px-3 py-2 text-[13px] md:text-[11px] text-[var(--foreground)]"
                  >
                    {photoError}
                  </p>
                )}
              </div>

              {/* Right: pieces list + actions */}
              <div className="flex-1 flex flex-col min-w-0">
                <div className="md:flex-1 md:overflow-y-auto divide-y divide-[var(--border)]">
                  {pieces.length > 0 ? pieces.map(({ slot, imageUrl, name, productId, price, color }) => (
                    <Link
                      key={slot}
                      href={`/product/${productId}`}
                      onClick={() => setOpen(false)}
                      className="group/item flex items-center gap-3 px-4 py-3 hover:bg-[var(--surface)] transition-colors"
                    >
                      <div className="w-14 h-14 shrink-0 bg-white overflow-hidden rounded-lg border border-[var(--border)]">
                        {imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imageUrl}
                            alt={name}
                            className="w-full h-full object-contain p-1 group-hover/item:scale-105 transition-transform duration-200"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span className="font-mono text-[8px] text-[var(--border-strong)]">{slot[0].toUpperCase()}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="md:font-mono text-[12px] md:text-[8px] md:tracking-[0.12em] md:uppercase text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)] mb-0.5">{t.slot(slot)}</p>
                        <p translate="no" className="text-[14px] md:text-xs text-[var(--foreground)] leading-snug line-clamp-2">{name}</p>
                        {(price !== null || color) && (
                          <p className="text-[12px] md:text-[11px] text-[var(--foreground-muted)] mt-0.5 truncate">
                            {price !== null && formatPrice(price)}
                            {price !== null && color && " • "}
                            {/* A basic colour is said in the reader's language; a store's own name stays. */}
                            {color && <span translate={isBasicColor(color) ? undefined : "no"}>{colorText(color)}</span>}
                          </p>
                        )}
                      </div>
                      <svg width="10" height="10" viewBox="0 0 12 12" fill="none" className="shrink-0 text-[var(--foreground-subtle)] group-hover/item:text-[var(--foreground)] transition-colors">
                        <path d="M2 6h8M6 2l4 4-4 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </Link>
                  )) : (
                    <div className="flex items-center justify-center h-full py-12">
                      <p className="md:font-mono text-[13px] md:text-[9px] md:uppercase text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)]">{t.noPieces2}</p>
                    </div>
                  )}
                </div>

                {/* Footer: total, primary action, secondary actions, publication.
                    Phones pin it to the foot of the sheet while the rest scrolls. */}
                <div className="shrink-0 max-md:sticky max-md:bottom-0 max-md:bg-[var(--surface)] border-t border-[var(--border)] px-4 pt-3.5 pb-[calc(env(safe-area-inset-bottom)+16px)] md:pb-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[13px] font-medium text-[var(--foreground)]">{t.totalLabel}</span>
                    <span className="text-[15px] font-semibold text-[var(--foreground)]">{formatPrice(look.totalPrice)}</span>
                  </div>

                  <button
                    onClick={handleAddToBag}
                    disabled={availableCount === 0}
                    className={`mt-3 w-full h-12 md:h-10 rounded-full md:rounded-xl flex items-center justify-center gap-2 text-[15px] md:text-[11px] md:tracking-[0.1em] md:uppercase font-semibold transition-opacity disabled:opacity-30 disabled:cursor-default ${
                      bagAdded
                        ? "bg-green-600 text-white"
                        : "bg-[var(--foreground)] text-[var(--background)] hover:opacity-90"
                    }`}
                  >
                    {bagAdded ? (
                      <>
                        <span className="md:hidden">{t.added}</span>
                        <span className="hidden md:inline">{t.addedToBag}</span>
                      </>
                    ) : (
                      <>
                        <span className="md:hidden">{partial ? t.addAvailable : t.addToBag}</span>
                        <span className="hidden md:inline">{partial ? t.addAvailableItems : t.addAllToBag}</span>
                        <span className="hidden md:inline-flex"><BagIcon /></span>
                      </>
                    )}
                  </button>

                  {/* Pieces are edited where pieces are chosen; words and tags
                      are edited here. Two doors, because they lead to genuinely
                      different places. */}
                  <Link
                    href={builderUrl}
                    onClick={() => setOpen(false)}
                    className="mt-2 md:mt-2.5 w-full h-11 md:h-9 rounded-full md:rounded-lg bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] flex items-center justify-center gap-1.5 text-[14px] md:text-[11px] font-medium text-[var(--foreground)] md:text-[var(--foreground-muted)] hover:text-[var(--foreground)] md:hover:border-[var(--border-strong)] transition-colors"
                  >
                    <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" className="hidden md:block">
                      <path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 0 1-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.609Z" />
                    </svg>
                    {t.editPieces}
                  </Link>

                  <div className="relative flex items-center gap-2 md:gap-1.5 mt-2 md:mt-2.5">
                    <button
                      data-look-edit
                      onClick={openEditor}
                      className="flex-1 h-11 md:h-8 rounded-full md:rounded-lg bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] flex items-center justify-center gap-1.5 text-[14px] md:text-[11px] font-medium text-[var(--foreground)] md:text-[var(--foreground-muted)] hover:text-[var(--foreground)] md:hover:border-[var(--border-strong)] transition-colors"
                    >
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" className="hidden md:block">
                        <path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 0 1-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.609Z" />
                      </svg>
                      {t.editInfo}
                    </button>
                    <button
                      data-look-share
                      onClick={() => setModalShare((v) => { const next = !v; if (next) void ensureShared(); return next; })}
                      className="flex-1 h-11 md:h-8 rounded-full md:rounded-lg bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] flex items-center justify-center gap-1.5 text-[14px] md:text-[11px] font-medium text-[var(--foreground)] md:text-[var(--foreground-muted)] hover:text-[var(--foreground)] md:hover:border-[var(--border-strong)] transition-colors"
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" className="hidden md:block">
                        <path d="M12 3v12M12 3 8 7m4-4 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                      {t.share}
                    </button>
                    {/* Two kinds of sharing, which is why this is a menu and
                        not a button: a link for a friend, and a submission for
                        the catalogue. The second used to live on the card. */}
                    <ActionMenu open={modalShare} onClose={() => setModalShare(false)}>
                      <MenuItem
                        onClick={shareLink}
                        icon={
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                            <path d="M12 3v12M12 3 8 7m4-4 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                          </svg>
                        }
                      >
                        {shareLabel}
                      </MenuItem>
                      <MenuItem
                        onClick={handleSubmitForPublication}
                        disabled={!canSubmit || submitState === "submitting"}
                        icon={
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                            <path d="M12 19V5m0 0-5 5m5-5 5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        }
                      >
                        {publication === "pending"
                          ? t.pending
                          : publication === "approved"
                          ? t.published
                          : submitState === "submitting"
                          ? t.submitting
                          : t.submit}
                      </MenuItem>
                      <MenuCaption>
                        {t.submitCaption}
                        {!look.generatedImage && !isAdmin && t.submitNeedsImage}
                      </MenuCaption>
                    </ActionMenu>
                    <button
                      data-look-delete
                      onClick={() => setConfirmDelete(true)}
                      className="flex-1 h-11 md:h-8 rounded-full md:rounded-lg bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] flex items-center justify-center gap-1.5 text-[14px] md:text-[11px] font-medium text-red-500 md:hover:border-red-500 transition-colors"
                    >
                      {/* Icon hidden below md for the same reason as its two
                          siblings: the label alone barely fits a phone. */}
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" className="hidden md:block">
                        <path d="M4 7h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        <path d="M10 4h4a1 1 0 0 1 1 1v2H9V5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                        <path d="M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M10 11v5M14 11v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                      {t.delete}
                    </button>
                  </div>

                  {/* Publication status block */}
                  {publication === "approved" ? (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3">
                      <span className="w-8 h-8 shrink-0 rounded-full bg-green-500/15 text-green-500 flex items-center justify-center">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
                          <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z" stroke="currentColor" strokeWidth="1.6" />
                        </svg>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-[var(--foreground)]">{t.published}</span>
                        <span className="block text-[11px] text-[var(--foreground-subtle)]">{t.publishedText}</span>
                      </span>
                    </div>
                  ) : publication === "pending" ? (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3">
                      <span className="w-8 h-8 shrink-0 rounded-full bg-orange-400/15 text-orange-400 flex items-center justify-center">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
                          <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-[var(--foreground)]">{t.pending}</span>
                        <span className="block text-[11px] text-[var(--foreground-subtle)]">{t.pendingText}</span>
                      </span>
                    </div>
                  ) : publication === "rejected" ? (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3">
                      <span className="w-8 h-8 shrink-0 rounded-full bg-red-400/15 text-red-400 flex items-center justify-center">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
                          <path d="M9 9l6 6M15 9l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-[var(--foreground)]">{t.rejected}</span>
                        <span className="block text-[11px] text-[var(--foreground-subtle)]">{t.rejectedText}</span>
                      </span>
                    </div>
                  ) : look.generatedImage || isAdmin ? (
                    <>
                    <button
                      onClick={handleSubmitForPublication}
                      disabled={submitState === "submitting"}
                      className="mt-3 w-full flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-left hover:border-[var(--border-strong)] transition-colors disabled:opacity-50 disabled:cursor-default"
                    >
                      <span className="w-8 h-8 shrink-0 rounded-full bg-[var(--fg-overlay-08)] text-[var(--foreground)] flex items-center justify-center">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                          <path d="M12 19V5m0 0-5 5m5-5 5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold text-[var(--foreground)]">
                          {submitState === "submitting" ? t.submitting : t.submit}
                        </span>
                        <span className="block text-[11px] text-[var(--foreground-subtle)]">{t.submitText}</span>
                      </span>
                    </button>
                    {submitError && <p role="alert" className="mt-2 text-[11px] text-red-500">{submitError}</p>}
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* The builder's own style sheet, opened from "Regenerate photo" so the
          shot is chosen the same way it is when the look is first saved. A
          collage look has no photo to drop, so no collage option. */}
      <StylePicker
        open={stylePicker}
        onClose={() => setStylePicker(false)}
        title={look.generatedImage ? t.regeneratePhoto : t.generatePhoto}
        collage={look.generatedImage ? { label: t.withoutGeneration, hint: t.asCollage } : null}
        onCollage={clearPhoto}
        onGenerate={regeneratePhoto}
      />
    </>
  );
}

// ── My Looks panel ────────────────────────────────────────────────────────────
//
// The looks a person built themselves, shown as a tab on /saved alongside the
// pieces and outfits they liked. It owns its own data (local cache reconciled
// with the account) rather than taking it from the page, so it can be mounted
// wherever the looks need to appear.
export function MyLooksPanel({ onCountChange }: { onCountChange?: (count: number) => void } = {}) {
  const t = useDict(SAVED);
  const { user, isLoaded } = useUser();
  const [myLooks, setMyLooks] = useState<SavedLook[]>([]);
  // Set when the account saves a look but not the name it was given, which
  // happens while the database is missing the column for it.
  const [namesNotStored, setNamesNotStored] = useState(false);
  // A 402 from /api/generate-outfit, raised by a card and shown once here.
  const [upgradePrompt, setUpgradePrompt] = useState<UpgradePrompt | null>(null);
  // The catalogue products the looks are made of, as they are loaded — the
  // pieces' ids only, never the whole catalogue.
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  // Ids already asked for, so editing or deleting a look doesn't refetch them.
  const requestedProductIds = useRef(new Set<string>());
  const [submissions, setSubmissions] = useState<LookSubmission[]>([]);
  // Whether this account may publish without review. Asked of the server: who
  // is an admin is decided there (an id list, or the Users panel's flag).
  const [isAdmin, setIsAdmin] = useState(false);

  // Load saved looks — from API when logged in, else from localStorage
  useEffect(() => {
    if (!isLoaded) return;
    // Show the local cache immediately (has the latest names), then reconcile
    // with the account so looks created on other devices appear and any
    // local-only looks are pushed up.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMyLooks(loadLocalLooks());
    setNamesNotStored(false);

    let cancelled = false;
    syncLooks(!!user).then((looks) => {
      if (!cancelled) setMyLooks(looks);
    });

    if (user) {
      // Publication statuses for looks submitted to GOO
      fetch("/api/user/look-submissions")
        .then((r) => r.json())
        .then((d: LookSubmission[]) => { if (Array.isArray(d)) setSubmissions(d); })
        .catch(() => {});
      fetch("/api/admin/me", { cache: "no-store" })
        .then((r) => { if (!cancelled) setIsAdmin(r.ok); })
        .catch(() => {});
    } else {
      setIsAdmin(false);
    }

    return () => { cancelled = true; };
  }, [isLoaded, user]);

  // Fetch the products the looks' pieces name, by id. Looks arrive from the
  // local cache and then from the account, so this re-runs with them and asks
  // only for ids it hasn't asked for yet.
  useEffect(() => {
    const missing = [...new Set(myLooks.flatMap((l) => l.pieces.map((p) => p.productId)))].filter(
      (id) => id && !requestedProductIds.current.has(id),
    );
    if (missing.length === 0) return;
    for (const id of missing) requestedProductIds.current.add(id);
    fetchProductsByIds(missing)
      .then((found) => {
        setAllProducts((prev) => {
          const have = new Set(prev.map((p) => p.id));
          return [...prev, ...found.filter((p) => !have.has(p.id))];
        });
      })
      .catch(() => {
        // Let the next change of looks ask for these again.
        for (const id of missing) requestedProductIds.current.delete(id);
      });
  }, [myLooks]);

  const deleteLook = (id: string) => {
    setMyLooks((prev) => {
      const next = prev.filter((l) => l.id !== id);
      saveLocalLooks(next);
      if (user) void deleteLookFromServer(id);
      return next;
    });
  };

  /**
   * Applies an edit to one saved look — locally first, then to the account.
   *
   * Local-first is deliberate: a look lives in localStorage and is mirrored to
   * the server for signed-in users, so the edit must survive a failed push
   * rather than disappear from under the person who made it.
   *
   * Replaces a rename-only version. The fields differ but the write does not,
   * and two copies of "save locally, then push" would drift.
   */
  const updateLook = (
    id: string,
    // `generatedImage` joined the list when "Regenerate photo" started actually
    // regenerating: a new shot is an edit to the look like any other, and takes
    // the same local-first-then-push path.
    patch: Partial<Pick<SavedLook, "name" | "description" | "styleKeywords" | "seasons" | "gender" | "generatedImage" | "generatedStyle">>,
  ) => {
    setMyLooks((prev) => {
      const next = prev.map((l) => (l.id === id ? { ...l, ...patch } : l));
      saveLocalLooks(next);
      if (user) {
        const look = next.find((l) => l.id === id);
        // The endpoint reports the columns it could not write. If the name is
        // one of them the edit lives on this device and nowhere else, and the
        // person who just typed it is entitled to know that.
        if (look) {
          void pushLook(look).then(({ dropped }) => {
            if (dropped.includes("look_name") || dropped.includes("look_description")) {
              setNamesNotStored(true);
            }
          });
        }
      }
      return next;
    });
  };

  /** Latest submission status for a look — matched by id, with image fallback
   *  for submissions created before look_id was stored. */
  const publicationFor = (look: SavedLook): PublicationStatus | null => {
    const byId = submissions.find((s) => s.lookId === look.id);
    if (byId) return byId.status;
    if (look.generatedImage) {
      const byImage = submissions.find((s) => s.generatedImage === look.generatedImage);
      if (byImage) return byImage.status;
    }
    return null;
  };

  // The tab strip above this panel prints how many looks there are, and only
  // the panel knows the real number once the local cache has been reconciled
  // with the account.
  useEffect(() => {
    onCountChange?.(myLooks.length);
  }, [myLooks.length, onCountChange]);

  const markSubmitted = (lookId: string, generatedImage: string | null, status: PublicationStatus = "pending") => {
    setSubmissions((prev) => [
      { id: `local-${lookId}`, lookId, generatedImage, status },
      ...prev,
    ]);
  };

  return (
    <>
      {namesNotStored && (
        /* The account accepted the look but not its name, because the
           database has no column for one. Saying so is the point: without
           this line the rename looks saved, stays on this device, and every
           other device keeps showing the automatic title with nothing
           anywhere explaining why. */
        <p className="mb-3 md:mb-4 px-3.5 py-2.5 rounded-2xl md:rounded-xl md:border md:border-[var(--border)] bg-[var(--surface)] text-[13px] text-[var(--foreground-muted)] leading-relaxed">
          {t.namesNotStored}
        </p>
      )}

      {myLooks.length > 0 ? (
        <motion.div
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
          initial="hidden"
          animate="show"
        >
          {myLooks.map((look) => (
            <motion.div
              key={look.id}
              variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.25 } } }}
            >
              <LookCard
                look={look}
                onDelete={() => deleteLook(look.id)}
                onUpdate={updateLook}
                allProducts={allProducts}
                publication={publicationFor(look)}
                onSubmitted={markSubmitted}
                onUpgradePrompt={setUpgradePrompt}
                isAdmin={isAdmin}
              />
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <>
        <PhoneEmpty icon={<NewLookIcon />} title={t.noLooks} text={t.noLooksPhone} href="/builder" action={t.openBuilder} />
        <div className="hidden md:block py-20 px-8 text-center bg-[var(--surface)] rounded-2xl border border-[var(--border)]">
          <p className="text-2xl font-bold text-[var(--foreground)] mb-3">
            {t.noLooks}
          </p>
          <p className="text-sm text-[var(--foreground-muted)] mb-8">
            {t.noLooksDesktop}
          </p>
          <Link
            href="/builder"
            className="text-xs tracking-[0.14em] uppercase font-medium text-[var(--background)] bg-[var(--foreground)] px-8 py-3.5 rounded-xl hover:opacity-90 transition-opacity duration-200 inline-block"
          >
            {t.openBuilderDesktop}
          </Link>
        </div>
        </>
      )}

      {/* Raised when regenerating a photo hits a plan limit (402). One modal for
          the panel rather than one per card. */}
      <UpgradeModal prompt={upgradePrompt} onClose={() => setUpgradePrompt(null)} />
    </>
  );
}
