export interface Category {
  slug: string;
  label: string;
  icon: string;
}

export const CATEGORIES: Category[] = [
  { slug: "waterfalls", label: "Waterfalls", icon: "🌊" },
  { slug: "wildlife", label: "Wildlife", icon: "🐯" },
  { slug: "adventure", label: "Adventure", icon: "⛰️" },
  { slug: "culture", label: "Culture", icon: "🎭" },
  { slug: "lakes-rivers", label: "Lakes & Rivers", icon: "💧" },
  { slug: "history", label: "History", icon: "🏛️" },
  { slug: "food-drinks", label: "Food & Drinks", icon: "🍖" },
  { slug: "theme-parks", label: "Theme Parks", icon: "🎡" },
];
