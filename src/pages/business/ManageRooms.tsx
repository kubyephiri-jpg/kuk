import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Plus, BedDouble, Trash2, Pencil, X, Check, Loader2 } from "lucide-react";
import { collection, query, where, onSnapshot, doc, deleteDoc, updateDoc } from "firebase/firestore";
import Header from "@/components/Header";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";

interface Room {
  id: string;
  name: string;
  price: number;
  quantity?: number;
  description?: string;
  imageUrl?: string;
  photoUrls?: string[];
  available: boolean;
}

export default function ManageRooms() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "rooms"), where("businessId", "==", user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => setRooms(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Room))),
      (error) => { console.error("Rooms query failed:", error); setRooms([]); },
    );
    return unsub;
  }, [user]);

  const startEdit = (room: Room) => {
    navigate(`/business/edit-room/${room.id}`);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditPrice("");
  };

  const saveEdit = async () => {
    if (!editingId) return;
    setBusyId(editingId);
    try {
      await updateDoc(doc(db, "rooms", editingId), { name: editName, price: Number(editPrice) || 0 });
    } finally {
      setBusyId(null);
      cancelEdit();
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteDoc(doc(db, "rooms", id));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "#0a0a0a", zIndex: 0 }} />
      <Header />

      <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "40px" }}>
        <div className="px-4 mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button data-testid="button-back" onClick={() => navigate("/business/profile")} style={{ background: "none", border: "none", cursor: "pointer" }}>
              <ArrowLeft size={18} color="#fff" />
            </button>
            <h1 style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>Manage Rooms</h1>
          </div>
          <button
            data-testid="button-add-room-type"
            onClick={() => navigate("/business/add-room")}
            className="flex items-center justify-center"
            style={{ width: "34px", height: "34px", borderRadius: "10px", background: "#3a7d44", border: "none", cursor: "pointer" }}
          >
            <Plus size={16} color="#fff" />
          </button>
        </div>

        <div className="px-4">
          {rooms.length === 0 ? (
            <div className="glass-card flex flex-col items-center text-center" style={{ padding: "32px 16px" }}>
              <BedDouble size={28} style={{ color: "rgba(255,255,255,0.3)", marginBottom: "8px" }} />
              <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.78rem" }}>No room types yet</p>
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.65rem", marginTop: "2px" }}>Tap + to add your first room type</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {rooms.map((room) => (
                <div key={room.id} data-testid={`card-manage-room-${room.id}`} className="glass-card" style={{ padding: "12px" }}>
                  {editingId === room.id ? (
                    <div className="flex flex-col gap-2">
                      <input
                        data-testid={`input-edit-name-${room.id}`}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", padding: "6px 10px", color: "#fff", fontSize: "0.78rem" }}
                      />
                      <input
                        data-testid={`input-edit-price-${room.id}`}
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value.replace(/\D/g, ""))}
                        style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", padding: "6px 10px", color: "#fff", fontSize: "0.78rem" }}
                      />
                      <div className="flex gap-2 justify-end">
                        <button data-testid={`button-cancel-edit-${room.id}`} onClick={cancelEdit} style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "8px", padding: "6px 10px", cursor: "pointer" }}>
                          <X size={13} color="#fff" />
                        </button>
                        <button data-testid={`button-save-edit-${room.id}`} onClick={saveEdit} disabled={busyId === room.id} style={{ background: "#3a7d44", border: "none", borderRadius: "8px", padding: "6px 10px", cursor: "pointer" }}>
                          {busyId === room.id ? <Loader2 size={13} color="#fff" className="animate-spin" /> : <Check size={13} color="#fff" />}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <div style={{ width: "56px", height: "56px", borderRadius: "10px", overflow: "hidden", flexShrink: 0, background: "rgba(255,255,255,0.05)" }}>
                        {(room.imageUrl || room.photoUrls?.[0]) && (
                          <img src={room.imageUrl ?? room.photoUrls?.[0]} alt={room.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p style={{ color: "#fff", fontSize: "0.8rem", fontWeight: 600 }}>{room.name}</p>
                        <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.68rem" }}>K{room.price}/night · {room.quantity ?? 1} available</p>
                      </div>
                      <button data-testid={`button-edit-room-${room.id}`} onClick={() => startEdit(room)} style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "8px", width: "30px", height: "30px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                        <Pencil size={13} color="#fff" />
                      </button>
                      <button data-testid={`button-delete-room-${room.id}`} onClick={() => handleDelete(room.id)} disabled={busyId === room.id} style={{ background: "rgba(224,90,90,0.15)", border: "none", borderRadius: "8px", width: "30px", height: "30px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                        {busyId === room.id ? <Loader2 size={13} color="#e05a5a" className="animate-spin" /> : <Trash2 size={13} color="#e05a5a" />}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
