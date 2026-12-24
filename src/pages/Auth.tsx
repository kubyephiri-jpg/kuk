import { useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, User, Building2, ArrowLeft, Phone } from "lucide-react";
import { sendPasswordResetEmail } from "firebase/auth";
import { useAuth } from "@/context/AuthContext";
import { auth } from "@/lib/firebase";

type View = "signin" | "signup-guest" | "signup-business";

const BG = "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=80";

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p style={{ color: "#e05a5a", fontSize: "0.65rem", marginTop: "3px" }}>{msg}</p>;
}

const inputWrapStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.15)",
  borderRadius: "12px",
  padding: "0 12px",
  height: "46px",
};

const inputStyle: React.CSSProperties = {
  flex: 1,
  background: "none",
  border: "none",
  outline: "none",
  color: "#fff",
  fontSize: "0.82rem",
};

export default function Auth() {
  const [, navigate] = useLocation();
  const { signIn, createGuestAccount } = useAuth();
  const [view, setView] = useState<View>("signin");

  // Sign-in state
  const [siEmail, setSiEmail] = useState("");
  const [siPassword, setSiPassword] = useState("");
  const [siShowPw, setSiShowPw] = useState(false);
  const [siError, setSiError] = useState("");
  const [siLoading, setSiLoading] = useState(false);
  // §9.1 — "Forgot password?" flow on the sign-in panel
  const [resetSending, setResetSending] = useState(false);
  const [resetMessage, setResetMessage] = useState("");

  // Guest signup state
  const [gName, setGName] = useState("");
  const [gEmail, setGEmail] = useState("");
  const [gPassword, setGPassword] = useState("");
  const [gConfirm, setGConfirm] = useState("");
  const [gPhone, setGPhone] = useState("");
  const [gTerms, setGTerms] = useState(false);
  const [gShowPw, setGShowPw] = useState(false);
  const [gShowConfirm, setGShowConfirm] = useState(false);
  const [gErrors, setGErrors] = useState<Record<string, string>>({});
  const [gLoading, setGLoading] = useState(false);
  const [gSubmitError, setGSubmitError] = useState("");

  // Business signup step 1 state
  const [bName, setBName] = useState("");
  const [bOwner, setBOwner] = useState("");
  const [bEmail, setBEmail] = useState("");
  const [bPassword, setBPassword] = useState("");
  const [bConfirm, setBConfirm] = useState("");
  const [bPhone, setBPhone] = useState("");
  const [bShowPw, setBShowPw] = useState(false);
  const [bShowConfirm, setBShowConfirm] = useState(false);
  const [bErrors, setBErrors] = useState<Record<string, string>>({});

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[#@!$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

  const handleSignIn = async () => {
    setSiError("");
    setSiLoading(true);
    try {
      await signIn(siEmail.trim(), siPassword);
      navigate("/");
    } catch {
      setSiError("Incorrect email or password. Please try again.");
    } finally {
      setSiLoading(false);
    }
  };

  // §9.1 — sends a Firebase password-reset email to the entered sign-in email.
  const handleForgotPassword = async () => {
    setSiError("");
    setResetMessage("");
    if (!emailRegex.test(siEmail.trim())) {
      setSiError("Enter your email above first, then tap \"Forgot password?\"");
      return;
    }
    setResetSending(true);
    try {
      await sendPasswordResetEmail(auth, siEmail.trim());
      setResetMessage(
        "If an account exists for this email, a reset link has been sent. Check your inbox — and your spam or junk folder, since it's the first email you'll get from us."
      );
    } catch {
      setResetMessage("Could not send reset email. Please check the address and try again.");
    } finally {
      setResetSending(false);
    }
  };

  const validateGuest = () => {
    const errs: Record<string, string> = {};
    if (gName.trim().length < 3 || /\d/.test(gName)) errs.name = "Name must be at least 3 letters and contain no numbers";
    const guestEmail = gEmail.trim();
    if (!emailRegex.test(guestEmail)) errs.email = "Please enter a valid email address";
    if (!passwordRegex.test(gPassword)) errs.password = "Password must have uppercase, number, and special character";
    if (gConfirm !== gPassword) errs.confirm = "Passwords do not match";
    if (!/^\d{9}$/.test(gPhone)) errs.phone = "Please enter a valid 9-digit Zambian phone number";
    if (!gTerms) errs.terms = "Please accept the terms and conditions";
    setGErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleGuestSignup = async () => {
    setGSubmitError("");
    if (!validateGuest()) return;
    setGLoading(true);
    try {
      await createGuestAccount({ displayName: gName, email: gEmail.trim(), password: gPassword, phone: gPhone });
      navigate("/");
    } catch (e: any) {
      setGSubmitError(e?.message?.includes("email-already") ? "This email is already in use." : "Could not create account. Please try again.");
    } finally {
      setGLoading(false);
    }
  };

  const validateBusiness = () => {
    const errs: Record<string, string> = {};
    if (bName.trim().length < 3) errs.name = "Business name must be at least 3 characters";
    if (bOwner.trim().length < 3 || /\d/.test(bOwner)) errs.owner = "Owner name must be at least 3 letters";
    if (!emailRegex.test(bEmail.trim())) errs.email = "Please enter a valid email address";
    if (!passwordRegex.test(bPassword)) errs.password = "Password must have uppercase, number, and special character";
    if (bConfirm !== bPassword) errs.confirm = "Passwords do not match";
    setBErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleBusinessNext = () => {
    if (!validateBusiness()) return;
    sessionStorage.setItem(
      "biz_step1",
      JSON.stringify({ businessName: bName, ownerName: bOwner, email: bEmail.trim(), password: bPassword, phone: bPhone }),
    );
    navigate("/phone-verification");
  };

  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute", inset: 0,
          backgroundImage: `url(${BG})`,
          backgroundSize: "cover", backgroundPosition: "center",
          filter: "blur(6px)", transform: "scale(1.05)", zIndex: 0,
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.72)", zIndex: 1 }} />

      <div
        className="page-scroll scrollbar-hide"
        style={{ position: "absolute", inset: 0, zIndex: 2, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 20px" }}
      >
        <AnimatePresence mode="wait">
          {view === "signin" && (
            <motion.div
              key="signin"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.3 }}
              className="glass-card w-full"
              style={{ padding: "28px 22px", borderRadius: "22px" }}
            >
              <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.68rem", letterSpacing: "0.15em", textAlign: "center", fontWeight: 600 }}>
                ZAMBIA KUCHALO
              </p>
              <h1 style={{ color: "#fff", fontSize: "1.5rem", fontWeight: 700, textAlign: "center", marginTop: "6px", marginBottom: "22px" }}>
                Welcome back
              </h1>

              <div className="flex flex-col gap-3">
                <div style={inputWrapStyle}>
                  <Mail size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                  <input
                    data-testid="input-signin-email"
                    style={inputStyle}
                    placeholder="Email"
                    value={siEmail}
                    onChange={(e) => setSiEmail(e.target.value)}
                  />
                </div>
                <div style={inputWrapStyle}>
                  <Lock size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                  <input
                    data-testid="input-signin-password"
                    style={inputStyle}
                    type={siShowPw ? "text" : "password"}
                    placeholder="Password"
                    value={siPassword}
                    onChange={(e) => setSiPassword(e.target.value)}
                  />
                  <button onClick={() => setSiShowPw((v) => !v)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                    {siShowPw ? <EyeOff size={15} color="rgba(255,255,255,0.5)" /> : <Eye size={15} color="rgba(255,255,255,0.5)" />}
                  </button>
                </div>

                <div style={{ textAlign: "right", marginTop: "-6px" }}>
                  <button
                    data-testid="link-forgot-password"
                    onClick={handleForgotPassword}
                    disabled={resetSending}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.55)", fontSize: "0.68rem" }}
                  >
                    {resetSending ? "Sending..." : "Forgot password?"}
                  </button>
                </div>

                {resetMessage && (
                  <p style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.68rem", marginTop: "-4px" }}>{resetMessage}</p>
                )}

                <FieldError msg={siError} />

                <button
                  data-testid="button-signin"
                  onClick={handleSignIn}
                  disabled={siLoading}
                  style={{
                    marginTop: "6px", background: "#3a7d44", border: "none", borderRadius: "12px",
                    height: "46px", color: "#fff", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer",
                    opacity: siLoading ? 0.7 : 1,
                  }}
                >
                  {siLoading ? "Signing in..." : "Sign in"}
                </button>
              </div>

              <p style={{ textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: "0.75rem", marginTop: "18px" }}>
                Don't have an account?{" "}
                <button
                  data-testid="link-go-signup"
                  onClick={() => setView("signup-guest")}
                  style={{ color: "#3a7d44", fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}
                >
                  Sign up
                </button>
              </p>
              <p style={{ textAlign: "center", color: "rgba(255,255,255,0.35)", fontSize: "0.62rem", marginTop: "10px" }}>
                Contributors: use credentials provided by your admin
              </p>
            </motion.div>
          )}

          {(view === "signup-guest" || view === "signup-business") && (
            <motion.div
              key="signup"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.3 }}
              className="glass-card w-full"
              style={{ padding: "24px 22px", borderRadius: "22px" }}
            >
              {view === "signup-business" && (
                <button
                  data-testid="button-back-signin"
                  onClick={() => setView("signin")}
                  style={{ background: "none", border: "none", cursor: "pointer", marginBottom: "8px" }}
                >
                  <ArrowLeft size={18} color="#fff" />
                </button>
              )}

              {/* Toggle */}
              <div className="flex" style={{ background: "rgba(255,255,255,0.06)", borderRadius: "12px", padding: "4px", marginBottom: "18px" }}>
                <button
                  data-testid="tab-guest"
                  onClick={() => setView("signup-guest")}
                  style={{
                    flex: 1, padding: "8px", borderRadius: "9px", border: "none", cursor: "pointer",
                    fontWeight: 600, fontSize: "0.78rem",
                    background: view === "signup-guest" ? "#3a7d44" : "transparent",
                    color: view === "signup-guest" ? "#fff" : "rgba(255,255,255,0.6)",
                  }}
                >
                  Guest
                </button>
                <button
                  data-testid="tab-business"
                  onClick={() => setView("signup-business")}
                  style={{
                    flex: 1, padding: "8px", borderRadius: "9px", border: "none", cursor: "pointer",
                    fontWeight: 600, fontSize: "0.78rem",
                    background: view === "signup-business" ? "#3a7d44" : "transparent",
                    color: view === "signup-business" ? "#fff" : "rgba(255,255,255,0.6)",
                  }}
                >
                  Business
                </button>
              </div>

              {view === "signup-guest" ? (
                <>
                  <h1 style={{ color: "#fff", fontSize: "1.3rem", fontWeight: 700, marginBottom: "16px" }}>Create your account</h1>
                  <div className="flex flex-col gap-3">
                    <div>
                      <div style={inputWrapStyle}>
                        <User size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <input data-testid="input-guest-name" style={inputStyle} placeholder="Full name" value={gName} onChange={(e) => setGName(e.target.value)} />
                      </div>
                      <FieldError msg={gErrors.name} />
                    </div>
                    <div>
                      <div style={inputWrapStyle}>
                        <Mail size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <input data-testid="input-guest-email" style={inputStyle} placeholder="Email" value={gEmail} onChange={(e) => setGEmail(e.target.value)} />
                      </div>
                      <FieldError msg={gErrors.email} />
                    </div>
                    <div>
                      <div style={inputWrapStyle}>
                        <Lock size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <input data-testid="input-guest-password" style={inputStyle} type={gShowPw ? "text" : "password"} placeholder="Password" value={gPassword} onChange={(e) => setGPassword(e.target.value)} />
                        <button onClick={() => setGShowPw((v) => !v)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                          {gShowPw ? <EyeOff size={15} color="rgba(255,255,255,0.5)" /> : <Eye size={15} color="rgba(255,255,255,0.5)" />}
                        </button>
                      </div>
                      <FieldError msg={gErrors.password} />
                    </div>
                    <div>
                      <div style={inputWrapStyle}>
                        <Lock size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <input data-testid="input-guest-confirm" style={inputStyle} type={gShowConfirm ? "text" : "password"} placeholder="Confirm password" value={gConfirm} onChange={(e) => setGConfirm(e.target.value)} />
                        <button onClick={() => setGShowConfirm((v) => !v)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                          {gShowConfirm ? <EyeOff size={15} color="rgba(255,255,255,0.5)" /> : <Eye size={15} color="rgba(255,255,255,0.5)" />}
                        </button>
                      </div>
                      <FieldError msg={gErrors.confirm} />
                    </div>
                    <div>
                      <div style={inputWrapStyle}>
                        <Phone size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.8rem" }}>+260</span>
                        <input
                          data-testid="input-guest-phone"
                          style={inputStyle}
                          placeholder="9XXXXXXXX"
                          value={gPhone}
                          maxLength={9}
                          onChange={(e) => setGPhone(e.target.value.replace(/\D/g, "").slice(0, 9))}
                        />
                      </div>
                      <FieldError msg={gErrors.phone} />
                    </div>
                    <div>
                      <label className="flex items-center gap-2" style={{ cursor: "pointer" }}>
                        <input data-testid="checkbox-terms" type="checkbox" checked={gTerms} onChange={(e) => setGTerms(e.target.checked)} />
                        <span style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.68rem" }}>I accept the Terms & Conditions</span>
                      </label>
                      <FieldError msg={gErrors.terms} />
                    </div>

                    <FieldError msg={gSubmitError} />

                    <button
                      data-testid="button-create-account"
                      onClick={handleGuestSignup}
                      disabled={gLoading}
                      style={{
                        marginTop: "4px", background: "#3a7d44", border: "none", borderRadius: "12px",
                        height: "46px", color: "#fff", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer",
                        opacity: gLoading ? 0.7 : 1,
                      }}
                    >
                      {gLoading ? "Creating..." : "Create Account"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h1 style={{ color: "#fff", fontSize: "1.25rem", fontWeight: 700, marginBottom: "16px" }}>Tell us about your business</h1>
                  <div className="flex flex-col gap-3">
                    <div>
                      <div style={inputWrapStyle}>
                        <Building2 size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <input data-testid="input-business-name" style={inputStyle} placeholder="Business Name" value={bName} onChange={(e) => setBName(e.target.value)} />
                      </div>
                      <FieldError msg={bErrors.name} />
                    </div>
                    <div>
                      <div style={inputWrapStyle}>
                        <User size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <input data-testid="input-owner-name" style={inputStyle} placeholder="Owner Full Name" value={bOwner} onChange={(e) => setBOwner(e.target.value)} />
                      </div>
                      <FieldError msg={bErrors.owner} />
                    </div>
                    <div>
                      <div style={inputWrapStyle}>
                        <Mail size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <input data-testid="input-business-email" style={inputStyle} placeholder="Business Email" value={bEmail} onChange={(e) => setBEmail(e.target.value)} />
                      </div>
                      <FieldError msg={bErrors.email} />
                    </div>
                    <div>
                      <div style={inputWrapStyle}>
                        <Lock size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <input data-testid="input-business-password" style={inputStyle} type={bShowPw ? "text" : "password"} placeholder="Password" value={bPassword} onChange={(e) => setBPassword(e.target.value)} />
                        <button onClick={() => setBShowPw((v) => !v)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                          {bShowPw ? <EyeOff size={15} color="rgba(255,255,255,0.5)" /> : <Eye size={15} color="rgba(255,255,255,0.5)" />}
                        </button>
                      </div>
                      <FieldError msg={bErrors.password} />
                    </div>
                    <div>
                      <div style={inputWrapStyle}>
                        <Lock size={15} style={{ color: "rgba(255,255,255,0.5)" }} />
                        <input data-testid="input-business-confirm" style={inputStyle} type={bShowConfirm ? "text" : "password"} placeholder="Confirm Password" value={bConfirm} onChange={(e) => setBConfirm(e.target.value)} />
                        <button onClick={() => setBShowConfirm((v) => !v)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                          {bShowConfirm ? <EyeOff size={15} color="rgba(255,255,255,0.5)" /> : <Eye size={15} color="rgba(255,255,255,0.5)" />}
                        </button>
                      </div>
                      <FieldError msg={bErrors.confirm} />
                    </div>

                    <button
                      data-testid="button-business-next"
                      onClick={handleBusinessNext}
                      style={{
                        marginTop: "4px", background: "#3a7d44", border: "none", borderRadius: "12px",
                        height: "46px", color: "#fff", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer",
                      }}
                    >
                      Next
                    </button>
                  </div>
                </>
              )}

              <p style={{ textAlign: "center", color: "rgba(255,255,255,0.6)", fontSize: "0.75rem", marginTop: "16px" }}>
                Already have an account?{" "}
                <button
                  data-testid="link-go-signin"
                  onClick={() => setView("signin")}
                  style={{ color: "#3a7d44", fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}
                >
                  Sign in
                </button>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
