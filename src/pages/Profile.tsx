import { useState } from "react";
import { useLocation } from "wouter";
import { Camera, ChevronRight, Loader2, LogOut, User, Briefcase, Bookmark, Heart, Clock, Bell, Globe, Lock, HelpCircle, Info, UserPlus, Settings, BookOpen } from "lucide-react";
import { doc, updateDoc } from "firebase/firestore";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import { replaceCloudinaryImage } from "@/lib/cloudinary";

const SETTINGS_ITEMS = [
  { icon: User, label: "Personal Information", path: "/profile/personal-info" },
  { icon: Briefcase, label: "My Bookings", path: "/my-bookings" },
  { icon: Bookmark, label: "Saved Destinations" },
  { icon: Heart, label: "Favorites" },
  { icon: Clock, label: "Travel History" },
  { icon: Bell, label: "Notifications" },
  { icon: Globe, label: "Language" },
  { icon: Lock, label: "Security & Privacy" },
  { icon: HelpCircle, label: "Help & Support" },
  { icon: Info, label: "About Zambia Kuchalo" },
];

const ACCOUNT_ITEMS = [
  { icon: UserPlus, label: "Create Contributor Account" },
  { icon: Settings, label: "Become a Contributor" },
  { icon: BookOpen, label: "Contributor Guidelines" },
];

export default function Profile() {
  const { user, signOut, refreshUser } = useAuth();
  const [, navigate] = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  // §9.2c — tap-to-replace profile photo, same pattern as BusinessInfo.tsx/contributor/Profile.tsx
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut();
    navigate("/");
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingAvatar(true);
    try {
      const uploaded = await replaceCloudinaryImage(file, "kuchalo_business_photos", (user as any).cloudinaryPublicId);
      await updateDoc(doc(db, "users", user.uid), {
        profileImageUrl: uploaded.url,
        cloudinaryPublicId: uploaded.publicId,
      });
      await refreshUser();
    } catch {/**/} finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  return (
    <div
      className="relative page-container"
      style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}
    >
      {/* Background */}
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

      <div
        className="page-scroll scrollbar-hide"
        style={{
          position: "absolute", inset: 0, zIndex: 2,
          paddingTop: "82px", paddingBottom: "80px",
        }}
      >
        {/* Profile card */}
        <div className="px-4 mb-4">
          <div className="glass-card flex items-center gap-4" style={{ padding: "16px" }}>
            <div style={{ position: "relative" }}>
              <div style={{ width: "64px", height: "64px", borderRadius: "50%", overflow: "hidden", border: "2px solid rgba(58,125,68,0.7)", background: "rgba(255,255,255,0.05)" }}>
                {user?.profileImageUrl ? (
                  <img
                    src={user.profileImageUrl}
                    alt={user.displayName ?? "Profile"}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <div className="flex items-center justify-center w-full h-full">
                    <User size={24} style={{ color: "rgba(255,255,255,0.3)" }} />
                  </div>
                )}
              </div>
              <label
                htmlFor="profile-avatar-input"
                data-testid="button-change-avatar"
                style={{
                  position: "absolute", bottom: 0, left: 0,
                  width: "22px", height: "22px", borderRadius: "50%",
                  background: "#3a7d44", border: "none",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                {uploadingAvatar ? <Loader2 size={11} color="#fff" className="animate-spin" /> : <Camera size={12} color="#fff" />}
              </label>
              <input
                data-testid="input-profile-avatar"
                id="profile-avatar-input"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                style={{ display: "none" }}
              />
            </div>
            <div className="flex-1">
              <p style={{ color: "#fff", fontSize: "1rem", fontWeight: 700 }}>{user?.displayName ?? "Guest"}</p>
              <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.72rem" }}>{user?.email ?? ""}</p>
            </div>
            <button
              data-testid="button-edit-profile"
              className="glass-card flex items-center gap-1.5"
              style={{ padding: "7px 12px", borderRadius: "10px", fontSize: "0.7rem", color: "rgba(255,255,255,0.8)" }}
            >
              <Settings size={12} />
              Edit Profile
            </button>
          </div>
        </div>

        {/* Settings section */}
        <div className="px-4 mb-3">
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px", letterSpacing: "0.05em", textTransform: "uppercase" }}>
            Settings
          </p>
          <div className="glass-card overflow-hidden" style={{ borderRadius: "16px" }}>
            {SETTINGS_ITEMS.map(({ icon: Icon, label, path }, i) => (
              <button
                key={label}
                data-testid={`setting-${label.toLowerCase().replace(/\s+/g, "-")}`}
                onClick={() => path && navigate(path)}
                className="flex items-center justify-between w-full"
                style={{
                  padding: "13px 16px", background: "none", border: "none",
                  borderBottom: i < SETTINGS_ITEMS.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
                  cursor: path ? "pointer" : "default",
                }}
              >
                <div className="flex items-center gap-3">
                  <Icon size={16} style={{ color: "#3a7d44" }} />
                  <span style={{ color: "rgba(255,255,255,0.85)", fontSize: "0.8rem" }}>{label}</span>
                </div>
                <ChevronRight size={15} style={{ color: "rgba(255,255,255,0.3)" }} />
              </button>
            ))}
          </div>
        </div>

        {/* Account section */}
        <div className="px-4 mb-3">
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px", letterSpacing: "0.05em", textTransform: "uppercase" }}>
            Account
          </p>
          <div className="glass-card overflow-hidden" style={{ borderRadius: "16px" }}>
            {ACCOUNT_ITEMS.map(({ icon: Icon, label }, i) => (
              <button
                key={label}
                data-testid={`account-${label.toLowerCase().replace(/\s+/g, "-")}`}
                className="flex items-center justify-between w-full"
                style={{
                  padding: "13px 16px", background: "none", border: "none",
                  borderBottom: i < ACCOUNT_ITEMS.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
                  cursor: "pointer",
                }}
              >
                <div className="flex items-center gap-3">
                  <Icon size={16} style={{ color: "#3a7d44" }} />
                  <span style={{ color: "rgba(255,255,255,0.85)", fontSize: "0.8rem" }}>{label}</span>
                </div>
                <ChevronRight size={15} style={{ color: "rgba(255,255,255,0.3)" }} />
              </button>
            ))}
          </div>
        </div>

        {/* Danger Zone */}
        <div className="px-4 mb-6">
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem", fontWeight: 600, marginBottom: "8px", letterSpacing: "0.05em", textTransform: "uppercase" }}>
            Danger Zone
          </p>
          <div className="glass-card overflow-hidden" style={{ borderRadius: "16px", border: "1px solid rgba(200,16,46,0.2)" }}>
            <button
              data-testid="button-logout"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center justify-between w-full"
              style={{ padding: "14px 16px", background: "rgba(200,16,46,0.05)", border: "none", cursor: "pointer" }}
            >
              <div className="flex items-center gap-3">
                <LogOut size={16} style={{ color: "#c8102e" }} />
                <span style={{ color: "#c8102e", fontSize: "0.8rem", fontWeight: 500 }}>{loggingOut ? "Logging out..." : "Logout"}</span>
              </div>
              <ChevronRight size={15} style={{ color: "rgba(200,16,46,0.4)" }} />
            </button>
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
