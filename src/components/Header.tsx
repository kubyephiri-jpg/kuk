import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";

export default function Header() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user || user.role !== "guest") {
      setUnreadCount(0);
      return;
    }
    const q = query(
      collection(db, "bookings"),
      where("guestId", "==", user.uid),
      where("guestSeenUpdate", "==", false),
    );
    return onSnapshot(q, (snap) => setUnreadCount(snap.size), (err) => { console.error("Unread booking query failed:", err); setUnreadCount(0); });
  }, [user]);

  return (
    <div
      className="glass-header fixed top-0 left-0 right-0 z-50 px-4 pt-3 pb-2"
      style={{ maxWidth: "430px", margin: "0 auto" }}
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-baseline gap-1">
            <span
              className="logo-font text-white leading-none"
              style={{ fontSize: "2.1rem", lineHeight: 1.1 }}
            >
              Zambia
            </span>
            <span
              className="text-white font-light tracking-wide"
              style={{ fontSize: "0.95rem" }}
            >
              Kuchalo
            </span>
          </div>
          {/* Zambia flag colour stripes */}
          <div className="flex gap-1 mt-1" style={{ paddingLeft: "2px" }}>
            <span style={{ display: "block", height: "3px", width: "40px", borderRadius: "2px", background: "#3a7d44" }} />
            <span style={{ display: "block", height: "3px", width: "32px", borderRadius: "2px", background: "#c8102e" }} />
            <span style={{ display: "block", height: "3px", width: "24px", borderRadius: "2px", background: "#ef8c00" }} />
            <span style={{ display: "block", height: "3px", width: "18px", borderRadius: "2px", background: "#1a1a1a" }} />
          </div>
        </div>

        <div style={{ position: "relative" }}>
          <button
            data-testid="button-notification"
            className="glass-card flex items-center justify-center"
            style={{ width: "38px", height: "38px", borderRadius: "50%" }}
            onClick={() => navigate("/my-bookings")}
          >
            <Bell size={16} className="text-white" />
          </button>
          {unreadCount > 0 && (
            <span style={{ position: "absolute", top: "-4px", right: "-5px", minWidth: "16px", height: "16px", padding: "0 4px", borderRadius: "10px", background: "#c8102e", border: "1.5px solid #000", color: "#fff", fontSize: "0.58rem", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
