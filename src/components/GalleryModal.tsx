import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { X, ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { logEvent } from "@/lib/analytics";
import { useAuth } from "@/context/AuthContext";

interface Place {
  id: string;
  name: string;
  tagline: string;
  img: string;
}

interface MediaItem {
  id: string;
  url: string;
  type: "photo" | "video";
  caption: string;
  // §7 — needed to wire up the Book Now button's sessionStorage contract.
  lat?: number;
  lng?: number;
  placeSlug?: string;
  province?: string;
}

interface GalleryModalProps {
  place: Place | null;
  onClose: () => void;
}

export default function GalleryModal({ place, onClose }: GalleryModalProps) {
  const { user, previewingAsGuest } = useAuth();
  const [, navigate] = useLocation();
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragDirection, setDragDirection] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isDragging = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const loggedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!place) { setMedia([]); loggedRef.current = null; return; }
    setLoading(true);
    setImgIndex(0);
    setPaused(false);
    // Reset so reopening the same place logs again
    loggedRef.current = null;
    getDocs(
      query(
        collection(db, "placeMedia"),
        where("placeSlug", "==", place.id),
        where("section", "==", "featured"),
      )
    ).then((snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        url: d.data().url as string,
        type: (d.data().type ?? "photo") as "photo" | "video",
        caption: (d.data().caption ?? "") as string,
        lat: d.data().lat as number | undefined,
        lng: d.data().lng as number | undefined,
        placeSlug: d.data().placeSlug as string | undefined,
        province: d.data().province as string | undefined,
      }));
      setMedia(items);
      // §1.2 — log gallery_open on each placeMedia item (spec: per item, not per place)
      items.forEach((item) => {
        logEvent("placeMedia", item.id, "gallery_open", user?.uid ?? "anonymous");
      });
      loggedRef.current = place.id;
    }).catch(() => setMedia([])).finally(() => setLoading(false));
  }, [place?.id]);

  // §8 — photos advance on a 10s timer; videos are not on a timer at all —
  // they advance via the onEnded handler wired to the <video> element below,
  // exactly when playback finishes.
  useEffect(() => {
    if (!place || paused || media.length <= 1) return;
    const current = media[imgIndex];
    if (current?.type === "video") return;
    timerRef.current = setInterval(() => {
      setDragDirection(-1);
      setImgIndex((prev) => (prev + 1) % media.length);
    }, 10000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [place, paused, media, imgIndex]);

  const handleVideoEnded = () => {
    if (media.length <= 1) return;
    setDragDirection(-1);
    setImgIndex((prev) => (prev + 1) % media.length);
  };

  const pauseTemporarily = () => {
    setPaused(true);
    if (timerRef.current) clearInterval(timerRef.current);
    setTimeout(() => setPaused(false), 8000);
  };

  const prev = () => {
    pauseTemporarily();
    setDragDirection(1);
    setImgIndex((i) => (i - 1 + media.length) % media.length);
  };

  const next = () => {
    pauseTemporarily();
    setDragDirection(-1);
    setImgIndex((i) => (i + 1) % media.length);
  };

  const handleImgTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isDragging.current = false;
  };

  const handleImgTouchMove = (e: React.TouchEvent) => {
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (Math.abs(dx) > 8) isDragging.current = true;
    if (isDragging.current && Math.abs(dx) > Math.abs(dy)) e.preventDefault();
  };

  const handleImgTouchEnd = (e: React.TouchEvent) => {
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 40) { dx < 0 ? next() : prev(); }
  };

  const slideVariants = {
    enter: (dir: number) => ({ x: dir < 0 ? "100%" : "-100%", opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: dir < 0 ? "-100%" : "100%", opacity: 0 }),
  };

  const currentItem = media[imgIndex];

  return (
    <AnimatePresence>
      {place && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[100] flex items-center justify-center"
          style={{ maxWidth: "430px", margin: "0 auto" }}
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.88, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.88, opacity: 0 }}
            transition={{ type: "spring", damping: 24, stiffness: 320 }}
            className="relative w-full h-full flex flex-col"
            style={{ background: "#000", overflow: "hidden" }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              data-testid="button-gallery-close"
              onClick={onClose}
              className="absolute top-4 right-4 z-20 glass-card flex items-center justify-center"
              style={{ width: "36px", height: "36px", borderRadius: "50%" }}
            >
              <X size={18} className="text-white" />
            </button>

            <div
              className="flex-1 relative overflow-hidden"
              onTouchStart={handleImgTouchStart}
              onTouchMove={handleImgTouchMove}
              onTouchEnd={handleImgTouchEnd}
              style={{ touchAction: "pan-y" }}
            >
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div style={{ width: "32px", height: "32px", borderRadius: "50%", border: "3px solid rgba(255,255,255,0.2)", borderTopColor: "#3a7d44" }} className="animate-spin" />
                </div>
              )}

              {!loading && media.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <ImageOff size={40} style={{ color: "rgba(255,255,255,0.2)" }} />
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.85rem" }}>{place.name}</p>
                  <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "0.72rem" }}>No photos uploaded yet</p>
                </div>
              )}

              {!loading && media.length > 0 && (
                <AnimatePresence initial={false} custom={dragDirection} mode="wait">
                  {currentItem.type === "video" ? (
                    <motion.div
                      key={`video-${imgIndex}`}
                      custom={dragDirection}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.32, ease: "easeInOut" }}
                      style={{ position: "absolute", inset: 0 }}
                    >
                      <video
                        ref={videoRef}
                        src={currentItem.url}
                        controls
                        autoPlay
                        playsInline
                        onEnded={handleVideoEnded}
                        style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000" }}
                      />
                    </motion.div>
                  ) : (
                    <motion.img
                      key={`img-${imgIndex}`}
                      src={currentItem.url}
                      alt={currentItem.caption || place.name}
                      custom={dragDirection}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.32, ease: "easeInOut" }}
                      className="w-full h-full object-cover"
                      style={{ position: "absolute", inset: 0 }}
                      draggable={false}
                    />
                  )}
                </AnimatePresence>
              )}

              <div
                style={{
                  position: "absolute", inset: 0,
                  background: "linear-gradient(to top, rgba(0,0,0,0.72) 0%, transparent 50%)",
                  pointerEvents: "none", zIndex: 5,
                }}
              />

              {media.length > 1 && (
                <>
                  <button onClick={prev} className="absolute left-3 top-1/2 -translate-y-1/2 glass-card flex items-center justify-center" style={{ width: "36px", height: "36px", borderRadius: "50%", zIndex: 10 }}>
                    <ChevronLeft size={18} className="text-white" />
                  </button>
                  <button onClick={next} className="absolute right-3 top-1/2 -translate-y-1/2 glass-card flex items-center justify-center" style={{ width: "36px", height: "36px", borderRadius: "50%", zIndex: 10 }}>
                    <ChevronRight size={18} className="text-white" />
                  </button>
                </>
              )}

              {media.length > 0 && (
                <div className="absolute top-4 left-4" style={{ background: "rgba(0,0,0,0.5)", borderRadius: "10px", padding: "3px 10px", zIndex: 10 }}>
                  <span style={{ color: "#fff", fontSize: "0.7rem" }}>{imgIndex + 1} / {media.length}</span>
                </div>
              )}

              {/* §7 — Book Now pill over the currently-shown image, same style/contract as Explore.tsx cards */}
              {currentItem && (() => {
                // §item5 — Book Now is hidden/disabled entirely while previewing as guest.
                const canBook = !previewingAsGuest && currentItem.lat != null && currentItem.lng != null;
                return (
                  <button
                    disabled={!canBook}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!canBook) return;
                      sessionStorage.setItem("bookings_filter", JSON.stringify({
                        type: "place",
                        name: currentItem.placeSlug ?? currentItem.province,
                        lat: currentItem.lat,
                        lng: currentItem.lng,
                      }));
                      navigate("/bookings");
                    }}
                    style={{
                      position: "absolute", bottom: "78px", right: "14px", zIndex: 15,
                      padding: "5px 12px",
                      background: canBook ? "rgba(0,0,0,0.5)" : "rgba(0,0,0,0.3)",
                      backdropFilter: "blur(6px)",
                      border: `1px solid ${canBook ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.1)"}`,
                      borderRadius: "20px", color: canBook ? "#fff" : "rgba(255,255,255,0.35)",
                      fontSize: "0.68rem", fontWeight: 700, cursor: canBook ? "pointer" : "not-allowed",
                    }}
                  >
                    Book Now
                  </button>
                );
              })()}

              <div className="absolute bottom-0 left-0 right-0 p-5" style={{ zIndex: 10 }}>
                <h2 className="text-white font-bold text-xl">{place.name}</h2>
                {currentItem?.caption ? (
                  <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "0.8rem", marginTop: "4px" }}>{currentItem.caption}</p>
                ) : (
                  <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.75rem", marginTop: "4px" }}>{place.tagline}</p>
                )}
              </div>
            </div>

            {media.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 py-3" style={{ background: "#0a0a0a" }}>
                {media.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => { setDragDirection(i > imgIndex ? -1 : 1); setImgIndex(i); pauseTemporarily(); }}
                    style={{
                      width: i === imgIndex ? "20px" : "6px", height: "6px",
                      borderRadius: item.type === "video" ? "2px" : "3px",
                      background: i === imgIndex ? "#3a7d44" : "rgba(255,255,255,0.3)",
                      transition: "all 0.3s ease", border: "none", cursor: "pointer",
                    }}
                  />
                ))}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
