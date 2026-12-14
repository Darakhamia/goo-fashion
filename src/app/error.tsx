"use client";

import ErrorScreen from "./error-screen";

// An error inside a page: the site header and footer stay, the screen takes
// the page's place. The screen and its behaviour — error-screen.tsx.
export default function Error(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} />;
}
