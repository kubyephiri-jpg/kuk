import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Camera, Loader2, MapPin } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { Switch } from "@/components/ui/switch";

const BG = "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=1200&q=80";

const BUSINESS_TYPES = ["Hotel", "Lodge", "BnB", "GuestHouse", "Camp", "Caravan Park", "Boutique Hotel"];
const AMENITIES = ["Wi-Fi", "Pool", "Breakfast", "Restaurant", "AC", "Parking", "Bar", "Room Service", "Gym", "Spa"];

// VITE_GEOAPIFY_KEY is loaded from the environment — never hardcode it in source.
// Set it in Replit Secrets and in .env.local (for dev). Rotate any previously
// exposed key in the Geoapify dashboard.

interface AddressSuggestion {
  formatted: string;
  lat: number;
  lon: number;
  province?: string;
  city?: string;
}

export default function BusinessDetails() {
  const [, navigate] = useLocation();
  const { createBusinessAccount } = useAuth();

  const [businessType, setBusinessType] = useState("");
  const [address, setAddress] = useState("");
  const [addressLat, setAddressLat] = useState(0);
  const [addressLng, setAddressLng] = useState(0);
  const [selectedSuggestion, setSelectedSuggestion] = useState<AddressSuggestion | null>(null);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [price, setPrice] = useState("");
  const [amenities, setAmenities] = useState<Record<string, boolean>>({});
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const toggleAmenity = (a: string) => setAmenities((prev) => ({ ...prev, [a]: !prev[a] }));

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleAddressChange = (value: string) => {
    setAddress(value);
    setAddressLat(0);
    setAddressLng(0);
    setSelectedSuggestion(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(value)}&filter=countrycode:zm&apiKey=${import.meta.env.VITE_GEOAPIFY_KEY}`,
        );
        const data = await res.json();
        const results: AddressSuggestion[] = (data.features ?? []).map((f: any) => ({
          formatted: f.properties.formatted,
          lat: f.properties.lat,
          lon: f.properties.lon,
          province: f.properties.state,
          city: f.properties.city,
        }));
        setSuggestions(results);
        setShowSuggestions(true);
      } catch {
        setSuggestions([]);
      }
    }, 300);
  };

  const selectSuggestion = (s: AddressSuggestion) => {
    setAddress(s.formatted);
    setAddressLat(s.lat);
    setAddressLng(s.lon);
    setSelectedSuggestion(s);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);

  const handleSubmit = async () => {
    setError("");
    if (!businessType || !address || !price) {
      setError("Please fill in all required fields");
      return;
    }
    const step1Raw = sessionStorage.getItem("biz_step1");
    if (!step1Raw) {
      setError("Session expired. Please start over.");
      navigate("/auth");
      return;
    }
    const step1 = JSON.parse(step1Raw);

    setSubmitting(true);
    try {
      let profileImageUrl = "";
      let cloudinaryPublicId = "";
      if (imageFile) {
        const uploaded = await uploadToCloudinary(imageFile, "kuchalo_business_photos");
        profileImageUrl = uploaded.url;
        cloudinaryPublicId = uploaded.publicId;
      }

      await createBusinessAccount(step1, {
        businessType,
        address,
        addressLat,
        addressLng,
        province: selectedSuggestion?.province ?? "",
        city: selectedSuggestion?.city ?? "",
        pricePerNight: Number(price),
        amenities,
        profileImageUrl,
        cloudinaryPublicId,
      });
      sessionStorage.removeItem("biz_step1");
      navigate("/business/dashboard");
    } catch (e: any) {
      setError(e?.message?.includes("email-already") ? "This email is already in use." : "Could not create your business account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative page-container" style={{ width: "100%", maxWidth: "430px", margin: "0 auto", overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div
        style={{
          position: "absolute", inset: 0,
          backgroundImage: `url(${BG})`,
          backgroundSize: "cover", backgroundPosition: "center",
          filter: "blur(6px)", transform: "scale(1.05)", zIndex: 0,
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.78)", zIndex: 1 }} />

      {/* Fixed heading */}
      <div style={{ position: "relative", zIndex: 2, padding: "28px 20px 12px", flexShrink: 0 }}>
        <h1 style={{ color: "#fff", fontSize: "1.4rem", fontWeight: 700 }}>Business Details</h1>
      </div>

      {/* Scrollable middle */}
      <div className="scrollbar-hide" style={{ position: "relative", zIndex: 2, flex: 1, overflowY: "auto", padding: "0 20px" }}>
        <div className="flex flex-col gap-4">
          <div>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.78rem", fontWeight: 600, marginBottom: "8px" }}>Business Type</p>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {BUSINESS_TYPES.map((t) => (
                <button
                  key={t}
                  data-testid={`option-type-${t.toLowerCase().replace(/\s+/g, "-")}`}
                  onClick={() => setBusinessType(t)}
                  style={{
                    flexShrink: 0, padding: "8px 16px", borderRadius: "20px", fontSize: "0.75rem", fontWeight: 600,
                    background: businessType === t ? "#3a7d44" : "rgba(255,255,255,0.08)",
                    border: businessType === t ? "none" : "1px solid rgba(255,255,255,0.2)",
                    color: businessType === t ? "#fff" : "rgba(255,255,255,0.75)",
                    cursor: "pointer", whiteSpace: "nowrap",
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div style={{ position: "relative" }}>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.78rem", fontWeight: 600, marginBottom: "8px" }}>Location</p>
            <div
              style={{
                background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: "12px", height: "46px", display: "flex", alignItems: "center", padding: "0 12px",
              }}
            >
              <MapPin size={15} style={{ color: "#3a7d44", marginRight: "8px", flexShrink: 0 }} />
              <input
                data-testid="input-address"
                value={address}
                onChange={(e) => handleAddressChange(e.target.value)}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                placeholder="Search your business address"
                style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "0.8rem" }}
              />
            </div>
            {showSuggestions && suggestions.length > 0 && (
              <div
                className="glass-card scrollbar-hide"
                style={{ position: "absolute", top: "100%", left: 0, right: 0, marginTop: "4px", zIndex: 20, maxHeight: "180px", overflowY: "auto", borderRadius: "12px" }}
              >
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    data-testid={`option-address-suggestion-${i}`}
                    onClick={() => selectSuggestion(s)}
                    className="flex items-start gap-2 w-full text-left"
                    style={{ padding: "10px 12px", background: "none", border: "none", borderBottom: i < suggestions.length - 1 ? "1px solid rgba(255,255,255,0.08)" : "none", cursor: "pointer" }}
                  >
                    <MapPin size={12} style={{ color: "#3a7d44", flexShrink: 0, marginTop: "2px" }} />
                    <span style={{ color: "rgba(255,255,255,0.85)", fontSize: "0.75rem" }}>{s.formatted}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.78rem", fontWeight: 600, marginBottom: "8px" }}>Price per night</p>
            <div
              style={{
                background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: "12px", height: "46px", display: "flex", alignItems: "center", padding: "0 12px",
              }}
            >
              <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.78rem", marginRight: "8px", fontWeight: 600 }}>ZMW</span>
              <input
                data-testid="input-price"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
                placeholder="Enter amount per night"
                style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: "0.8rem" }}
              />
            </div>
          </div>

          <div>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.78rem", fontWeight: 600, marginBottom: "8px" }}>Amenities</p>
            <div className="grid grid-cols-2 gap-2">
              {AMENITIES.map((a) => (
                <div
                  key={a}
                  data-testid={`option-amenity-${a.toLowerCase().replace(/\s+/g, "-")}`}
                  onClick={() => toggleAmenity(a)}
                  className="flex items-center justify-between"
                  style={{
                    padding: "9px 12px", borderRadius: "12px",
                    background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ color: "#fff", fontSize: "0.75rem", fontWeight: 500 }}>{a}</span>
                  <Switch checked={!!amenities[a]} onCheckedChange={() => toggleAmenity(a)} />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center mb-2">
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.78rem", fontWeight: 600, marginBottom: "10px", alignSelf: "flex-start" }}>Business Photo</p>
            <label
              htmlFor="business-photo"
              className="flex items-center justify-center"
              style={{
                width: "150px", height: "150px", borderRadius: "50%", cursor: "pointer", overflow: "hidden",
                border: "2px dashed rgba(58,125,68,0.6)", background: "rgba(255,255,255,0.04)",
              }}
            >
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                <div className="flex flex-col items-center gap-1 text-center px-4">
                  <Camera size={22} style={{ color: "rgba(255,255,255,0.5)" }} />
                  <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.72rem", fontWeight: 600 }}>Add business photo</span>
                  <span style={{ color: "rgba(255,255,255,0.4)", fontSize: "0.6rem" }}>This will appear on the booking card</span>
                </div>
              )}
            </label>
            <input data-testid="input-business-photo" id="business-photo" type="file" accept="image/*" onChange={handleImageSelect} style={{ display: "none" }} />
          </div>

          {error && <p style={{ color: "#e05a5a", fontSize: "0.7rem" }}>{error}</p>}
        </div>
        <div style={{ height: "12px" }} />
      </div>

      {/* Fixed bottom button */}
      <div style={{ position: "relative", zIndex: 2, padding: "12px 20px 24px", flexShrink: 0 }}>
        <button
          data-testid="button-submit-business"
          onClick={handleSubmit}
          disabled={submitting}
          className="flex items-center justify-center gap-2 w-full"
          style={{
            background: "#3a7d44", border: "none", borderRadius: "12px",
            height: "48px", color: "#fff", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer",
            opacity: submitting ? 0.7 : 1,
          }}
        >
          {submitting && <Loader2 size={16} className="animate-spin" />}
          {submitting ? "Setting up your business..." : "Complete Setup"}
        </button>
      </div>
    </div>
  );
}
