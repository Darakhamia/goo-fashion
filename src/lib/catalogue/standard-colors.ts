/**
 * The standard colour groups (the same ids as Browse's DEFAULT_COLOR_GROUPS),
 * with the colour names each one takes in. The builder offers these until the
 * admin's own list arrives, and matches a piece filed under no colour group on
 * its colour names (lib/catalogue/query).
 */
export const STANDARD_COLORS: { id: number; name: string; hex: string; matches: string[] }[] = [
  { id: 1,  name: "White",      hex: "#ffffff",    matches: ["White", "Ivory", "Cream", "Milk", "Ecru"] },
  { id: 2,  name: "Multicolor", hex: "#multicolor",matches: ["Multicolor"] },
  { id: 3,  name: "Brown",      hex: "#7a4f35",    matches: ["Brown", "Dark Brown", "Cognac", "Tobacco"] },
  { id: 4,  name: "Pink",       hex: "#e8698a",    matches: ["Pink", "Pale Pink", "Dusty Rose", "Pale Rose", "Dusty Mauve"] },
  { id: 5,  name: "Yellow",     hex: "#f5c518",    matches: ["Yellow", "Champagne"] },
  { id: 6,  name: "Orange",     hex: "#e87722",    matches: ["Orange"] },
  { id: 7,  name: "Grey",       hex: "#808080",    matches: ["Grey", "Light Grey", "Charcoal", "Anthracite"] },
  { id: 8,  name: "Black",      hex: "#111111",    matches: ["Black", "Dark Navy"] },
  { id: 9,  name: "Green",      hex: "#2d6a3f",    matches: ["Green", "Forest Green", "Olive", "Sage"] },
  { id: 10, name: "Red",        hex: "#c0392b",    matches: ["Red", "Burgundy"] },
  { id: 11, name: "Violet",     hex: "#7b3fa0",    matches: ["Violet", "Indigo"] },
  { id: 12, name: "Blue",       hex: "#1a47a0",    matches: ["Blue", "Navy", "Pale Blue", "Sky Blue", "Light Blue", "Medium Blue", "Faded Blue"] },
  { id: 13, name: "Beige",      hex: "#d4c5a9",    matches: ["Beige", "Sand", "Stone", "Khaki", "Camel"] },
];
