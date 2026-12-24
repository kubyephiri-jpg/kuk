import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { Camera, Loader2, MapPin, Pencil, Plus, Video as VideoIcon } from "lucide-react";
import {
  addDoc, collection, getDocs, query, serverTimestamp,
  updateDoc, doc, where,
} from "firebase/firestore";
import { motion } from "framer-motion";
import ContributorHeader from "@/components/ContributorHeader";
import ContributorBottomNav from "@/components/ContributorBottomNav";
import PlaceChips from "@/components/PlaceChips";
import { useAuth } from "@/context/AuthContext";
import { PROVINCES, PROVINCE_PLACES } from "@/data/zambia";
import { CATEGORIES } from "@/data/categories";
import { getProvinceIdFromName } from "@/lib/contributorMap";
import { db } from "@/lib/firebase";
import { replaceCloudinaryImage, uploadToCloudinary, getVideoDuration } from "@/lib/cloudinary";
import { extractLikelyPlaceName, geocodeWithFallback, stripFillerWords } from "@/lib/geocode";

const MAX_VIDEO_SECONDS = 10;
const PHOTO_SLOTS = 7;
const VIDEO_SLOTS = 3;
const TOTAL_SLOTS = PHOTO_SLOTS + VIDEO_SLOTS;
const CARD_W = 140;
const CARD_GAP = 10;
const CARD_STEP = CARD_W + CARD_GAP;

interface Slot {
  type: "photo" | "video";
  url?: string;
  publicId?: string;
  caption: string;
  uploading: boolean;
  error: string;
  /** Firestore doc id — set when this slot was pre-loaded from Firestore */
  placeMediaId?: string;
  /** true when user is editing caption of a filled slot */
  editingCaption?: boolean;
}

const makeSlots = (): Slot[] => [
  ...Array(PHOTO_SLOTS).fill(null).map(() => ({ type: "photo" as const, caption: "", uploading: false, error: "" })),
  ...Array(VIDEO_SLOTS).fill(null).map(() => ({ type: "video" as const, caption: "", uploading: false, error: "" })),
];

