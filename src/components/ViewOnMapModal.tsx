import { useEffect, useRef, useState } from "react";
import { X, Navigation, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { reverseGeocodeCountry } from "@/lib/geocode";

// §4 — "View on Map" popup: draws a driving route (via OpenRouteService)
// between an origin point and a business's coordinates on a MapLibre map
// with plain OSM raster tiles (no map-tile API key required).

const ORS_KEY = import.meta.env.VITE_ORS_KEY ?? "";

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

function makeLabeledMarker(color: string, label: string) {
  const el = document.createElement("div");
  el.style.display = "flex";
  el.style.flexDirection = "column";
  el.style.alignItems = "center";
  el.innerHTML = `
    <div style="background:${color};width:14px;height:14px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 4px rgba(0,0,0,0.5);"></div>
    <div style="background:rgba(0,0,0,0.75);color:#fff;font-size:10px;font-weight:600;padding:2px 6px;border-radius:4px;margin-top:2px;white-space:nowrap;">${label}</div>
  `;
  return el;
}

interface ViewOnMapModalProps {
  businessName: string;
  destLat: number;
  destLng: number;
  /** Set when the guest searched by address — that address IS the origin,
   *  skipping the device-geolocation + outside-Zambia check entirely. */
  originOverride?: { lat: number; lng: number; name?: string };
  onClose: () => void;
}

export default function ViewOnMapModal({ businessName, destLat, destLng, originOverride, onClose }: ViewOnMapModalProps) {
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [status, setStatus] = useState<"locating" | "routing" | "ready" | "error">("locating");
  const [errorMsg, setErrorMsg] = useState("");
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [durationMin, setDurationMin] = useState<number | null>(null);
  const [outsideZambiaNotice, setOutsideZambiaNotice] = useState("");
  const originLabel = originOverride?.name ?? "Your Location";

  // ── Step 1: determine origin (address override, or device geolocation + outside-Zambia check) ──
  useEffect(() => {
    let cancelled = false;

    async function resolveOrigin(): Promise<{ lat: number; lng: number; outsideNotice: string | null } | null> {
      if (originOverride) return { ...originOverride, outsideNotice: null };

      if (!("geolocation" in navigator)) {
        setErrorMsg("Location isn't available on this device.");
        return null;
      }
      const pos = await new Promise<GeolocationPosition | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (p) => resolve(p),
          () => resolve(null),
          { timeout: 10000 }
        );
      });
      if (!pos) {
        setErrorMsg("Couldn't get your current location. Please allow location access and try again.");
        return null;
      }
      const origin = { lat: pos.coords.latitude, lng: pos.coords.longitude };

      // §4.3 outside-Zambia check — only applies to the geolocation fallback,
      // since an address-search origin was explicitly typed by the guest.
      let outsideNotice: string | null = null;
      const country = await reverseGeocodeCountry(origin.lat, origin.lng);
      if (country && country.toLowerCase() !== "zambia") {
        outsideNotice = `It looks like you're outside Zambia right now — this route shows the distance from your current location to ${businessName}.`;
        setOutsideZambiaNotice(outsideNotice);
      }
      return { ...origin, outsideNotice };
    }

    async function run() {
      const origin = await resolveOrigin();
      if (cancelled) return;
      if (!origin) { setStatus("error"); return; }

      setStatus("routing");
      let routeCoords: [number, number][] | null = null;
      let minutes: number | null = null;
      try {
        let res: Response;
        if (ORS_KEY) {
          res = await fetch("https://api.openrouteservice.org/v2/directions/driving-car/geojson", {
            method: "POST",
            headers: { Authorization: ORS_KEY, "Content-Type": "application/json" },
            body: JSON.stringify({ coordinates: [[origin.lng, origin.lat], [destLng, destLat]] }),
          });
        } else {
          // OSRM is a public, keyless routing fallback. It returns the actual
          // road geometry, so a failed paid route service never draws a
          // misleading point-to-point line.
          res = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destLng},${destLat}?overview=full&geometries=geojson`,
          );
        }
        if (!res.ok) throw new Error("route request failed");
        const data = await res.json();
        const feature = data.features?.[0];
        const osrmRoute = data.routes?.[0];
        routeCoords = (feature?.geometry?.coordinates ?? osrmRoute?.geometry?.coordinates ?? null) as [number, number][] | null;
        if (!routeCoords?.length) throw new Error("route geometry unavailable");
        const meters = feature?.properties?.summary?.distance ?? osrmRoute?.distance;
        const seconds = feature?.properties?.summary?.duration ?? osrmRoute?.duration;
        if (typeof meters === "number") setDistanceKm(meters / 1000);
        if (typeof seconds === "number") setDurationMin(Math.round(seconds / 60));
        minutes = typeof seconds === "number" ? Math.round(seconds / 60) : null;
      } catch {
        // Do not draw a straight line: it looks like a drivable route and is
        // especially misleading across rivers, borders, and mountain roads.
        // The map still shows both endpoints and explains that routing failed.
        routeCoords = null;
      }
      if (cancelled) return;

      initMap(origin, routeCoords);
      setStatus("ready");

      // §1.3 — speak one announcement, never both: outside-Zambia notice
      // takes priority over the route-duration line when both would fire.
      if ("speechSynthesis" in window) {
        let line: string | null = null;
        if (origin.outsideNotice) {
          line = origin.outsideNotice;
        } else if (minutes != null) {
          line = `It will take about ${minutes} minute${minutes === 1 ? "" : "s"} to get from ${originLabel} to ${businessName}.`;
        }
        if (line) {
          try { window.speechSynthesis.speak(new SpeechSynthesisUtterance(line)); } catch {/**/}
        }
      }
    }

    function initMap(origin: { lat: number; lng: number }, routeCoords: [number, number][] | null) {
      if (!mapContainer.current || mapRef.current) return;
      const map = new maplibregl.Map({
        container: mapContainer.current,
        style: OSM_STYLE,
        center: [(origin.lng + destLng) / 2, (origin.lat + destLat) / 2],
        zoom: 6,
        attributionControl: false,
      });
      mapRef.current = map;

      map.on("load", () => {
        if (routeCoords?.length) {
          map.addSource("route", {
            type: "geojson",
            data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: routeCoords } },
          });
          map.addLayer({
            id: "route-line",
            type: "line",
            source: "route",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": "#3a7d44", "line-width": 4 },
          });
        }

        new maplibregl.Marker({ element: makeLabeledMarker("#3a7d44", originLabel) })
          .setLngLat([origin.lng, origin.lat]).addTo(map);
        new maplibregl.Marker({ element: makeLabeledMarker("#e05a5a", businessName) })
          .setLngLat([destLng, destLat]).addTo(map);

        const boundsPoints = routeCoords?.length ? routeCoords : [[origin.lng, origin.lat] as [number, number], [destLng, destLat] as [number, number]];
        const bounds = boundsPoints.reduce(
          (b, c) => b.extend(c as [number, number]),
          new maplibregl.LngLatBounds(boundsPoints[0], boundsPoints[0])
        );
        map.fitBounds(bounds, { padding: 40, duration: 0 });
      });
    }

    run();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center"
        style={{ maxWidth: "430px", margin: "0 auto", background: "rgba(0,0,0,0.75)" }}
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          style={{
            width: "90%", maxHeight: "70vh",
            borderRadius: "18px", overflow: "hidden",
            display: "flex", flexDirection: "column",
            background: "rgba(22,22,22,0.92)", backdropFilter: "blur(14px)",
            border: "1px solid rgba(255,255,255,0.12)",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between" style={{ padding: "14px 16px 8px" }}>
            <div className="flex items-center gap-2">
              <Navigation size={14} style={{ color: "#3a7d44" }} />
              <h3 style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 700 }}>Route to {businessName}</h3>
            </div>
            <button onClick={onClose} style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "50%", width: "26px", height: "26px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <X size={13} style={{ color: "rgba(255,255,255,0.7)" }} />
            </button>
          </div>

          {outsideZambiaNotice && (
            <p style={{ color: "#f5a623", fontSize: "0.65rem", padding: "0 16px 8px", lineHeight: 1.4 }}>
              {outsideZambiaNotice}
            </p>
          )}

          <div style={{ position: "relative", height: "340px", background: "#111" }}>
            {(status === "locating" || status === "routing") && (
              <div className="flex flex-col items-center justify-center gap-2" style={{ position: "absolute", inset: 0, zIndex: 1 }}>
                <Loader2 size={22} className="animate-spin" style={{ color: "#3a7d44" }} />
                <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.68rem" }}>
                  {status === "locating" ? "Finding your location..." : "Calculating route..."}
                </p>
              </div>
            )}
            {status === "error" && (
              <div className="flex items-center justify-center" style={{ position: "absolute", inset: 0, padding: "0 24px" }}>
                <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem", textAlign: "center" }}>{errorMsg}</p>
              </div>
            )}
            <div ref={mapContainer} style={{ width: "100%", height: "100%" }} />
          </div>

          <div style={{ padding: "10px 16px 14px" }}>
            <p style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.7rem" }}>
              {distanceKm != null ? `Distance: ${distanceKm.toFixed(1)} km` : "Distance unavailable"}
            </p>
            {status === "ready" && distanceKm == null && (
              <p style={{ color: "#f5a623", fontSize: "0.65rem", marginTop: "4px" }}>
                Road route unavailable. Showing both locations without a misleading straight-line route.
              </p>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
