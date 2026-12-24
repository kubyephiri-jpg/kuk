import { Home, Compass, MapPin, Briefcase, User } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";

const TABS = [
  { path: "/", label: "Home", Icon: Home },
  { path: "/explore", label: "Explore", Icon: Compass },
  { path: "/destinations", label: "Destinations", Icon: MapPin },
  { path: "/bookings", label: "Bookings", Icon: Briefcase },
];

export default function BottomNav() {
  const [location, navigate] = useLocation();
  const { user, previewingAsGuest, togglePreview } = useAuth();

  const profileLabel = user
    ? (previewingAsGuest ? "Profile" : user.role === "business" ? "Account" : "Profile")
    : "Sign in";

  // §item5 — while previewing as guest, the profile tab should behave like a
  // real guest's (go to /profile), not bounce back to the role dashboard.
  const handleProfileClick = () => {
    if (!user) navigate("/auth");
    else if (previewingAsGuest) navigate("/profile");
    else if (user.role === "business") navigate("/business/profile");
    else if (user.role === "contributor") navigate("/contributor");
    else navigate("/profile");
  };

  const exitPreview = () => {
    togglePreview();
    if (user?.role === "business") navigate("/business/dashboard");
    else if (user?.role === "contributor") navigate("/contributor");
  };

  const isProfileActive =
    location === "/profile" ||
    location === "/auth" ||
    location.startsWith("/business/profile") ||
    location.startsWith("/contributor");

  return (
    <>
      {/* §item5 — persistent banner while previewing guest pages as a contributor/business user */}
      {previewingAsGuest && (
        <button
          data-testid="button-exit-guest-preview"
          onClick={exitPreview}
          style={{
            position: "fixed", bottom: "68px", left: "16px", right: "16px", zIndex: 49,
            maxWidth: "398px", margin: "0 auto",
            background: "rgba(58,125,68,0.92)", backdropFilter: "blur(8px)",
            border: "1px solid rgba(255,255,255,0.25)", borderRadius: "10px",
            padding: "8px 14px", color: "#fff", fontSize: "0.72rem", fontWeight: 600,
            cursor: "pointer", boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
          }}
        >
          Previewing as Guest · Tap to exit
        </button>
      )}
      <nav
        className="glass-nav fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around px-2 py-2"
        style={{ maxWidth: "430px", margin: "0 auto", height: "64px" }}
      >
      {TABS.map(({ path, label, Icon }) => {
        const isActive = location === path || (path !== "/" && location.startsWith(path));
        return (
          <Link key={path} href={path}>
            <button
              data-testid={`nav-${label.toLowerCase()}`}
              className="flex flex-col items-center gap-0.5 px-3 py-1 transition-all duration-200"
              style={{ minWidth: "52px" }}
            >
              <Icon
                size={20}
                style={{ color: isActive ? "#3a7d44" : "rgba(255,255,255,0.55)" }}
              />
              <span
                style={{
                  fontSize: "0.65rem",
                  color: isActive ? "#3a7d44" : "rgba(255,255,255,0.55)",
                  fontWeight: isActive ? 600 : 400,
                  letterSpacing: "0.01em",
                }}
              >
                {label}
              </span>
            </button>
          </Link>
        );
      })}
      <button
        data-testid="nav-profile"
        onClick={handleProfileClick}
        className="flex flex-col items-center gap-0.5 px-3 py-1 transition-all duration-200"
        style={{ minWidth: "52px", background: "none", border: "none", cursor: "pointer" }}
      >
        <User size={20} style={{ color: isProfileActive ? "#3a7d44" : "rgba(255,255,255,0.55)" }} />
        <span
          style={{
            fontSize: "0.65rem",
            color: isProfileActive ? "#3a7d44" : "rgba(255,255,255,0.55)",
            fontWeight: isProfileActive ? 600 : 400,
            letterSpacing: "0.01em",
          }}
        >
          {profileLabel}
        </span>
      </button>
      </nav>
    </>
  );
}
