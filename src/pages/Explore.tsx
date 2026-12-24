import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Search, Sliders, Heart, MapPin, ChevronRight } from "lucide-react";
import { collection, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import ExploreTopSection from "@/components/ExploreTopSection";
import { db } from "@/lib/firebase";
import { CATEGORIES } from "@/data/categories";
import { logEvent } from "@/lib/analytics";
import { useAuth } from "@/context/AuthContext";

export interface MediaItem {
  id: string;
  url: string;
  type: "photo" | "video";
  caption: string;
  placeSlug: string;
  province: string;
  categorySlug?: string;
  trendingScore?: number;
  createdAt?: { seconds: number };
  address?: string;
  lat?: number;
  lng?: number;
}

// §3 — Book Now on a media card: same sessionStorage contract Home.tsx uses,
// scoped to the place (or province if that's all the item carries).
function handleMediaBookNow(item: MediaItem, navigate: (path: string) => void) {
  if (item.lat == null || item.lng == null) return; // no coords — button is disabled instead of calling this
  sessionStorage.setItem("bookings_filter", JSON.stringify({
    type: "place",
    name: item.placeSlug ?? item.province,
    lat: item.lat,
    lng: item.lng,
  }));
  navigate("/bookings");
}

export function MediaCard({
  item,
  badge,
  onTap,
}: {
  item: MediaItem;
  badge?: string;
  onTap?: () => void;
}) {
  const [, navigate] = useLocation();
  const { previewingAsGuest } = useAuth();
  // §item5 — Book Now is hidden/disabled entirely while previewing as guest.
  const canBook = !previewingAsGuest && item.lat != null && item.lng != null;
  return (
    <div
      className="glass-card flex-shrink-0 overflow-hidden"
      style={{ width: "160px", borderRadius: "14px", cursor: "pointer" }}
      onClick={onTap}
    >
      <div style={{ position: "relative", height: "100px" }}>
        {item.type === "video" ? (
          <video src={item.url} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <img src={item.url} alt={item.caption} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 60%)" }} />
        {badge && (
          <div className="absolute top-2 left-2 flex items-center gap-1" style={{ background: "rgba(58,125,68,0.85)", borderRadius: "6px", padding: "2px 6px" }}>
            <div style={{ width: "5px", height: "5px", borderRadius: "50%", background: "#7fff7f" }} />
            <span style={{ color: "#fff", fontSize: "0.6rem", fontWeight: 600 }}>{badge}</span>
          </div>
        )}
        <button className="absolute top-2 right-2" style={{ background: "none", border: "none", cursor: "pointer" }} onClick={(e) => e.stopPropagation()}>
          <Heart size={14} style={{ color: "rgba(255,255,255,0.8)" }} />
        </button>
        {/* §6 — Book Now as a small pill on the image itself, not a full-width row below */}
        <button
          disabled={!canBook}
          onClick={(e) => { e.stopPropagation(); handleMediaBookNow(item, navigate); }}
          style={{
            position: "absolute", bottom: "6px", right: "6px",
            padding: "3px 8px",
            background: canBook ? "rgba(0,0,0,0.5)" : "rgba(0,0,0,0.3)",
            backdropFilter: "blur(6px)",
            border: `1px solid ${canBook ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.1)"}`,
            borderRadius: "20px", color: canBook ? "#fff" : "rgba(255,255,255,0.35)",
            fontSize: "0.56rem", fontWeight: 700, cursor: canBook ? "pointer" : "not-allowed",
          }}
        >
          Book Now
        </button>
      </div>
      <div style={{ padding: "8px 10px 10px" }}>
        <p style={{ color: "#fff", fontSize: "0.72rem", fontWeight: 600, lineHeight: 1.3 }}>{item.caption || item.placeSlug}</p>
        <div className="flex items-center gap-1 mt-1">
          <MapPin size={9} style={{ color: "rgba(255,255,255,0.5)" }} />
          <span style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.6rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.address || item.province}</span>
        </div>
      </div>
    </div>
  );
}

export function FeaturedCard({ item, onTap }: { item: MediaItem; onTap?: () => void }) {
  const [, navigate] = useLocation();
  const { previewingAsGuest } = useAuth();
  const canBook = !previewingAsGuest && item.lat != null && item.lng != null;
  return (
    <div
      className="glass-card overflow-hidden"
      style={{ borderRadius: "14px", cursor: "pointer" }}
      onClick={onTap}
    >
      <div style={{ position: "relative", height: "80px" }}>
        {item.type === "video" ? (
          <video src={item.url} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <img src={item.url} alt={item.caption} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.65) 0%, transparent 60%)" }} />
        <button className="absolute top-2 right-2" style={{ background: "none", border: "none", cursor: "pointer" }} onClick={(e) => e.stopPropagation()}>
          <Heart size={13} style={{ color: "rgba(255,255,255,0.8)" }} />
        </button>
        {/* §6 — Book Now as a small pill on the image itself, not a full-width row below */}
        <button
          disabled={!canBook}
          onClick={(e) => { e.stopPropagation(); handleMediaBookNow(item, navigate); }}
          style={{
            position: "absolute", bottom: "5px", right: "5px",
            padding: "3px 7px",
            background: canBook ? "rgba(0,0,0,0.5)" : "rgba(0,0,0,0.3)",
            backdropFilter: "blur(6px)",
            border: `1px solid ${canBook ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.1)"}`,
            borderRadius: "20px", color: canBook ? "#fff" : "rgba(255,255,255,0.35)",
            fontSize: "0.56rem", fontWeight: 700, cursor: canBook ? "pointer" : "not-allowed",
          }}
        >
          Book Now
        </button>
      </div>
      <div style={{ padding: "8px" }}>
        <p style={{ color: "#fff", fontSize: "0.67rem", fontWeight: 600, lineHeight: 1.3 }}>{item.caption || item.placeSlug}</p>
        <div className="flex items-center gap-1 mt-1">
          <MapPin size={8} style={{ color: "rgba(255,255,255,0.5)" }} />
          <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.58rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.address || item.province}</span>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="glass-card" style={{ padding: "18px 20px", borderRadius: "14px", textAlign: "center", width: "100%" }}>
      <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "0.75rem" }}>{label}</p>
    </div>
  );
}

