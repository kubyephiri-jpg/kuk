import { useEffect, useMemo, useState } from "react";
import { collection, query, where, onSnapshot, orderBy } from "firebase/firestore";
import { CalendarClock, CheckCircle2, X, Loader2 } from "lucide-react";
import Header from "@/components/Header";
import BusinessBottomNav from "@/components/BusinessBottomNav";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";

interface Booking {
  id: string;
  guestName: string;
  roomName: string;
  nights?: number;
  checkIn: string;
  checkOut: string;
  status: "pending" | "confirmed" | "cancelled" | "completed" | "awaiting_payment" | "awaiting_business_response" | "rejected" | "checked_in" | "no_show";
  totalPrice: number;
  numAdults?: number;
  numChildren?: number;
  guestCheckedIn?: boolean;
  businessCheckedIn?: boolean;
  roomsRequested?: number;
  originAddress?: string;
  originLat?: number;
  originLng?: number;
}

const TABS = ["Today", "Upcoming", "Past"] as const;
type Tab = typeof TABS[number];

const initials = (name: string) =>
  name.split(" ").filter(Boolean).slice(0, 2).map((n) => n[0]?.toUpperCase()).join("");

const statusStyle = (status: Booking["status"]) => {
  switch (status) {
    case "confirmed": return { color: "#7fd88a", bg: "rgba(58,125,68,0.15)", border: "rgba(58,125,68,0.5)", label: "Confirmed" };
    case "completed": return { color: "rgba(255,255,255,0.65)", bg: "rgba(255,255,255,0.08)", border: "rgba(255,255,255,0.25)", label: "Completed" };
    case "cancelled": return { color: "#e05a5a", bg: "rgba(224,90,90,0.15)", border: "rgba(224,90,90,0.5)", label: "Cancelled" };
    case "rejected": return { color: "#e05a5a", bg: "rgba(224,90,90,0.15)", border: "rgba(224,90,90,0.5)", label: "Rejected" };
    case "awaiting_payment": return { color: "#f5a623", bg: "rgba(245,166,35,0.15)", border: "rgba(245,166,35,0.5)", label: "Awaiting Payment" };
    case "awaiting_business_response": return { color: "#f5a623", bg: "rgba(245,166,35,0.15)", border: "rgba(245,166,35,0.5)", label: "Awaiting Response" };
    case "checked_in": return { color: "#7fd88a", bg: "rgba(58,125,68,0.15)", border: "rgba(58,125,68,0.5)", label: "Checked In" };
    case "no_show": return { color: "rgba(255,255,255,0.4)", bg: "rgba(255,255,255,0.06)", border: "rgba(255,255,255,0.2)", label: "No Show" };
    default: return { color: "#f5a623", bg: "rgba(245,166,35,0.15)", border: "rgba(245,166,35,0.5)", label: "Pending" };
  }
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const todayStr = () => new Date().toISOString().split("T")[0];

export default function BusinessBookings() {
  const { user, firebaseUser } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [tab, setTab] = useState<Tab>("Today");
  const [checkingIn, setCheckingIn] = useState<string | null>(null);
  const [responding, setResponding] = useState<string | null>(null);

  const respond = async (bookingId: string, decision: "confirmed" | "rejected") => {
    if (!firebaseUser) return;
    setResponding(`${bookingId}:${decision}`);
    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/bookings/${bookingId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision }),
      });
      if (!response.ok) throw new Error("Unable to respond to booking.");
    } catch (error) {
      console.error("bookingResponse error:", error);
    } finally {
      setResponding(null);
    }
  };

  useEffect(() => {
    if (!user) return;
    try {
      const q = query(collection(db, "bookings"), where("businessId", "==", user.uid), orderBy("createdAt", "desc"));
      return onSnapshot(
        q,
        (snap) => setBookings(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Booking))),
        (err) => { console.error("Bookings query failed:", err); setBookings([]); },
      );
    } catch {
      setBookings([]);
      return undefined;
    }
  }, [user]);

  const today = startOfDay(new Date());

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      const checkIn = startOfDay(new Date(b.checkIn));
      const checkOut = startOfDay(new Date(b.checkOut));
      if (tab === "Today") {
        return checkIn.getTime() <= today.getTime() && today.getTime() <= checkOut.getTime();
      }
      if (tab === "Upcoming") {
        return (b.status === "pending" || b.status === "confirmed" || b.status === "awaiting_business_response") && checkIn.getTime() > today.getTime();
      }
      // Past: all statuses, checkout before today
      return checkOut.getTime() < today.getTime();
    });
  }, [bookings, tab, today]);

  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute", inset: 0,
          backgroundImage: "url(https://images.unsplash.com/photo-1493246507139-91e8fad9978e?w=1200)",
          backgroundSize: "cover", backgroundPosition: "center", filter: "blur(8px)", transform: "scale(1.05)", zIndex: 0,
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.78)", zIndex: 1 }} />

      <Header />

      <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}>
        <div className="px-4 mb-4">
          <h1 style={{ color: "#fff", fontSize: "1.4rem", fontWeight: 700 }}>All Bookings</h1>
        </div>

        <div className="px-4 mb-4">
          <div className="glass-card flex items-center" style={{ padding: "4px", borderRadius: "12px" }}>
            {TABS.map((t) => (
              <button
                key={t}
                data-testid={`tab-booking-${t.toLowerCase()}`}
                onClick={() => setTab(t)}
                className="flex-1"
                style={{
                  padding: "8px 0", borderRadius: "9px", fontSize: "0.78rem", fontWeight: 600,
                  color: tab === t ? "#fff" : "rgba(255,255,255,0.55)",
                  background: tab === t ? "#3a7d44" : "transparent",
                  border: "none", cursor: "pointer", transition: "all 0.2s ease",
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="px-4 flex flex-col gap-2.5">
          {filtered.length === 0 ? (
            <div className="glass-card flex flex-col items-center text-center" style={{ padding: "32px 16px" }}>
              <CalendarClock size={28} style={{ color: "rgba(255,255,255,0.3)", marginBottom: "8px" }} />
              <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.78rem" }}>No bookings yet</p>
            </div>
          ) : (
            filtered.map((b) => {
              const { color, bg, border, label } = statusStyle(b.status);
              const nights = b.nights ?? Math.max(1, Math.round((new Date(b.checkOut).getTime() - new Date(b.checkIn).getTime()) / 86400000));
              const isCheckInDay = b.checkIn === todayStr();
              const canConfirmArrival = b.status === "confirmed" && isCheckInDay && !b.businessCheckedIn;
              const isProcessing = checkingIn === b.id;
              const isResponding = b.status === "awaiting_business_response";
              const origin = b.originAddress?.split(",").pop()?.trim() || "—";
              return (
                <div key={b.id} data-testid={`card-booking-${b.id}`} className="glass-card flex flex-col gap-2" style={{ padding: "12px" }}>
                  <div className="flex items-center gap-3">
                    <div
                      className="flex items-center justify-center flex-shrink-0"
                      style={{ width: "42px", height: "42px", borderRadius: "50%", background: "rgba(58,125,68,0.2)", color: "#7fd88a", fontSize: "0.75rem", fontWeight: 700 }}
                    >
                      {initials(b.guestName)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p style={{ color: "#fff", fontSize: "0.85rem", fontWeight: 700 }}>{b.guestName}</p>
                      <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.72rem" }}>{b.roomName}</p>
                      <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.68rem", marginTop: "1px" }}>
                        {nights} Night{nights !== 1 ? "s" : ""} | K{b.totalPrice?.toLocaleString()}
                      </p>
                    </div>
                    <span
                      style={{
                        background: bg, color, border: `1px solid ${border}`, borderRadius: "20px",
                        padding: "3px 10px", fontSize: "0.65rem", fontWeight: 600, flexShrink: 0,
                      }}
                    >
                      {label}
                    </span>
                  </div>
                   <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5px 12px", paddingTop: "4px" }}>
                     <Info label="Party" value={`${b.numAdults ?? 1} adults · ${b.numChildren ?? 0} children`} />
                     <Info label="Rooms" value={String(b.roomsRequested ?? 1)} />
                     <Info label="Origin" value={origin} />
                     <Info label="Dates" value={`${b.checkIn} → ${b.checkOut}`} />
                   </div>
                   {isResponding && (
                     <div className="flex gap-2">
                       <button onClick={() => respond(b.id, "rejected")} disabled={!!responding} style={{ flex: 1, padding: "8px", borderRadius: "9px", background: "rgba(224,90,90,0.12)", border: "1px solid rgba(224,90,90,0.35)", color: "#e05a5a", fontSize: "0.7rem", fontWeight: 700, cursor: "pointer" }}>
                         {responding === `${b.id}:rejected` ? <Loader2 size={13} className="animate-spin" /> : <><X size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />Reject</>}
                       </button>
                       <button onClick={() => respond(b.id, "confirmed")} disabled={!!responding} style={{ flex: 2, padding: "8px", borderRadius: "9px", background: "#3a7d44", border: "none", color: "#fff", fontSize: "0.7rem", fontWeight: 700, cursor: "pointer" }}>
                         {responding === `${b.id}:confirmed` ? <Loader2 size={13} className="animate-spin" /> : <><CheckCircle2 size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />Accept</>}
                       </button>
                     </div>
                   )}
                  {/* Confirm Guest Arrival button — shown on check-in day for confirmed bookings */}
                  {canConfirmArrival && (
                    <button
                      disabled={isProcessing}
                      onClick={async () => {
                        setCheckingIn(b.id);
                        try {
                          if (!firebaseUser) throw new Error("You must be signed in.");
                          const token = await firebaseUser.getIdToken();
                          const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/bookings/${b.id}/checkin/confirm`, {
                            method: "POST",
                            headers: { Authorization: `Bearer ${token}` },
                          });
                          if (!response.ok) throw new Error("Unable to confirm arrival.");
                        } catch (e) {
                          console.error("businessCheckIn error:", e);
                        } finally {
                          setCheckingIn(null);
                        }
                      }}
                      style={{
                        display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                        width: "100%", padding: "8px", borderRadius: "10px",
                        background: isProcessing ? "rgba(58,125,68,0.3)" : "rgba(58,125,68,0.18)",
                        border: "1px solid rgba(58,125,68,0.5)",
                        color: "#7fd88a", fontSize: "0.72rem", fontWeight: 700,
                        cursor: isProcessing ? "not-allowed" : "pointer",
                      }}
                    >
                      <CheckCircle2 size={13} />
                      {isProcessing ? "Confirming…" : "Confirm Guest Arrival"}
                    </button>
                  )}
                  {b.businessCheckedIn && b.status !== "completed" && (
                    <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "0.65rem", textAlign: "center" }}>
                      ✓ Arrival confirmed — waiting for guest to check in
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <BusinessBottomNav />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><span style={{ color: "rgba(255,255,255,0.35)", fontSize: "0.58rem" }}>{label}</span><p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.65rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</p></div>;
}
