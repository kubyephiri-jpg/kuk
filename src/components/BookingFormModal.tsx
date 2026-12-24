import { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { useLocation } from "wouter";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { MapPin, Minus, Plus, X } from "lucide-react";
import AddressAutocomplete, { AddressSuggestion } from "@/components/AddressAutocomplete";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { recommendRooms } from "@/lib/roomRecommendation";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Room {
  id: string;
  businessId?: string;
  name?: string;
  price?: number;
  capacity?: number;
  description?: string;
  imageUrl?: string;
  available?: boolean;
  unitsAvailable?: number;
}

interface Business {
  uid: string;
  businessName?: string;
  businessType?: string;
}

interface Props {
  room: Room;
  business: Business;
  onClose: () => void;
}

type Title = "Mr" | "Mrs" | "Ms" | "Other";

interface FormDraft {
  title: Title;
  fullName: string;
  phone: string;
  email: string;
  hasLuggage: boolean;
  hasChildren: boolean;
  numChildren: number;
  infantNeedsCrib: boolean;
  numAdults: number;
  originAddress: string;
  originLat?: number;
  originLng?: number;
  checkInDate: string;
  checkOutDate: string;
  specialRequests: string;
  roomsRequested: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const today = () => new Date().toISOString().split("T")[0];

const addDays = (dateStr: string, n: number): string => {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
};

const nightsBetween = (a: string, b: string): number => {
  if (!a || !b) return 0;
  return Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000));
};

const PLATFORM_FEE_PCT = 0.10;

// ─── Component ────────────────────────────────────────────────────────────────

