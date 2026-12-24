import { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { CalendarCheck, Loader2, Users, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";

interface PendingBooking {
  id: string;
  guestName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights?: number;
  numAdults?: number;
  numChildren?: number;
  totalPrice: number;
  roomsRequested?: number;
  createdAt?: { seconds: number };
  notificationMessage?: string;
}

export default function GlobalBookingRequestListener() {
  const { user, firebaseUser } = useAuth();
  const [pending, setPending] = useState<PendingBooking[]>([]);
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user || user.role !== "business") return;
    try {
      const q = query(
        collection(db, "bookings"),
        where("businessId", "==", user.uid),
        where("status", "==", "awaiting_business_response"),
        orderBy("createdAt", "desc"),
      );
      return onSnapshot(q, (snap) => {
        setPending(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PendingBooking)));
      }, (err) => {
        console.error("Booking listener failed:", err);
        setPending([]);
      });
    } catch (err) {
      console.error("Booking listener failed:", err);
      return undefined;
    }
  }, [user]);

  if (pending.length === 0) return null;

  const booking = pending[0];
  const nights = booking.nights ?? Math.max(1, Math.round(
    (new Date(booking.checkOut).getTime() - new Date(booking.checkIn).getTime()) / 86400000,
  ));
  const partySize = (booking.numAdults ?? 1) + (booking.numChildren ?? 0);

  const respond = async (decision: "confirmed" | "rejected") => {
    setError("");
    setProcessing(decision);
    try {
      if (!user) throw new Error("You must be signed in.");
      const token = await firebaseUser?.getIdToken();
      if (!token) throw new Error("Your session has expired. Please sign in again.");
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/bookings/${booking.id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision }),
      });
      if (!response.ok) throw new Error("Action failed. Please try again.");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Action failed. Please try again.";
      setError(msg);
    } finally {
      setProcessing(null);
    }
  };

  const modal = (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 10000,
        background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)",
        display: "flex", alignItems: "flex-end", justifyContent: "center",
        padding: "0 0 24px",
      }}
    >
      <div
        style={{
          width: "100%", maxWidth: "430px",
          background: "rgba(14,20,14,0.98)", border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "20px 20px 20px 20px",
          padding: "20px 20px 24px",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#f5a623", boxShadow: "0 0 6px #f5a623" }} className="animate-pulse" />
            <span style={{ color: "#fff", fontSize: "0.92rem", fontWeight: 700 }}>New Booking Request</span>
          </div>
          {pending.length > 1 && (
            <span style={{ background: "rgba(245,166,35,0.15)", color: "#f5a623", fontSize: "0.65rem", fontWeight: 600, padding: "3px 8px", borderRadius: "20px" }}>
              +{pending.length - 1} more
            </span>
          )}
        </div>

        {/* Booking card */}
        <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "14px", padding: "14px", marginBottom: "14px" }}>
          {booking.notificationMessage && <p style={{ color: "#7fd88a", fontSize: "0.78rem", lineHeight: 1.5, marginBottom: "12px" }}>{booking.notificationMessage}</p>}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
            <div style={{ width: "42px", height: "42px", borderRadius: "50%", background: "rgba(58,125,68,0.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <span style={{ color: "#7fd88a", fontSize: "0.75rem", fontWeight: 700 }}>
                {booking.guestName.split(" ").filter(Boolean).slice(0, 2).map((n) => n[0]?.toUpperCase()).join("")}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 700 }}>{booking.guestName}</p>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem" }}>{booking.roomName}</p>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <InfoChip icon={<CalendarCheck size={11} />} label="Check-in" value={booking.checkIn} />
            <InfoChip icon={<CalendarCheck size={11} />} label="Check-out" value={booking.checkOut} />
            <InfoChip icon={<Users size={11} />} label="Party" value={`${partySize} guest${partySize !== 1 ? "s" : ""}`} />
            <InfoChip icon={null} label="Nights" value={`${nights} night${nights !== 1 ? "s" : ""}`} />
          </div>

          <div style={{ marginTop: "10px", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.72rem" }}>Total (in escrow)</span>
            <span style={{ color: "#fff", fontSize: "0.95rem", fontWeight: 700 }}>K{booking.totalPrice?.toLocaleString()} ZMW</span>
          </div>
        </div>

        {error && (
          <p style={{ color: "#e05a5a", fontSize: "0.7rem", marginBottom: "10px", padding: "6px 10px", background: "rgba(224,90,90,0.1)", borderRadius: "8px" }}>
            {error}
          </p>
        )}

        {/* Action buttons */}
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => respond("rejected")}
            disabled={!!processing}
            style={{
              flex: 1, height: "46px", borderRadius: "12px",
              background: "rgba(224,90,90,0.12)", border: "1px solid rgba(224,90,90,0.35)",
              color: "#e05a5a", fontWeight: 700, fontSize: "0.82rem",
              cursor: processing ? "not-allowed" : "pointer", opacity: processing ? 0.6 : 1,
              display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            }}
          >
            {processing === "rejected" && <Loader2 size={14} className="animate-spin" />}
            <X size={14} />
            Reject
          </button>
          <button
            onClick={() => respond("confirmed")}
            disabled={!!processing}
            style={{
              flex: 2, height: "46px", borderRadius: "12px",
              background: processing ? "rgba(58,125,68,0.5)" : "#3a7d44",
              border: "none", color: "#fff", fontWeight: 700, fontSize: "0.88rem",
              cursor: processing ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            }}
          >
            {processing === "confirmed" && <Loader2 size={14} className="animate-spin" />}
            Accept Booking
          </button>
        </div>

        <p style={{ color: "rgba(255,255,255,0.25)", fontSize: "0.62rem", textAlign: "center", marginTop: "8px" }}>
          Rejecting will automatically refund the guest in full.
        </p>
      </div>
    </div>
  );

  return ReactDOM.createPortal(modal, document.body);
}

// ─── Helper ────────────────────────────────────────────────────────────────────

function InfoChip({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: "8px", padding: "6px 8px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "rgba(255,255,255,0.35)", marginBottom: "2px" }}>
        {icon}
        <span style={{ fontSize: "0.6rem" }}>{label}</span>
      </div>
      <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "0.72rem", fontWeight: 600 }}>{value}</p>
    </div>
  );
}
