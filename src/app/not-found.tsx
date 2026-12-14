import type { Metadata } from "next";
import NotFoundView from "./NotFoundView";
import { NOT_FOUND_TITLE } from "./not-found-title";

// A server file only to give every 404 its own tab title (G2-173); the page
// itself is NotFoundView, client-side for the language switch.
export const metadata: Metadata = {
  title: { absolute: NOT_FOUND_TITLE.en },
};

export default function NotFound() {
  return <NotFoundView />;
}
