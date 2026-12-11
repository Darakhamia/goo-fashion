/**
 * Words of the look dialogs the builder opens (G2-112): the photo style sheet
 * (`StylePicker`), the photo menu, the "drawing" overlay and the look's
 * details — name, description, styles, seasons, who it is for. The same
 * components serve My looks and the welcome wizard, so those pick the
 * reader's language too.
 */
import { defineDict } from "./locale";
import type { GenerationStyle } from "@/lib/look-generation";

/** `/api/generate-outfit`'s error codes, in Ukrainian. */
const PHOTO_ERROR_UK: Record<string, string> = {
  sign_in: "Увійдіть, щоб створювати фото образів.",
  no_pieces: "Додайте в образ хоча б одну річ.",
  photo_required: "Для стилю «На вас» потрібне ваше фото.",
  timeout: "Фото малювалося надто довго. Спробуйте ще раз.",
  no_image: "Сервіс не повернув фото. Спробуйте ще раз.",
  failed: "Не вдалося створити фото. Спробуйте ще раз.",
  not_configured: "Створення фото зараз недоступне.",
};

export const LOOK = defineDict({
  en: {
    style: { mannequin: "Mannequin", flatlay: "Flat lay", tryon: "On You" } as Record<GenerationStyle, string>,
    back: "Back",
    close: "Close",
    onYou: "On you",
    orGenerate: "Or generate with AI",
    generateWithAi: "Generate with AI",
    blackStudio: "Black studio",
    whiteStudio: "White studio",
    isNew: "New",
    tryonHint: "Upload your photo · AI dresses you",
    tryonIntro: "Upload a full-body photo of yourself in a T-pose on a plain background. The AI will place you in a studio shot wearing the selected outfit.",
    yourPhoto: "Your photo",
    changePhoto: "Change photo",
    clickToUpload: "Click to upload",
    choosePhoto: "Choose a photo",
    photoRules: "Full body · T-pose · plain background",
    generate: "Generate",
    modelNote: "Product images sent as references · 1K resolution · Nano Banana 2",
    photoActions: "Photo actions",
    downloading: "Downloading…",
    download: "Download image",
    drawing: "Drawing…",
    regenerate: "Regenerate photo",
    generatePhoto: "Generate photo",
    menuHint: "Choose how it is shot — mannequin, flat lay, on you, or no photo.",
    drawingLabel: (style: string) => (style ? `Drawing the photo: ${style}` : "Drawing the photo"),
    drawingTitle: "Drawing your look…",
    seconds: "10–30 seconds",
    name: "Name",
    suggestTitle: "Write a name and description for this look in GOO's house style",
    writing: "Writing…",
    suggest: "Suggest",
    description: "Description",
    descriptionPlaceholder: "What makes this look work?",
    styles: "Styles",
    seasons: "Seasons",
    allSeasons: "All seasons",
    season: { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter" } as Record<string, string>,
    forWhom: "For",
    whoFor: "Who it is for",
    gender: { women: "Women", men: "Men", unisex: "Unisex" } as Record<string, string>,
    /**
     * A failed photo, from `/api/generate-outfit`'s reply (G2-114): English
     * shows the server's own sentence, Ukrainian says it by the reply's `code`.
     * Null — the page's own "could not be made" line.
     */
    photoError: (_code: unknown, serverText: unknown): string | null =>
      typeof serverText === "string" && serverText ? serverText : null,
  },
  uk: {
    style: { mannequin: "Манекен", flatlay: "Розкладка", tryon: "На вас" },
    back: "Назад",
    close: "Закрити",
    onYou: "На вас",
    orGenerate: "Або створіть фото з AI",
    generateWithAi: "Створити фото з AI",
    blackStudio: "Чорна студія",
    whiteStudio: "Біла студія",
    isNew: "Новинка",
    tryonHint: "Завантажте фото · AI одягне вас",
    tryonIntro: "Завантажте фото на весь зріст у T-позі на рівному тлі. AI покаже вас у студії в обраному образі.",
    yourPhoto: "Ваше фото",
    changePhoto: "Змінити фото",
    clickToUpload: "Натисніть, щоб завантажити",
    choosePhoto: "Обрати фото",
    photoRules: "На весь зріст · T-поза · рівне тло",
    generate: "Створити",
    // The model's name stays as its maker writes it.
    modelNote: "Фото речей ідуть як зразки · роздільність 1K · Nano Banana 2",
    photoActions: "Дії з фото",
    downloading: "Завантажуємо…",
    download: "Завантажити фото",
    drawing: "Малюємо…",
    regenerate: "Створити фото ще раз",
    generatePhoto: "Створити фото",
    menuHint: "Оберіть, як зняти: манекен, розкладка, на вас або без фото.",
    drawingLabel: (style: string) => (style ? `Малюємо фото: ${style}` : "Малюємо фото"),
    drawingTitle: "Малюємо ваш образ…",
    seconds: "10–30 секунд",
    name: "Назва",
    suggestTitle: "Написати назву й опис образу в стилі GOO",
    writing: "Пишемо…",
    suggest: "Запропонувати",
    description: "Опис",
    descriptionPlaceholder: "Чим хороший цей образ?",
    styles: "Стилі",
    seasons: "Сезони",
    allSeasons: "Усі сезони",
    season: { spring: "Весна", summer: "Літо", autumn: "Осінь", winter: "Зима" },
    forWhom: "Для кого",
    whoFor: "Для кого образ",
    gender: { women: "Жіноче", men: "Чоловіче", unisex: "Унісекс" },
    photoError: (code: unknown): string | null =>
      typeof code === "string" && code in PHOTO_ERROR_UK ? PHOTO_ERROR_UK[code] : null,
  },
});