export default function ContributorCategoryUpload() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [, params] = useRoute("/contributor/upload/:placeSlug/:categorySlug");
  const placeSlug = params?.placeSlug ?? "";
  const categorySlug = params?.categorySlug ?? "";

  const provinceId = useMemo(() => getProvinceIdFromName(user?.province), [user?.province]);
  const province = PROVINCES.find((p) => p.id === provinceId);
  const places = useMemo(() => (provinceId ? (PROVINCE_PLACES[provinceId] ?? []) : []), [provinceId]);
  const category = CATEGORIES.find((c) => c.slug === categorySlug);

  // §2 — the active place must always be looked up by placeSlug directly
  // (never trusted from a stale index), since `places` loads asynchronously
  // from `user.province` and may not be populated yet on first render.
  const activePlace = places.find((p) => p.id === placeSlug);
  const [activePlaceIdx, setActivePlaceIdx] = useState(0);
  useEffect(() => {
    setActivePlaceIdx(Math.max(0, places.findIndex((p) => p.id === placeSlug)));
  }, [places, placeSlug]);
  const [slots, setSlots] = useState<Slot[]>(makeSlots);
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const navigateTo = useCallback((idx: number) => {
    setActivePlaceIdx(idx);
    navigate(`/contributor/upload/${places[idx].id}/${categorySlug}`);
  }, [places, categorySlug, navigate]);

  // §6 — background = active (centered) slot's uploaded image, blank if none
  const bgImageUrl = slots[activeSlotIdx]?.url ?? "";

  // §5 — load existing placeMedia docs when placeSlug/categorySlug change
  useEffect(() => {
    setSlots(makeSlots());
    if (!placeSlug || !categorySlug || !user?.uid) return;
    getDocs(
      query(
        collection(db, "placeMedia"),
        where("placeSlug", "==", placeSlug),
        where("categorySlug", "==", categorySlug),
        where("contributorId", "==", user.uid),
      )
    ).then((snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as any));
      const photos = docs.filter((d: any) => d.type !== "video");
      const videos = docs.filter((d: any) => d.type === "video");

      setSlots((prev) => {
        const next = [...prev];
        // Populate photo slots [0..PHOTO_SLOTS-1]
        photos.forEach((doc: any, i: number) => {
          if (i < PHOTO_SLOTS) {
            next[i] = {
              type: "photo",
              url: doc.url,
              publicId: doc.publicId,
              caption: doc.caption ?? "",
              uploading: false,
              error: "",
              placeMediaId: doc.id,
            };
          }
        });
        // Populate video slots [PHOTO_SLOTS..TOTAL_SLOTS-1]
        videos.forEach((doc: any, i: number) => {
          const slotIdx = PHOTO_SLOTS + i;
          if (slotIdx < TOTAL_SLOTS) {
            next[slotIdx] = {
              type: "video",
              url: doc.url,
              publicId: doc.publicId,
              caption: doc.caption ?? "",
              uploading: false,
              error: "",
              placeMediaId: doc.id,
            };
          }
        });
        return next;
      });
    }).catch(() => {});
  }, [placeSlug, categorySlug, user?.uid]);

  // §6 — track centered slot as user scrolls
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollLeft / CARD_STEP);
    setActiveSlotIdx(Math.max(0, Math.min(idx, TOTAL_SLOTS - 1)));
  };

  const updateSlot = (idx: number, patch: Partial<Slot>) =>
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));

  const handleSlotPick = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const slot = slots[idx];
    if (!slot.caption.trim()) {
      updateSlot(idx, { error: "Add a caption first." });
      e.target.value = "";
      return;
    }
    updateSlot(idx, { error: "" });
    if (slot.type === "video") {
      try {
        const dur = await getVideoDuration(file);
        if (dur > MAX_VIDEO_SECONDS) {
          updateSlot(idx, { error: `Max ${MAX_VIDEO_SECONDS}s (this is ${dur.toFixed(0)}s).` });
          e.target.value = "";
          return;
        }
      } catch {/**/}
    }
    updateSlot(idx, { uploading: true });
    try {
      const uploaded = await replaceCloudinaryImage(file, "kuchalo_province_photos", slot.publicId);
      const cap = slot.caption.charAt(0).toUpperCase() + slot.caption.slice(1);
      const likelyPlace = extractLikelyPlaceName(cap);
      const cleanedCap = stripFillerWords(cap);
      const geo = await geocodeWithFallback([likelyPlace ?? undefined, cleanedCap ?? undefined, cap, activePlace?.name, user?.province]);
      const geoFields = geo ? { address: geo.formatted, lat: geo.lat, lng: geo.lng } : {};

      if (slot.placeMediaId) {
        // §3 — update existing doc (replacement upload)
        await updateDoc(doc(db, "placeMedia", slot.placeMediaId), {
          url: uploaded.url,
          publicId: uploaded.publicId,
          caption: cap,
          ...geoFields,
        });
        updateSlot(idx, { url: uploaded.url, publicId: uploaded.publicId, uploading: false, caption: cap });
      } else {
        // New upload — create a new doc
        const newDoc = await addDoc(collection(db, "placeMedia"), {
          placeSlug, categorySlug, province: user?.province ?? "",
          contributorId: user?.uid ?? "", url: uploaded.url, publicId: uploaded.publicId,
          type: slot.type, caption: cap, section: "category",
          createdAt: serverTimestamp(),
          viewCount: 0, trendingScore: 0,
          ...geoFields,
        });
        updateSlot(idx, { url: uploaded.url, publicId: uploaded.publicId, uploading: false, caption: cap, placeMediaId: newDoc.id });
      }
    } catch (err) {
      updateSlot(idx, { uploading: false, error: err instanceof Error ? err.message : "Upload failed." });
    } finally {
      e.target.value = "";
    }
  };

  // §3 — save caption edit on filled slot
  const saveCaptionEdit = async (idx: number) => {
    const slot = slots[idx];
    if (!slot.placeMediaId || !slot.caption.trim()) {
      updateSlot(idx, { editingCaption: false });
      return;
    }
    try {
      const cap = slot.caption.charAt(0).toUpperCase() + slot.caption.slice(1);
      await updateDoc(doc(db, "placeMedia", slot.placeMediaId), { caption: cap });
      updateSlot(idx, { caption: cap, editingCaption: false });
    } catch {
      updateSlot(idx, { editingCaption: false });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22 }}
      className="relative page-container"
      style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}
    >
      {/* §6 — full-page background = active slot's uploaded image; blank if none */}
      {bgImageUrl && (
        <div
          style={{
            position: "absolute", inset: 0,
            backgroundImage: `url(${bgImageUrl})`,
            backgroundSize: "cover", backgroundPosition: "center", zIndex: 0,
          }}
        />
      )}
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.68)", zIndex: 1 }} />

      <ContributorHeader />

      {/* Fixed top — province title + category name + chips */}
      <div style={{ position: "absolute", top: "72px", left: 0, right: 0, zIndex: 3, paddingTop: "10px" }}>
        <div className="px-4 mb-1">
          <h1 style={{ color: "#fff", fontSize: "1.35rem", fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.02em", textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>
            {user?.province ?? province?.name}
          </h1>
        </div>
        <div className="px-4 mb-3">
          <p style={{ color: "#3a7d44", fontSize: "0.95rem", fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase" }}>
            {category?.icon} {category?.label ?? categorySlug}
          </p>
        </div>
        {places.length > 0 && (
          <div className="mb-2">
            <PlaceChips places={places} activeIndex={activePlaceIdx} onSelect={navigateTo} />
          </div>
        )}
      </div>

      {/* Scrollable media upload slots */}
      <div
        className="page-scroll scrollbar-hide"
        style={{
          position: "absolute", inset: 0, zIndex: 2,
          paddingTop: places.length > 0 ? "195px" : "160px",
          paddingBottom: "80px",
        }}
      >
        <div
          ref={scrollRef}
          className="scrollbar-hide"
          onScroll={handleScroll}
          style={{
            display: "flex", gap: `${CARD_GAP}px`, overflowX: "auto",
            padding: "8px 16px", scrollSnapType: "x mandatory",
          }}
        >
          {slots.map((slot, idx) => {
            const isActive = idx === activeSlotIdx;
            const isFilled = !!slot.url;
            return (
              <div key={idx} style={{ flexShrink: 0, width: `${CARD_W}px`, scrollSnapAlign: "start" }}>
                {/* §6 — active slot gets green highlight border/glow */}
                <div
                  style={{
                    position: "relative",
                    height: "160px",
                    borderRadius: "14px",
                    overflow: "hidden",
                    boxShadow: isActive
                      ? "inset 0 0 0 2.5px #3a7d44, 0 4px 20px rgba(58,125,68,0.45)"
                      : "none",
                    border: isActive ? "2.5px solid #3a7d44" : "1px solid rgba(255,255,255,0.14)",
                    background: "rgba(255,255,255,0.08)",
                  }}
                >
                  {isFilled ? (
                    /* §3 — filled slot: tappable to replace */
                    <>
                      <label
                        htmlFor={`cat-slot-${idx}`}
                        style={{ display: "block", width: "100%", height: "100%", cursor: "pointer", position: "relative" }}
                      >
                        {slot.uploading ? (
                          <div className="flex items-center justify-center w-full h-full">
                            <Loader2 size={22} style={{ color: "#3a7d44" }} className="animate-spin" />
                          </div>
                        ) : slot.type === "video" ? (
                          <video src={slot.url} style={{ width: "100%", height: "100%", objectFit: "cover" }} muted />
                        ) : (
                          <img src={slot.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        )}
                        {/* Replace overlay */}
                        {!slot.uploading && (
                          <div style={{ position: "absolute", top: "8px", right: "8px", background: "rgba(0,0,0,0.55)", borderRadius: "8px", padding: "4px 8px", display: "flex", alignItems: "center", gap: "4px" }}>
                            {slot.type === "video"
                              ? <VideoIcon size={11} style={{ color: "#fff" }} />
                              : <Camera size={11} style={{ color: "#fff" }} />}
                            <span style={{ color: "#fff", fontSize: "0.55rem", fontWeight: 600 }}>Replace</span>
                          </div>
                        )}
                      </label>
                    </>
                  ) : (
                    /* Empty slot */
                    <label htmlFor={`cat-slot-${idx}`} className="flex flex-col items-center justify-center h-full gap-2" style={{ cursor: "pointer" }}>
                      {slot.uploading ? (
                        <Loader2 size={22} style={{ color: "#3a7d44" }} className="animate-spin" />
                      ) : (
                        <div style={{ position: "relative" }}>
                          <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: "rgba(58,125,68,0.22)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            {slot.type === "video" ? <VideoIcon size={19} style={{ color: "#3a7d44" }} /> : <Camera size={19} style={{ color: "#3a7d44" }} />}
                          </div>
                          <div style={{ position: "absolute", bottom: -2, right: -2, width: "15px", height: "15px", borderRadius: "50%", background: "#3a7d44", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <Plus size={9} color="#fff" strokeWidth={3} />
                          </div>
                        </div>
                      )}
                      <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.62rem", fontWeight: 600 }}>
                        Add {slot.type === "video" ? "Video" : "Photo"}
                      </p>
                    </label>
                  )}

                  {/* Caption — always at bottom; editable on pencil tap for filled slots */}
                  <div
                    style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "rgba(0,0,0,0.62)", padding: "4px 7px 4px 7px", display: "flex", alignItems: "center", gap: "4px" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isFilled && !slot.editingCaption ? (
                      <>
                        <span style={{ flex: 1, color: "rgba(255,255,255,0.85)", fontSize: "0.6rem", lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {slot.caption || "No caption"}
                        </span>
                        <button
                          onClick={() => updateSlot(idx, { editingCaption: true })}
                          style={{ background: "none", border: "none", cursor: "pointer", flexShrink: 0, padding: "2px" }}
                        >
                          <Pencil size={9} style={{ color: "#3a7d44" }} />
                        </button>
                      </>
                    ) : (
                      <input
                        value={slot.caption}
                        onChange={(e) => updateSlot(idx, { caption: e.target.value })}
                        onBlur={() => isFilled ? saveCaptionEdit(idx) : null}
                        onKeyDown={(e) => e.key === "Enter" && isFilled && saveCaptionEdit(idx)}
                        placeholder="Caption..."
                        autoFocus={slot.editingCaption}
                        style={{ width: "100%", background: "transparent", border: "none", color: "rgba(255,255,255,0.9)", fontSize: "0.6rem", outline: "none" }}
                      />
                    )}
                  </div>
                </div>

                {/* Province label */}
                <div className="flex items-center gap-1 mt-1.5">
                  <MapPin size={9} style={{ color: "rgba(255,255,255,0.4)", flexShrink: 0 }} />
                  <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.57rem" }}>{user?.province ?? province?.name}</span>
                </div>
                {slot.error && (
                  <p style={{ color: "#e05a5a", fontSize: "0.55rem", marginTop: "2px" }}>{slot.error}</p>
                )}
                <input
                  id={`cat-slot-${idx}`}
                  type="file"
                  accept={slot.type === "video" ? "video/*" : "image/*"}
                  onChange={(e) => handleSlotPick(idx, e)}
                  style={{ display: "none" }}
                />
              </div>
            );
          })}
        </div>
      </div>

      <ContributorBottomNav />
    </motion.div>
  );
}
