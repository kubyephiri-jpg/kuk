import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { collection, query, where, onSnapshot, orderBy, limit } from "firebase/firestore";
import { Coins, TrendingUp, Clock, CheckCircle2, CalendarClock, WalletCards } from "lucide-react";
import Header from "@/components/Header";
import BusinessBottomNav from "@/components/BusinessBottomNav";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";

interface Booking {
  id: string;
  guestName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  status: "pending" | "confirmed" | "cancelled" | "completed" | "awaiting_business_response";
  totalPrice: number;
  paymentStatus?: string;
  businessPayoutAmount?: number;
  releasedAt?: { seconds?: number; toDate?: () => Date } | string;
}

const statusStyle = (status: Booking["status"]) => {
  switch (status) {
    case "confirmed": return { color: "#7fd88a", bg: "rgba(58,125,68,0.2)", label: "Confirmed" };
    case "completed": return { color: "rgba(255,255,255,0.6)", bg: "rgba(255,255,255,0.1)", label: "Completed" };
    case "cancelled": return { color: "#e05a5a", bg: "rgba(224,90,90,0.15)", label: "Cancelled" };
    case "awaiting_business_response":
    case "pending": return { color: "#f5a623", bg: "rgba(245,166,35,0.15)", label: "Pending" };
    default: return { color: "#f5a623", bg: "rgba(245,166,35,0.15)", label: "Pending" };
  }
};

const formatDateTime = (d: Date) => ({
  date: d.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "short", day: "numeric" }),
  time: d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
});

