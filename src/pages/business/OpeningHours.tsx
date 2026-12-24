import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Loader2, Check } from "lucide-react";
import { doc, updateDoc } from "firebase/firestore";
import Header from "@/components/Header";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

interface DayHours {
  open: string;
  close: string;
}

export default function OpeningHours() {
  const { user, refreshUser } = useAuth();
  const [, navigate] = useLocation();
  const [alwaysOpen, setAlwaysOpen] = useState(false);
  const [hours, setHours] = useState<Record<string, DayHours>>(
    DAYS.reduce((acc, d) => ({ ...acc, [d]: { open: "08:00", close: "18:00" } }), {} as Record<string, DayHours>),
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const existing = (user as any)?.openingHours;
    if (existing && Object.keys(existing).length > 0) {
      if (existing.alwaysOpen) setAlwaysOpen(true);
      if (existing.days) setHours((prev) => ({ ...prev, ...existing.days }));
    }
  }, [user]);

  const updateDay = (day: string, field: keyof DayHours, value: string) => {
    setHours((prev) => ({ ...prev, [day]: { ...prev[day], [field]: value } }));
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    setSaved(false);
    try {
      await updateDoc(doc(db, "users", user.uid), {
        openingHours: { alwaysOpen, days: hours },
      });
      await refreshUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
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
          <h1 style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700 }}>Opening Hours</h1>
        </div>

        <div className="px-4 mb-4">
          <div className="glass-card flex items-center justify-between" style={{ padding: "14px 16px" }}>
            <div>
              <p style={{ color: "#fff", fontSize: "0.85rem", fontWeight: 600 }}>Open 24/7</p>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.68rem", marginTop: "1px" }}>Guests can book anytime, every day</p>
            </div>
            <Switch data-testid="switch-always-open" checked={alwaysOpen} onCheckedChange={setAlwaysOpen} />
          </div>
        </div>

        {!alwaysOpen && (
          <div className="px-4 flex flex-col gap-2.5">
            {DAYS.map((day) => (
              <div key={day} className="glass-card flex items-center justify-between" style={{ padding: "12px 16px" }}>
                <span style={{ color: "#fff", fontSize: "0.8rem", fontWeight: 600, width: "84px", flexShrink: 0 }}>{day}</span>
                <div className="flex items-center gap-2">
                  <input
                    data-testid={`input-open-${day.toLowerCase()}`}
                    type="time"
                    value={hours[day].open}
                    onChange={(e) => updateDay(day, "open", e.target.value)}
                    style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", padding: "5px 8px", color: "#fff", fontSize: "0.72rem", colorScheme: "dark" }}
                  />
                  <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.7rem" }}>to</span>
                  <input
                    data-testid={`input-close-${day.toLowerCase()}`}
                    type="time"
                    value={hours[day].close}
                    onChange={(e) => updateDay(day, "close", e.target.value)}
                    style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "8px", padding: "5px 8px", color: "#fff", fontSize: "0.72rem", colorScheme: "dark" }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="px-4 mt-5">
          <button
            data-testid="button-save-hours"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center justify-center gap-2 w-full"
            style={{ background: saved ? "#2d5f33" : "#3a7d44", border: "none", borderRadius: "12px", height: "46px", color: "#fff", fontWeight: 700, fontSize: "0.82rem", cursor: "pointer", opacity: saving ? 0.7 : 1 }}
          >
            {saving && <Loader2 size={15} className="animate-spin" />}
            {saved && <Check size={15} />}
            {saving ? "Saving..." : saved ? "Saved" : "Save Hours"}
          </button>
        </div>
      </div>
    </div>
  );
}
