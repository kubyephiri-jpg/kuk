import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { doc, onSnapshot } from "firebase/firestore";
import { ArrowLeft, CheckCircle, Clock, Loader2 } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import MobileMoneyCheckout from "@/components/MobileMoneyCheckout";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Booking {
  id: string;
  guestName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  totalPrice: number;
  pricePerNight: number;
  currency: string;
  platformFeePct: number;
  platformFeeAmount: number;
  businessPayoutAmount: number;
  roomsRequested: number;
  status: string;
  paymentStatus: string;
  paymentMethod?: string;
  phone?: string;
}

type Network = "MTN_MOMO_ZMB" | "AIRTEL_OAPI_ZMB" | "ZAMTEL_ZMB";

const NETWORK_LABELS: Record<Network, string> = {
  MTN_MOMO_ZMB: "MTN Mobile Money",
  AIRTEL_OAPI_ZMB: "Airtel Money",
  ZAMTEL_ZMB: "Zamtel Kwacha",
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function BookingPayment() {
  const params = useParams<{ bookingId: string }>();
  const bookingId = params.bookingId;
  const [, navigate] = useLocation();
  const { user } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [awaitingApproval, setAwaitingApproval] = useState(false);

  // ── Load booking ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!bookingId) return;
    const unsub = onSnapshot(doc(db, "bookings", bookingId), (snap) => {
      setLoading(false);
      if (!snap.exists()) { setBooking(null); return; }
      setBooking({ id: snap.id, ...snap.data() } as Booking);
    }, (error) => {
      console.error("Booking payment listener failed:", error);
      setLoading(false);
      setBooking(null);
    });
    return unsub;
  }, [bookingId]);

  // ── If payment already done, show success ─────────────────────────────────
  if (!loading && booking && booking.paymentStatus === "paid_held") {
    return <PaymentSuccess booking={booking} onDone={() => navigate("/my-bookings")} />;
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <PageShell>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "200px" }}>
          <Loader2 size={28} color="#3a7d44" className="animate-spin" />
        </div>
      </PageShell>
    );
  }

  if (!booking) {
    return (
      <PageShell>
        <div style={{ padding: "32px 16px", textAlign: "center" }}>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.85rem" }}>Booking not found.</p>
        </div>
      </PageShell>
    );
  }

  if (awaitingApproval) {
    return (
      <PageShell>
        <div style={{ padding: "32px 16px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
          <div style={{ width: "64px", height: "64px", borderRadius: "50%", background: "rgba(58,125,68,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Clock size={32} color="#7fd88a" className="animate-pulse" />
          </div>
          <h2 style={{ color: "#fff", fontSize: "1.1rem", fontWeight: 700 }}>Waiting for your approval</h2>
          <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.8rem", lineHeight: 1.6, maxWidth: "300px" }}>
            A prompt has been sent to your phone. Open your mobile money app and enter your PIN to approve the payment of{" "}
            <strong style={{ color: "#fff" }}>K{booking.totalPrice?.toLocaleString()} ZMW</strong>.
          </p>
          <p style={{ color: "rgba(255,255,255,0.35)", fontSize: "0.72rem" }}>
            This page will update automatically once payment is confirmed.
          </p>
          <div style={{ width: "32px", height: "32px", borderRadius: "50%", border: "3px solid rgba(255,255,255,0.1)", borderTopColor: "#3a7d44" }} className="animate-spin" />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "16px 16px 0" }}>
        <button onClick={() => navigate("/bookings")} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px" }}>
          <ArrowLeft size={18} color="#fff" />
        </button>
        <div>
          <p style={{ color: "#fff", fontSize: "1rem", fontWeight: 700 }}>Complete Payment</p>
          <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.68rem" }}>Booking #{bookingId?.slice(0, 8)}</p>
        </div>
      </div>

      <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "16px" }}>
        {/* Booking Summary */}
        <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "16px", padding: "14px" }}>
          <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.65rem", fontWeight: 600, letterSpacing: "0.05em", marginBottom: "10px", textTransform: "uppercase" }}>Booking Summary</p>
          <SummaryRow label="Room" value={booking.roomName} />
          <SummaryRow label="Guest" value={booking.guestName} />
          <SummaryRow label="Check-in" value={booking.checkIn} />
          <SummaryRow label="Check-out" value={booking.checkOut} />
          <SummaryRow label="Nights" value={String(booking.nights ?? "")} />
          {(booking.roomsRequested ?? 1) > 1 && (
            <SummaryRow label="Rooms" value={String(booking.roomsRequested)} />
          )}
          <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", marginTop: "8px", paddingTop: "8px" }}>
            <SummaryRow
              label="Total"
              value={`K${booking.totalPrice?.toLocaleString()} ZMW`}
              bold
            />
          </div>
        </div>

        {/* Escrow note */}
        <div style={{ background: "rgba(58,125,68,0.08)", border: "1px solid rgba(58,125,68,0.25)", borderRadius: "12px", padding: "10px 12px" }}>
          <p style={{ color: "#7fd88a", fontSize: "0.7rem", lineHeight: 1.6 }}>
            🔒 Funds are held securely until check-in is confirmed by both you and the business.
          </p>
        </div>

        {checkoutOpen ? (
          <MobileMoneyCheckout
            bookingId={booking.id}
            bookingPhone={booking.phone}
            totalPrice={booking.totalPrice}
            onSuccess={() => setAwaitingApproval(true)}
            onBack={() => setCheckoutOpen(false)}
          />
        ) : (
          <>
            <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(58,125,68,0.45)", borderRadius: "14px", padding: "14px" }}>
              <p style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 700 }}>Mobile Money</p>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem", marginTop: "6px" }}>
                Choose your mobile money network and pay securely.
              </p>
            </div>
            <button
              onClick={() => { if (user) setCheckoutOpen(true); }}
              style={{ width: "100%", height: "50px", borderRadius: "14px", background: "#3a7d44", border: "none", color: "#fff", fontWeight: 700, fontSize: "0.9rem", cursor: "pointer" }}
            >
              Pay K{booking.totalPrice?.toLocaleString()} ZMW
            </button>
          </>
        )}
        <p style={{ color: "rgba(255,255,255,0.3)", fontSize: "0.65rem", textAlign: "center" }}>
          Funds held securely in escrow until check-in
        </p>
      </div>
    </PageShell>
  );
}

