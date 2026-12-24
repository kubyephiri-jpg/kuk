import { useState } from "react";
import { useLocation } from "wouter";
import { Camera, ChevronRight, LogOut, Building2, BedDouble, LayoutGrid, Clock, Bell, Wallet, HelpCircle, Eye } from "lucide-react";
import Header from "@/components/Header";
import BusinessBottomNav from "@/components/BusinessBottomNav";
import { useAuth } from "@/context/AuthContext";

const CARDS = [
  { icon: Building2, label: "Business Info", path: "/business/business-info" },
  { icon: BedDouble, label: "Add Room Type", path: "/business/add-room" },
  { icon: LayoutGrid, label: "Manage Rooms", path: "/business/manage-rooms" },
  { icon: Clock, label: "Opening Hours", path: "/business/opening-hours" },
  { icon: Bell, label: "Notifications", path: null },
  { icon: Wallet, label: "Payout Details", path: null },
  { icon: HelpCircle, label: "Help & Support", path: null },
];

export default function BusinessProfile() {
  const { user, signOut, togglePreview } = useAuth();
  const [, navigate] = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut();
    navigate("/");
  };

  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute", inset: 0,
          backgroundImage: "url(https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=1200)",
          backgroundSize: "cover", backgroundPosition: "center",
          filter: "blur(8px)", transform: "scale(1.05)", zIndex: 0,
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.72)", zIndex: 1 }} />

      <Header />

      <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}>
        <div className="flex flex-col items-center mb-5">
          <div style={{ position: "relative" }}>
            <div style={{ width: "88px", height: "88px", borderRadius: "50%", overflow: "hidden", border: "2.5px solid #3a7d44", background: "rgba(255,255,255,0.05)" }}>
              {user?.profileImageUrl ? (
                <img src={user.profileImageUrl} alt={user.businessName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <div className="flex items-center justify-center w-full h-full">
                  <Building2 size={30} style={{ color: "rgba(255,255,255,0.3)" }} />
                </div>
              )}
            </div>
          </div>
          <p style={{ color: "#fff", fontSize: "1.15rem", fontWeight: 700, marginTop: "10px" }}>{user?.businessName ?? "Your Business"}</p>
          <div className="flex items-center gap-2 mt-2">
            <button
              data-testid="button-edit-profile"
              onClick={() => navigate("/business/business-info")}
              className="flex items-center gap-1"
              style={{
                background: "rgba(58,125,68,0.15)", border: "1px solid rgba(58,125,68,0.6)", borderRadius: "20px",
                padding: "4px 14px", color: "#7fd88a", fontSize: "0.72rem", fontWeight: 600, cursor: "pointer",
              }}
            >
              <Camera size={11} /> Edit
            </button>
            {/* §item5 — enter "View as Guest" preview mode */}
            <button
              data-testid="button-view-as-guest"
              onClick={() => { togglePreview(); navigate("/"); }}
              className="flex items-center gap-1"
              style={{
                background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: "20px",
                padding: "4px 14px", color: "rgba(255,255,255,0.8)", fontSize: "0.72rem", fontWeight: 600, cursor: "pointer",
              }}
            >
              <Eye size={11} /> View as Guest
            </button>
          </div>
        </div>

        <div className="px-4 flex flex-col gap-2.5 mb-6">
          {CARDS.map(({ icon: Icon, label, path }) => (
            <button
              key={label}
              data-testid={`card-${label.toLowerCase().replace(/\s+/g, "-")}`}
              onClick={() => path && navigate(path)}
              className="glass-card flex items-center justify-between w-full"
              style={{ padding: "14px 16px", border: "1px solid rgba(255,255,255,0.12)", cursor: "pointer" }}
            >
              <div className="flex items-center gap-3">
                <Icon size={17} style={{ color: "#3a7d44" }} />
                <span style={{ color: "#fff", fontSize: "0.85rem", fontWeight: 600 }}>{label}</span>
              </div>
              <ChevronRight size={16} style={{ color: "rgba(255,255,255,0.3)" }} />
            </button>
          ))}

          <button
            data-testid="button-business-signout"
            onClick={handleLogout}
            disabled={loggingOut}
            className="glass-card flex items-center justify-between w-full"
            style={{ padding: "14px 16px", border: "1px solid rgba(200,16,46,0.25)", cursor: "pointer" }}
          >
            <div className="flex items-center gap-3">
              <LogOut size={17} style={{ color: "#c8102e" }} />
              <span style={{ color: "#c8102e", fontSize: "0.85rem", fontWeight: 600 }}>{loggingOut ? "Signing out..." : "Sign Out"}</span>
            </div>
          </button>
        </div>
      </div>

      <BusinessBottomNav />
    </div>
  );
}
