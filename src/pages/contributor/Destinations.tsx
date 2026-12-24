import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { doc, getDoc } from "firebase/firestore";
import { motion } from "framer-motion";
import ContributorHeader from "@/components/ContributorHeader";
import ContributorBottomNav from "@/components/ContributorBottomNav";
import PlaceChips from "@/components/PlaceChips";
import { useAuth } from "@/context/AuthContext";
import { PROVINCES, PROVINCE_PLACES } from "@/data/zambia";
import { CATEGORIES } from "@/data/categories";
import { getProvinceIdFromName } from "@/lib/contributorMap";
import { db } from "@/lib/firebase";

export default function ContributorDestinations() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [activePlaceIdx, setActivePlaceIdx] = useState(0);
  const [provinceImageUrl, setProvinceImageUrl] = useState("");

  const provinceId = useMemo(() => getProvinceIdFromName(user?.province), [user?.province]);
  const province = PROVINCES.find((p) => p.id === provinceId);
  const places = useMemo(() => (provinceId ? (PROVINCE_PLACES[provinceId] ?? []) : []), [provinceId]);
  const activePlace = places[activePlaceIdx];

  useEffect(() => {
    if (!provinceId) return;
    getDoc(doc(db, "provinces", provinceId)).then((snap) => {
      if (snap.exists()) setProvinceImageUrl(snap.data().profileImageUrl ?? "");
    });
  }, [provinceId]);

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
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.62)", zIndex: 1 }} />

      <ContributorHeader />

      {/* Fixed top section — province title + chips do NOT scroll */}
      <div
        style={{
          position: "absolute", top: "72px", left: 0, right: 0,
          zIndex: 3, paddingTop: "10px",
        }}
      >
        <div className="px-4 mb-3">
          <h1 style={{ color: "#fff", fontSize: "1.35rem", fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.02em", textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>
            {user?.province ?? province?.name}
          </h1>
        </div>

        {places.length > 0 && (
          <div className="mb-3">
            <PlaceChips places={places} activeIndex={activePlaceIdx} onSelect={setActivePlaceIdx} />
          </div>
        )}
      </div>

      {/* Scrollable category grid only — padded top to clear fixed section */}
      <div
        className="page-scroll scrollbar-hide"
        style={{
          position: "absolute", inset: 0, zIndex: 2,
          paddingTop: places.length > 0 ? "172px" : "140px",
          paddingBottom: "80px",
        }}
      >
        <div className="px-4 grid grid-cols-2 gap-3">
          {CATEGORIES.map((cat) => (
            <motion.button
              key={cat.slug}
              whileTap={{ scale: 0.95 }}
              onClick={() => activePlace && navigate(`/contributor/upload/${activePlace.id}/${cat.slug}`)}
              style={{
                borderRadius: "18px", overflow: "hidden", position: "relative",
                background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)",
                height: "155px", display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center", gap: "10px",
                cursor: "pointer",
              }}
            >
              <span style={{ fontSize: "2.8rem", lineHeight: 1 }}>{cat.icon}</span>
              <span style={{ color: "#fff", fontSize: "0.9rem", fontWeight: 700 }}>{cat.label}</span>
            </motion.button>
          ))}
        </div>
      </div>

      <ContributorBottomNav />
    </motion.div>
  );
}
