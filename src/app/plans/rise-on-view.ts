/**
 * /plans cards below the first screen rise in when they are scrolled into
 * view, as framer-motion's whileInView did; cards on the first screen rise at
 * once, from the first paint (G2-122). Each card is `.animate-plan-card`; a
 * card marked data-rise="wait" holds its animation (globals.css) until it
 * enters the screen.
 *
 * Runs twice: as an inline script right after the cards in the server HTML,
 * before they are painted, and from PlansView after a move inside the site,
 * where React does not run inline scripts. A card already marked is skipped,
 * so the second run changes nothing. Self-contained: page.tsx inlines its
 * source with toString().
 */
export function riseOnView(grid: Element | null) {
  if (!grid || typeof IntersectionObserver === "undefined") return;
  const bottom = window.innerHeight - 60;
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        (e.target as HTMLElement).setAttribute("data-rise", "go");
        io.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -60px 0px" },
  );
  const cards = grid.children;
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i] as HTMLElement;
    if (card.hasAttribute("data-rise")) continue;
    if (card.getBoundingClientRect().top < bottom) {
      card.setAttribute("data-rise", "now");
      continue;
    }
    card.setAttribute("data-rise", "wait");
    io.observe(card);
  }
}

export const PLAN_CARDS_ID = "plan-cards";
