import { useState } from "react";
import { ArrowLeft, CreditCard, Loader2, Phone, Smartphone } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

type Network = "MTN_MOMO_ZMB" | "AIRTEL_OAPI_ZMB" | "ZAMTEL_ZMB";

const NETWORK_LABELS: Record<Network, string> = {
  MTN_MOMO_ZMB: "MTN Mobile Money",
  AIRTEL_OAPI_ZMB: "Airtel Money",
  ZAMTEL_ZMB: "Zamtel Kwacha",
};

interface Props {
  bookingId: string;
  bookingPhone?: string;
  totalPrice: number;
  onSuccess: () => void;
  onBack: () => void;
}

export default function MobileMoneyCheckout({ bookingId, bookingPhone, totalPrice, onSuccess, onBack }: Props) {
  const { firebaseUser } = useAuth();
  const [network, setNetwork] = useState<Network>("MTN_MOMO_ZMB");
  const [useDifferentNumber, setUseDifferentNumber] = useState(false);
  const [paymentPhone, setPaymentPhone] = useState(bookingPhone ?? "");
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    if (!firebaseUser) { setError("You must be signed in."); return; }
    if (!paymentPhone.trim()) { setError("Please enter your mobile money number."); return; }
    if (!/^\d{4,5}$/.test(pin)) { setError("Enter your 4–5 digit PIN."); return; }

    setSubmitting(true);
    try {
      const token = await firebaseUser.getIdToken();
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/payments/initiate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ bookingId, network, phone: paymentPhone.trim() }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.message ?? "Payment failed. Please try again.");
      }
      onSuccess();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Payment failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <button onClick={onBack} style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: "5px", background: "none", border: "none", color: "rgba(255,255,255,0.65)", fontSize: "0.72rem", cursor: "pointer", padding: 0 }}>
        <ArrowLeft size={14} /> Payment methods
      </button>
      <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(58,125,68,0.45)", borderRadius: "14px", padding: "14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
          <Smartphone size={16} color="#7fd88a" />
          <span style={{ color: "#fff", fontSize: "0.82rem", fontWeight: 700 }}>Mobile Money</span>
        </div>
        <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
          {(Object.keys(NETWORK_LABELS) as Network[]).map((item) => (
            <button key={item} onClick={() => setNetwork(item)} style={{ flex: 1, padding: "8px 4px", borderRadius: "10px", fontSize: "0.62rem", fontWeight: 600, background: network === item ? "#3a7d44" : "rgba(255,255,255,0.06)", border: network === item ? "none" : "1px solid rgba(255,255,255,0.1)", color: network === item ? "#fff" : "rgba(255,255,255,0.5)", cursor: "pointer" }}>
              {item.split("_")[0]}
            </button>
          ))}
        </div>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.65rem", marginBottom: "10px" }}>{NETWORK_LABELS[network]}</p>
        <label style={{ display: "flex", alignItems: "center", gap: "8px", color: "rgba(255,255,255,0.65)", fontSize: "0.7rem", marginBottom: "8px" }}>
          <input type="checkbox" checked={useDifferentNumber} onChange={(e) => { setUseDifferentNumber(e.target.checked); if (!e.target.checked) setPaymentPhone(bookingPhone ?? ""); }} />
          Use a different number
        </label>
        <div style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "12px", height: "44px", display: "flex", alignItems: "center", padding: "0 12px", gap: "6px" }}>
          <Phone size={14} color="rgba(255,255,255,0.4)" />
          <input type="tel" value={paymentPhone} onChange={(e) => setPaymentPhone(e.target.value)} readOnly={!useDifferentNumber} placeholder="+260 97X XXX XXX" style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "16px", fontFamily: "inherit" }} />
        </div>
        <label style={{ display: "block", color: "rgba(255,255,255,0.65)", fontSize: "0.7rem", marginTop: "12px", marginBottom: "6px" }}>Mobile money PIN</label>
        <input type="password" inputMode="numeric" maxLength={5} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} placeholder="4–5 digits" style={{ width: "100%", boxSizing: "border-box", height: "44px", padding: "0 12px", borderRadius: "12px", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: "16px", outline: "none" }} />
        {/* TODO: confirm with Instacompay whether real STK push takes PIN in-app or pushes to the user's phone — if the latter, replace this step with a waiting screen instead of a PIN field. */}
      </div>
      <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: "14px", padding: "14px", opacity: 0.5 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}><CreditCard size={16} color="rgba(255,255,255,0.4)" /><span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.82rem", fontWeight: 600 }}>Card Payment</span><span style={{ marginLeft: "auto", color: "rgba(255,255,255,0.4)", fontSize: "0.62rem" }}>Coming soon</span></div>
      </div>
      {error && <p style={{ color: "#e05a5a", fontSize: "0.72rem", padding: "8px 12px", background: "rgba(224,90,90,0.1)", borderRadius: "8px" }}>{error}</p>}
      <button onClick={submit} disabled={submitting} style={{ width: "100%", height: "50px", borderRadius: "14px", background: submitting ? "rgba(58,125,68,0.5)" : "#3a7d44", border: "none", color: "#fff", fontWeight: 700, fontSize: "0.9rem", cursor: submitting ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
        {submitting && <Loader2 size={16} className="animate-spin" />} {submitting ? "Processing…" : `Pay K${totalPrice?.toLocaleString()} ZMW`}
      </button>
    </div>
  );
}