// ─── Payment Success ───────────────────────────────────────────────────────────

function PaymentSuccess({ booking, onDone }: { booking: Booking; onDone: () => void }) {
  return (
    <PageShell>
      <div style={{ padding: "48px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", textAlign: "center" }}>
        <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "rgba(58,125,68,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <CheckCircle size={36} color="#7fd88a" />
        </div>
        <h2 style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>Payment Received</h2>
        <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.8rem", lineHeight: 1.7 }}>
          Your booking for <strong style={{ color: "#fff" }}>{booking.roomName}</strong> is confirmed and your funds are held securely. The business will review and confirm your stay.
        </p>
        <button
          onClick={onDone}
          style={{ marginTop: "8px", background: "#3a7d44", border: "none", borderRadius: "12px", padding: "12px 32px", color: "#fff", fontWeight: 700, fontSize: "0.88rem", cursor: "pointer" }}
        >
          View My Bookings
        </button>
      </div>
    </PageShell>
  );
}

// ─── Layout helpers ────────────────────────────────────────────────────────────

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "#0c1110", zIndex: 0 }} />
      <div
        className="page-scroll scrollbar-hide"
        style={{ position: "absolute", inset: 0, zIndex: 2, overflowY: "auto", paddingBottom: "32px" }}
      >
        {children}
      </div>
    </div>
  );
}

function SummaryRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
      <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.72rem" }}>{label}</span>
      <span style={{ color: bold ? "#fff" : "rgba(255,255,255,0.75)", fontSize: bold ? "0.88rem" : "0.75rem", fontWeight: bold ? 700 : 400 }}>{value}</span>
    </div>
  );
}
