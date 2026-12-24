import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Camera, Check, Loader2, Video as VideoIcon, X } from "lucide-react";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import Header from "@/components/Header";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import { getVideoDuration, uploadToCloudinary } from "@/lib/cloudinary";

const AMENITIES = ["Wi-Fi", "AC", "TV", "Breakfast", "Ensuite Bathroom", "Balcony", "Mini Fridge", "Room Service", "Safe", "Heater"];
const MAX_VIDEO_SECONDS = 10;
type Media = { type: "image" | "video"; url: string };
type ExistingMedia = Media & { removed?: boolean };

export default function EditRoom() {
  const { user } = useAuth();
  const { roomId } = useParams<{ roomId: string }>();
  const [, navigate] = useLocation();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [amenities, setAmenities] = useState<Record<string, boolean>>({});
  const [existing, setExisting] = useState<ExistingMedia[]>([]);
  const [newFiles, setNewFiles] = useState<Array<{ type: "image" | "video"; file: File; preview: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!roomId) return;
    getDoc(doc(db, "rooms", roomId)).then((snap) => {
      if (!snap.exists()) { setError("Room not found."); return; }
      const data = snap.data() as any;
      setName(data.name ?? "");
      setPrice(String(data.price ?? ""));
      setDescription(data.description ?? "");
      setAmenities(data.amenities ?? {});
      const media: Media[] = data.media?.length ? data.media : [
        ...(data.photoUrls ?? []).map((url: string) => ({ type: "image" as const, url })),
        ...(data.videoUrls ?? []).map((url: string) => ({ type: "video" as const, url })),
      ];
      setExisting(media);
    }).catch(() => setError("Could not load room.")).finally(() => setLoading(false));
  }, [roomId]);

  const addFiles = async (files: FileList | null, type: "image" | "video") => {
    if (!files) return;
    for (const file of Array.from(files)) {
      if (type === "video") {
        try {
          const duration = await getVideoDuration(file);
          if (duration > MAX_VIDEO_SECONDS) { setError(`Videos must be ${MAX_VIDEO_SECONDS} seconds or less.`); continue; }
        } catch { /* allow upload if metadata is unavailable */ }
      }
      setNewFiles((current) => [...current, { type, file, preview: URL.createObjectURL(file) }]);
    }
  };

  const save = async () => {
    if (!roomId || !user || !name.trim() || !price) { setError("Room name and price are required."); return; }
    setSaving(true); setError("");
    try {
      const uploaded: Media[] = [];
      for (const item of newFiles) {
        const result = await uploadToCloudinary(item.file, "kuchalo_room_media");
        uploaded.push({ type: item.type, url: result.url });
      }
      const media = [...existing.filter((item) => !item.removed).map(({ type, url }) => ({ type, url })), ...uploaded];
      await updateDoc(doc(db, "rooms", roomId), {
        name: name.trim(), price: Number(price), description, amenities, media,
        photoUrls: media.filter((item) => item.type === "image").map((item) => item.url),
        videoUrls: media.filter((item) => item.type === "video").map((item) => item.url),
        imageUrl: media.find((item) => item.type === "image")?.url ?? "",
        updatedAt: new Date(),
      });
      navigate("/business/manage-rooms");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save room.");
    } finally { setSaving(false); }
  };

  if (loading) return <div className="page-container flex items-center justify-center" style={{ maxWidth: "430px", margin: "0 auto" }}><Loader2 color="#7fd88a" className="animate-spin" /></div>;

  return <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
    <div style={{ position: "absolute", inset: 0, background: "#0a0a0a" }} />
    <Header />
    <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, paddingTop: "82px", paddingBottom: "32px" }}>
      <div className="px-4 mb-4 flex items-center gap-2"><button onClick={() => navigate("/business/manage-rooms")} style={{ background: "none", border: "none" }}><ArrowLeft size={18} color="#fff" /></button><h1 style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>Edit Room</h1></div>
      <div className="px-4 flex flex-col gap-4">
        <Field label="Room Name"><input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} /></Field>
        <Field label="Price per Night"><input value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} style={inputStyle} /></Field>
        <Field label="Description"><textarea value={description} onChange={(e) => setDescription(e.target.value)} style={{ ...inputStyle, height: "72px", paddingTop: "10px" }} /></Field>
        <Field label="Amenities"><div className="flex gap-2 overflow-x-auto scrollbar-hide">{AMENITIES.map((a) => <button key={a} onClick={() => setAmenities((v) => ({ ...v, [a]: !v[a] }))} style={{ flexShrink: 0, padding: "7px 12px", borderRadius: "9px", border: "none", background: amenities[a] ? "#3a7d44" : "rgba(255,255,255,0.08)", color: "#fff", fontSize: "0.7rem" }}>{amenities[a] ? <Check size={11} style={{ display: "inline", marginRight: 3 }} /> : null}{a}</button>)}</div></Field>
        <Field label="Current media"><div className="flex gap-2 overflow-x-auto">{existing.map((item, i) => <div key={`${item.url}-${i}`} style={{ position: "relative", width: "82px", height: "68px", flexShrink: 0, opacity: item.removed ? 0.3 : 1 }}>{item.type === "video" ? <video src={item.url} muted style={mediaStyle} /> : <img src={item.url} alt="" style={mediaStyle} />}<button onClick={() => setExisting((v) => v.map((x, n) => n === i ? { ...x, removed: !x.removed } : x))} style={removeStyle}><X size={11} color="#fff" /></button></div>)}</div></Field>
        <Field label="Add photos"><input type="file" accept="image/*" multiple onChange={(e) => addFiles(e.target.files, "image")} style={{ color: "#fff" }} /></Field>
        <Field label={`Add videos (max ${MAX_VIDEO_SECONDS}s)`}><input type="file" accept="video/*" multiple onChange={(e) => addFiles(e.target.files, "video")} style={{ color: "#fff" }} /></Field>
        {newFiles.length > 0 && <div className="flex gap-2 overflow-x-auto">{newFiles.map((item, i) => <div key={i} style={{ width: "82px", height: "68px", flexShrink: 0 }}>{item.type === "video" ? <video src={item.preview} muted style={mediaStyle} /> : <img src={item.preview} alt="" style={mediaStyle} />}</div>)}</div>}
        {error && <p style={{ color: "#e05a5a", fontSize: "0.72rem" }}>{error}</p>}
        <button onClick={save} disabled={saving} style={{ height: "46px", border: "none", borderRadius: "12px", background: "#3a7d44", color: "#fff", fontWeight: 700 }}>{saving ? "Saving…" : "Save Room"}</button>
      </div>
    </div>
  </div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div><p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "7px" }}>{label}</p>{children}</div>; }
const inputStyle = { width: "100%", boxSizing: "border-box" as const, minHeight: "42px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.08)", color: "#fff", padding: "0 11px", outline: "none", fontSize: "16px" };
const mediaStyle = { width: "100%", height: "100%", objectFit: "cover" as const, borderRadius: "9px" };
const removeStyle = { position: "absolute" as const, top: 3, right: 3, width: "19px", height: "19px", border: "none", borderRadius: "50%", background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center" };