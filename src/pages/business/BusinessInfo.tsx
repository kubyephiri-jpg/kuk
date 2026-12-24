import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Camera, Loader2, Building2, MapPin, DollarSign, CheckCircle2, Mail, KeyRound, Pencil, Check } from "lucide-react";
import { doc, updateDoc } from "firebase/firestore";
import { sendPasswordResetEmail } from "firebase/auth";
import Header from "@/components/Header";
import { useAuth } from "@/context/AuthContext";
import { auth, db } from "@/lib/firebase";
import { replaceCloudinaryImage } from "@/lib/cloudinary";

export default function BusinessInfo() {
  const { user, refreshUser } = useAuth();
  const [, navigate] = useLocation();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // §9.2a — editable contact email, stored on the Firestore users/{uid} doc.
  // Intentionally NOT wired to Firebase Auth's login email (that needs
  // updateEmail + recent sign-in + verification — a separate feature).
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailDraft, setEmailDraft] = useState(user?.email ?? "");
  const [savingEmail, setSavingEmail] = useState(false);

  const saveEmail = async () => {
    if (!user?.uid || !emailDraft.trim()) { setEditingEmail(false); return; }
    setSavingEmail(true);
    try {
      await updateDoc(doc(db, "users", user.uid), { email: emailDraft.trim() });
      await refreshUser();
    } catch {/**/} finally {
      setSavingEmail(false);
      setEditingEmail(false);
    }
  };

  // §9.2a — password change via reset email (avoids needing a re-auth flow for updatePassword)
  const [resetSending, setResetSending] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const handleChangePassword = async () => {
    // §9.2a — must target the Firebase Auth login email, not the editable
    // Firestore contact email above (which can diverge once edited).
    const authEmail = auth.currentUser?.email;
    if (!authEmail) return;
    setResetSending(true);
    setResetMessage("");
    try {
      await sendPasswordResetEmail(auth, authEmail);
      setResetMessage(
        "If an account exists for this email, a reset link has been sent. Check your inbox — and your spam or junk folder, since it's the first email you'll get from us."
      );
    } catch {
      setResetMessage("Could not send reset email. Please try again.");
    } finally {
      setResetSending(false);
    }
  };

  const amenities = Object.entries((user as any)?.amenities ?? {}).filter(([, v]) => v).map(([k]) => k);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setError("");
    setUploading(true);
    try {
      const uploaded = await replaceCloudinaryImage(file, "kuchalo_business_photos", (user as any).cloudinaryPublicId);
      await updateDoc(doc(db, "users", user.uid), {
        profileImageUrl: uploaded.url,
        cloudinaryPublicId: uploaded.publicId,
      });
      await refreshUser();
    } catch {
      setError("Could not update photo. Please try again.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: "#0a0a0a", zIndex: 0 }} />
      <Header />

      <div className="page-scroll scrollbar-hide" style={{ position: "absolute", inset: 0, zIndex: 2, paddingTop: "82px", paddingBottom: "40px" }}>
        <div className="px-4 mb-5 flex items-center gap-2">
          <button data-testid="button-back" onClick={() => navigate("/business/profile")} style={{ background: "none", border: "none", cursor: "pointer" }}>
            <ArrowLeft size={18} color="#fff" />
          </button>
          <h1 style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>Business Info</h1>
        </div>

        <div className="flex flex-col items-center mb-6">
          <div style={{ position: "relative" }}>
            <div style={{ width: "96px", height: "96px", borderRadius: "50%", overflow: "hidden", border: "2.5px solid #3a7d44", background: "rgba(255,255,255,0.05)" }}>
              {user?.profileImageUrl ? (
                <img src={user.profileImageUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <div className="flex items-center justify-center w-full h-full">
                  <Building2 size={32} style={{ color: "rgba(255,255,255,0.3)" }} />
                </div>
              )}
            </div>
            <label
              htmlFor="business-info-photo"
              style={{
                position: "absolute", bottom: -2, right: -2, width: "28px", height: "28px", borderRadius: "50%",
                background: "#3a7d44", border: "2px solid #0a0a0a", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
              }}
            >
              {uploading ? <Loader2 size={13} color="#fff" className="animate-spin" /> : <Camera size={13} color="#fff" />}
            </label>
            <input data-testid="input-business-photo-change" id="business-info-photo" type="file" accept="image/*" onChange={handlePhotoChange} style={{ display: "none" }} />
          </div>
          {error && <p style={{ color: "#e05a5a", fontSize: "0.68rem", marginTop: "8px" }}>{error}</p>}
        </div>

        <div className="px-4 flex flex-col gap-3">
          <div className="glass-card" style={{ padding: "16px" }}>
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.65rem", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "10px" }}>Business Details</p>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Building2 size={15} style={{ color: "#3a7d44", flexShrink: 0 }} />
                <div>
                  <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.62rem" }}>Business Name</p>
                  <p style={{ color: "#fff", fontSize: "0.8rem", fontWeight: 600 }}>{user?.businessName ?? "—"}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Building2 size={15} style={{ color: "#3a7d44", flexShrink: 0 }} />
                <div>
                  <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.62rem" }}>Business Type</p>
                  <p style={{ color: "#fff", fontSize: "0.8rem", fontWeight: 600 }}>{(user as any)?.businessType ?? "—"}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <MapPin size={15} style={{ color: "#3a7d44", flexShrink: 0 }} />
                <div>
                  <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.62rem" }}>Address</p>
                  <p style={{ color: "#fff", fontSize: "0.8rem", fontWeight: 600 }}>{(user as any)?.address ?? "—"}</p>
                  {user?.province && <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.68rem" }}>{user.province}</p>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <DollarSign size={15} style={{ color: "#3a7d44", flexShrink: 0 }} />
                <div>
                  <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.62rem" }}>Price per Night</p>
                  <p style={{ color: "#fff", fontSize: "0.8rem", fontWeight: 600 }}>K{(user as any)?.pricePerNight ?? 0}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="glass-card" style={{ padding: "16px" }}>
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.65rem", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "10px" }}>Account</p>
            <div className="flex flex-col gap-3">
              {/* §9.2a — editable contact email */}
              <div className="flex items-center gap-3">
                <Mail size={15} style={{ color: "#3a7d44", flexShrink: 0 }} />
                <div className="flex-1">
                  <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.62rem" }}>Email</p>
                  {editingEmail ? (
                    <div className="flex items-center gap-2">
                      <input
                        data-testid="input-business-email"
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && saveEmail()}
                        autoFocus
                        style={{ flex: 1, background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", padding: "5px 8px", color: "#fff", fontSize: "0.8rem", outline: "none" }}
                      />
                      <button data-testid="button-save-email" onClick={saveEmail} disabled={savingEmail} style={{ background: "none", border: "none", cursor: "pointer" }}>
                        {savingEmail ? <Loader2 size={14} className="animate-spin" style={{ color: "#3a7d44" }} /> : <Check size={14} style={{ color: "#3a7d44" }} />}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <p style={{ color: "#fff", fontSize: "0.8rem", fontWeight: 600 }}>{user?.email ?? "—"}</p>
                      <button data-testid="button-edit-email" onClick={() => { setEmailDraft(user?.email ?? ""); setEditingEmail(true); }} style={{ background: "none", border: "none", cursor: "pointer" }}>
                        <Pencil size={11} style={{ color: "rgba(255,255,255,0.4)" }} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* §9.2a — change password via reset email */}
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

          <div className="glass-card" style={{ padding: "16px" }}>
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.65rem", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "10px" }}>Amenities</p>
            {amenities.length === 0 ? (
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.72rem" }}>No amenities added yet</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {amenities.map((a) => (
                  <span key={a} className="flex items-center gap-1" style={{ background: "rgba(58,125,68,0.15)", border: "1px solid rgba(58,125,68,0.4)", borderRadius: "10px", padding: "5px 10px", fontSize: "0.7rem", color: "#7fd88a" }}>
                    <CheckCircle2 size={11} /> {a}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
