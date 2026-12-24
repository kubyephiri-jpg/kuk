import { useRef, useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  Camera, ChevronRight, LogOut, Settings, User, MapPin, BadgeCheck,
  Bell, Globe, Lock, HelpCircle, Info, Loader2, Eye,
} from "lucide-react";
import ContributorHeader from "@/components/ContributorHeader";
import ContributorBottomNav from "@/components/ContributorBottomNav";
import { useAuth } from "@/context/AuthContext";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { uploadToCloudinary } from "@/lib/cloudinary";

const SETTINGS_ITEMS = [
  { icon: Bell, label: "Notifications" },
  { icon: Globe, label: "Language", value: "English" },
  { icon: Lock, label: "Security & Privacy" },
  { icon: HelpCircle, label: "Help & Support" },
  { icon: Info, label: "About Zambia Kuchalo" },
];

export default function ContributorProfile() {
  const { user, signOut, refreshUser, togglePreview } = useAuth();
  const [, navigate] = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const displayName = user?.displayName?.trim() || null;

  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut();
    navigate("/");
  };

  // §7&8 — upload profile image → Cloudinary → save to users/{uid}
  const handleAvatarPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.uid) return;
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadToCloudinary(file, "kuchalo_province_photos");
      await setDoc(doc(db, "users", user.uid), { profileImageUrl: uploaded.url }, { merge: true });
      await refreshUser();
    } catch {/**/} finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const PROFILE_ITEMS = [
    {
      icon: User,
      label: "Personal Info",
      value: displayName ?? "—",
      onPress: () => navigate("/contributor/personal-info"),
    },
    {
      icon: MapPin,
      label: "Location",
      value: user?.province ?? "—",
      onPress: undefined,
    },
    {
      icon: BadgeCheck,
      label: "Contributor Profile",
      value: "",
      onPress: undefined,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="relative page-container"
      style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}
    >
      {/* Background — keep existing stock for profile page only */}
      <div
        style={{
          position: "absolute", inset: 0,
          backgroundImage: "url(https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=1200)",
          backgroundSize: "cover", backgroundPosition: "center",
          filter: "blur(8px)", transform: "scale(1.05)", zIndex: 0,
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.72)", zIndex: 1 }} />

      <ContributorHeader />

      <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="flex flex-col items-center mb-6"
        >
          {/* §7&8 — tappable avatar */}
          <div style={{ position: "relative" }}>
            <div
              style={{ width: "92px", height: "92px", borderRadius: "50%", overflow: "hidden", border: "2.5px solid #3a7d44", background: "rgba(255,255,255,0.05)", cursor: "pointer" }}
              onClick={() => !uploadingAvatar && avatarInputRef.current?.click()}
            >
              {uploadingAvatar ? (
                <div className="flex items-center justify-center w-full h-full">
                  <Loader2 size={28} style={{ color: "#3a7d44" }} className="animate-spin" />
                </div>
              ) : user?.profileImageUrl ? (
                <img src={user.profileImageUrl} alt={displayName ?? "Avatar"} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <div className="flex items-center justify-center w-full h-full">
                  <User size={32} style={{ color: "rgba(255,255,255,0.3)" }} />
                </div>
              )}
            </div>
            <button
              data-testid="button-change-avatar"
              onClick={() => !uploadingAvatar && avatarInputRef.current?.click()}
              style={{
                position: "absolute", bottom: 0, right: 0,
                width: "26px", height: "26px", borderRadius: "50%",
                background: "#3a7d44", border: "2px solid #0a0a0a",
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <Camera size={12} color="#fff" />
            </button>
            <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarPick} style={{ display: "none" }} />
          </div>

          <p style={{ color: "#fff", fontSize: "1.15rem", fontWeight: 700, marginTop: "12px" }}>
            {displayName ?? "Contributor"}
          </p>

          {/* §7 — show contributor's name in badge; fallback to "Contributor" */}
          <span
            className="flex items-center gap-1"
            style={{
              background: "rgba(58,125,68,0.18)", border: "1px solid rgba(58,125,68,0.5)",
              borderRadius: "20px", padding: "3px 12px", marginTop: "6px",
              color: "#7fd88a", fontSize: "0.7rem", fontWeight: 600,
            }}
          >
            <User size={11} /> {displayName ?? "Contributor"}
          </span>

          <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.75rem", marginTop: "8px" }}>{user?.email}</p>

          <div className="flex items-center gap-2 mt-3">
            <button
              data-testid="button-edit-profile"
              onClick={() => navigate("/contributor/personal-info")}
              className="flex items-center gap-1.5"
              style={{
                background: "rgba(58,125,68,0.12)", border: "1px solid rgba(58,125,68,0.6)",
                borderRadius: "20px", padding: "6px 16px",
                color: "#7fd88a", fontSize: "0.75rem", fontWeight: 600, cursor: "pointer",
              }}
            >
              <Settings size={12} /> Edit Profile
            </button>
            {/* §item5 — enter "View as Guest" preview mode */}
            <button
              data-testid="button-view-as-guest"
              onClick={() => { togglePreview(); navigate("/"); }}
              className="flex items-center gap-1.5"
              style={{
                background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: "20px", padding: "6px 16px",
                color: "rgba(255,255,255,0.8)", fontSize: "0.75rem", fontWeight: 600, cursor: "pointer",
              }}
            >
              <Eye size={12} /> View as Guest
            </button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="px-4 mb-4"
        >
          <div className="glass-card overflow-hidden" style={{ borderRadius: "16px" }}>
            {PROFILE_ITEMS.map(({ icon: Icon, label, value, onPress }, i) => (
              <button
                key={label}
                data-testid={`profile-item-${label.toLowerCase().replace(/\s+/g, "-")}`}
                onClick={onPress}
                className="flex items-center justify-between w-full active:opacity-60 transition-opacity"
                style={{
                  padding: "14px 16px", background: "none", border: "none",
                  borderBottom: i < PROFILE_ITEMS.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
                  cursor: onPress ? "pointer" : "default",
                }}
              >
                <div className="flex items-center gap-3">
                  <Icon size={16} style={{ color: "#3a7d44" }} />
                  <span style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 600 }}>{label}</span>
                </div>
                <div className="flex items-center gap-2">
                  {value && <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem" }}>{value}</span>}
                  <ChevronRight size={15} style={{ color: "rgba(255,255,255,0.3)" }} />
                </div>
              </button>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className="px-4 mb-4"
        >
          <div className="glass-card overflow-hidden" style={{ borderRadius: "16px" }}>
            {SETTINGS_ITEMS.map(({ icon: Icon, label, value }, i) => (
              <button
                key={label}
                data-testid={`setting-${label.toLowerCase().replace(/\s+/g, "-")}`}
                className="flex items-center justify-between w-full active:opacity-60 transition-opacity"
                style={{
                  padding: "14px 16px", background: "none", border: "none",
                  borderBottom: i < SETTINGS_ITEMS.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
                  cursor: "pointer",
                }}
              >
                <div className="flex items-center gap-3">
                  <Icon size={16} style={{ color: "#3a7d44" }} />
                  <span style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 600 }}>{label}</span>
                </div>
                <div className="flex items-center gap-2">
                  {value && <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem" }}>{value}</span>}
                  <ChevronRight size={15} style={{ color: "rgba(255,255,255,0.3)" }} />
                </div>
              </button>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="px-4"
        >
          <button
            data-testid="button-contributor-logout"
            onClick={handleLogout}
            disabled={loggingOut}
            className="glass-card flex items-center justify-between w-full active:opacity-60 transition-opacity"
            style={{ padding: "14px 16px", border: "1px solid rgba(200,16,46,0.25)", cursor: "pointer" }}
          >
            <div className="flex items-center gap-3">
              <LogOut size={17} style={{ color: "#c8102e" }} />
              <span style={{ color: "#c8102e", fontSize: "0.85rem", fontWeight: 600 }}>{loggingOut ? "Logging out..." : "Logout"}</span>
            </div>
          </button>
        </motion.div>
      </div>

      <ContributorBottomNav />
    </motion.div>
  );
}
