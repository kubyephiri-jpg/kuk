import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, Calendar, ChevronRight, Info, MapPin,
  Search, Shield, Sliders, Star, Wifi, X, Clock, Navigation,
} from "lucide-react";
import { collection, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { AnimatePresence, motion } from "framer-motion";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import AddressAutocomplete, { AddressSuggestion } from "@/components/AddressAutocomplete";
import BookingFormModal from "@/components/BookingFormModal";
import ViewOnMapModal from "@/components/ViewOnMapModal";
import NearbyStaysMapModal from "@/components/NearbyStaysMapModal";
import { db } from "@/lib/firebase";
import { logEvent } from "@/lib/analytics";
import { formatCount, haversineKm, roomsLeftLabel } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Business {
  uid: string;
  businessName?: string;
  businessType?: string;
  address?: string;
  addressLat?: number;
  addressLng?: number;
  province?: string;
  pricePerNight?: number;
  rating?: number;
  ratingCount?: number;
  amenities?: Record<string, boolean>;
  profileImageUrl?: string;
  city?: string;
  status?: string;
  trendingScore?: number;
  viewCount?: number;
  totalBookings?: number;
  featured?: boolean;
}

interface Room {
  id: string;
  businessId?: string;
  name?: string;
  price?: number;
  capacity?: number;
  description?: string;
  imageUrl?: string;
  photoUrls?: string[];
  videoUrls?: string[];
  media?: Array<{ type: "image" | "video"; url: string }>;
  amenities?: Record<string, boolean> | string[];
  available?: boolean;
}

interface LocationFilter {
  type: "province" | "place" | "address";
  name: string;
  lat?: number;
  lng?: number;
  provinceId?: string;
  placeId?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const CATEGORY_CHIPS = ["All", "Hotels", "Lodges", "Guest Houses", "BnBs", "Camps"];
// §fix — max radius (km) for "nearby" results; tune as real data spreads across provinces.
const MAX_DISTANCE_KM = 100;
const CATEGORY_MAP: Record<string, string[]> = {
  Hotels: ["hotel", "Hotel"],
  Lodges: ["lodge", "Lodge", "safari lodge", "Safari Lodge"],
  "Guest Houses": ["guest house", "Guest House", "guesthouse", "Guesthouse"],
  BnBs: ["bnb", "BnB", "b&b", "B&B", "bed and breakfast"],
  Camps: ["camp", "Camp", "camping", "Camping"],
};

function matchesCategory(b: Business, chip: string): boolean {
  if (chip === "All") return true;
  const bt = (b.businessType ?? "").toLowerCase();
  return (CATEGORY_MAP[chip] ?? []).some((m) => bt.includes(m.toLowerCase()));
}

function getAmenitiesList(a?: Record<string, boolean> | string[]): string[] {
  if (!a) return [];
  if (Array.isArray(a)) return a;
  return Object.entries(a).filter(([, v]) => v).map(([k]) => k);
}

function applyLocationFilter(docs: Business[], filter: LocationFilter | null): Business[] {
  if (!filter) return docs;
  if (filter.type === "province" && filter.provinceId) {
    return docs.filter((business) => business.province === filter.provinceId);
  }
  if (filter.type === "place" && filter.placeId) {
    return docs.filter((business) => business.city === filter.placeId);
  }
  return docs;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function RoomMediaModal({
  room,
  onClose,
  onIndexChange,
}: {
  room: Room;
  onClose: () => void;
  onIndexChange?: (url: string) => void;
}) {
  const media = room.media?.length ? room.media : [
    ...(room.photoUrls ?? []).map((url) => ({ type: "image" as const, url })),
    ...(room.videoUrls ?? []).map((url) => ({ type: "video" as const, url })),
  ];
  const [idx, setIdx] = useState(0);
  const touchX = useRef(0);

  useEffect(() => {
    if (media[idx]) onIndexChange?.(media[idx].url);
  }, [idx, media, onIndexChange]);

  const prev = () => setIdx((i) => (i - 1 + media.length) % media.length);
  const nxt = () => setIdx((i) => (i + 1) % media.length);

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
          style={{
            width: "90%", maxHeight: "70vh",
            borderRadius: "18px", overflow: "hidden",
            position: "relative", background: "#000",
          }}
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - touchX.current;
            if (Math.abs(dx) > 40) dx < 0 ? nxt() : prev();
          }}
        >
          {media.length > 0 ? (
            media[idx].type === "video"
              ? <video src={media[idx].url} controls autoPlay muted style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
              : <img src={media[idx].url} alt={room.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          ) : (
            <div style={{ height: "200px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ color: "rgba(255,255,255,0.3)", fontSize: "0.8rem" }}>No photos</span>
            </div>
          )}
          <button
            onClick={onClose}
            style={{ position: "absolute", top: "10px", right: "10px", background: "rgba(0,0,0,0.55)", border: "none", borderRadius: "50%", width: "32px", height: "32px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
          >
            <X size={16} style={{ color: "#fff" }} />
          </button>
          {media.length > 1 && (
            <>
              <button onClick={prev} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", background: "rgba(0,0,0,0.45)", border: "none", borderRadius: "50%", width: "30px", height: "30px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <ChevronRight size={16} style={{ color: "#fff", transform: "rotate(180deg)" }} />
              </button>
              <button onClick={nxt} style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "rgba(0,0,0,0.45)", border: "none", borderRadius: "50%", width: "30px", height: "30px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <ChevronRight size={16} style={{ color: "#fff" }} />
              </button>
              <div style={{ position: "absolute", bottom: "10px", left: 0, right: 0, display: "flex", justifyContent: "center", gap: "5px" }}>
                {media.map((_, i) => (
                  <div key={i} style={{ width: i === idx ? "16px" : "5px", height: "5px", borderRadius: "3px", background: i === idx ? "#3a7d44" : "rgba(255,255,255,0.4)", transition: "all 0.2s" }} />
                ))}
              </div>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function RoomInfoModal({ room, onClose }: { room: Room; onClose: () => void }) {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center"
        style={{ maxWidth: "430px", margin: "0 auto", background: "rgba(0,0,0,0.75)" }}
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          style={{
            width: "90%", maxHeight: "60vh",
            borderRadius: "18px", overflow: "hidden",
            display: "flex", flexDirection: "column",
            background: "rgba(22,22,22,0.85)", backdropFilter: "blur(14px)",
            border: "1px solid rgba(255,255,255,0.12)", padding: "20px",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-3" style={{ flexShrink: 0 }}>
            <h3 style={{ color: "#fff", fontSize: "1rem", fontWeight: 700 }}>{room.name}</h3>
            <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer" }}><X size={18} style={{ color: "rgba(255,255,255,0.5)" }} /></button>
          </div>
          <div className="scrollbar-hide" style={{ overflowY: "auto", flex: 1 }}>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.8rem", lineHeight: 1.6 }}>
              {room.description ?? "No description available."}
            </p>
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem", marginTop: "10px" }}>
              {roomsLeftLabel(room.capacity)}
            </p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

export default function Bookings() {
  const { user, previewingAsGuest } = useAuth();
  const uid = user?.uid ?? "anonymous";

  // Business list state
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  const [sortMode] = useState<"trendingScore" | "viewCount" | "totalBookings">("trendingScore");

  // Location filter (from Home.tsx "Book Now" or address search)
  const [locationFilter, setLocationFilter] = useState<LocationFilter | null>(null);
  const [heading, setHeading] = useState("Top Stays in Zambia");

  // Search
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showNameSuggestions, setShowNameSuggestions] = useState(false);
  const [addressInputValue, setAddressInputValue] = useState("");

  // Room sub-view
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomBgUrl, setRoomBgUrl] = useState("");

  // Room modals
  const [mediaRoom, setMediaRoom] = useState<Room | null>(null);
  const [infoRoom, setInfoRoom] = useState<Room | null>(null);

  // Booking form modal
  const [bookingRoom, setBookingRoom] = useState<Room | null>(null);
  const [bookingBusiness, setBookingBusiness] = useState<Business | null>(null);

  // §4 — "View on Map" popup target business
  const [mapBusiness, setMapBusiness] = useState<Business | null>(null);
  const [showNearbyMap, setShowNearbyMap] = useState(false);

  // §3 — debounce business-name search (250ms) for the suggestion dropdown
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  // ── On mount: check sessionStorage for Book Now navigation context (§11) ──
  useEffect(() => {
    const raw = sessionStorage.getItem("bookings_filter");
    if (raw) {
      try {
        const f = JSON.parse(raw) as LocationFilter;
        setLocationFilter(f);
        sessionStorage.removeItem("bookings_filter");
      } catch {/**/}
    }
  }, []);

  // Update heading based on location filter + results
  useEffect(() => {
    if (!locationFilter) { setHeading("Top Stays in Zambia"); return; }
    if (locationFilter.type === "province") setHeading(`Top Stays in ${locationFilter.name}`);
    else if (locationFilter.type === "place") setHeading(`Top Stays in ${locationFilter.name}`);
    else setHeading(`Stays in ${locationFilter.name}`);
  }, [locationFilter]);

  // ── Load businesses from Firestore ──
  useEffect(() => {
    setLoading(true);
    (async () => {
      try {
        const q = query(
          collection(db, "users"),
          where("role", "==", "business"),
          orderBy(sortMode, "desc"),
          limit(50),
        );
        const snap = await getDocs(q);
        let docs = snap.docs.map((d) => ({ uid: d.id, ...d.data() } as Business));

        setBusinesses(applyLocationFilter(docs, locationFilter));
      } catch {
        // Fallback without order if index missing (composite index not yet created)
        try {
          const snap = await getDocs(
            query(collection(db, "users"), where("role", "==", "business"), limit(50))
          );
          const docs = snap.docs.map((d) => ({ uid: d.id, ...d.data() } as Business));
          setBusinesses(applyLocationFilter(docs, locationFilter));
        } catch {/**/}
      } finally {
        setLoading(false);
      }
    })();
  }, [sortMode, locationFilter]);

  // ── Load rooms when a business is selected ──
  useEffect(() => {
    if (!selectedBusiness) { setRooms([]); setRoomBgUrl(""); return; }
    let cancelled = false;
    setLoadingRooms(true);
    getDocs(
      query(collection(db, "rooms"), where("businessId", "==", selectedBusiness.uid))
    ).then((snap) => {
      if (cancelled) return; // stale response — a newer business was selected meanwhile
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Room));
      setRooms(list);
      // §6 — default room-list background = first room's image
      setRoomBgUrl(list[0]?.imageUrl ?? "");
    }).catch(() => { if (!cancelled) setRooms([]); })
      .finally(() => { if (!cancelled) setLoadingRooms(false); });
    return () => { cancelled = true; };
  }, [selectedBusiness]);

  // Businesses whose name matches the debounced search query (used for both
  // the suggestion dropdown and the category-chip glow logic below).
  const nameMatches = (() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return [];
    return businesses.filter((b) => b.businessName?.toLowerCase().includes(q));
  })();

  // §3 — top match = highest trendingScore among name matches; its category
  // gets a full highlight. Other categories with any match get a pulsing glow.
  const topMatch = nameMatches.length
    ? [...nameMatches].sort((a, b) => (b.trendingScore ?? 0) - (a.trendingScore ?? 0))[0]
    : null;
  const topMatchCategory = topMatch
    ? CATEGORY_CHIPS.find((c) => c !== "All" && matchesCategory(topMatch, c))
    : undefined;
  const glowCategories = new Set(
    nameMatches
      .map((b) => CATEGORY_CHIPS.find((c) => c !== "All" && matchesCategory(b, c)))
      .filter((c): c is string => !!c && c !== topMatchCategory)
  );

  // §9 — a business-name match must actively switch the highlighted chip to
  // that business's real category (not just filter while leaving the old
  // chip highlighted), so the filtered list below actually shows the match.
  useEffect(() => {
    if (!debouncedSearch.trim()) return;
    if (topMatchCategory && topMatchCategory !== activeCategory) {
      setActiveCategory(topMatchCategory);
    }
  }, [debouncedSearch, topMatchCategory]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Filtering pipeline ──
  const filtered = (() => {
    let list = [...businesses];

    // Category filter
    if (activeCategory !== "All") {
      list = list.filter((b) => matchesCategory(b, activeCategory));
    }

    // Name search
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((b) => b.businessName?.toLowerCase().includes(q));
    }

    // Distance filter + sort if location filter has lat/lng.
    // §fix — a nearest-first sort alone never excluded anything, so a
    // business in a completely different province (e.g. Livingstone) could
    // still show up (just further down) for a Lusaka search. Cut off
    // anything beyond a metro/province-scale radius.
    if (locationFilter?.lat != null && locationFilter.lng != null) {
      const { lat, lng } = locationFilter;
      list = list
        .filter((b) => b.addressLat != null && b.addressLng != null)
        .map((b) => ({ ...b, _dist: haversineKm(lat, lng, b.addressLat!, b.addressLng!) }))
        .filter((b: any) => b._dist <= MAX_DISTANCE_KM)
        .sort((a: any, b: any) => a._dist - b._dist) as Business[];
    }

    return list;
  })();

  // §10.7 — featured = highest trendingScore in current result set (auto)
  const topTrendingUid = filtered.reduce<string | null>(
    (best, b) => {
      if (!best) return b.uid;
      const prev = filtered.find((x) => x.uid === best);
      return (b.trendingScore ?? 0) > (prev?.trendingScore ?? 0) ? b.uid : best;
    },
    null
  );

  // §7 — result count appends the active location context, recalculated from
  // the already-filtered list (no separate query).
  const countLabel = locationFilter
    ? `${filtered.length} ${filtered.length === 1 ? "stay" : "stays"} found near ${locationFilter.name}`
    : `${filtered.length} ${filtered.length === 1 ? "stay" : "stays"} found`;

  const handleSelectBusiness = (b: Business) => {
    logEvent("business", b.uid, "view", uid);
    setSelectedBusiness(b);
    setHeading(`Stays at ${b.businessName ?? "Business"}`);
  };

  const handleBack = () => {
    setSelectedBusiness(null);
    setRooms([]);
    // Restore heading
    if (!locationFilter) setHeading("Top Stays in Zambia");
    else if (locationFilter.type === "province") setHeading(`Top Stays in ${locationFilter.name}`);
    else if (locationFilter.type === "place") setHeading(`Top Stays in ${locationFilter.name}`);
    else setHeading(`Stays in ${locationFilter.name}`);
  };

  const handleAddressSelect = (s: AddressSuggestion) => {
    setLocationFilter({
      type: "address",
      // §3 — prefer the specific place name (e.g. "National Heroes Stadium")
      // over the broader province, so results aren't mislabeled with just
      // the province name.
      name: s.formatted?.split(",")[0]?.trim() || s.province || "this area",
      lat: s.lat,
      lng: s.lon,
    });
    // §8 — keep the picked address visible in the input instead of clearing it
    setAddressInputValue(s.formatted);
  };

  // §8 — "X" clears the business-name search box and, if the active location
  // filter came from a name search, clears that context too.
  const handleClearNameSearch = () => {
    setSearch("");
    setShowNameSuggestions(false);
  };

  // §8 — "X" clears the address box and its resulting location filter.
  const handleClearAddressSearch = () => {
    setAddressInputValue("");
    setLocationFilter((prev) => (prev?.type === "address" ? null : prev));
  };

  // §3 — tapping a glowing/highlighted category chip re-filters without
  // clearing the search text or the active location context.
  const handleChipCategoryFromSearch = (chip: string) => setActiveCategory(chip);

  // Picking a suggestion jumps straight into that business's room view.
  const handlePickNameSuggestion = (b: Business) => {
    setShowNameSuggestions(false);
    handleSelectBusiness(b);
  };

  // §4.1 — "View on Map" only appears once the guest has actually searched
  // for something (address filter active, or a business-name match found).
  const showViewOnMap = !!locationFilter || nameMatches.length > 0;
  // §4.2 — address search origin is the searched address itself; otherwise
  // (business-name search, or no location filter at all) fall back to the
  // guest's live device location inside the popup.
  const mapOriginOverride =
    locationFilter?.type === "address" && locationFilter.lat != null && locationFilter.lng != null
      ? { lat: locationFilter.lat, lng: locationFilter.lng, name: locationFilter.name }
      : undefined;

  return (
    <div
      className="relative page-container"
      style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}
    >
      {/* Background — §6: blurred first/current room image while viewing a business's rooms */}
      <div style={{ position: "absolute", inset: 0, background: "#0d0d0d", backgroundImage: "url(/images/bookings-bg.jpg)", backgroundSize: "cover", backgroundPosition: "center", zIndex: 0 }} />
      {selectedBusiness && roomBgUrl && (
        <motion.div
          key={roomBgUrl}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          style={{
            position: "absolute", inset: 0,
            backgroundImage: `url(${roomBgUrl})`,
            backgroundSize: "cover", backgroundPosition: "center",
            filter: "blur(28px)", transform: "scale(1.15)",
            zIndex: 0,
          }}
        />
      )}
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 1 }} />

      <Header />

      <div
        className="page-scroll scrollbar-hide"
        style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}
      >
        {/* Title + back arrow when in room view */}
        <div className="px-4 mb-3 flex items-center gap-2">
          {selectedBusiness && (
            <button
              onClick={handleBack}
              style={{ background: "rgba(58,125,68,0.15)", border: "1px solid rgba(58,125,68,0.5)", borderRadius: "50%", width: "30px", height: "30px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
            >
              <ArrowLeft size={14} style={{ color: "#3a7d44" }} />
            </button>
          )}
          <div>
            <AnimatePresence mode="wait">
              <motion.h1
                key={heading}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                style={{ color: "#fff", fontSize: "1.35rem", fontWeight: 700 }}
              >
                {heading}
              </motion.h1>
            </AnimatePresence>
            <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.72rem" }}>
              Stay. Relax. Experience <span style={{ color: "#3a7d44" }}>Zambia.</span>
            </p>
          </div>
        </div>

        {/* Search row — only in business list view */}
        {!selectedBusiness && (
          <div className="px-4 mb-3 flex flex-col gap-2">
            {/* Business name search — with debounced prefix-match suggestion dropdown */}
            <div style={{ position: "relative" }}>
              <div className="glass-card flex items-center gap-2 px-3" style={{ height: "46px" }}>
                <Search size={15} style={{ color: "rgba(255,255,255,0.5)", flexShrink: 0 }} />
                <input
                  data-testid="input-search-bookings"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setShowNameSuggestions(true); }}
                  onFocus={() => nameMatches.length > 0 && setShowNameSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowNameSuggestions(false), 150)}
                  placeholder="Search by business name..."
                  style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "0.78rem" }}
                />
                {/* §8 — inline "X" replaces the old external chip-style clear button */}
                {search && (
                  <button
                    onMouseDown={(e) => { e.preventDefault(); handleClearNameSearch(); }}
                    style={{ background: "rgba(255,255,255,0.1)", border: "none", borderRadius: "50%", width: "20px", height: "20px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
                  >
                    <X size={11} style={{ color: "rgba(255,255,255,0.7)" }} />
                  </button>
                )}
              </div>

              {showNameSuggestions && debouncedSearch.trim() && nameMatches.length > 0 && (
                <div
                  className="glass-card"
                  style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, borderRadius: "12px", zIndex: 100, overflow: "hidden" }}
                >
                  {nameMatches.slice(0, 6).map((b, i) => (
                    <button
                      key={b.uid}
                      onMouseDown={(e) => { e.preventDefault(); handlePickNameSuggestion(b); }}
                      className="flex items-center gap-2 w-full text-left"
                      style={{
                        padding: "10px 14px", background: "none", border: "none",
                        borderBottom: i < Math.min(nameMatches.length, 6) - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
                        cursor: "pointer",
                      }}
                    >
                      <Search size={11} style={{ color: "#3a7d44", flexShrink: 0 }} />
                      <span style={{ color: "#fff", fontSize: "0.75rem" }}>{b.businessName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Address search — always visible */}
            <AddressAutocomplete
              value={addressInputValue}
              onChange={setAddressInputValue}
              onSelect={handleAddressSelect}
              onClear={handleClearAddressSearch}
              placeholder="Search by address or area..."
            />
            <button
              data-testid="button-view-stays-around-you"
              onClick={() => setShowNearbyMap(true)}
              className="flex items-center justify-center gap-2 w-full"
              style={{
                height: "40px", borderRadius: "11px", cursor: "pointer",
                color: "#fff", fontSize: "0.72rem", fontWeight: 700,
                background: "rgba(58,125,68,0.25)",
                border: "1px solid rgba(58,125,68,0.65)",
              }}
            >
              <Navigation size={13} /> View stays around you
            </button>
          </div>
        )}

        {/* Category chips — only in business list view */}
        {!selectedBusiness && (
          <div className="px-4 mb-3">
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {CATEGORY_CHIPS.map((cat) => {
                const isActive = cat === activeCategory;
                const isTopMatch = !isActive && cat === topMatchCategory;
                const isGlowing = !isActive && glowCategories.has(cat);
                return (
                  <button
                    key={cat}
                    data-testid={`tab-${cat.toLowerCase().replace(/\s+/g, "-")}`}
                    onClick={() => { setActiveCategory(cat); if (debouncedSearch.trim()) handleChipCategoryFromSearch(cat); }}
                    className={isGlowing ? "chip-pulse-glow" : undefined}
                    style={{
                      flexShrink: 0, padding: "6px 14px", borderRadius: "10px",
                      fontSize: "0.72rem", fontWeight: (isActive || isTopMatch) ? 600 : 400,
                      color: (isActive || isTopMatch) ? "#fff" : "rgba(255,255,255,0.6)",
                      background: (isActive || isTopMatch) ? "#3a7d44" : "rgba(255,255,255,0.08)",
                      border: (isActive || isTopMatch) ? "none" : "1px solid rgba(255,255,255,0.12)",
                      cursor: "pointer", transition: "all 0.2s",
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── BUSINESS LIST VIEW ── */}
        {!selectedBusiness && (
          <>
            <div className="px-4 mb-2 flex items-center justify-between">
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem" }}>
                {loading ? "Loading..." : countLabel}
              </p>
            </div>

            <div className="px-4 flex flex-col gap-3 mb-4">
              {loading ? (
                <div className="flex items-center justify-center py-10">
                  <div style={{ width: "32px", height: "32px", borderRadius: "50%", border: "3px solid rgba(255,255,255,0.15)", borderTopColor: "#3a7d44" }} className="animate-spin" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="glass-card flex flex-col items-center justify-center py-10" style={{ borderRadius: "16px" }}>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.8rem" }}>No stays found</p>
                  <p style={{ color: "rgba(255,255,255,0.25)", fontSize: "0.68rem", marginTop: "4px" }}>Try a different category or location</p>
                </div>
              ) : (
                filtered.map((biz, i) => {
                  const amenities = getAmenitiesList(biz.amenities);
                  const isFeatured = biz.uid === topTrendingUid;
                  return (
                    <motion.div
                      key={biz.uid}
                      data-testid={`card-stay-${i}`}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => handleSelectBusiness(biz)}
                      className="glass-card flex gap-3 overflow-hidden"
                      style={{ padding: "10px", borderRadius: "16px", cursor: "pointer" }}
                    >
                      {/* Thumbnail */}
                      <div style={{ position: "relative", width: "90px", height: "90px", flexShrink: 0, borderRadius: "12px", overflow: "hidden", background: "rgba(255,255,255,0.06)" }}>
                        {biz.profileImageUrl && (
                          <img src={biz.profileImageUrl} alt={biz.businessName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        )}
                        {/* §10.7 — Featured ribbon: highest trendingScore */}
                        {isFeatured && (
                          <div style={{ position: "absolute", top: "5px", left: "5px", background: "#f5a623", borderRadius: "5px", padding: "1px 5px", fontSize: "0.55rem", color: "#fff", fontWeight: 700, display: "flex", alignItems: "center", gap: "2px" }}>
                            <Star size={7} fill="#fff" color="#fff" /> Featured
                          </div>
                        )}
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0" style={{ position: "relative" }}>
                        {/* §4.1 — View on Map: only once a search is active */}
                        {showViewOnMap && biz.addressLat != null && biz.addressLng != null && (
                          <button
                            data-testid={`button-view-on-map-${i}`}
                            onClick={(e) => { e.stopPropagation(); setMapBusiness(biz); }}
                            style={{
                              position: "absolute", top: 0, right: 0, zIndex: 1,
                              background: "rgba(255,255,255,0.1)", backdropFilter: "blur(6px)",
                              border: "1px solid rgba(255,255,255,0.2)", borderRadius: "8px",
                              padding: "4px 8px", display: "flex", alignItems: "center", gap: "3px",
                              cursor: "pointer",
                            }}
                          >
                            <Navigation size={10} style={{ color: "#3a7d44" }} />
                            <span style={{ color: "#fff", fontSize: "0.58rem", fontWeight: 600 }}>Map</span>
                          </button>
                        )}
                        <p style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 700, lineHeight: 1.2, paddingRight: showViewOnMap ? "56px" : 0 }}>{biz.businessName ?? "—"}</p>
                        {biz.address && (
                          <div className="flex items-center gap-1 mt-0.5">
                            <MapPin size={9} style={{ color: "rgba(255,255,255,0.5)" }} />
                            <span style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.6rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{biz.address}</span>
                          </div>
                        )}
                        {(biz.rating ?? 0) > 0 && (
                          <div className="flex items-center gap-1 mt-1">
                            <Star size={9} style={{ color: "#f5a623", fill: "#f5a623" }} />
                            <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.62rem" }}>
                              {biz.rating?.toFixed(1)} {biz.ratingCount ? `(${formatCount(biz.ratingCount)})` : ""}
                            </span>
                          </div>
                        )}
                        {amenities.length > 0 && (
                          <div className="flex gap-1.5 mt-1.5 flex-wrap">
                            {amenities.slice(0, 3).map((a) => (
                              <span key={a} style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.57rem", display: "flex", alignItems: "center", gap: "2px" }}>
                                <Wifi size={8} /> {a}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center justify-between mt-2">
                          {biz.pricePerNight ? (
                            <div>
                              <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.58rem" }}>From </span>
                              <span style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 700 }}>K{biz.pricePerNight.toLocaleString()}</span>
                              <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.58rem" }}>/night</span>
                            </div>
                          ) : <div />}
                          <button
                            onClick={(e) => { e.stopPropagation(); handleSelectBusiness(biz); }}
                            style={{ background: "rgba(255,255,255,0.1)", backdropFilter: "blur(6px)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: "8px", padding: "5px 12px", color: "#fff", fontSize: "0.65rem", fontWeight: 600, cursor: "pointer" }}
                          >
                            View Rooms
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* ── ROOM LIST VIEW ── */}
        {selectedBusiness && (
          <div className="px-4 flex flex-col gap-3 mb-4">
            {loadingRooms ? (
              <div className="flex items-center justify-center py-10">
                <div style={{ width: "32px", height: "32px", borderRadius: "50%", border: "3px solid rgba(255,255,255,0.15)", borderTopColor: "#3a7d44" }} className="animate-spin" />
              </div>
            ) : rooms.length === 0 ? (
              <div className="glass-card flex flex-col items-center justify-center py-10" style={{ borderRadius: "16px" }}>
                <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.8rem" }}>No rooms listed yet</p>
              </div>
            ) : (
              rooms.map((room, i) => {
                const amenities = getAmenitiesList(room.amenities as any);
                const allMedia = room.media?.length ? room.media : [
                  ...(room.photoUrls ?? []).map((url) => ({ type: "image" as const, url })),
                  ...(room.videoUrls ?? []).map((url) => ({ type: "video" as const, url })),
                ];
                const isBgSource = allMedia[0]?.url === roomBgUrl;
                return (
                  <motion.div
                    key={room.id}
                    data-testid={`card-room-${i}`}
                    whileTap={{ scale: 0.99 }}
                    className="glass-card flex gap-3 overflow-hidden"
                    style={{
                      padding: "10px", borderRadius: "16px",
                      boxShadow: isBgSource ? "inset 0 0 0 1.5px rgba(58,125,68,0.7)" : "none",
                    }}
                  >
                    {/* Thumbnail — mirrors business card layout; tappable for media popup */}
                    <div
                      style={{ position: "relative", width: "90px", height: "90px", flexShrink: 0, borderRadius: "12px", overflow: "hidden", background: "rgba(255,255,255,0.06)", cursor: "pointer" }}
                      onClick={() => setMediaRoom(room)}
                    >
                      {allMedia[0] ? (
                        allMedia[0].type === "video"
                          ? <video src={allMedia[0].url} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          : <img src={allMedia[0].url} alt={room.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <span style={{ color: "rgba(255,255,255,0.2)", fontSize: "0.6rem" }}>No photo</span>
                        </div>
                      )}
                      {allMedia.length > 1 && (
                        <div style={{ position: "absolute", bottom: "4px", right: "4px", background: "rgba(0,0,0,0.55)", borderRadius: "6px", padding: "1px 5px", fontSize: "0.52rem", color: "#fff" }}>
                           1/{allMedia.length}
                        </div>
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <p style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 700, lineHeight: 1.2 }}>{room.name ?? "Room"}</p>
                        <button
                          onClick={() => setInfoRoom(room)}
                          style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "8px", padding: "3px 7px", cursor: "pointer", display: "flex", alignItems: "center", gap: "3px", flexShrink: 0 }}
                        >
                          <Info size={11} style={{ color: "rgba(255,255,255,0.6)" }} />
                          <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.58rem" }}>Info</span>
                        </button>
                      </div>

                      {amenities.length > 0 && (
                        <div className="flex gap-1.5 mt-1 flex-wrap">
                          {amenities.slice(0, 3).map((a) => (
                            <span key={a} style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.57rem", display: "flex", alignItems: "center", gap: "2px" }}>
                              <Wifi size={8} /> {a}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-2">
                          {room.price ? (
                            <div>
                              <span style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 700 }}>K{room.price.toLocaleString()}</span>
                              <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.58rem" }}>/night</span>
                            </div>
                          ) : <div />}
                          <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.6rem" }}>{roomsLeftLabel(room.capacity)}</span>
                        </div>
                        {/* §10.4 — Book Now: shrunk, translucent/blurred, not green */}
                        {/* §item5 — hidden entirely while previewing as guest */}
                        {!previewingAsGuest && (
                          <button
                            onClick={() => {
                              if (selectedBusiness.status === "pending") {
                                window.alert("This hotel/BnB/camp is unavailable for booking right now.");
                                return;
                              }
                              logEvent("room", room.id, "booking", uid);
                              setBookingRoom(room);
                              setBookingBusiness(selectedBusiness);
                            }}
                            style={{
                              background: "rgba(255,255,255,0.12)",
                              backdropFilter: "blur(8px)",
                              border: "1px solid rgba(255,255,255,0.22)",
                              borderRadius: "8px", padding: "5px 10px", color: "#fff",
                              fontSize: "0.65rem", fontWeight: 700, cursor: "pointer",
                            }}
                          >
                            Book Now
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        )}

        {/* Trust badges — only in business list view */}
        {!selectedBusiness && !loading && (
          <div className="px-4 mb-6 grid grid-cols-3 gap-2">
            {[
              { icon: Shield, label: "Secure Booking", sub: "Your data is safe" },
              { icon: Calendar, label: "Flexible Options", sub: "Free cancellation" },
              { icon: Clock, label: "24/7 Support", sub: "We're here to help" },
            ].map(({ icon: Icon, label, sub }) => (
              <div key={label} className="glass-card flex flex-col items-center text-center" style={{ padding: "10px 8px" }}>
                <Icon size={16} style={{ color: "#3a7d44", marginBottom: "5px" }} />
                <p style={{ color: "#fff", fontSize: "0.62rem", fontWeight: 600, lineHeight: 1.3 }}>{label}</p>
                <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.55rem", lineHeight: 1.3, marginTop: "2px" }}>{sub}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <BottomNav />

      {/* Room media popup — §6: background follows the currently-viewed image while open,
          reverts to the first room's image on close */}
      {mediaRoom && (
        <RoomMediaModal
          room={mediaRoom}
          onIndexChange={setRoomBgUrl}
          onClose={() => { setMediaRoom(null); setRoomBgUrl(rooms[0]?.imageUrl ?? ""); }}
        />
      )}
      {/* Room info popup */}
      {infoRoom && <RoomInfoModal room={infoRoom} onClose={() => setInfoRoom(null)} />}

      {/* Booking form modal */}
      {bookingRoom && bookingBusiness && (
        <BookingFormModal
          room={bookingRoom}
          business={bookingBusiness}
          onClose={() => { setBookingRoom(null); setBookingBusiness(null); }}
        />
      )}

      {/* §4.3 — View on Map popup */}
      {mapBusiness && mapBusiness.addressLat != null && mapBusiness.addressLng != null && (
        <ViewOnMapModal
          businessName={mapBusiness.businessName ?? "this business"}
          destLat={mapBusiness.addressLat}
          destLng={mapBusiness.addressLng}
          originOverride={mapOriginOverride}
          onClose={() => setMapBusiness(null)}
        />
      )}
      {showNearbyMap && (
        <NearbyStaysMapModal
          stays={businesses}
          onSelectStay={(stay) => {
            setShowNearbyMap(false);
            handleSelectBusiness(stay as Business);
          }}
          onClose={() => setShowNearbyMap(false)}
        />
      )}
    </div>
  );
}
