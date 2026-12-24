import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { collection, getDocs, orderBy, query, where } from "firebase/firestore";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import ExploreTopSection from "@/components/ExploreTopSection";
import { db } from "@/lib/firebase";
import { CATEGORIES } from "@/data/categories";
import { PROVINCES, PROVINCE_PLACES } from "@/data/zambia";
import { logEvent } from "@/lib/analytics";
import { useAuth } from "@/context/AuthContext";
import type { MediaItem } from "@/pages/Explore";

// Shared card markup for both the grouped province/place rows and the
// search-results row, so search doesn't need its own duplicate layout.
function CategoryMediaCard({
  item,
  fallbackLabel,
  fallbackAddress,
  onTap,
  onBookNow,
  previewingAsGuest,
}: {
  item: MediaItem;
  fallbackLabel: string;
  fallbackAddress: string;
  onTap: () => void;
  onBookNow: () => void;
  previewingAsGuest: boolean;
}) {
  // §item5 — Book Now is hidden/disabled entirely while previewing as guest.
  const canBook = !previewingAsGuest && item.lat != null && item.lng != null;
  return (
    <div
      className="glass-card flex-shrink-0 overflow-hidden"
      style={{ width: "31%", minWidth: "108px", borderRadius: "12px", cursor: "pointer" }}
      onClick={onTap}
    >
      <div style={{ position: "relative", height: "80px" }}>
        {item.type === "video" ? (
          <video src={item.url} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <img src={item.url} alt={item.caption} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 60%)" }} />
      </div>
      <div style={{ padding: "6px 7px 8px" }}>
        <p style={{ color: "#fff", fontSize: "0.62rem", fontWeight: 600, lineHeight: 1.25, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {item.caption || fallbackLabel}
        </p>
        <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.55rem", marginTop: "2px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {item.address || fallbackAddress}
        </p>
        <button
          disabled={!canBook}
          onClick={(e) => {
            e.stopPropagation();
            if (!canBook) return;
            onBookNow();
          }}
          style={{
            marginTop: "6px", width: "100%", padding: "5px",
            background: canBook ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.05)",
            border: `1px solid ${canBook ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.08)"}`,
            borderRadius: "7px", color: canBook ? "#fff" : "rgba(255,255,255,0.3)",
            fontSize: "0.56rem", fontWeight: 700, cursor: canBook ? "pointer" : "not-allowed",
          }}
        >
          Book Now
        </button>
      </div>
    </div>
  );
}

// §4 — centered popup for a tapped card, same sizing pattern as Bookings.tsx's
// RoomMediaModal (centered, not fullscreen, tap the sides/backdrop to dismiss).
function MediaPopup({ item, onClose }: { item: MediaItem; onClose: () => void }) {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center"
        style={{ maxWidth: "430px", margin: "0 auto", background: "rgba(0,0,0,0.88)" }}
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          style={{ width: "90%", maxHeight: "70vh", borderRadius: "18px", overflow: "hidden", position: "relative", background: "#000" }}
          onClick={(e) => e.stopPropagation()}
        >
          {item.type === "video" ? (
            <video src={item.url} controls autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          ) : (
            <img src={item.url} alt={item.caption} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          )}
          <button
            onClick={onClose}
            style={{ position: "absolute", top: "10px", right: "10px", background: "rgba(0,0,0,0.55)", border: "none", borderRadius: "50%", width: "32px", height: "32px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
          >
            <X size={16} style={{ color: "#fff" }} />
          </button>
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "14px", background: "linear-gradient(to top, rgba(0,0,0,0.75), transparent)" }}>
            <p style={{ color: "#fff", fontSize: "0.85rem", fontWeight: 700 }}>{item.caption || item.placeSlug}</p>
            {item.address && <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.68rem", marginTop: "2px" }}>{item.address}</p>}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

// §4 — "View All" category browsing page: all category-section placeMedia is
// fetched once (not per-chip), so switching chips is instant — same "preload,
// don't gate behind a tap" principle as §2 on Explore.tsx.
export default function ExploreCategories() {
  const { user, previewingAsGuest } = useAuth();
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(CATEGORIES[0]?.slug ?? null);
  const [allMedia, setAllMedia] = useState<MediaItem[]>([]);
  const [modalItem, setModalItem] = useState<MediaItem | null>(null);

  const uid = user?.uid ?? "anonymous";

  useEffect(() => {
    getDocs(
      query(collection(db, "placeMedia"), where("section", "==", "category"), orderBy("trendingScore", "desc"))
    ).then((snap) => {
      setAllMedia(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MediaItem)));
    }).catch(() => {
      getDocs(
        query(collection(db, "placeMedia"), where("section", "==", "category"), orderBy("createdAt", "desc"))
      ).then((snap) => setAllMedia(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MediaItem))))
        .catch(() => setAllMedia([]));
    });
  }, []);

  // Group the active category's items by placeSlug so each province/place row
  // can look up its own (possibly empty) bucket without a re-query.
  const byPlace = useMemo(() => {
    const map: Record<string, MediaItem[]> = {};
    for (const item of allMedia) {
      if (item.categorySlug !== selectedCategory) continue;
      const key = item.placeSlug ?? "";
      (map[key] ??= []).push(item);
    }
    return map;
  }, [allMedia, selectedCategory]);

  const categoryLabel = CATEGORIES.find((c) => c.slug === selectedCategory)?.label ?? "Category";

  const trimmedSearch = search.trim();
  const trimmedLower = trimmedSearch.toLowerCase();

  // §item4 — typing a category label (e.g. "theme park") auto-selects that
  // chip, same as tapping it directly. Guarded by a minimum length so a
  // single stray letter doesn't false-match a short category label.
  const matchedCategory =
    trimmedSearch.length >= 3
      ? CATEGORIES.find((c) => c.label.toLowerCase().includes(trimmedLower))
      : undefined;

  useEffect(() => {
    if (matchedCategory) {
      setSelectedCategory(matchedCategory.slug);
      setSearch("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // §item4 — typing a province or place name (e.g. "south" or "Livingstone")
  // narrows the search to that specific group instead of only doing a flat
  // substring match across every item.
  const matchedProvince =
    !matchedCategory && trimmedSearch.length >= 3
      ? PROVINCES.find((p) => p.name.toLowerCase().includes(trimmedLower))
      : undefined;
  const matchedPlace =
    !matchedCategory && trimmedSearch.length >= 3
      ? Object.values(PROVINCE_PLACES).flat().find((p) => p.name.toLowerCase().includes(trimmedLower))
      : undefined;

  // Search filters across every fetched category item (not just the active
  // chip), same convention as Explore.tsx's "Search results" section —
  // narrowed to the matched province/place when one is found, and always
  // sorted alphabetically by caption/place name.
  const searchResults = trimmedSearch && !matchedCategory
    ? allMedia
        .filter((m) => {
          if (matchedPlace) return m.placeSlug === matchedPlace.id;
          if (matchedProvince) return m.province?.toLowerCase().includes(matchedProvince.name.toLowerCase());
          return (
            m.caption?.toLowerCase().includes(trimmedLower) ||
            m.province?.toLowerCase().includes(trimmedLower) ||
            m.placeSlug?.toLowerCase().includes(trimmedLower)
          );
        })
        .sort((a, b) => (a.caption || a.placeSlug || "").localeCompare(b.caption || b.placeSlug || ""))
    : null;

  return (
    <div
      className="relative page-container"
      style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden", display: "flex", flexDirection: "column" }}
    >
      <div style={{ position: "absolute", inset: 0, background: "#0a0a0a", zIndex: 0 }} />
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.62)", zIndex: 1 }} />

      <Header />

      {/* Header, search box and category chips stay fixed (flex-shrink: 0); only the
          grouped province/place rows below scroll, and bottom nav stays fixed too. */}
      <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", flex: 1, minHeight: 0, paddingTop: "82px" }}>
        <div style={{ flexShrink: 0, paddingBottom: "12px" }}>
          <ExploreTopSection
            search={search}
            onSearchChange={setSearch}
            selectedCategory={selectedCategory}
            onSelectCategory={(slug) => setSelectedCategory(slug ?? CATEGORIES[0]?.slug ?? null)}
          />
        </div>

        <div
          className="page-scroll scrollbar-hide"
          style={{ flex: 1, minHeight: 0, paddingBottom: "80px" }}
        >
        {searchResults ? (
          <div className="px-4 mb-5">
            <p style={{ color: "#fff", fontSize: "0.95rem", fontWeight: 700, marginBottom: "8px" }}>
              Search results
            </p>
            {searchResults.length === 0 ? (
              <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.75rem" }}>No matches found.</p>
            ) : (
              <div className="flex gap-2.5 overflow-x-auto scrollbar-hide pb-1">
                {searchResults.map((item) => (
                  <CategoryMediaCard
                    key={item.id}
                    item={item}
                    fallbackLabel={item.placeSlug ?? "Place"}
                    fallbackAddress={item.province ?? ""}
                    onTap={() => {
                      logEvent("placeMedia", item.id, "tap", uid);
                      setModalItem(item);
                    }}
                    onBookNow={() => {
                      sessionStorage.setItem("bookings_filter", JSON.stringify({
                        type: "place",
                        name: item.placeSlug ?? item.province,
                        lat: item.lat,
                        lng: item.lng,
                      }));
                      navigate("/bookings");
                    }}
                    previewingAsGuest={previewingAsGuest}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
        <div className="px-4 mb-3">
          <p style={{ color: "#fff", fontSize: "0.95rem", fontWeight: 700 }}>{categoryLabel}</p>
        </div>

        {PROVINCES.map((province) => {
          const places = PROVINCE_PLACES[province.id] ?? [];
          if (places.length === 0) return null;
          return (
            <div key={province.id} className="mb-2">
              {places.map((place) => {
                // §5 — show every uploaded item for this place/category, not
                // just the first 3; the row stays visually ~3 columns wide
                // but scrolls horizontally to reveal the rest.
                const items = byPlace[place.id] ?? [];
                return (
                  <div key={place.id} className="px-4 mb-5">
                    <p style={{ fontSize: "0.82rem", fontWeight: 600, marginBottom: "8px" }}>
                      <span style={{ color: "#fff" }}>{province.name}, </span>
                      <span style={{ color: "#3a7d44" }}>{place.name}</span>
                    </p>
                    <div className="flex gap-2.5 overflow-x-auto scrollbar-hide pb-1">
                      {items.map((item) => (
                        <CategoryMediaCard
                          key={item.id}
                          item={item}
                          fallbackLabel={place.name}
                          fallbackAddress={province.name}
                          onTap={() => {
                            logEvent("placeMedia", item.id, "tap", uid);
                            setModalItem(item);
                          }}
                          onBookNow={() => {
                            sessionStorage.setItem("bookings_filter", JSON.stringify({
                              type: "place",
                              name: item.placeSlug ?? item.province,
                              lat: item.lat,
                              lng: item.lng,
                            }));
                            navigate("/bookings");
                          }}
                          previewingAsGuest={previewingAsGuest}
                        />
                      ))}
                      {/* §5 — no uploads yet: single blank placeholder, no stock images */}
                      {items.length === 0 && (
                        <div
                          className="glass-card flex-shrink-0 flex items-center justify-center"
                          style={{ width: "31%", minWidth: "108px", height: "128px", borderRadius: "12px", background: "rgba(255,255,255,0.03)" }}
                        >
                          <span style={{ color: "rgba(255,255,255,0.2)", fontSize: "0.58rem", textAlign: "center", padding: "0 8px" }}>No upload yet</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
          </>
        )}
        </div>
      </div>

      <BottomNav />

      {modalItem && <MediaPopup item={modalItem} onClose={() => setModalItem(null)} />}
    </div>
  );
}
