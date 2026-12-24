import { Home, MapPin, MessageCircle, User } from "lucide-react";
import { Link, useLocation } from "wouter";

const TABS = [
  { path: "/contributor", label: "Home", Icon: Home },
  { path: "/contributor/destinations", label: "Destinations", Icon: MapPin },
  { path: "/contributor/messages", label: "Messages", Icon: MessageCircle },
];

export default function ContributorBottomNav() {
  const [location, navigate] = useLocation();

  return (
    <nav
      className="glass-nav fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around px-2 py-2"
      style={{ maxWidth: "430px", margin: "0 auto", height: "64px" }}
    >
      {TABS.map(({ path, label, Icon }) => {
        const isActive = location === path;
        return (
          <Link key={path} href={path}>
            <button
              data-testid={`nav-contributor-${label.toLowerCase()}`}
              className="flex flex-col items-center gap-0.5 px-3 py-1 transition-all duration-200"
              style={{ minWidth: "52px" }}
            >
              <Icon size={20} style={{ color: isActive ? "#3a7d44" : "rgba(255,255,255,0.55)" }} />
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
        data-testid="nav-contributor-profile"
        onClick={() => navigate("/contributor/profile")}
        className="flex flex-col items-center gap-0.5 px-3 py-1"
        style={{ minWidth: "52px", background: "none", border: "none", cursor: "pointer" }}
      >
        <User size={20} style={{ color: location === "/contributor/profile" ? "#3a7d44" : "rgba(255,255,255,0.55)" }} />
        <span
          style={{
            fontSize: "0.65rem",
            color: location === "/contributor/profile" ? "#3a7d44" : "rgba(255,255,255,0.55)",
            fontWeight: location === "/contributor/profile" ? 600 : 400,
          }}
        >
          Profile
        </span>
      </button>
    </nav>
  );
}
