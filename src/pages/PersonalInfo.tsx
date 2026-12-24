import { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2, Save, KeyRound } from "lucide-react";
import { doc, setDoc } from "firebase/firestore";
import { sendPasswordResetEmail } from "firebase/auth";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import { useAuth } from "@/context/AuthContext";
import { auth, db } from "@/lib/firebase";

// §9.2b — guest equivalent of contributor/PersonalInfo.tsx: editable name/phone,
// display-only email, plus the same Change Password (reset-email) action.
export default function PersonalInfo() {
  const { user, refreshUser } = useAuth();
  const [, navigate] = useLocation();

  const [name, setName] = useState(user?.displayName ?? "");
  const [phone, setPhone] = useState((user as any)?.phone ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [resetSending, setResetSending] = useState(false);
  const [resetMessage, setResetMessage] = useState("");

  const handleSave = async () => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, "users", user.uid),
        {
          displayName: name.trim() || user.displayName,
          phone: phone.trim(),
        },
        { merge: true }
      );
      await refreshUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {/**/} finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!user?.email) return;
    setResetSending(true);
    setResetMessage("");
    try {
      await sendPasswordResetEmail(auth, user.email);
      setResetMessage(
        "If an account exists for this email, a reset link has been sent. Check your inbox — and your spam or junk folder, since it's the first email you'll get from us."
      );
    } catch {
      setResetMessage("Could not send reset email. Please try again.");
    } finally {
      setResetSending(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="relative page-container"
      style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}
    >
      <div style={{ position: "absolute", inset: 0, background: "#0a0a0a", zIndex: 0 }} />
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1 }} />

      <Header />

      <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "80px" }}>
        <div className="px-4 mb-6 flex items-center gap-3">
          <button
            data-testid="button-back"
            onClick={() => navigate("/profile")}
            style={{ background: "rgba(58,125,68,0.15)", border: "1px solid rgba(58,125,68,0.5)", borderRadius: "50%", width: "34px", height: "34px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
          >
            <ArrowLeft size={16} style={{ color: "#3a7d44" }} />
          </button>
          <div>
            <h1 style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>Personal Info</h1>
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.7rem" }}>Update your profile details</p>
          </div>
        </div>

        <div className="px-4 flex flex-col gap-4">
          <div>
            <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.72rem", fontWeight: 600, display: "block", marginBottom: "6px" }}>
              Full Name
            </label>
            <div className="glass-card flex items-center gap-2 px-3" style={{ height: "44px" }}>
              <input
                data-testid="input-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "0.82rem" }}
              />
            </div>
          </div>

          <div>
            <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.72rem", fontWeight: 600, display: "block", marginBottom: "6px" }}>
              Cell Number
            </label>
            <div className="glass-card flex items-center gap-2 px-3" style={{ height: "44px" }}>
              <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.82rem" }}>+260</span>
              <div style={{ width: "1px", height: "20px", background: "rgba(255,255,255,0.12)" }} />
              <input
                data-testid="input-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                placeholder="97 123 4567"
                inputMode="numeric"
                maxLength={9}
                style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "0.82rem" }}
              />
            </div>
          </div>

          <div>
            <label style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.72rem", fontWeight: 600, display: "block", marginBottom: "6px" }}>
              Email <span style={{ color: "rgba(255,255,255,0.3)", fontWeight: 400 }}>(can't be changed here)</span>
            </label>
            <div className="glass-card flex items-center gap-2 px-3" style={{ height: "44px", opacity: 0.5 }}>
              <span style={{ color: "#fff", fontSize: "0.82rem" }}>{user?.email ?? "—"}</span>
            </div>
          </div>

          <button
            data-testid="button-save"
            onClick={handleSave}
            disabled={saving}
            style={{
              background: saved ? "rgba(58,125,68,0.7)" : "#3a7d44",
              border: "none", borderRadius: "12px", padding: "14px",
              color: "#fff", fontSize: "0.85rem", fontWeight: 700,
              cursor: saving ? "default" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
              transition: "background 0.2s",
            }}
          >
            {saving ? (
              <><Loader2 size={16} className="animate-spin" /> Saving...</>
            ) : saved ? (
              "✓ Saved"
            ) : (
              <><Save size={16} /> Save Changes</>
            )}
          </button>

          {/* §9.2b — Change Password */}
          <div className="glass-card" style={{ padding: "14px" }}>
            <div className="flex items-center gap-3">
              <KeyRound size={15} style={{ color: "#3a7d44", flexShrink: 0 }} />
              <div className="flex-1">
                <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.62rem" }}>Password</p>
                <button
                  data-testid="button-change-password"
                  onClick={handleChangePassword}
                  disabled={resetSending}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#3a7d44", fontSize: "0.78rem", fontWeight: 600, padding: 0 }}
                >
                  {resetSending ? "Sending..." : "Change Password"}
                </button>
                {resetMessage && <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.65rem", marginTop: "3px" }}>{resetMessage}</p>}
              </div>
            </div>
          </div>
        </div>
      </div>

      <BottomNav />
    </motion.div>
  );
}
