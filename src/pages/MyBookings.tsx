import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "wouter";
import { collection, doc, getDoc, onSnapshot, orderBy, query, updateDoc, where } from "firebase/firestore";
import { ArrowLeft, CalendarDays, CheckCircle2, Edit3, Loader2, XCircle } from "lucide-react";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";

type BookingStatus = "awaiting_payment" | "awaiting_business_response" | "confirmed" | "rejected" | "completed" | string;

interface Booking {
  id: string;
  guestId: string;
  businessId?: string;
  roomId?: string;
  roomName?: string;
  checkIn?: string;
  checkOut?: string;
  totalPrice?: number;
  nights?: number;
  status: BookingStatus;
  paymentStatus?: string;
  guestSeenUpdate?: boolean;
  guestCheckedIn?: boolean;
  hasLuggage?: boolean;
  hasChildren?: boolean;
  numChildren?: number;
  numAdults?: number;
  specialRequests?: string | null;
  createdAt?: { seconds?: number };
}

const tabs = [
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Accepted" },
  { key: "rejected", label: "Rejected" },
  { key: "completed", label: "Completed" },
] as const;
type Tab = typeof tabs[number]["key"];

function statusTab(status: BookingStatus): Tab {
  if (status === "confirmed") return "confirmed";
  if (status === "rejected") return "rejected";
  if (status === "completed") return "completed";
  return "pending";
}

