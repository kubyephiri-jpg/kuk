import { Search, Sliders } from "lucide-react";
import { CATEGORIES } from "@/data/categories";

/**
 * Shared hero + search + category-chip block, reused by Explore.tsx and the
 * "View All" category browsing page so both pages carry identical branding
 * and interaction. Selecting a chip toggles it off if already active.
 */
export default function ExploreTopSection({
  search,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  heading = "Explore",
  accent = "Zambia",
  subtext = "Discover places, experiences and hidden gems across the land of natural wonders.",
}: {
  search: string;
  onSearchChange: (v: string) => void;
  selectedCategory: string | null;
  onSelectCategory: (slug: string | null) => void;
  heading?: string;
  accent?: string;
  subtext?: string;
}) {
  return (
    <>
      {/* Hero text */}
      <div className="px-4 mb-4">
        <h1 style={{ color: "#fff", fontSize: "1.4rem", fontWeight: 700 }}>
          {heading} <span style={{ color: "#3a7d44" }}>{accent}</span>
        </h1>
        <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.78rem", marginTop: "4px", lineHeight: 1.5 }}>
          {subtext}
        </p>
      </div>

      {/* Search */}
      <div className="px-4 mb-4">
        <div className="glass-card flex items-center gap-2 px-3" style={{ height: "44px" }}>
          <Search size={16} style={{ color: "rgba(255,255,255,0.5)", flexShrink: 0 }} />
          <input
            data-testid="input-search-explore"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search destinations, activities..."
            style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "0.82rem" }}
          />
          <button className="glass-card flex items-center justify-center" style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", cursor: "pointer" }}>
            <Sliders size={14} style={{ color: "rgba(255,255,255,0.7)" }} />
          </button>
        </div>
      </div>

      {/* Category chips */}
      <div className="px-4">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              data-testid={`button-category-${cat.slug}`}
              onClick={() => onSelectCategory(selectedCategory === cat.slug ? null : cat.slug)}
              className="glass-card flex flex-col items-center gap-1 flex-shrink-0"
              style={{
                padding: "10px 12px", minWidth: "70px",
                border: selectedCategory === cat.slug ? "1.5px solid #3a7d44" : "1px solid rgba(255,255,255,0.1)",
                cursor: "pointer",
                background: selectedCategory === cat.slug ? "rgba(58,125,68,0.18)" : undefined,
              }}
            >
              <span style={{ fontSize: "1.2rem" }}>{cat.icon}</span>
              <span style={{ color: selectedCategory === cat.slug ? "#3a7d44" : "rgba(255,255,255,0.85)", fontSize: "0.62rem", textAlign: "center", fontWeight: selectedCategory === cat.slug ? 700 : 400 }}>{cat.label}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
