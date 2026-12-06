# Mockups and the design system

## A feature mockup

The point of a mockup is to get the owner's "yes" before any code. Redoing a picture takes minutes; redoing code takes days.

1. **Build the screen** as a simple HTML page on the design system's tokens, with believable data: real text lengths, the empty state, an error, a lot of records. In a project with interface code, you can build it straight in code, on a mockup branch.
2. **Take screenshots** (Playwright or any headless browser):
   - phone 390;
   - laptop 1280;
   - wide 1920;
   - light and dark theme, if there are both.

   On the wide screen, check there's no empty strip on the right and nothing is pushed against the left edge: owners often look at exactly that size.
3. **Describe "how it works"** in 5–10 lines:
   - who sees it and where;
   - the steps;
   - errors and empty cases;
   - what we're not doing.
4. **Show the owner** the pictures (as files or a page) and the description. One question, with advice.
5. **Save** to `docs/design/<feature>/`: the screenshots and `<feature>.md` with the description and the owner's decision.

Interface copy — in all the product's languages right away.

## The design system

Assemble it after the first approved mockups — from what the owner already liked, not out of your head. The file `docs/design/system.md` plus tokens in code (CSS variables or a theme) — one source.

What's in it:
- **Colours:** background, surface, primary and secondary text, accent, success, warning, error — for the light and dark theme. Text contrast no lower than 4.5:1.
- **Typography:** fonts, heading and text sizes, line height.
- **Spacing and grid:** the spacing step, corner radii, shadows, column widths. Layouts at 390, 1280 and 1920.
- **Components:**
  - buttons (primary, secondary, destructive);
  - input fields;
  - cards;
  - chips and filters;
  - menus and navigation;
  - tables and lists;
  - empty states;
  - errors and loading.

  Each component has its states: normal, hover, pressed, disabled.
- **Tone of the copy:** how we address the customer, label length, what we don't write.

Add a "system showcase" HTML page where every component is visible at once, and a screenshot of it.

## Rules

- **A new mockup — only on the system.** Need a component that doesn't exist? Add it to the system first, then use it.
- **The owner doesn't like something:**
  1. Ask what exactly — the colour, the density, the font, "looks cheap".
  2. Show 2–3 options side by side, in one screenshot.
  3. Put the chosen one into the system.
  4. Redraw the affected screens.
  5. Write down the decision with a date.

  Don't patch one screen around the system: in a month the product will be a patchwork.
- **Found differences between the code and the system?** Open a task to bring them in line, rather than fixing them "while you're there".