export default function BusinessDashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [statsBookings, setStatsBookings] = useState<Booking[]>([]);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!user) return;
    try {
      const recentQuery = query(
        collection(db, "bookings"),
        where("businessId", "==", user.uid),
        orderBy("createdAt", "desc"),
        limit(5),
      );
      const statsQuery = query(
        collection(db, "bookings"),
        where("businessId", "==", user.uid),
        orderBy("createdAt", "desc"),
      );
      const unsubRecent = onSnapshot(
        recentQuery,
        (snap) => setBookings(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Booking))),
        (err) => { console.error("Recent bookings query failed:", err); setBookings([]); },
      );
      const unsubStats = onSnapshot(
        statsQuery,
        (snap) => setStatsBookings(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Booking))),
        (err) => { console.error("Booking stats query failed:", err); setStatsBookings([]); },
      );
      return () => { unsubRecent(); unsubStats(); };
    } catch {
      setBookings([]);
      setStatsBookings([]);
      return undefined;
    }
  }, [user]);

  const releasedBookings = statsBookings.filter((b) => b.paymentStatus === "released");
  const todayRevenue = releasedBookings
    .reduce((sum, b) => {
      const releasedAt = typeof b.releasedAt === "string"
        ? new Date(b.releasedAt)
        : b.releasedAt?.toDate?.() ?? (b.releasedAt?.seconds ? new Date(b.releasedAt.seconds * 1000) : null);
      return releasedAt?.toDateString() === new Date().toDateString() ? sum + (b.businessPayoutAmount ?? 0) : sum;
    }, 0);
  const totalRevenue = releasedBookings.reduce((sum, b) => sum + (b.businessPayoutAmount ?? 0), 0);
  const pendingPayout = statsBookings
    .filter((b) => b.paymentStatus === "paid_held")
    .reduce((sum, b) => sum + (b.businessPayoutAmount ?? 0), 0);
  const pendingCount = statsBookings.filter((b) => b.status === "awaiting_business_response").length;
  const acceptedCount = statsBookings.filter((b) => b.status === "confirmed").length;

  const { date, time } = formatDateTime(now);

  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute", inset: 0,
           backgroundImage: "url(/images/bookings-bg.jpg)",
          backgroundSize: "cover", backgroundPosition: "center",
          filter: "blur(8px)", transform: "scale(1.05)", zIndex: 0,
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1 }} />

      <Header />

      <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}>
        <div className="px-4 mb-4">
          <h1 style={{ color: "#fff", fontSize: "1.5rem", fontWeight: 700, lineHeight: 1.25 }}>
            Welcome back,<br />{user?.businessName ?? "Your Business"}
          </h1>
          <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.75rem", marginTop: "4px" }}>
            {date} | {time}
          </p>
          {user?.status === "pending" && (
            <div className="glass-card-green mt-2" style={{ padding: "8px 12px" }}>
              <p style={{ color: "#7fd88a", fontSize: "0.68rem", fontWeight: 600 }}>Your business is under review. We'll notify you once approved.</p>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="px-4 mb-4 grid grid-cols-2 gap-2.5">
          <div className="glass-card" style={{ padding: "14px" }}>
            <div className="flex items-center justify-center flex-shrink-0" style={{ width: "32px", height: "32px", borderRadius: "50%", background: "rgba(58,125,68,0.2)", marginBottom: "8px" }}>
              <Coins size={15} style={{ color: "#3a7d44" }} />
            </div>
            <p style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>K{todayRevenue.toLocaleString()}</p>
            <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.65rem" }}>Today's Revenue</p>
          </div>
          <div className="glass-card" style={{ padding: "14px" }}>
            <div className="flex items-center justify-center flex-shrink-0" style={{ width: "32px", height: "32px", borderRadius: "50%", background: "rgba(58,125,68,0.2)", marginBottom: "8px" }}>
              <TrendingUp size={15} style={{ color: "#3a7d44" }} />
            </div>
            <p style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>K{totalRevenue.toLocaleString()}</p>
            <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.65rem" }}>Total Revenue</p>
          </div>
          <div className="glass-card" style={{ padding: "14px" }}>
            <div className="flex items-center justify-center flex-shrink-0" style={{ width: "32px", height: "32px", borderRadius: "50%", background: "rgba(245,166,35,0.2)", marginBottom: "8px" }}>
              <Clock size={15} style={{ color: "#f5a623" }} />
            </div>
            <p style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>{pendingCount}</p>
            <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.65rem" }}>Pending Bookings</p>
          </div>
          <div className="glass-card" style={{ padding: "14px" }}>
            <div className="flex items-center justify-center flex-shrink-0" style={{ width: "32px", height: "32px", borderRadius: "50%", background: "rgba(58,125,68,0.2)", marginBottom: "8px" }}>
              <CheckCircle2 size={15} style={{ color: "#3a7d44" }} />
            </div>
            <p style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>{acceptedCount}</p>
            <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.65rem" }}>Accepted Bookings</p>
          </div>
          <div className="glass-card" style={{ padding: "14px" }}>
            <div className="flex items-center justify-center flex-shrink-0" style={{ width: "32px", height: "32px", borderRadius: "50%", background: "rgba(245,166,35,0.2)", marginBottom: "8px" }}>
              <WalletCards size={15} style={{ color: "#f5a623" }} />
            </div>
            <p style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>K{pendingPayout.toLocaleString()}</p>
            <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.65rem" }}>Pending Payout</p>
          </div>
        </div>

        <div className="px-4 mb-4">
          <button
            onClick={() => navigate("/business/bookings?tab=Today")}
            className="glass-card flex items-center justify-between w-full text-left"
            style={{ padding: "13px 14px", border: "1px solid rgba(127,216,138,0.3)", cursor: "pointer" }}
          >
            <div>
              <p style={{ color: "#fff", fontSize: "0.78rem", fontWeight: 700 }}>Check-in today</p>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.65rem", marginTop: "2px" }}>Confirm guest arrivals from Today</p>
            </div>
            <CalendarClock size={18} style={{ color: "#7fd88a" }} />
          </button>
        </div>

        {/* Recent Bookings */}
        <div className="px-4">
          <div className="flex items-center justify-between mb-3">
            <p style={{ color: "#fff", fontSize: "1rem", fontWeight: 700 }}>Recent Bookings</p>
            <button
              data-testid="button-view-all-bookings"
              onClick={() => navigate("/business/bookings")}
              style={{ background: "none", border: "none", color: "#3a7d44", fontSize: "0.75rem", fontWeight: 600, cursor: "pointer" }}
            >
              View All
            </button>
          </div>

          {bookings.length === 0 ? (
            <div className="glass-card flex flex-col items-center text-center" style={{ padding: "32px 16px" }}>
              <CalendarClock size={28} style={{ color: "rgba(255,255,255,0.3)", marginBottom: "8px" }} />
              <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.78rem" }}>No bookings yet</p>
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.65rem", marginTop: "2px" }}>New reservations will show up here</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {bookings.map((b) => {
                const { color, bg, label } = statusStyle(b.status);
                return (
                  <div key={b.id} data-testid={`card-booking-${b.id}`} className="glass-card flex items-center justify-between" style={{ padding: "12px" }}>
                    <div>
                      <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.6rem", textTransform: "uppercase", letterSpacing: "0.03em" }}>Guest</p>
                      <p style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 600 }}>{b.guestName}</p>
                    </div>
                    <div>
                      <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.6rem", textTransform: "uppercase", letterSpacing: "0.03em" }}>Room</p>
                      <p style={{ color: "rgba(255,255,255,0.8)", fontSize: "0.78rem" }}>{b.roomName}</p>
                    </div>
                    <div>
                      <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.6rem", textTransform: "uppercase", letterSpacing: "0.03em" }}>Check-in</p>
                      <p style={{ color: "rgba(255,255,255,0.8)", fontSize: "0.78rem" }}>{b.checkIn}</p>
                    </div>
                    <span style={{ background: bg, color, borderRadius: "8px", padding: "4px 10px", fontSize: "0.62rem", fontWeight: 600 }}>
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <BusinessBottomNav />
    </div>
  );
}
