import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, X } from "lucide-react";

export interface AddressSuggestion {
  formatted: string;
  lat: number;
  lon: number;
  province?: string;
  city?: string;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSelect: (s: AddressSuggestion) => void;
  placeholder?: string;
  inputStyle?: React.CSSProperties;
  /** §8 — shows an inline "X" when the field has a value; clears the field (and any associated filter) on tap. */
  onClear?: () => void;
  externalPick?: string;
}

export default function AddressAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder = "Enter address...",
  inputStyle,
  onClear,
  externalPick,
}: Props) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // Tracks the query that corresponds to the last dispatched fetch so we can
  // discard stale (out-of-order) responses.
  const latestQueryRef = useRef<string>("");
  // §1 — tracks the value that was just picked from the dropdown so the
  // effect below doesn't re-fetch/reopen suggestions for it.
  const lastPickedRef = useRef<string | null>(null);
  const KEY = import.meta.env.VITE_GEOAPIFY_KEY ?? "";

  useEffect(() => {
    const q = value.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    if ((lastPickedRef.current !== null && value === lastPickedRef.current) || (externalPick && value === externalPick)) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    // Clear previous debounce timer
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      if (!KEY) return;

      // Abort any in-flight request
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      latestQueryRef.current = q;

      setLoading(true);
      try {
        const url =
          `https://api.geoapify.com/v1/geocode/autocomplete` +
          `?text=${encodeURIComponent(q)}&apiKey=${KEY}&filter=countrycode:zm&limit=5`;
        const res = await fetch(url, { signal: controller.signal });
        const data = await res.json();

        // Discard stale responses that arrived out of order
        if (latestQueryRef.current !== q) return;

        const items: AddressSuggestion[] = (data.features ?? []).map((f: any) => ({
          formatted: f.properties.formatted as string,
          lat: f.geometry.coordinates[1] as number,
          lon: f.geometry.coordinates[0] as number,
          province: f.properties.state as string | undefined,
          city: f.properties.city as string | undefined,
        }));
        setSuggestions(items);
        setOpen(items.length > 0);
      } catch (err) {
        // Ignore AbortError (user typed before previous request finished)
        if (err instanceof Error && err.name === "AbortError") return;
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value, KEY, externalPick]);

  // Abort in-flight request on unmount
  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const pick = (s: AddressSuggestion) => {
    lastPickedRef.current = s.formatted;
    onChange(s.formatted);
    onSelect(s);
    setSuggestions([]);
    setOpen(false);
  };

  return (
    <div style={{ position: "relative" }}>
      <div className="glass-card flex items-center gap-2 px-3" style={{ height: "44px" }}>
        {loading ? (
          <Loader2 size={15} className="animate-spin" style={{ color: "rgba(255,255,255,0.5)", flexShrink: 0 }} />
        ) : (
          <MapPin size={15} style={{ color: "rgba(255,255,255,0.5)", flexShrink: 0 }} />
        )}
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder={placeholder}
          style={{
            flex: 1, background: "none", border: "none", outline: "none",
            color: "#fff", fontSize: "0.82rem", ...inputStyle,
          }}
        />
        {onClear && value && (
          <button
            onMouseDown={(e) => { e.preventDefault(); onClear(); }}
            style={{ background: "rgba(255,255,255,0.1)", border: "none", borderRadius: "50%", width: "20px", height: "20px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
          >
            <X size={11} style={{ color: "rgba(255,255,255,0.7)" }} />
          </button>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <div
          className="glass-card"
          style={{
            position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0,
            borderRadius: "12px", zIndex: 100, overflow: "hidden",
          }}
        >
          {suggestions.map((s, i) => (
            <button
              key={i}
              onMouseDown={(e) => { e.preventDefault(); pick(s); }}
              className="flex items-start gap-2 w-full text-left"
              style={{
                padding: "11px 14px", background: "none", border: "none",
                borderBottom: i < suggestions.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
                cursor: "pointer",
              }}
            >
              <MapPin size={12} style={{ color: "#3a7d44", flexShrink: 0, marginTop: 2 }} />
              <span style={{ color: "#fff", fontSize: "0.73rem", lineHeight: 1.4 }}>{s.formatted}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
