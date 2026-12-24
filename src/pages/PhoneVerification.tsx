import { useState } from "react";
import { useLocation } from "wouter";
import { Phone } from "lucide-react";
import type { ConfirmationResult } from "firebase/auth";
import { useAuth } from "@/context/AuthContext";

const BG = "https://images.unsplash.com/photo-1611348586804-61bf6c080437?w=1200&q=80";

export default function PhoneVerification() {
  const [, navigate] = useLocation();
  const { sendPhoneOTP, verifyPhoneOTP } = useAuth();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");

  const handleSendCode = async () => {
    setError("");
    if (phone.length < 9) {
      setError("Please enter your full 9-digit number");
      return;
    }
    setSending(true);
    try {
      const conf = await sendPhoneOTP(phone, "recaptcha-container");
      setConfirmation(conf);
    } catch {
      setError("Could not send verification code. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async () => {
    if (!confirmation) return;
    setVerifying(true);
    setError("");
    const ok = await verifyPhoneOTP(confirmation, otp);
    setVerifying(false);
    if (ok) navigate("/business-details");
    else setError("Invalid code. Please try again.");
  };

  const handleSkip = () => navigate("/business-details");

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
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1 }} />

      <div
        className="page-scroll scrollbar-hide"
        style={{ position: "absolute", inset: 0, zIndex: 2, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px" }}
      >
        <div
          style={{
            width: "84px", height: "84px", borderRadius: "50%",
            background: "rgba(58,125,68,0.2)", border: "2px solid rgba(58,125,68,0.6)",
            display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "22px",
          }}
        >
          <Phone size={34} style={{ color: "#3a7d44" }} />
        </div>

        <h1 style={{ color: "#fff", fontSize: "1.35rem", fontWeight: 700, textAlign: "center" }}>Verify your number</h1>
        <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.78rem", textAlign: "center", marginTop: "8px", marginBottom: "24px", maxWidth: "280px" }}>
          Enter your phone number to receive a verification code
        </p>

        <div className="flex items-center gap-2 w-full" style={{ maxWidth: "320px" }}>
          <div
            className="flex items-center gap-1"
            style={{
              background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "12px", padding: "0 12px", height: "48px", flexShrink: 0,
            }}
          >
            <span style={{ fontSize: "1rem" }}>🇿🇲</span>
            <span style={{ color: "#fff", fontSize: "0.85rem", fontWeight: 600 }}>+260</span>
          </div>
          <div
            style={{
              flex: 1, background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "12px", padding: "0 12px", height: "48px", display: "flex", alignItems: "center",
            }}
          >
            <input
              data-testid="input-phone-number"
              value={phone}
              maxLength={9}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 9))}
              placeholder="9XXXXXXXX"
              style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "0.9rem" }}
            />
          </div>
        </div>

        {error && <p style={{ color: "#e05a5a", fontSize: "0.7rem", marginTop: "10px" }}>{error}</p>}

        <button
          data-testid="button-send-code"
          onClick={handleSendCode}
          disabled={sending}
          style={{
            marginTop: "18px", width: "100%", maxWidth: "320px", background: "#3a7d44",
            border: "none", borderRadius: "12px", height: "48px", color: "#fff",
            fontWeight: 700, fontSize: "0.88rem", cursor: "pointer", opacity: sending ? 0.7 : 1,
          }}
        >
          {sending ? "Sending..." : confirmation ? "Resend Code" : "Send Code"}
        </button>

        {confirmation && (
          <div className="w-full" style={{ maxWidth: "320px", marginTop: "16px" }}>
            <div
              style={{
                background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: "12px", padding: "0 12px", height: "48px", display: "flex", alignItems: "center",
              }}
            >
              <input
                data-testid="input-otp"
                value={otp}
                maxLength={6}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Enter 6-digit code"
                style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "0.9rem", textAlign: "center", letterSpacing: "0.2em" }}
              />
            </div>
            <button
              data-testid="button-verify"
              onClick={handleVerify}
              disabled={verifying}
              style={{
                marginTop: "10px", width: "100%", background: "rgba(58,125,68,0.25)",
                border: "1px solid rgba(58,125,68,0.6)", borderRadius: "12px", height: "44px",
                color: "#3a7d44", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer", opacity: verifying ? 0.7 : 1,
              }}
            >
              {verifying ? "Verifying..." : "Verify"}
            </button>
          </div>
        )}

        <button
          data-testid="link-skip-verification"
          onClick={handleSkip}
          style={{ marginTop: "20px", background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.5)", fontSize: "0.75rem" }}
        >
          Already verified? Skip for now
        </button>

        <div id="recaptcha-container" />
      </div>
    </div>
  );
}
