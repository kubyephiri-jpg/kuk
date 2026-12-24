import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Camera, Video as VideoIcon, Loader2, X } from "lucide-react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import Header from "@/components/Header";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import { uploadToCloudinary, getVideoDuration } from "@/lib/cloudinary";

const AMENITIES = ["Wi-Fi", "AC", "TV", "Breakfast", "Ensuite Bathroom", "Balcony", "Mini Fridge", "Room Service", "Safe", "Heater"];
const MAX_PHOTOS = 5;
const MAX_VIDEOS = 2;
const MAX_VIDEO_SECONDS = 10;

export default function AddRoom() {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [description, setDescription] = useState("");
  const [amenities, setAmenities] = useState<Record<string, boolean>>({});
  const [photoSlots, setPhotoSlots] = useState<Array<{ file: File; preview: string } | null>>(Array(MAX_PHOTOS).fill(null));
  const [videoSlots, setVideoSlots] = useState<Array<{ file: File; preview: string } | null>>(Array(MAX_VIDEOS).fill(null));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const toggleAmenity = (a: string) => setAmenities((prev) => ({ ...prev, [a]: !prev[a] }));

  const handlePhotoSelect = (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoSlots((prev) => {
      const next = [...prev];
      next[idx] = { file, preview: URL.createObjectURL(file) };
      return next;
    });
    e.target.value = "";
  };

  const removePhoto = (idx: number) => {
    setPhotoSlots((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
  };

  const handleVideoSelect = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const duration = await getVideoDuration(file);
      if (duration > MAX_VIDEO_SECONDS) {
        setError(`That video is ${duration.toFixed(1)}s long. Videos must be ${MAX_VIDEO_SECONDS} seconds or less.`);
        e.target.value = "";
        return;
      }
    } catch {
      // If duration can't be read, allow it through rather than blocking upload.
    }
    setVideoSlots((prev) => {
      const next = [...prev];
      next[idx] = { file, preview: URL.createObjectURL(file) };
      return next;
    });
    e.target.value = "";
  };

  const removeVideo = (idx: number) => {
    setVideoSlots((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
  };

  const handleSubmit = async () => {
    setError("");
    if (!name || !price) {
      setError("Please fill in the room name and price");
      return;
    }
    if (!user) return;
    setSubmitting(true);
    try {
      const photoFiles = photoSlots.filter((s): s is { file: File; preview: string } => !!s);
      const videoFiles = videoSlots.filter((s): s is { file: File; preview: string } => !!s);

      const uploadedMedia: Array<{ type: "image" | "video"; url: string }> = [];
      await Promise.all([
        ...photoFiles.map(async (s) => {
          const uploaded = await uploadToCloudinary(s.file, "kuchalo_room_media");
          uploadedMedia.push({ type: "image", url: uploaded.url });
        }),
        ...videoFiles.map(async (s) => {
          const uploaded = await uploadToCloudinary(s.file, "kuchalo_room_media");
          uploadedMedia.push({ type: "video", url: uploaded.url });
        }),
      ]);
      const uploadedPhotos = uploadedMedia.filter((item) => item.type === "image").map((item) => item.url);
      const uploadedVideos = uploadedMedia.filter((item) => item.type === "video").map((item) => item.url);

      await addDoc(collection(db, "rooms"), {
        businessId: user.uid,
        name,
        price: Number(price),
        // `capacity` = max guests per room (sleeping capacity).
        // `unitsAvailable` = how many rooms of this type exist.
        // Both default to the quantity value entered by the business.
        capacity: Number(quantity) || 1,
        unitsAvailable: Number(quantity) || 1,
        description,
        amenities,
        photoUrls: uploadedPhotos,
        videoUrls: uploadedVideos,
        media: uploadedMedia,
        imageUrl: uploadedPhotos[0] ?? "",
        available: true,
        createdAt: serverTimestamp(),
      });
      navigate("/business/manage-rooms");
    } catch {
      setError("Could not add room. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "#0a0a0a", zIndex: 0 }} />
      <Header />

      <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "32px" }}>
        <div className="px-4 mb-4 flex items-center gap-2">
          <button data-testid="button-back" onClick={() => navigate("/business/profile")} style={{ background: "none", border: "none", cursor: "pointer" }}>
            <ArrowLeft size={18} color="#fff" />
          </button>
          <h1 style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>Add Room Type</h1>
        </div>

        <div className="px-4 flex flex-col gap-4">
          <div>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px" }}>Room Name *</p>
            <div style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "12px", height: "44px", display: "flex", alignItems: "center", padding: "0 12px" }}>
              <input data-testid="input-room-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Deluxe King Room" style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "16px" }} />
            </div>
          </div>

          <div>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px" }}>Description</p>
            <textarea
              data-testid="input-room-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A spacious suite featuring a king bed, balcony, and city view."
              rows={3}
              style={{ width: "100%", background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "12px", padding: "10px 12px", color: "#fff", fontSize: "16px", outline: "none", resize: "none" }}
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px" }}>Price per Night *</p>
              <div style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "12px", height: "44px", display: "flex", alignItems: "center", padding: "0 12px" }}>
                <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.78rem", marginRight: "4px" }}>K</span>
                <input data-testid="input-room-price" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} placeholder="4,500" style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "16px" }} />
              </div>
            </div>
            <div style={{ width: "120px" }}>
              <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px" }}>How many rooms of this type are available? *</p>
              <div style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "12px", height: "44px", display: "flex", alignItems: "center", padding: "0 12px" }}>
                <input data-testid="input-room-quantity" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ""))} style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "16px" }} />
              </div>
            </div>
          </div>

          <div>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px" }}>Amenities</p>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {AMENITIES.map((a) => (
                <button
                  key={a}
                  data-testid={`option-room-amenity-${a.toLowerCase().replace(/\s+/g, "-")}`}
                  onClick={() => toggleAmenity(a)}
                  style={{
                    flexShrink: 0, padding: "7px 14px", borderRadius: "10px", fontSize: "0.72rem",
                    background: amenities[a] ? "#3a7d44" : "rgba(255,255,255,0.08)",
                    border: amenities[a] ? "none" : "1px solid rgba(255,255,255,0.15)",
                    color: amenities[a] ? "#fff" : "rgba(255,255,255,0.7)",
                    cursor: "pointer", whiteSpace: "nowrap",
                  }}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px" }}>Room Photos</p>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {photoSlots.map((slot, i) => (
                <div key={i} style={{ position: "relative", width: "78px", height: "78px", flexShrink: 0 }}>
                  {slot ? (
                    <>
                      <img src={slot.preview} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "10px" }} />
                      <button
                        data-testid={`button-remove-photo-${i}`}
                        onClick={() => removePhoto(i)}
                        style={{ position: "absolute", top: 3, right: 3, background: "rgba(0,0,0,0.6)", border: "none", borderRadius: "50%", width: "18px", height: "18px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                      >
                        <X size={10} color="#fff" />
                      </button>
                    </>
                  ) : (
                    <label
                      htmlFor={`room-photo-${i}`}
                      className="glass-card flex flex-col items-center justify-center"
                      style={{ width: "100%", height: "100%", borderRadius: "10px", cursor: "pointer" }}
                    >
                      <Camera size={16} style={{ color: "rgba(255,255,255,0.5)" }} />
                      <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.55rem", marginTop: "2px" }}>Add Photo</span>
                    </label>
                  )}
                  <input data-testid={`input-room-photo-${i}`} id={`room-photo-${i}`} type="file" accept="image/*" onChange={(e) => handlePhotoSelect(i, e)} style={{ display: "none" }} />
                </div>
              ))}
            </div>
          </div>

          <div>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px" }}>Room Videos (max {MAX_VIDEO_SECONDS}s each)</p>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {videoSlots.map((slot, i) => (
                <div key={i} style={{ position: "relative", width: "110px", height: "78px", flexShrink: 0 }}>
                  {slot ? (
                    <>
                      <video src={slot.preview} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "10px" }} muted />
                      <button
                        data-testid={`button-remove-video-${i}`}
                        onClick={() => removeVideo(i)}
                        style={{ position: "absolute", top: 3, right: 3, background: "rgba(0,0,0,0.6)", border: "none", borderRadius: "50%", width: "18px", height: "18px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                      >
                        <X size={10} color="#fff" />
                      </button>
                    </>
                  ) : (
                    <label
                      htmlFor={`room-video-${i}`}
                      className="glass-card flex flex-col items-center justify-center"
                      style={{ width: "100%", height: "100%", borderRadius: "10px", cursor: "pointer" }}
                    >
                      <VideoIcon size={16} style={{ color: "rgba(255,255,255,0.5)" }} />
                      <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.55rem", marginTop: "2px" }}>Add Video</span>
                    </label>
                  )}
                  <input data-testid={`input-room-video-${i}`} id={`room-video-${i}`} type="file" accept="video/*" onChange={(e) => handleVideoSelect(i, e)} style={{ display: "none" }} />
                </div>
              ))}
            </div>
          </div>

          {error && <p style={{ color: "#e05a5a", fontSize: "0.7rem" }}>{error}</p>}

          <button
            data-testid="button-save-room"
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center justify-center gap-2"
            style={{ background: "#3a7d44", border: "none", borderRadius: "12px", height: "48px", color: "#fff", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer", opacity: submitting ? 0.7 : 1 }}
          >
            {submitting && <Loader2 size={16} className="animate-spin" />}
            {submitting ? "Saving..." : "Save Room"}
          </button>
        </div>
      </div>
    </div>
  );
}
