import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Camera, Heart, Loader2, Plus } from "lucide-react";
import { doc, getDoc, getDocs, collection, setDoc, query, where } from "firebase/firestore";
import { motion } from "framer-motion";
import ContributorHeader from "@/components/ContributorHeader";
import ContributorBottomNav from "@/components/ContributorBottomNav";
import { useAuth } from "@/context/AuthContext";
import { PROVINCES, PROVINCE_PLACES } from "@/data/zambia";
import { getProvinceIdFromName } from "@/lib/contributorMap";
import { db } from "@/lib/firebase";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { geocodeText } from "@/lib/geocode";
import { backfillGeocodeForContributor } from "@/lib/backfillGeocode";

const CARD_W = 130;
const CARD_GAP = 10;
const CARD_STEP = CARD_W + CARD_GAP;

export default function ContributorDashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const provinceId = useMemo(() => getProvinceIdFromName(user?.province), [user?.province]);
  const places = useMemo(() => (provinceId ? (PROVINCE_PLACES[provinceId] ?? []) : []), [provinceId]);

  const [provinceImageUrl, setProvinceImageUrl] = useState("");
  const [uploadingProvince, setUploadingProvince] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [backfilling, setBackfilling] = useState(false);
  const [backfillMsg, setBackfillMsg] = useState("");

  const runBackfill = async () => {
    if (!provinceId || !user?.uid) return;
    setBackfilling(true);
    setBackfillMsg("");
    try {
      const result = await backfillGeocodeForContributor(user.uid, provinceId, user.province ?? "");
      setBackfillMsg(`Updated ${result.provinces + result.places + result.placeMedia} record(s).`);
    } catch {
      setBackfillMsg("Backfill failed — try again later.");
    } finally {
      setBackfilling(false);
    }
  };

  // §4 — real mainImageUrl per place from Firestore (blank if not uploaded)
  const [placeImages, setPlaceImages] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!provinceId) return;
    getDoc(doc(db, "provinces", provinceId)).then((snap) => {
      if (snap.exists()) setProvinceImageUrl(snap.data().profileImageUrl ?? "");
    });
  }, [provinceId]);

  // §4 — fetch mainImageUrl for each place in this province
  useEffect(() => {
    if (places.length === 0) return;
    Promise.all(places.map((p) => getDoc(doc(db, "places", p.id)))).then((snaps) => {
      const map: Record<string, string> = {};
      snaps.forEach((snap, i) => {
        if (snap.exists()) map[places[i].id] = snap.data().mainImageUrl ?? "";
      });
      setPlaceImages(map);
    }).catch(() => {});
  }, [places]);

  const handleProvinceImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !provinceId) return;
    setUploadingProvince(true);
    try {
      const uploaded = await uploadToCloudinary(file, "kuchalo_province_photos");
      const provinceName = PROVINCES.find((p) => p.id === provinceId)?.name ?? user?.province ?? "";
      const geo = await geocodeText(`${provinceName}, Zambia`);
      await setDoc(doc(db, "provinces", provinceId), {
        profileImageUrl: uploaded.url, publicId: uploaded.publicId,
        ...(geo ? { address: geo.formatted, lat: geo.lat, lng: geo.lng } : {}),
      }, { merge: true });
      setProvinceImageUrl(uploaded.url);
    } finally {
      setUploadingProvince(false);
      e.target.value = "";
    }
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollLeft / CARD_STEP);
    setActiveIndex(Math.max(0, Math.min(idx, places.length - 1)));
  };

  const scrollToIndex = (idx: number) => {
    scrollRef.current?.scrollTo({ left: idx * CARD_STEP, behavior: "smooth" });
    setActiveIndex(idx);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22 }}
      className="relative page-container"
      style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}
    >
      {/* Background — uploaded province image only, no blur, no stock fallback */}
      {provinceImageUrl && (
        <div
          style={{
            position: "absolute", inset: 0,
            backgroundImage: `url(${provinceImageUrl})`,
            backgroundSize: "cover", backgroundPosition: "center", zIndex: 0,
          }}
        />
      )}
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.58)", zIndex: 1 }} />

      <ContributorHeader />

      <div
        className="page-scroll scrollbar-hide"
        style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}
      >
        <div className="px-4 mb-3">
          <h1 style={{ color: "#fff", fontSize: "1.35rem", fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.02em", textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>
            {user?.province ?? "Your Province"}
          </h1>
        </div>

        {/* Province image upload */}
        <div className="px-4 mb-4">
          <label
            htmlFor="province-image-input"
            style={{
              display: "block", borderRadius: "14px", overflow: "hidden",
              background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.13)",
              cursor: uploadingProvince ? "default" : "pointer", height: "130px", position: "relative",
            }}
          >
            {provinceImageUrl ? (
              <>
                <img src={provinceImageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.25)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "rgba(58,125,68,0.85)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Camera size={14} color="#fff" />
                  </div>
                </div>
                <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "8px 12px", background: "linear-gradient(transparent, rgba(0,0,0,0.65))" }}>
                  <p style={{ color: "#fff", fontWeight: 700, fontSize: "0.82rem" }}>{user?.province}</p>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-1.5">
                {uploadingProvince ? (
                  <Loader2 size={24} style={{ color: "#3a7d44" }} className="animate-spin" />
                ) : (
                  <div style={{ position: "relative" }}>
                    <div style={{ width: "46px", height: "46px", borderRadius: "50%", background: "rgba(58,125,68,0.25)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Camera size={22} style={{ color: "#3a7d44" }} />
                    </div>
                    <div style={{ position: "absolute", bottom: -2, right: -2, width: "16px", height: "16px", borderRadius: "50%", background: "#3a7d44", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Plus size={10} color="#fff" strokeWidth={3} />
                    </div>
                  </div>
                )}
                <p style={{ color: "#fff", fontWeight: 600, fontSize: "0.8rem" }}>Add Photo</p>
                <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.65rem" }}>Tap to upload</p>
              </div>
            )}
          </label>
          <input id="province-image-input" type="file" accept="image/*" onChange={handleProvinceImagePick} disabled={uploadingProvince} style={{ display: "none" }} />
        </div>

        {/* One-time address backfill for existing uploads missing geocoded address */}
        <div className="px-4 mb-4 flex items-center justify-between">
          <button
            onClick={runBackfill}
            disabled={backfilling}
            style={{
              background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "8px", padding: "6px 12px", color: "rgba(255,255,255,0.65)",
              fontSize: "0.65rem", fontWeight: 600, cursor: backfilling ? "default" : "pointer",
            }}
          >
            {backfilling ? "Backfilling addresses..." : "Backfill missing addresses"}
          </button>
          {backfillMsg && <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.62rem" }}>{backfillMsg}</p>}
        </div>

        {/* Place list + horizontal cards — §4: real images from Firestore, blank if none */}
        {places.length > 0 && (
          <div style={{ display: "flex", gap: "10px", alignItems: "center", marginTop: "8px" }}>
            {/* Left nav */}
            <div className="flex flex-col" style={{ flexShrink: 0, paddingLeft: "10px", paddingRight: "4px", gap: "6px" }}>
              {places.map((place, i) => (
                <button
                  key={place.id}
                  onClick={() => scrollToIndex(i)}
                  className="flex items-center gap-1.5 text-left"
                  style={{ background: "none", border: "none", cursor: "pointer" }}
                >
                  {activeIndex === i ? (
                    <span style={{ display: "block", width: "3px", height: "14px", background: "#3a7d44", borderRadius: "2px", flexShrink: 0 }} />
                  ) : (
                    <Heart size={10} style={{ color: "rgba(255,255,255,0.4)", flexShrink: 0 }} />
                  )}
                  <span
                    style={{
                      fontSize: "0.67rem",
                      color: activeIndex === i ? "#3a7d44" : "rgba(255,255,255,0.6)",
                      fontWeight: activeIndex === i ? 600 : 400,
                      lineHeight: 1.3, transition: "color 0.3s",
                      whiteSpace: "nowrap", maxWidth: "72px",
                      overflow: "hidden", textOverflow: "ellipsis",
                    }}
                  >
                    {place.name}
                  </span>
                </button>
              ))}
            </div>

            {/* Horizontal scrolling cards — real images, blank if none */}
            <div
              ref={scrollRef}
              className="scrollbar-hide"
              onScroll={handleScroll}
              style={{
                display: "flex", gap: `${CARD_GAP}px`, overflowX: "auto",
                scrollSnapType: "x mandatory", flex: 1, paddingRight: "16px",
                paddingTop: "6px", paddingBottom: "6px",
              }}
            >
              {places.map((place, i) => {
                const imgSrc = placeImages[place.id];
                return (
                  <motion.button
                    key={place.id}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => navigate(`/contributor/place/${place.id}`)}
                    style={{
                      flexShrink: 0,
                      width: `${CARD_W}px`,
                      height: `${Math.round(CARD_W * 0.82)}px`,
                      borderRadius: "14px", overflow: "hidden", scrollSnapAlign: "start",
                      position: "relative", cursor: "pointer", border: "none",
                      background: "rgba(255,255,255,0.06)",
                      transform: activeIndex === i ? "scale(1.06)" : "scale(1)",
                      transition: "transform 0.3s ease",
                      boxShadow: activeIndex === i ? "inset 0 0 0 2.5px #3a7d44, 0 4px 16px rgba(58,125,68,0.35)" : "none",
                    }}
                  >
                    {imgSrc ? (
                      <>
                        <img src={imgSrc} alt={place.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(transparent 40%, rgba(0,0,0,0.7))" }} />
                      </>
                    ) : (
                      /* blank — no image, no stock fallback */
                      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ color: "rgba(255,255,255,0.18)", fontSize: "0.58rem" }}>No photo</span>
                      </div>
                    )}
                    <p style={{ position: "absolute", bottom: "7px", left: "8px", right: "8px", color: "#fff", fontSize: "0.67rem", fontWeight: 700, lineHeight: 1.2 }}>
                      {place.name}
                    </p>
                  </motion.button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <ContributorBottomNav />
    </motion.div>
  );
}
