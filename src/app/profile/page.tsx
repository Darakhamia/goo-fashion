"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@/components/auth/clerk-client";
import { useAuth } from "@/lib/context/auth-context";
import { useDict } from "@/lib/context/locale-context";
import { DICT, PLAQUE, PRIMARY, SECTIONS, type SectionId } from "./_parts/dict";
import { LimitsTiles, useUsage } from "./_parts/Limits";
import { MyLooks, MyPieces } from "./_parts/Shelves";
import { StyleSection } from "./_parts/StyleSection";
import { PlanSection, SettingsSection } from "./_parts/PlanSettings";

/*
 * /profile — «My GOO» (G2-23, mockup «Мой GOO» А, Давид 06.12).
 *
 * One page instead of three tabs: hello, limits (plan, outfit images, stylist
 * messages), my looks and my pieces as small squares, my style (what the AI
 * stylist reads), plan and payment, settings. On a laptop the sections are
 * listed on the left and the current one is lit; on a phone they follow each
 * other. Old links still land: ?tab=account → Settings, ?tab=plan → Plan,
 * ?tab=stylist → My style, ?tab=looks → /saved?tab=looks.
 */

const TAB_TO_SECTION: Record<string, SectionId> = { account: "settings", plan: "plan", stylist: "style" };

/** The section whose top passed the upper third of the screen last. */
function useCurrentSection(enabled: boolean): SectionId {
  const [current, setCurrent] = useState<SectionId>("overview");
  useEffect(() => {
    if (!enabled) return;
    const onScroll = () => {
      const line = window.innerHeight / 3;
      let next: SectionId = "overview";
      let nextTop = -Infinity;
      for (const id of SECTIONS) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        // Plan and Settings share a row on wide screens: the first of a row wins.
        if (top !== undefined && top <= line && top > nextTop + 1) { next = id; nextTop = top; }
      }
      // At the very bottom the last section is the current one even if short.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) next = SECTIONS[SECTIONS.length - 1];
      setCurrent(next);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [enabled]);
  return current;
}

function SideNav({ current }: { current: SectionId }) {
  const t = useDict(DICT);
  return (
    <nav aria-label={t.eyebrow} className="hidden md:block">
      <ul className="sticky top-28 flex flex-col gap-1">
        {SECTIONS.map((id) => {
          const on = current === id;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={on ? "location" : undefined}
                className={`h-11 px-4 rounded-full flex items-center text-[15px] transition-colors duration-200 ${
                  on ? "bg-[var(--foreground)] text-[var(--background)] font-semibold" : "text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)]"
                }`}
              >
                {t.nav[id]}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Avatar({ src, name }: { src?: string; name: string }) {
  return (
    <span className="w-12 h-12 md:w-16 md:h-16 rounded-full overflow-hidden bg-[var(--surface)] shrink-0 flex items-center justify-center text-[20px] md:text-[24px] font-medium text-[var(--foreground)]">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="w-full h-full object-cover" />
      ) : (
        name[0]?.toUpperCase() ?? "?"
      )}
    </span>
  );
}

function ProfileInner() {
  const t = useDict(DICT);
  const { user, isLoggedIn, login } = useAuth();
  const { user: clerkUser, isLoaded } = useUser();
  const { usage, loading } = useUsage(isLoggedIn ? user?.id ?? null : null);
  const ready = isLoaded && isLoggedIn && !!user;
  const current = useCurrentSection(ready);

  // Old ?tab= links: scroll to the matching section (or hand looks to /saved).
  const tab = useSearchParams().get("tab");
  const router = useRouter();
  useEffect(() => {
    if (tab === "looks") {
      router.replace("/saved?tab=looks");
      return;
    }
    const id = tab ? TAB_TO_SECTION[tab] : null;
    if (!id || !ready) return;
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
  }, [tab, ready, router]);

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-4 h-4 border border-[var(--foreground)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="max-w-[1440px] mx-auto px-3 md:px-12 pt-3 md:pt-16 pb-16">
        <div className={`${PLAQUE} max-w-xl mx-auto px-6 py-12 text-center`}>
          <h1 className="text-[22px] md:text-2xl font-semibold text-[var(--foreground)]">{t.signInTitle}</h1>
          <p className="mt-2 text-[14px] text-[var(--foreground-muted)]">{t.signInText}</p>
          <button type="button" onClick={login} className={`${PRIMARY} mt-6`}>{t.signIn}</button>
        </div>
      </div>
    );
  }

  const firstName = (user.name ?? "").trim().split(/\s+/)[0] ?? "";

  return (
    <div className="min-h-screen">
      <div className="max-w-[1440px] mx-auto px-3 md:px-12 pt-3 md:pt-16 pb-12 md:pb-24 md:grid md:grid-cols-[180px_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)] md:gap-10 lg:gap-16">
        <SideNav current={current} />

        <div className="min-w-0 flex flex-col gap-8 md:gap-14">
          <section id="overview" aria-labelledby="overview-title" className="scroll-mt-28">
            <div className="flex items-center gap-3.5 md:gap-5 mb-4 md:mb-8 px-1 md:px-0 animate-fade-up">
              <Avatar src={clerkUser?.imageUrl} name={user.name ?? ""} />
              <div className="min-w-0">
                <p className="hidden md:block text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mb-2">{t.eyebrow}</p>
                <h1 id="overview-title" className="text-2xl font-semibold tracking-[-0.015em] md:text-5xl md:font-black md:uppercase md:tracking-[-0.022em] text-[var(--foreground)] truncate">
                  {t.hi(firstName)}
                </h1>
              </div>
            </div>
            <LimitsTiles usage={usage} loading={loading} fallbackPlan={user.plan ?? "free"} />
          </section>

          <MyLooks isLoggedIn={isLoggedIn} />
          <MyPieces />
          <StyleSection clerkUser={clerkUser} firstName={firstName} />
          <div className="grid gap-8 md:gap-14 xl:grid-cols-2 xl:gap-6 items-start">
            <PlanSection plan={usage?.plan ?? user.plan ?? "free"} />
            <SettingsSection email={user.email ?? ""} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense>
      <ProfileInner />
    </Suspense>
  );
}