export default function MyBookings() {
  const { user, firebaseUser } = useAuth();
  const params = useParams<{ bookingId?: string }>();
  const [, navigate] = useLocation();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [tab, setTab] = useState<Tab>("pending");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(params.bookingId);
  const [savingSeen, setSavingSeen] = useState(false);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const q = query(collection(db, "bookings"), where("guestId", "==", user.uid), orderBy("createdAt", "desc"));
    return onSnapshot(q, (snap) => {
      setBookings(snap.docs.map((item) => ({ id: item.id, ...item.data() } as Booking)));
      setLoading(false);
    }, (err) => { console.error("Guest bookings query failed:", err); setBookings([]); setLoading(false); });
  }, [user]);

  useEffect(() => {
    if (params.bookingId) setSelectedId(params.bookingId);
  }, [params.bookingId]);

  const selected = bookings.find((booking) => booking.id === selectedId);

  useEffect(() => {
    if (!selected || selected.guestSeenUpdate !== false || !user) return;
    setSavingSeen(true);
    updateDoc(doc(db, "bookings", selected.id), { guestSeenUpdate: true })
      .catch(() => {})
      .finally(() => setSavingSeen(false));
  }, [selected, user]);

  const grouped = useMemo(() => bookings.filter((booking) => statusTab(booking.status) === tab), [bookings, tab]);

  if (!user) return <EmptyState message="Sign in to view your bookings." onBack={() => navigate("/auth")} />;

  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "#0d0d0d", zIndex: 0 }} />
      <Header />
      <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}>
        <div className="px-4 mb-4 flex items-center gap-2">
          {selectedId && <button onClick={() => { setSelectedId(undefined); navigate("/my-bookings"); }} style={{ background: "rgba(58,125,68,0.15)", border: "1px solid rgba(58,125,68,0.5)", borderRadius: "50%", width: "30px", height: "30px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><ArrowLeft size={14} color="#7fd88a" /></button>}
          <div>
            <h1 style={{ color: "#fff", fontSize: "1.4rem", fontWeight: 700 }}>{selected ? "Booking Details" : "My Bookings"}</h1>
            {!selected && <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem" }}>Track your stays and booking updates</p>}
          </div>
        </div>
        {selected ? <BookingDetail booking={selected} firebaseUser={firebaseUser} savingSeen={savingSeen} onBack={() => { setSelectedId(undefined); navigate("/my-bookings"); }} /> : (
          <>
            <div className="px-4 mb-4 flex gap-2 overflow-x-auto scrollbar-hide">
              {tabs.map((item) => <button key={item.key} onClick={() => setTab(item.key)} style={{ flexShrink: 0, padding: "7px 13px", borderRadius: "10px", border: tab === item.key ? "none" : "1px solid rgba(255,255,255,0.12)", background: tab === item.key ? "#3a7d44" : "rgba(255,255,255,0.07)", color: tab === item.key ? "#fff" : "rgba(255,255,255,0.6)", fontSize: "0.72rem", fontWeight: 600, cursor: "pointer" }}>{item.label}</button>)}
            </div>
            <div className="px-4 flex flex-col gap-3">
              {loading ? <div className="flex justify-center py-10"><Loader2 size={26} color="#7fd88a" className="animate-spin" /></div> : grouped.length === 0 ? <div className="glass-card text-center" style={{ padding: "32px 16px", borderRadius: "16px" }}><p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.8rem" }}>No {tabs.find((item) => item.key === tab)?.label.toLowerCase()} bookings.</p></div> : grouped.map((booking) => <BookingCard key={booking.id} booking={booking} onOpen={() => { setSelectedId(booking.id); navigate(`/booking/${booking.id}`); }} />)}
            </div>
          </>
        )}
      </div>
      <BottomNav />
    </div>
  );
}

function BookingCard({ booking, onOpen }: { booking: Booking; onOpen: () => void }) {
  const rejected = booking.status === "rejected";
  const label = booking.status === "awaiting_payment" ? "Awaiting payment" : booking.status === "awaiting_business_response" ? "Awaiting business response" : booking.status[0]?.toUpperCase() + booking.status.slice(1);
  return <button onClick={onOpen} className="glass-card w-full text-left" style={{ padding: "14px", borderRadius: "16px", border: booking.guestSeenUpdate === false ? "1px solid rgba(245,166,35,0.65)" : undefined, cursor: "pointer" }}>
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><p style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 700 }}>{booking.roomName ?? "Booking"}</p><p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.7rem", marginTop: "3px" }}>{booking.checkIn} – {booking.checkOut}</p></div>
      <span style={{ color: rejected ? "#e05a5a" : "#7fd88a", fontSize: "0.68rem", fontWeight: 700, whiteSpace: "nowrap" }}>{label}</span>
    </div>
    <div style={{ display: "flex", justifyContent: "space-between", marginTop: "12px", paddingTop: "10px", borderTop: "1px solid rgba(255,255,255,0.07)" }}><span style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.7rem" }}>Total</span><span style={{ color: "#fff", fontSize: "0.84rem", fontWeight: 700 }}>K{booking.totalPrice?.toLocaleString()} ZMW</span></div>
    {rejected && <p style={{ color: "#e05a5a", fontSize: "0.68rem", marginTop: "9px" }}>Booking declined — payment refunded in full{booking.paymentStatus === "refunded" ? "." : "."}</p>}
  </button>;
}

function BookingDetail({ booking, firebaseUser, savingSeen, onBack }: { booking: Booking; firebaseUser: ReturnType<typeof useAuth>["firebaseUser"]; savingSeen: boolean; onBack: () => void }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [room, setRoom] = useState<{ photoUrls?: string[]; videoUrls?: string[]; media?: { type?: string; url: string }[] } | null>(null);
  const [business, setBusiness] = useState<{ businessName?: string; address?: string; province?: string } | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkInError, setCheckInError] = useState("");
  const [form, setForm] = useState({ hasLuggage: booking.hasLuggage ?? false, hasChildren: booking.hasChildren ?? false, numChildren: booking.numChildren ?? 0, numAdults: booking.numAdults ?? 1, specialRequests: booking.specialRequests ?? "" });
  const canEdit = booking.status === "awaiting_business_response";
  const checkInDate = booking.checkIn ? new Date(`${booking.checkIn}T00:00:00`) : null;
  const canConfirmArrival = booking.status === "confirmed" && !!checkInDate && checkInDate.getTime() <= new Date(new Date().toDateString()).getTime() && !booking.guestCheckedIn;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      booking.roomId ? getDoc(doc(db, "rooms", booking.roomId)) : Promise.resolve(null),
      booking.businessId ? getDoc(doc(db, "users", booking.businessId)) : Promise.resolve(null),
    ]).then(([roomSnap, businessSnap]) => {
      if (cancelled) return;
      if (roomSnap?.exists()) setRoom(roomSnap.data() as typeof room);
      if (businessSnap?.exists()) setBusiness(businessSnap.data() as typeof business);
    }).catch((lookupError) => console.error("Booking detail lookup failed:", lookupError));
    return () => { cancelled = true; };
  }, [booking.roomId, booking.businessId]);

  const media = room?.media?.length ? room.media : [
    ...(room?.photoUrls ?? []).map((url) => ({ type: "image", url })),
    ...(room?.videoUrls ?? []).map((url) => ({ type: "video", url })),
  ];

  const confirmArrival = async () => {
    if (!firebaseUser) return;
    setCheckingIn(true);
    setCheckInError("");
    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/bookings/${booking.id}/checkin/confirm`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Unable to confirm your arrival.");
    } catch (checkInFailure) {
      setCheckInError(checkInFailure instanceof Error ? checkInFailure.message : "Unable to confirm your arrival.");
    } finally {
      setCheckingIn(false);
    }
  };

  const save = async () => {
    if (!firebaseUser) return;
    setSaving(true); setError("");
    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/bookings/${booking.id}/edit`, { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(form) });
      if (!response.ok) { const body = await response.json().catch(() => null); throw new Error(body?.message ?? "Could not save booking changes."); }
      setEditing(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save booking changes."); } finally { setSaving(false); }
  };

  return <div className="px-4 flex flex-col gap-3">
    {savingSeen && <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "0.62rem" }}>Updating notification…</p>}
    {media.length > 0 && (
      <div className="flex gap-2 overflow-x-auto scrollbar-hide" style={{ margin: "0 -2px", paddingBottom: "2px" }}>
        {media.map((item, index) => (
          <div key={`${item.url}-${index}`} style={{ width: "116px", height: "84px", flexShrink: 0, borderRadius: "12px", overflow: "hidden", background: "rgba(255,255,255,0.06)" }}>
            {item.type === "video"
              ? <video src={item.url} muted playsInline controls style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : <img src={item.url} alt={`${booking.roomName ?? "Room"} photo ${index + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
          </div>
        ))}
      </div>
    )}
    <div className="glass-card" style={{ padding: "16px", borderRadius: "16px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>{booking.status === "rejected" ? <XCircle size={20} color="#e05a5a" /> : booking.status === "completed" ? <CheckCircle2 size={20} color="#7fd88a" /> : <CalendarDays size={20} color="#7fd88a" />}<span style={{ color: "#fff", fontWeight: 700, fontSize: "0.95rem" }}>{booking.roomName ?? "Booking"}</span></div>
      <DetailRow label="Property" value={business?.businessName ?? "Loading property…"} />
      <DetailRow label="Address" value={business?.address ?? business?.province ?? "Loading address…"} />
      <DetailRow label="Status" value={booking.status === "rejected" ? "Declined — refunded in full" : booking.status.replaceAll("_", " ")} />
      <DetailRow label="Check-in" value={booking.checkIn ?? "—"} /><DetailRow label="Check-out" value={booking.checkOut ?? "—"} /><DetailRow label="Nights" value={String(booking.nights ?? "—")} /><DetailRow label="Total" value={`K${booking.totalPrice?.toLocaleString()} ZMW`} />
    </div>
    {canConfirmArrival && <button onClick={confirmArrival} disabled={checkingIn} style={{ width: "100%", height: "44px", borderRadius: "12px", background: checkingIn ? "rgba(58,125,68,0.35)" : "#3a7d44", border: "none", color: "#fff", fontWeight: 700, cursor: checkingIn ? "not-allowed" : "pointer" }}>{checkingIn ? "Confirming…" : "Confirm My Arrival"}</button>}
    {booking.guestCheckedIn && <p style={{ color: "#7fd88a", fontSize: "0.7rem", textAlign: "center" }}>✓ Your arrival has been confirmed</p>}
    {checkInError && <p style={{ color: "#e05a5a", fontSize: "0.7rem", textAlign: "center" }}>{checkInError}</p>}
    {canEdit && !editing && <button onClick={() => setEditing(true)} style={{ width: "100%", height: "44px", borderRadius: "12px", background: "rgba(58,125,68,0.18)", border: "1px solid rgba(58,125,68,0.5)", color: "#7fd88a", fontWeight: 700, cursor: "pointer" }}><Edit3 size={14} style={{ verticalAlign: "middle", marginRight: "6px" }} />Edit Booking</button>}
    {editing && <div className="glass-card" style={{ padding: "14px", borderRadius: "16px" }}>
      <label className="flex items-center gap-2" style={{ color: "#fff", fontSize: "0.75rem", marginBottom: "10px" }}><input type="checkbox" checked={form.hasLuggage} onChange={(e) => setForm({ ...form, hasLuggage: e.target.checked })} /> Has luggage</label>
      <label className="flex items-center gap-2" style={{ color: "#fff", fontSize: "0.75rem", marginBottom: "10px" }}><input type="checkbox" checked={form.hasChildren} onChange={(e) => setForm({ ...form, hasChildren: e.target.checked })} /> Travelling with children</label>
      <label style={{ display: "block", color: "rgba(255,255,255,0.65)", fontSize: "0.7rem", marginBottom: "5px" }}>Adults<input type="number" min={1} value={form.numAdults} onChange={(e) => setForm({ ...form, numAdults: Number(e.target.value) })} style={inputStyle} /></label>
      {form.hasChildren && <label style={{ display: "block", color: "rgba(255,255,255,0.65)", fontSize: "0.7rem", marginBottom: "5px" }}>Children<input type="number" min={0} value={form.numChildren} onChange={(e) => setForm({ ...form, numChildren: Number(e.target.value) })} style={inputStyle} /></label>}
      <label style={{ display: "block", color: "rgba(255,255,255,0.65)", fontSize: "0.7rem", marginBottom: "8px" }}>Special requests<textarea value={form.specialRequests} onChange={(e) => setForm({ ...form, specialRequests: e.target.value })} style={{ ...inputStyle, height: "70px", paddingTop: "8px", resize: "vertical" }} /></label>
      {error && <p style={{ color: "#e05a5a", fontSize: "0.7rem", marginBottom: "8px" }}>{error}</p>}
      <div className="flex gap-2"><button onClick={() => setEditing(false)} style={{ flex: 1, height: "40px", borderRadius: "10px", background: "rgba(255,255,255,0.07)", border: "none", color: "#fff", cursor: "pointer" }}>Cancel</button><button onClick={save} disabled={saving} style={{ flex: 1, height: "40px", borderRadius: "10px", background: "#3a7d44", border: "none", color: "#fff", fontWeight: 700, cursor: "pointer" }}>{saving ? "Saving…" : "Save changes"}</button></div>
    </div>}
    <button onClick={onBack} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.45)", fontSize: "0.72rem", cursor: "pointer" }}>Back to My Bookings</button>
  </div>;
}

const inputStyle = { width: "100%", boxSizing: "border-box" as const, height: "38px", marginTop: "4px", padding: "0 10px", borderRadius: "9px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", outline: "none" };
function DetailRow({ label, value }: { label: string; value: string }) { return <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", marginBottom: "8px" }}><span style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.72rem" }}>{label}</span><span style={{ color: "rgba(255,255,255,0.8)", fontSize: "0.75rem", textAlign: "right" }}>{value}</span></div>; }
function EmptyState({ message, onBack }: { message: string; onBack: () => void }) { return <div className="relative page-container flex flex-col items-center justify-center gap-3" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", background: "#0d0d0d", color: "#fff" }}><p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.8rem" }}>{message}</p><button onClick={onBack} style={{ background: "#3a7d44", border: "none", borderRadius: "10px", color: "#fff", padding: "9px 18px", cursor: "pointer" }}>Sign in</button></div>; }