export default function Explore() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  // §2 — preload like Trending Now: default to the first category instead of
  // requiring a tap. Tapping the same chip still clears back to null.
  const [selectedCategory, setSelectedCategory] = useState<string | null>(CATEGORIES[0]?.slug ?? null);

  const [trending, setTrending] = useState<MediaItem[]>([]);
  const [featured, setFeatured] = useState<MediaItem[]>([]);
  const [categoryResults, setCategoryResults] = useState<MediaItem[]>([]);
  const [loadingCategory, setLoadingCategory] = useState(false);

  // §1.4 — order by trendingScore desc
  useEffect(() => {
    // §item2 — scope Trending Now to section=="featured" so category uploads
    // (section=="category") don't leak into it.
    getDocs(
      query(collection(db, "placeMedia"), where("section", "==", "featured"), orderBy("trendingScore", "desc"), limit(12))
    ).then((snap) => {
      setTrending(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MediaItem)));
    }).catch(() => {
      // fallback: newest first if trendingScore index doesn't exist yet
      getDocs(query(collection(db, "placeMedia"), where("section", "==", "featured"), orderBy("createdAt", "desc"), limit(12)))
        .then((snap) => setTrending(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MediaItem))))
        .catch(() => {});
    });
  }, []);

  // §1.4 — Featured Experiences ordered by trendingScore
  useEffect(() => {
    getDocs(
      query(
        collection(db, "placeMedia"),
        where("section", "==", "category"),
        orderBy("trendingScore", "desc"),
        limit(8),
      )
    ).then((snap) => {
      setFeatured(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MediaItem)));
    }).catch(() => {
      getDocs(
        query(collection(db, "placeMedia"), where("section", "==", "category"), orderBy("createdAt", "desc"), limit(8))
      ).then((snap) => setFeatured(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MediaItem))))
        .catch(() => {});
    });
  }, []);

  useEffect(() => {
    if (!selectedCategory) { setCategoryResults([]); return; }
    setLoadingCategory(true);
    getDocs(
      query(
        collection(db, "placeMedia"),
        where("section", "==", "category"),
        where("categorySlug", "==", selectedCategory),
        orderBy("trendingScore", "desc"),
        limit(20),
      )
    ).then((snap) => {
      setCategoryResults(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MediaItem)));
    }).catch(() => {
      getDocs(
        query(
          collection(db, "placeMedia"),
          where("section", "==", "category"),
          where("categorySlug", "==", selectedCategory),
          orderBy("createdAt", "desc"),
          limit(20),
        )
      ).then((snap) => setCategoryResults(snap.docs.map((d) => ({ id: d.id, ...d.data() } as MediaItem))))
        .catch(() => setCategoryResults([]));
    }).finally(() => setLoadingCategory(false));
  }, [selectedCategory]);

  const filtered = search.trim()
    ? trending.filter(
        (m) =>
          m.caption?.toLowerCase().includes(search.toLowerCase()) ||
          m.province?.toLowerCase().includes(search.toLowerCase()) ||
          m.placeSlug?.toLowerCase().includes(search.toLowerCase())
      )
    : null;

  const uid = user?.uid ?? "anonymous";

  return (
    <div
      className="relative page-container"
      style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}
    >
      <div style={{ position: "absolute", inset: 0, backgroundImage: "url(/images/explore-bg.jpg)", backgroundSize: "cover", backgroundPosition: "center", zIndex: 0 }} />
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.62)", zIndex: 1 }} />

      <Header />

      <div
        className="page-scroll scrollbar-hide"
        style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}
      >
        <div className="mb-5">
          <ExploreTopSection
            search={search}
            onSearchChange={setSearch}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />
        </div>

        {/* Search results */}
        {filtered !== null && (
          <div className="px-4 mb-5">
            <p style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 600, marginBottom: "10px" }}>
              Search results ({filtered.length})
            </p>
            {filtered.length === 0 ? (
              <EmptyState label="No results match your search." />
            ) : (
              <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
                {filtered.map((item) => (
                  <MediaCard
                    key={item.id}
                    item={item}
                    onTap={() => logEvent("placeMedia", item.id, "tap", uid)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Category results — §2: preloaded for the default category, no tap required */}
        {selectedCategory && (
          <div className="px-4 mb-5">
            <div className="flex items-center justify-between mb-2.5">
              <p style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 600 }}>
                {CATEGORIES.find((c) => c.slug === selectedCategory)?.label ?? "Category"}
              </p>
              <button
                onClick={() => navigate("/explore/categories")}
                className="flex items-center gap-0.5"
                style={{ color: "#3a7d44", fontSize: "0.73rem", background: "none", border: "none", cursor: "pointer" }}
              >
                View all <ChevronRight size={12} />
              </button>
            </div>
            {loadingCategory ? (
              <div className="flex items-center justify-center py-4">
                <div style={{ width: "24px", height: "24px", borderRadius: "50%", border: "2px solid rgba(255,255,255,0.15)", borderTopColor: "#3a7d44" }} className="animate-spin" />
              </div>
            ) : categoryResults.length === 0 ? (
              <EmptyState label="Nothing uploaded for this category yet." />
            ) : (
              <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
                {categoryResults.map((item) => (
                  <MediaCard
                    key={item.id}
                    item={item}
                    onTap={() => logEvent("placeMedia", item.id, "tap", uid)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Trending Now — ordered by trendingScore */}
        <div className="px-4 mb-5">
          <div className="flex items-center justify-between mb-2.5">
            <p style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 600 }}>Trending Now</p>
            <button className="flex items-center gap-0.5" style={{ color: "#3a7d44", fontSize: "0.73rem", background: "none", border: "none", cursor: "pointer" }}>
              View all <ChevronRight size={12} />
            </button>
          </div>
          {trending.length === 0 ? (
            <EmptyState label="No uploads yet — check back soon." />
          ) : (
            <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
              {trending.map((item) => (
                <MediaCard
                  key={item.id}
                  item={item}
                  badge="Trending"
                  onTap={() => logEvent("placeMedia", item.id, "tap", uid)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Nearby Experiences */}
        <div className="px-4 mb-5">
          <div className="flex items-center justify-between mb-2.5">
            <p style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 600 }}>Nearby Experiences</p>
            <button className="flex items-center gap-0.5" style={{ color: "#3a7d44", fontSize: "0.73rem", background: "none", border: "none", cursor: "pointer" }}>
              View all <ChevronRight size={12} />
            </button>
          </div>
          <div className="flex gap-3">
            <div className="glass-card flex-1" style={{ padding: "12px", borderRadius: "14px" }}>
              <div className="flex items-center gap-2 mb-2">
                <MapPin size={14} style={{ color: "#3a7d44" }} />
                <span style={{ color: "#fff", fontSize: "0.72rem", fontWeight: 600 }}>Experiences near you</span>
              </div>
              <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.62rem" }}>Enable location to find nearby places</p>
              <button
                className="mt-2 flex items-center gap-1.5"
                style={{ background: "rgba(58,125,68,0.2)", border: "1px solid rgba(58,125,68,0.5)", borderRadius: "8px", padding: "5px 10px", color: "#3a7d44", fontSize: "0.64rem", fontWeight: 600, cursor: "pointer" }}
              >
                Enable Location
              </button>
            </div>
          </div>
        </div>

        {/* Featured Experiences — ordered by trendingScore */}
        <div className="px-4 mb-6">
          <div className="flex items-center justify-between mb-2.5">
            <p style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 600 }}>Featured Experiences</p>
            <button className="flex items-center gap-0.5" style={{ color: "#3a7d44", fontSize: "0.73rem", background: "none", border: "none", cursor: "pointer" }}>
              View all <ChevronRight size={12} />
            </button>
          </div>
          {featured.length === 0 ? (
            <EmptyState label="No featured uploads yet — contributors are working on it!" />
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {featured.map((item) => (
                <FeaturedCard
                  key={item.id}
                  item={item}
                  onTap={() => logEvent("placeMedia", item.id, "view", uid)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
