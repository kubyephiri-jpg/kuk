import { useEffect, useMemo, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { Camera, Loader2, Plus, Video as VideoIcon } from "lucide-react";
import {
  addDoc, collection, doc, getDoc, getDocs, query, setDoc,
  serverTimestamp, updateDoc, where,
} from "firebase/firestore";
import { motion } from "framer-motion";
import ContributorHeader from "@/components/ContributorHeader";
import ContributorBottomNav from "@/components/ContributorBottomNav";
import { useAuth } from "@/context/AuthContext";
import { PROVINCES, PROVINCE_PLACES } from "@/data/zambia";
import { CATEGORIES } from "@/data/categories";
import { getProvinceIdFromName } from "@/lib/contributorMap";
import { db } from "@/lib/firebase";
import { replaceCloudinaryImage, uploadToCloudinary, getVideoDuration } from "@/lib/cloudinary";
import { extractLikelyPlaceName, geocodeWithFallback, stripFillerWords } from "@/lib/geocode";

const MAX_VIDEO_SECONDS = 15;
const PHOTO_SLOTS = 17;
const VIDEO_SLOTS = 3;

interface Slot {
  type: "photo" | "video";
  url?: string;
  publicId?: string;
  caption: string;
  uploading: boolean;
  error: string;
  /** Firestore doc id — set when this slot was pre-loaded from Firestore */
  placeMediaId?: string;
}

const makeSlots = (): Slot[] => [
  ...Array(PHOTO_SLOTS).fill(null).map(() => ({ type: "photo" as const, caption: "", uploading: false, error: "" })),
  ...Array(VIDEO_SLOTS).fill(null).map(() => ({ type: "video" as const, caption: "", uploading: false, error: "" })),
];

export default function ContributorPlace() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [, params] = useRoute("/contributor/place/:placeSlug");
  const placeSlug = params?.placeSlug ?? "";

  const provinceId = useMemo(() => getProvinceIdFromName(user?.province), [user?.province]);
  const province = PROVINCES.find((p) => p.id === provinceId);
  const places = useMemo(() => (provinceId ? (PROVINCE_PLACES[provinceId] ?? []) : []), [provinceId]);
  const place = places.find((p) => p.id === placeSlug);

  const [mainImageUrl, setMainImageUrl] = useState("");
  const [mainCaption, setMainCaption] = useState("");
  const [mainUploading, setMainUploading] = useState(false);
  const [mainError, setMainError] = useState("");
  const [slots, setSlots] = useState<Slot[]>(makeSlots);

  useEffect(() => {
    if (!placeSlug) return;
    getDoc(doc(db, "places", placeSlug)).then((snap) => {
      if (snap.exists()) {
        setMainImageUrl(snap.data().mainImageUrl ?? "");
        setMainCaption(snap.data().mainImageCaption ?? "");
      }
    });
  }, [placeSlug]);

  // Pre-load existing featured placeMedia docs so filled slots replace via
  // updateDoc instead of creating duplicates on every upload.
  useEffect(() => {
    setSlots(makeSlots());
    if (!placeSlug || !user?.uid) return;
    getDocs(
      query(
        collection(db, "placeMedia"),
        where("placeSlug", "==", placeSlug),
        where("section", "==", "featured"),
        where("contributorId", "==", user.uid),
      )
    ).then((snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as any));
      const photos = docs.filter((d: any) => d.type !== "video");
      const videos = docs.filter((d: any) => d.type === "video");
      setSlots((prev) => {
        const next = [...prev];
        photos.forEach((d: any, i: number) => {
          if (i < PHOTO_SLOTS) {
            next[i] = { type: "photo", url: d.url, publicId: d.publicId, caption: d.caption ?? "", uploading: false, error: "", placeMediaId: d.id };
          }
        });
        videos.forEach((d: any, i: number) => {
          const slotIdx = PHOTO_SLOTS + i;
          if (slotIdx < PHOTO_SLOTS + VIDEO_SLOTS) {
            next[slotIdx] = { type: "video", url: d.url, publicId: d.publicId, caption: d.caption ?? "", uploading: false, error: "", placeMediaId: d.id };
          }
        });
        return next;
      });
    }).catch(() => {});
  }, [placeSlug, user?.uid]);

  const handleMainImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMainError("");
    if (!mainCaption.trim()) { setMainError("Add a caption first."); e.target.value = ""; return; }
    setMainUploading(true);
    try {
      const uploaded = await uploadToCloudinary(file, "kuchalo_province_photos");
      const cap = mainCaption.charAt(0).toUpperCase() + mainCaption.slice(1);
      const likelyPlace = extractLikelyPlaceName(cap);
      const cleanedCap = stripFillerWords(cap);
      const geo = await geocodeWithFallback([likelyPlace ?? undefined, cleanedCap ?? undefined, cap, place?.name, user?.province]);
      await setDoc(doc(db, "places", placeSlug), {
        mainImageUrl: uploaded.url, mainImageCaption: cap, placeSlug, province: user?.province ?? "",
        ...(geo ? { address: geo.formatted, lat: geo.lat, lng: geo.lng } : {}),
      }, { merge: true });
      setMainImageUrl(uploaded.url);
      setMainCaption(cap);
    } catch (err) {
      setMainError(err instanceof Error ? err.message : "Upload failed.");
    } finally { setMainUploading(false); e.target.value = ""; }
  };

  const updateSlot = (idx: number, patch: Partial<Slot>) =>
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));

  const handleSlotPick = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const slot = slots[idx];
    if (!slot.caption.trim()) { updateSlot(idx, { error: "Add a caption first." }); e.target.value = ""; return; }
    updateSlot(idx, { error: "" });
    if (slot.type === "video") {
      try {
        const dur = await getVideoDuration(file);
        if (dur > MAX_VIDEO_SECONDS) { updateSlot(idx, { error: `Max ${MAX_VIDEO_SECONDS}s (this is ${dur.toFixed(0)}s).` }); e.target.value = ""; return; }
      } catch {/**/}
    }
    updateSlot(idx, { uploading: true });
    try {
      const uploaded = await replaceCloudinaryImage(file, "kuchalo_province_photos", slot.publicId);
      const cap = slot.caption.charAt(0).toUpperCase() + slot.caption.slice(1);
      const likelyPlace = extractLikelyPlaceName(cap);
      const cleanedCap = stripFillerWords(cap);
      const geo = await geocodeWithFallback([likelyPlace ?? undefined, cleanedCap ?? undefined, cap, place?.name, user?.province]);
      const geoFields = geo ? { address: geo.formatted, lat: geo.lat, lng: geo.lng } : {};

      if (slot.placeMediaId) {
        await updateDoc(doc(db, "placeMedia", slot.placeMediaId), {
          url: uploaded.url, publicId: uploaded.publicId, caption: cap, ...geoFields,
        });
        updateSlot(idx, { url: uploaded.url, publicId: uploaded.publicId, uploading: false, caption: cap });
      } else {
        const newDoc = await addDoc(collection(db, "placeMedia"), {
          placeSlug, province: user?.province ?? "", contributorId: user?.uid ?? "",
          url: uploaded.url, publicId: uploaded.publicId,
          type: slot.type, caption: cap, section: "featured",
          createdAt: serverTimestamp(), ...geoFields,
        });
        updateSlot(idx, { url: uploaded.url, publicId: uploaded.publicId, uploading: false, caption: cap, placeMediaId: newDoc.id });
      }
    } catch (err) {
      updateSlot(idx, { uploading: false, error: err instanceof Error ? err.message : "Upload failed." });
    } finally { e.target.value = ""; }
  };

  if (!place) {
    return (
      <div className="relative page-container flex items-center justify-center" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", background: "#0a0a0a" }}>
        <p style={{ color: "rgba(255,255,255,0.5)" }}>Place not found</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22 }}
      className="relative page-container"
      style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}
    >
      {/* Background — use uploaded main image; blank/dark if none */}
      {mainImageUrl && (
        <div
          style={{
            position: "absolute", inset: 0,
            backgroundImage: `url(${mainImageUrl})`,
            backgroundSize: "cover", backgroundPosition: "center", zIndex: 0,
          }}
        />
      )}
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.62)", zIndex: 1 }} />

      <ContributorHeader />

      <div
        className="page-scroll scrollbar-hide"
        style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}
      >
        {/* Title */}
        <div className="px-4 mb-3">
          <h1 style={{ color: "#fff", fontSize: "1.35rem", fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.02em", textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>
            {user?.province ?? province?.name}
          </h1>
          <p style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.85rem", fontWeight: 600, marginTop: "1px" }}>{place.name}</p>
        </div>

        {/* Main image — compact, caption docked inside */}
        <div className="px-4 mb-3">
          <div style={{ borderRadius: "14px", overflow: "hidden", position: "relative", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.13)", height: "150px" }}>
            {mainImageUrl ? (
              <>
                <img src={mainImageUrl} alt={place.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                <div style={{ position: "absolute", inset: 0, background: "linear-gradient(transparent 35%, rgba(0,0,0,0.75))" }} />
                {/* Caption docked at bottom inside card */}
                <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "4px 8px 6px" }}>
                  <input
                    value={mainCaption}
                    onChange={(e) => setMainCaption(e.target.value)}
                    placeholder="Add a caption..."
                    style={{ width: "100%", background: "transparent", border: "none", borderBottom: "1px solid rgba(255,255,255,0.4)", color: "#fff", fontSize: "0.7rem", outline: "none", paddingBottom: "2px" }}
                  />
                </div>
                <label htmlFor="main-image-input" style={{ position: "absolute", top: "7px", right: "7px", cursor: "pointer" }}>
                  <div style={{ width: "28px", height: "28px", borderRadius: "50%", background: "rgba(58,125,68,0.9)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Camera size={13} color="#fff" />
                  </div>
                </label>
              </>
            ) : (
              <label htmlFor="main-image-input" className="flex flex-col items-center justify-center h-full gap-1.5" style={{ cursor: "pointer" }}>
                {mainUploading ? <Loader2 size={24} style={{ color: "#3a7d44" }} className="animate-spin" /> : (
                  <div style={{ position: "relative" }}>
                    <div style={{ width: "46px", height: "46px", borderRadius: "50%", background: "rgba(58,125,68,0.25)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Camera size={22} style={{ color: "#3a7d44" }} />
                    </div>
                    <div style={{ position: "absolute", bottom: -2, right: -2, width: "16px", height: "16px", borderRadius: "50%", background: "#3a7d44", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Plus size={10} color="#fff" strokeWidth={3} />
                    </div>
                  </div>
                )}
                <p style={{ color: "#fff", fontWeight: 600, fontSize: "0.78rem" }}>Add photo for {place.name}</p>
                {/* Caption field visible even before image */}
                <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "4px 8px 6px" }} onClick={e => e.stopPropagation()}>
                  <input
                    value={mainCaption}
                    onChange={(e) => setMainCaption(e.target.value)}
                    placeholder="Add a caption before uploading..."
                    style={{ width: "100%", background: "transparent", border: "none", borderBottom: "1px solid rgba(255,255,255,0.3)", color: "#fff", fontSize: "0.68rem", outline: "none", paddingBottom: "2px" }}
                  />
                </div>
              </label>
            )}
          </div>
          <input id="main-image-input" type="file" accept="image/*" disabled={mainUploading} onChange={handleMainImagePick} style={{ display: "none" }} />
          {mainError && <p style={{ color: "#e05a5a", fontSize: "0.65rem", marginTop: "3px" }}>{mainError}</p>}
        </div>

        {/* 20 media slots — horizontal scroll, compact */}
        <div className="mb-3">
          <div
            className="scrollbar-hide"
            style={{ display: "flex", gap: "8px", overflowX: "auto", padding: "0 16px", scrollSnapType: "x mandatory" }}
          >
            {slots.map((slot, idx) => (
              <div key={idx} style={{ flexShrink: 0, width: "110px", scrollSnapAlign: "start" }}>
                <div style={{ borderRadius: "10px", overflow: "hidden", position: "relative", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.13)", height: "90px" }}>
                  {slot.url ? (
                    /* Filled slot: tappable to replace (same label→input linkage as CategoryUpload.tsx) */
                    <label htmlFor={`slot-${idx}`} style={{ display: "block", width: "100%", height: "100%", cursor: "pointer", position: "relative" }}>
                      {slot.uploading ? (
                        <div className="flex items-center justify-center w-full h-full">
                          <Loader2 size={18} style={{ color: "#3a7d44" }} className="animate-spin" />
                        </div>
                      ) : slot.type === "video" ? (
                        <video src={slot.url} style={{ width: "100%", height: "100%", objectFit: "cover" }} muted />
                      ) : (
                        <img src={slot.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      )}
                      {!slot.uploading && (
                        <div style={{ position: "absolute", top: "5px", right: "5px", background: "rgba(0,0,0,0.55)", borderRadius: "6px", padding: "2px 5px", display: "flex", alignItems: "center", gap: "3px" }}>
                          {slot.type === "video" ? <VideoIcon size={9} style={{ color: "#fff" }} /> : <Camera size={9} style={{ color: "#fff" }} />}
                          <span style={{ color: "#fff", fontSize: "0.48rem", fontWeight: 600 }}>Replace</span>
                        </div>
                      )}
                    </label>
                  ) : (
                    <label htmlFor={`slot-${idx}`} className="flex flex-col items-center justify-center h-full gap-1" style={{ cursor: "pointer" }}>
                      {slot.uploading ? <Loader2 size={18} style={{ color: "#3a7d44" }} className="animate-spin" /> : (
                        <div style={{ position: "relative" }}>
                          <div style={{ width: "34px", height: "34px", borderRadius: "50%", background: "rgba(58,125,68,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            {slot.type === "video" ? <VideoIcon size={14} style={{ color: "#3a7d44" }} /> : <Camera size={14} style={{ color: "#3a7d44" }} />}
                          </div>
                          <div style={{ position: "absolute", bottom: -2, right: -2, width: "13px", height: "13px", borderRadius: "50%", background: "#3a7d44", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <Plus size={8} color="#fff" strokeWidth={3} />
                          </div>
                        </div>
                      )}
                      <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.55rem", fontWeight: 600 }}>{slot.type === "video" ? "Video" : "Photo"}</p>
                    </label>
                  )}
                  {/* Caption docked inside card at bottom */}
                  <div
                    style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "rgba(0,0,0,0.55)", padding: "3px 5px" }}
                    onClick={e => e.stopPropagation()}
                  >
                    <input
                      value={slot.caption}
                      onChange={(e) => updateSlot(idx, { caption: e.target.value })}
                      placeholder="Caption..."
                      style={{ width: "100%", background: "transparent", border: "none", color: "rgba(255,255,255,0.85)", fontSize: "0.55rem", outline: "none" }}
                    />
                  </div>
                </div>
                {slot.error && <p style={{ color: "#e05a5a", fontSize: "0.52rem", marginTop: "2px" }}>{slot.error}</p>}
                <input id={`slot-${idx}`} type="file" accept={slot.type === "video" ? "video/*" : "image/*"} onChange={(e) => handleSlotPick(idx, e)} style={{ display: "none" }} />
              </div>
            ))}
          </div>
        </div>

        {/* Category row — visible without scrolling */}
        <div className="px-4 mb-1.5 flex items-center justify-between">
          <p style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 700 }}>Categories</p>
          <button onClick={() => navigate("/contributor/destinations")} style={{ background: "none", border: "none", cursor: "pointer", color: "#3a7d44", fontSize: "0.7rem", fontWeight: 600 }}>
            View All →
          </button>
        </div>
        <div className="scrollbar-hide" style={{ display: "flex", gap: "8px", overflowX: "auto", padding: "0 16px 4px" }}>
          {CATEGORIES.map((cat) => (
            <motion.button
              key={cat.slug}
              whileTap={{ scale: 0.9 }}
              onClick={() => navigate(`/contributor/upload/${placeSlug}/${cat.slug}`)}
              style={{
                flexShrink: 0, width: "68px", height: "68px", borderRadius: "12px",
                background: "rgba(255,255,255,0.09)", border: "1px solid rgba(255,255,255,0.15)",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                gap: "3px", cursor: "pointer",
              }}
            >
              <span style={{ fontSize: "1.3rem" }}>{cat.icon}</span>
              <span style={{ color: "#fff", fontSize: "0.52rem", fontWeight: 600, textAlign: "center", lineHeight: 1.2 }}>{cat.label}</span>
            </motion.button>
          ))}
        </div>
      </div>

      <ContributorBottomNav />
    </motion.div>
  );
}
