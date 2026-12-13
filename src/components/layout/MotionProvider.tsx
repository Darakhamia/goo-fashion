"use client";

import { LazyMotion } from "framer-motion";

// framer-motion in parts (G2-155). Components inside use `m.*` instead of
// `motion.*`: `m` alone is a few KB, and the animation features come later in
// a separate chunk (lib/motion/features.ts). Until that chunk arrives an `m`
// element shows its `initial` look and starts animating once it lands.
// `strict`: a `motion.*` element inside throws, because it would pull the whole
// library back into that page's first JS. Use `m.*`.
const loadFeatures = () => import("@/lib/motion/features").then((mod) => mod.default);

export default function MotionProvider({ children }: { children: React.ReactNode }) {
  return <LazyMotion features={loadFeatures} strict>{children}</LazyMotion>;
}