export default function BookingFormModal({ room, business, onClose }: Props) {
  const { user, firebaseUser } = useAuth();
  const [, navigate] = useLocation();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(false);

  const draftKey = `booking_draft_${room.id}_${user?.uid ?? "anon"}`;

  // ── Load draft from localStorage ──────────────────────────────────────────
  const loadDraft = (): Partial<FormDraft> => {
    try {
      const raw = localStorage.getItem(draftKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const saved = loadDraft();
  const defaultCheckIn = saved.checkInDate ?? today();
  const defaultCheckOut = saved.checkOutDate ?? addDays(defaultCheckIn, 1);

  const [title, setTitle] = useState<Title>(saved.title ?? "Mr");
  const [fullName, setFullName] = useState(saved.fullName ?? "");
  const [phone, setPhone] = useState(saved.phone ?? "");
  const [email, setEmail] = useState(saved.email ?? (firebaseUser?.email ?? ""));
  const [hasLuggage, setHasLuggage] = useState(saved.hasLuggage ?? false);
  const [hasChildren, setHasChildren] = useState(saved.hasChildren ?? false);
  const [numChildren, setNumChildren] = useState(saved.numChildren ?? 0);
  const [infantNeedsCrib, setInfantNeedsCrib] = useState(saved.infantNeedsCrib ?? false);
  const [numAdults, setNumAdults] = useState(saved.numAdults ?? 1);
  const [originAddress, setOriginAddress] = useState(saved.originAddress ?? "");
  const [originLat, setOriginLat] = useState<number | undefined>(saved.originLat);
  const [originLng, setOriginLng] = useState<number | undefined>(saved.originLng);
  const [geoPickedAddress, setGeoPickedAddress] = useState("");
  const [checkInDate, setCheckInDate] = useState(defaultCheckIn);
  const [checkOutDate, setCheckOutDate] = useState(defaultCheckOut);
  const [specialRequests, setSpecialRequests] = useState(saved.specialRequests ?? "");
  const [roomsRequested, setRoomsRequested] = useState<number | null>(null); // null = use recommendation

  const capacity = room.capacity ?? 2;
  const unitsAvailable = room.unitsAvailable ?? 1;
  const rec = recommendRooms(numAdults, hasChildren ? numChildren : 0, capacity);
  const minRooms = rec.roomsNeeded;
  const effectiveRooms = roomsRequested !== null ? Math.max(roomsRequested, minRooms) : minRooms;

  // ── Sync rooms stepper when recommendation changes ─────────────────────────
  useEffect(() => {
    if (roomsRequested !== null && roomsRequested < minRooms) {
      setRoomsRequested(minRooms);
    }
  }, [minRooms, roomsRequested]);

  const nights = nightsBetween(checkInDate, checkOutDate);
  const pricePerNight = room.price ?? 0;
  const totalPrice = pricePerNight * nights * effectiveRooms;
  const platformFeeAmount = Math.round(totalPrice * PLATFORM_FEE_PCT);
  const businessPayoutAmount = totalPrice - platformFeeAmount;

  // ── Persist draft ──────────────────────────────────────────────────────────
  const persistDraft = () => {
    const draft: FormDraft = {
      title, fullName, phone, email, hasLuggage, hasChildren,
      numChildren, infantNeedsCrib, numAdults,
      originAddress, originLat, originLng,
      checkInDate, checkOutDate, specialRequests,
      roomsRequested: effectiveRooms,
    };
    try { localStorage.setItem(draftKey, JSON.stringify(draft)); } catch { /* noop */ }
  };

  // Save draft on unmount / close
  const handleClose = () => { persistDraft(); onClose(); };

  // ── Geolocation ────────────────────────────────────────────────────────────
  const handleUseMyLocation = () => {
    if (!navigator.geolocation) { setError("Geolocation not supported on this device."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        try {
          const key = import.meta.env.VITE_GEOAPIFY_KEY;
          const res = await fetch(`https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lon}&apiKey=${key}`);
          const data = await res.json();
          const formatted: string = data.features?.[0]?.properties?.formatted ?? `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
          setOriginAddress(formatted);
          setGeoPickedAddress(formatted);
          setOriginLat(lat);
          setOriginLng(lon);
        } catch {
          const fallback = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
          setOriginAddress(fallback);
          setGeoPickedAddress(fallback);
          setOriginLat(lat);
          setOriginLng(lon);
        } finally {
          setLocating(false);
        }
      },
      (error) => {
        setLocating(false);
        if (error.code === 1) {
          setError("Location access denied. Please type your address below.");
        } else if (error.code === 2) {
          setError("Couldn't determine your location. Please type your address below.");
        } else if (error.code === 3) {
          setError("Location took too long to respond. Please try again or type your address below.");
        } else {
          setError("Couldn't determine your location. Please type your address below.");
        }
      },
      { timeout: 20000, maximumAge: 60000 },
    );
  };

  const handleAddressSelect = (s: AddressSuggestion) => {
    setOriginAddress(s.formatted);
    setOriginLat(s.lat);
    setOriginLng(s.lon);
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleNext = async () => {
    setError("");
    if (!fullName.trim()) { setError("Full name is required."); return; }
    if (!phone.trim()) { setError("Phone number is required."); return; }
    if (!originAddress.trim()) { setError("Please enter your origin/location."); return; }
    if (!checkInDate || !checkOutDate) { setError("Please select check-in and check-out dates."); return; }
    if (nights <= 0) { setError("Check-out must be after check-in."); return; }
    if (!firebaseUser || !user) { setError("You need to sign up first to continue."); return; }

    setSubmitting(true);
    try {
      const recommendationMessage = rec.message;
      const docRef = await addDoc(collection(db, "bookings"), {
        guestId: user.uid,
        businessId: business.uid,
        roomId: room.id,
        guestName: fullName.trim(),
        roomName: room.name ?? "Room",
        checkIn: checkInDate,
        checkOut: checkOutDate,
        nights,
        totalPrice,
        status: "awaiting_payment",
        title,
        phone: phone.trim(),
        email: email.trim() || null,
        hasLuggage,
        hasChildren,
        numChildren: hasChildren ? numChildren : 0,
        numAdults,
        roomsRequested: effectiveRooms,
        recommendationMessage,
        originAddress: originAddress.trim(),
        ...(originLat !== undefined ? { originLat } : {}),
        ...(originLng !== undefined ? { originLng } : {}),
        specialRequests: specialRequests.trim() || null,
        pricePerNight,
        currency: "ZMW",
        platformFeePct: PLATFORM_FEE_PCT,
        platformFeeAmount,
        businessPayoutAmount,
        paymentStatus: "unpaid",
        guestSeenUpdate: true,
        guestCheckedIn: false,
        businessCheckedIn: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Clear the draft now that booking is submitted
      try { localStorage.removeItem(draftKey); } catch { /* noop */ }
      navigate(`/booking/${docRef.id}/payment`);
    } catch (e) {
      console.error(e);
      setError("Could not create booking. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  const modal = (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 9999,
        background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "16px",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div
        style={{
          width: "100%", maxWidth: "430px", maxHeight: "88vh",
          background: "rgba(18,24,18,0.97)", border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: "20px", display: "flex", flexDirection: "column",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Fixed Header ── */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "16px 16px 12px", borderBottom: "1px solid rgba(255,255,255,0.08)",
          flexShrink: 0,
        }}>
          <div>
            <p style={{ color: "#fff", fontSize: "1rem", fontWeight: 700 }}>Book Room</p>
            <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.7rem", marginTop: "1px" }}>
              {room.name ?? "Room"} · {business.businessName ?? ""}
            </p>
          </div>
          <button
            onClick={handleClose}
            style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "50%", width: "30px", height: "30px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <X size={14} color="#fff" />
          </button>
        </div>

        {/* ── Scrollable Body ── */}
        <div
          style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "16px", overscrollBehavior: "contain" }}
          className="scrollbar-hide"
        >
          {/* Title */}
          <div>
            <Label>Title</Label>
            <div style={{ display: "flex", gap: "6px" }}>
              {(["Mr", "Mrs", "Ms", "Other"] as Title[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTitle(t)}
                  style={{
                    flex: 1, padding: "8px 0", borderRadius: "10px", fontSize: "0.72rem", fontWeight: 600,
                    background: title === t ? "#3a7d44" : "rgba(255,255,255,0.07)",
                    border: title === t ? "none" : "1px solid rgba(255,255,255,0.12)",
                    color: title === t ? "#fff" : "rgba(255,255,255,0.55)", cursor: "pointer",
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Full Name */}
          <Field label="Full Name *">
            <TextInput value={fullName} onChange={setFullName} placeholder="e.g. Chanda Mwale" />
          </Field>

          {/* Phone */}
          <Field label="Phone Number *">
            <TextInput value={phone} onChange={setPhone} placeholder="+260 97X XXX XXX" type="tel" />
          </Field>

          {/* Email */}
          <Field label="Email (optional)">
            <TextInput value={email} onChange={setEmail} placeholder="you@example.com" type="email" />
          </Field>

          {/* Luggage */}
          <ToggleRow
            label="Traveling with luggage?"
            value={hasLuggage}
            onChange={setHasLuggage}
          />

          {/* Children */}
          <div>
            <ToggleRow
              label="Traveling with children / baby?"
              value={hasChildren}
              onChange={setHasChildren}
            />
            {hasChildren && (
              <div style={{ marginTop: "10px", padding: "12px", background: "rgba(255,255,255,0.04)", borderRadius: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.75rem" }}>Number of children</span>
                  <Stepper value={numChildren} min={1} onChange={setNumChildren} />
                </div>
                <ToggleRow
                  label="Infant — needs a crib?"
                  value={infantNeedsCrib}
                  onChange={setInfantNeedsCrib}
                  small
                />
              </div>
            )}
          </div>

          {/* Adults */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Label noMargin>Number of Adults</Label>
            <Stepper value={numAdults} min={1} onChange={setNumAdults} />
          </div>

          {/* Origin / Location */}
          <div>
            <Label>Where are you traveling from?</Label>
            <button
              onClick={handleUseMyLocation}
              disabled={locating}
              style={{
                width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                background: "rgba(58,125,68,0.15)", border: "1px solid rgba(58,125,68,0.4)",
                borderRadius: "10px", padding: "9px 12px", color: "#7fd88a", fontSize: "0.72rem",
                fontWeight: 600, cursor: "pointer", marginBottom: "8px",
                opacity: locating ? 0.6 : 1,
              }}
            >
              <MapPin size={13} />
              {locating ? "Detecting location…" : "Use my current location"}
            </button>
            <AddressAutocomplete
              value={originAddress}
              onChange={(v) => { setOriginAddress(v); setOriginLat(undefined); setOriginLng(undefined); }}
              onSelect={handleAddressSelect}
              onClear={() => { setOriginAddress(""); setOriginLat(undefined); setOriginLng(undefined); }}
              externalPick={geoPickedAddress}
              placeholder="Or type your city / address"
            />
          </div>

          {/* Dates */}
          <div style={{ display: "flex", gap: "10px" }}>
            <div style={{ flex: 1 }}>
              <Label>Check-in *</Label>
              <input
                type="date"
                value={checkInDate}
                min={today()}
                onChange={(e) => {
                  setCheckInDate(e.target.value);
                  if (e.target.value >= checkOutDate) setCheckOutDate(addDays(e.target.value, 1));
                }}
                style={dateInputStyle}
              />
            </div>
            <div style={{ flex: 1 }}>
              <Label>Check-out *</Label>
              <input
                type="date"
                value={checkOutDate}
                min={checkInDate ? addDays(checkInDate, 1) : addDays(today(), 1)}
                onChange={(e) => setCheckOutDate(e.target.value)}
                style={dateInputStyle}
              />
            </div>
          </div>
          {nights > 0 && (
            <p style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.7rem", marginTop: "-8px" }}>
              {nights} night{nights !== 1 ? "s" : ""}
            </p>
          )}

          {/* Room recommendation advisory */}
          {rec.message && (
            <div style={{
              background: "rgba(58,125,68,0.12)", border: "1px solid rgba(58,125,68,0.35)",
              borderRadius: "12px", padding: "10px 12px",
            }}>
              <p style={{ color: "#7fd88a", fontSize: "0.72rem", lineHeight: 1.5 }}>{rec.message}</p>
              {unitsAvailable < minRooms && (
                <p style={{ color: "#f5a623", fontSize: "0.68rem", marginTop: "5px" }}>
                  ⚠ Only {unitsAvailable} of this room available — consider a larger room type.
                </p>
              )}
            </div>
          )}

          {/* Rooms stepper */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <Label noMargin>Rooms to book</Label>
              {effectiveRooms === minRooms && minRooms > 1 && (
                <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.62rem", marginTop: "2px" }}>
                  Minimum {minRooms} for your party size
                </p>
              )}
            </div>
            <Stepper
              value={effectiveRooms}
              min={minRooms}
              max={unitsAvailable}
              onChange={setRoomsRequested}
            />
          </div>

          {/* Special Requests */}
          <div>
            <Label>Special Requests (optional)</Label>
            <textarea
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              placeholder="Allergies, accessibility needs, early check-in, etc."
              rows={3}
              style={{
                width: "100%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: "12px", padding: "10px 12px", color: "#fff", fontSize: "0.8rem",
                outline: "none", resize: "none", fontFamily: "inherit",
              }}
            />
          </div>

          {/* Error */}
          {error && (
            <p style={{ color: "#e05a5a", fontSize: "0.72rem", padding: "8px 12px", background: "rgba(224,90,90,0.1)", borderRadius: "8px" }}>
              {error}
            </p>
          )}
        </div>

        {/* ── Fixed Footer: price summary + Next ── */}
        <div style={{
          borderTop: "1px solid rgba(255,255,255,0.08)", padding: "12px 16px",
          flexShrink: 0, background: "rgba(18,24,18,0.97)",
        }}>
          {nights > 0 && pricePerNight > 0 && (
            <div style={{ marginBottom: "10px", display: "flex", flexDirection: "column", gap: "3px" }}>
              <PriceRow label={`K${pricePerNight.toLocaleString()} × ${nights} night${nights !== 1 ? "s" : ""} × ${effectiveRooms} room${effectiveRooms !== 1 ? "s" : ""}`} value={`K${totalPrice.toLocaleString()}`} />
              <PriceRow label={`Platform fee (${(PLATFORM_FEE_PCT * 100).toFixed(0)}%)`} value={`K${platformFeeAmount.toLocaleString()}`} muted />
              <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", marginTop: "4px", paddingTop: "4px" }}>
                <PriceRow label="Total" value={`K${totalPrice.toLocaleString()}`} bold />
              </div>
            </div>
          )}
          <button
            onClick={handleNext}
            disabled={submitting || nights <= 0}
            style={{
              width: "100%", height: "46px", borderRadius: "12px",
              background: submitting || nights <= 0 ? "rgba(58,125,68,0.4)" : "#3a7d44",
              border: "none", color: "#fff", fontWeight: 700, fontSize: "0.88rem",
              cursor: submitting || nights <= 0 ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            }}
          >
            {submitting ? "Creating booking…" : "Next — Choose Payment"}
          </button>
        </div>
      </div>
    </div>
  );

  return ReactDOM.createPortal(modal, document.body);
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function Label({ children, noMargin }: { children: React.ReactNode; noMargin?: boolean }) {
  return (
    <p style={{ color: "rgba(255,255,255,0.65)", fontSize: "0.72rem", fontWeight: 600, marginBottom: noMargin ? 0 : "6px" }}>
      {children}
    </p>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function TextInput({
  value, onChange, placeholder, type = "text",
}: {
  value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <div style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "12px", height: "44px", display: "flex", alignItems: "center", padding: "0 12px" }}>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "16px", fontFamily: "inherit" }}
      />
    </div>
  );
}

function ToggleRow({ label, value, onChange, small }: { label: string; value: boolean; onChange: (v: boolean) => void; small?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
      <span style={{ color: "rgba(255,255,255,0.7)", fontSize: small ? "0.7rem" : "0.78rem" }}>{label}</span>
      <button
        onClick={() => onChange(!value)}
        style={{
          width: "44px", height: "24px", borderRadius: "12px", border: "none",
          background: value ? "#3a7d44" : "rgba(255,255,255,0.12)",
          position: "relative", cursor: "pointer", flexShrink: 0, transition: "background 0.2s",
        }}
      >
        <span style={{
          position: "absolute", top: "3px",
          left: value ? "22px" : "3px",
          width: "18px", height: "18px", borderRadius: "50%", background: "#fff",
          transition: "left 0.2s",
        }} />
      </button>
    </div>
  );
}

function Stepper({ value, min = 0, max, onChange }: { value: number; min?: number; max?: number; onChange: (v: number) => void }) {
  const canDec = value > min;
  const canInc = max === undefined || value < max;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <button
        onClick={() => canDec && onChange(value - 1)}
        disabled={!canDec}
        style={{
          width: "28px", height: "28px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.15)",
          background: "rgba(255,255,255,0.06)", color: "#fff", cursor: canDec ? "pointer" : "not-allowed",
          opacity: canDec ? 1 : 0.35, display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        <Minus size={12} />
      </button>
      <span style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 700, minWidth: "20px", textAlign: "center" }}>{value}</span>
      <button
        onClick={() => canInc && onChange(value + 1)}
        disabled={!canInc}
        style={{
          width: "28px", height: "28px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.15)",
          background: "rgba(255,255,255,0.06)", color: "#fff", cursor: canInc ? "pointer" : "not-allowed",
          opacity: canInc ? 1 : 0.35, display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        <Plus size={12} />
      </button>
    </div>
  );
}

function PriceRow({ label, value, muted, bold }: { label: string; value: string; muted?: boolean; bold?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <span style={{ color: muted ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.6)", fontSize: "0.7rem" }}>{label}</span>
      <span style={{ color: bold ? "#fff" : "rgba(255,255,255,0.7)", fontSize: bold ? "0.88rem" : "0.72rem", fontWeight: bold ? 700 : 400 }}>{value}</span>
    </div>
  );
}

const dateInputStyle: React.CSSProperties = {
  width: "100%", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "12px", padding: "10px 12px", color: "#fff", fontSize: "0.82rem",
  outline: "none", fontFamily: "inherit", colorScheme: "dark",
};
