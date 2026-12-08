import type { Metadata } from "next";
import { WelcomeWizard } from "./WelcomeWizard";

// The newcomer's onboarding (G2-24). A page of one account, never indexed.
export const metadata: Metadata = {
  title: "Your first look",
  description: "Pick your style and put together your first look on GOO.",
  robots: { index: false, follow: false },
};

export default function WelcomePage() {
  return <WelcomeWizard />;
}
