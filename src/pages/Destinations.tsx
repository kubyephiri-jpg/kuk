import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Search, Sliders, Heart, MapPin, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import { db } from "@/lib/firebase";
import { formatCount } from "@/lib/utils";

interface PlaceDoc {
  id: string;
  name?: string;
  mainImageUrl?: string;
  province?: string;
  viewCount?: number;
  caption?: string;
}

export default function Destinations() {
  const [search, setSearch] = useState("");
  const [, navigate] = useLocation();

  const [featured, setFeatured] = useState<PlaceDoc | null>(null);
  const [destinations, setDestinations] = useState<PlaceDoc[]>([]);
  const [loading, setLoading] = useState(true);

  // §1.4 — live queries ordered by viewCount desc
  useEffect(() => {
    (async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "places"), orderBy("viewCount", "desc"), limit(7))
        );
        const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as PlaceDoc));
        if (docs.length > 0) {
          setFeatured(docs[0]);
          setDestinations(docs.slice(1));
        }
      } catch {
        // Firestore index may not exist yet — nothing to show
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const displayedDestinations = search.trim()
    ? destinations.filter(
        (d) =>
          d.name?.toLowerCase().includes(search.toLowerCase()) ||
          d.province?.toLowerCase().includes(search.toLowerCase())
      )
    : destinations;

  return (
    <div
      className="relative overflow-hidden"
      style={{ width: "100%", height: "100vh", maxWidth: "430px", margin: "0 auto" }}
    >
      {/* Background — use featured place image, dark fallback if none */}
      {featured?.mainImageUrl ? (
        <div
          style={{
            position: "absolute", inset: 0,
            backgroundImage: `url(${featured.mainImageUrl})`,
            backgroundSize: "cover", backgroundPosition: "center", zIndex: 0,
          }}
        />
      ) : (
        <div style={{ position: "absolute", inset: 0, backgroundImage: "url(/images/destinations-bg.jpg)", backgroundSize: "cover", backgroundPosition: "center", zIndex: 0 }} />
      )}
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.62)", zIndex: 1 }} />

      <Header />

      <div
        style={{
          position: "absolute", inset: 0, zIndex: 2,
          paddingTop: "98px", paddingBottom: "70px", overflowY: "auto",
        }}
        className="scrollbar-hide"
      >
        {/* Hero text */}
        <div className="px-4 mb-4">
          <h1 style={{ color: "#fff", fontSize: "1.4rem", fontWeight: 700 }}>
            Discover <span style={{ color: "#3a7d44" }}>Zambia</span>
          </h1>
          <p style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.75rem", marginTop: "2px" }}>
            Explore. Experience. Remember.
          </p>
        </div>

        {/* Search + Filter */}
        <div className="px-4 mb-5 flex gap-2">
          <div className="glass-card flex items-center gap-2 px-3 flex-1" style={{ height: "44px" }}>
            <Search size={15} style={{ color: "rgba(255,255,255,0.5)", flexShrink: 0 }} />
            <input
              data-testid="input-search-destinations"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search destinations..."
              style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "0.8rem" }}
            />
          </div>
          <button
            data-testid="button-filter"
            className="glass-card flex items-center gap-1.5 px-3"
            style={{ height: "44px", borderRadius: "12px", color: "rgba(255,255,255,0.8)", fontSize: "0.75rem" }}
          >
            <Sliders size={14} /> Filter
          </button>
        </div>

        {/* Featured Destination — most-viewed place */}
        <div className="px-4 mb-5">
          <div className="flex items-center justify-between mb-3">
            <p style={{ color: "#fff", fontSize: "0.9rem", fontWeight: 600 }}>Featured Destinations</p>
            <button className="flex items-center gap-0.5" style={{ color: "#3a7d44", fontSize: "0.73rem", background: "none", border: "none", cursor: "pointer" }}>
              View all <ChevronRight size={12} />
            </button>
          </div>

          {loading ? (
            <div className="glass-card flex items-center justify-center" style={{ height: "180px", borderRadius: "18px" }}>
              <div style={{ width: "28px", height: "28px", borderRadius: "50%", border: "2.5px solid rgba(255,255,255,0.15)", borderTopColor: "#3a7d44" }} className="animate-spin" />
            </div>
          ) : featured ? (
            <motion.div
              data-testid="card-featured"
              whileTap={{ scale: 0.98 }}
              className="glass-card overflow-hidden"
              style={{ borderRadius: "18px", cursor: "pointer" }}
            >
              <div style={{ position: "relative", height: "180px" }}>
                {featured.mainImageUrl ? (
                  <img src={featured.mainImageUrl} alt={featured.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <div style={{ width: "100%", height: "100%", background: "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ color: "rgba(255,255,255,0.2)", fontSize: "0.75rem" }}>No photo yet</span>
                  </div>
                )}
                <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 50%)" }} />
                <div className="absolute top-3 left-3" style={{ background: "rgba(58,125,68,0.9)", borderRadius: "8px", padding: "3px 9px", fontSize: "0.62rem", color: "#fff", fontWeight: 600 }}>
                  Most Popular
                </div>
                <button className="absolute top-3 right-3">
                  <Heart size={16} style={{ color: "rgba(255,255,255,0.85)" }} />
                </button>
                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <h3 style={{ color: "#fff", fontSize: "1.05rem", fontWeight: 700 }}>{featured.name ?? "—"}</h3>
                  {featured.province && (
                    <div className="flex items-center gap-1 mt-0.5">
                      <MapPin size={10} style={{ color: "rgba(255,255,255,0.6)" }} />
                      <span style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.65rem" }}>{featured.province}</span>
                    </div>
                  )}
                  {featured.caption && (
                    <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.65rem", marginTop: "4px" }}>{featured.caption}</p>
                  )}
                  <div className="flex items-center justify-between mt-3">
                    <button style={{ background: "rgba(58,125,68,0.9)", border: "none", borderRadius: "10px", padding: "7px 14px", color: "#fff", fontSize: "0.72rem", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "5px" }}>
                      Explore Now <ChevronRight size={12} />
                    </button>
                    {(featured.viewCount ?? 0) > 0 && (
                      <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.62rem" }}>
                        {formatCount(featured.viewCount!)} visitors
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-center gap-1.5 py-2.5">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} style={{ width: i === 0 ? "16px" : "5px", height: "5px", borderRadius: "3px", background: i === 0 ? "#3a7d44" : "rgba(255,255,255,0.3)", transition: "all 0.3s" }} />
                ))}
              </div>
            </motion.div>
          ) : (
            <div className="glass-card flex items-center justify-center" style={{ height: "100px", borderRadius: "18px" }}>
              <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "0.75rem" }}>No destinations yet</p>
            </div>
          )}
        </div>

        {/* Grid of destinations — ordered by viewCount */}
        {displayedDestinations.length > 0 && (
          <div className="px-4 mb-4">
            <div className="grid grid-cols-3 gap-2.5">
              {displayedDestinations.map((dest, i) => (
                <motion.div
                  key={dest.id}
                  data-testid={`card-destination-${i}`}
                  whileTap={{ scale: 0.96 }}
                  className="glass-card overflow-hidden"
                  style={{ borderRadius: "12px", cursor: "pointer" }}
                >
                  <div style={{ position: "relative", height: "90px" }}>
                    {dest.mainImageUrl ? (
                      <img src={dest.mainImageUrl} alt={dest.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <div style={{ width: "100%", height: "100%", background: "rgba(255,255,255,0.05)" }} />
                    )}
                    <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 50%)" }} />
                    <button className="absolute top-1.5 right-1.5">
                      <Heart size={11} style={{ color: "rgba(255,255,255,0.8)" }} />
                    </button>
                    <div className="absolute bottom-0 left-0 right-0 p-2">
                      <p style={{ color: "#fff", fontSize: "0.62rem", fontWeight: 600, lineHeight: 1.2 }}>{dest.name}</p>
                      {dest.province && (
                        <div className="flex items-center gap-0.5 mt-0.5">
                          <MapPin size={8} style={{ color: "rgba(255,255,255,0.5)" }} />
                          <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.55rem" }}>{dest.province}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Find a stay banner — §11: navigate to bookings with no filter */}
        <div className="px-4 mb-4">
          <motion.div
            className="glass-card flex items-center justify-between"
            style={{ padding: "14px 16px", borderRadius: "14px" }}
          >
            <div className="flex items-center gap-3">
              <div style={{ width: "40px", height: "40px", borderRadius: "10px", background: "rgba(58,125,68,0.15)", border: "1px solid rgba(58,125,68,0.4)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <span style={{ fontSize: "1.1rem" }}>🏨</span>
              </div>
              <div>
                <p style={{ color: "#fff", fontSize: "0.78rem", fontWeight: 600 }}>Find the perfect stay</p>
                <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.65rem" }}>Hotels, Lodges, Camps & More</p>
              </div>
            </div>
            <button
              onClick={() => navigate("/bookings")}
              style={{ background: "#3a7d44", border: "none", borderRadius: "10px", padding: "8px 12px", color: "#fff", fontSize: "0.7rem", fontWeight: 600, cursor: "pointer", flexShrink: 0, display: "flex", alignItems: "center", gap: "4px" }}
            >
              View Stays <ChevronRight size={11} />
            </button>
          </motion.div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
