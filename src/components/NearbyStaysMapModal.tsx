import { useEffect, useRef, useState } from "react";
import { MapPin, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { haversineKm } from "@/lib/utils";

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

interface Stay {
  uid: string;
  businessName?: string;
  addressLat?: number;
  addressLng?: number;
  pricePerNight?: number;
  profileImageUrl?: string;
  address?: string;
}

export default function NearbyStaysMapModal({
  stays,
  onSelectStay,
  onClose,
}: {
  stays: Stay[];
  onSelectStay: (stay: Stay) => void;
  onClose: () => void;
}) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const currentLocationMarkerRef = useRef<maplibregl.Marker | null>(null);
  const lastInteractionRef = useRef<number | null>(null);
  const [locationError, setLocationError] = useState("");
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedStay, setSelectedStay] = useState<Stay | null>(null);
  const [locationAttempt, setLocationAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Couldn't get your exact location — showing all stays");
      return;
    }

    const applyPosition = (position: GeolocationPosition) => {
      if (cancelled) return;
      setUserLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
      setLocationError("");
    };

    const handleLocationFailure = (positionError: GeolocationPositionError) => {
      if (cancelled) return;
      setLocationError(
        positionError.code === 1
          ? "Location access is blocked — showing all stays"
          : "Couldn't get your exact location — showing all stays",
      );
    };

    const requestAccurateLocation = () => {
      navigator.geolocation.getCurrentPosition(
        applyPosition,
        handleLocationFailure,
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
      );
    };

    // Ask for a cached/network fix first so the map gets a location quickly.
    // If that cannot resolve, retry with the higher-accuracy GPS provider.
    navigator.geolocation.getCurrentPosition(
      applyPosition,
      (positionError) => {
        if (positionError.code === 1) handleLocationFailure(positionError);
        else requestAccurateLocation();
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 },
    );

    return () => { cancelled = true; };
  }, [locationAttempt]);

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const withCoordinates = stays.filter((stay) => stay.addressLat != null && stay.addressLng != null);
    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: OSM_STYLE,
      center: withCoordinates.length
        ? [withCoordinates[0].addressLng!, withCoordinates[0].addressLat!]
        : [27.849, -13.133],
      zoom: withCoordinates.length ? 10 : 5,
      attributionControl: false,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");

    const recordUserInteraction = (event: any) => {
      if (event.originalEvent) lastInteractionRef.current = Date.now();
    };
    map.on("dragstart", recordUserInteraction);
    map.on("zoomstart", recordUserInteraction);
    map.on("click", () => setSelectedStay(null));

    map.on("load", () => {
      withCoordinates.forEach((stay) => {
        const markerElement = createMarkerElement(stay.businessName ?? "Stay", stay.pricePerNight);
        const marker = new maplibregl.Marker({ element: markerElement, anchor: "bottom" })
          .setLngLat([stay.addressLng!, stay.addressLat!])
          .addTo(map);
        marker.getElement().addEventListener("click", (event) => {
          event.stopPropagation();
          setSelectedStay(stay);
        });
      });

      if (withCoordinates.length > 1) {
        const bounds = new maplibregl.LngLatBounds();
        withCoordinates.forEach((stay) => bounds.extend([stay.addressLng!, stay.addressLat!]));
        map.fitBounds(bounds, { padding: 56, maxZoom: 13, duration: 0 });
      }
    });

    return () => {
      currentLocationMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [stays]);

  useEffect(() => {
    if (!userLocation || !mapRef.current) return;
    const map = mapRef.current;
    const coordinates: [number, number] = [userLocation.lng, userLocation.lat];

    if (currentLocationMarkerRef.current) {
      currentLocationMarkerRef.current.setLngLat(coordinates);
    } else {
      currentLocationMarkerRef.current = new maplibregl.Marker({
        element: createMarkerElement("Current location", undefined, true),
        anchor: "bottom",
      }).setLngLat(coordinates).addTo(map);
    }

    // Only take over the viewport when the guest has not started exploring.
    if (lastInteractionRef.current === null) {
      map.flyTo({ center: coordinates, zoom: 13, duration: 900 });
    }
  }, [userLocation]);

  useEffect(() => {
    if (!userLocation) return;
    const interval = window.setInterval(() => {
      const map = mapRef.current;
      const lastInteraction = lastInteractionRef.current;
      if (!map || lastInteraction === null || Date.now() - lastInteraction < 20000) return;

      const center = map.getCenter();
      const distanceToGuest = haversineKm(userLocation.lat, userLocation.lng, center.lat, center.lng);
      if (distanceToGuest <= 0.5) {
        lastInteractionRef.current = null;
        return;
      }

      lastInteractionRef.current = null;
      map.flyTo({
        center: [userLocation.lng, userLocation.lat],
        zoom: 13,
        duration: 900,
      });
    }, 2000);

    return () => window.clearInterval(interval);
  }, [userLocation]);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[220] flex items-center justify-center"
        style={{ maxWidth: "430px", margin: "0 auto", background: "rgba(0,0,0,0.78)" }}
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          style={{ width: "92%", height: "72vh", borderRadius: "18px", overflow: "hidden", background: "#151515", border: "1px solid rgba(255,255,255,0.14)", display: "flex", flexDirection: "column" }}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center justify-between" style={{ padding: "14px 16px 10px" }}>
            <div className="flex items-center gap-2">
              <MapPin size={15} style={{ color: "#3a7d44" }} />
              <div>
                <h2 style={{ color: "#fff", fontSize: "0.9rem", fontWeight: 700 }}>Stays around you</h2>
                <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.62rem" }}>Tap a marker to view its rooms</p>
              </div>
            </div>
            <button onClick={onClose} aria-label="Close map" style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "50%", width: "28px", height: "28px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <X size={14} style={{ color: "#fff" }} />
            </button>
          </div>
          <div style={{ position: "relative", flex: 1, background: "#101010" }}>
            <div ref={mapContainer} style={{ width: "100%", height: "100%" }} />
            {locationError && (
              <div
                role="status"
                style={{ position: "absolute", top: 10, left: 10, right: 10, zIndex: 5, display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 9, background: "rgba(20,20,20,0.9)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.14)" }}
              >
                <span style={{ color: "rgba(255,255,255,0.78)", fontSize: "0.64rem", flex: 1 }}>{locationError}</span>
                <button
                  onClick={() => setLocationAttempt((attempt) => attempt + 1)}
                  style={{ background: "none", border: "none", color: "#75c27e", fontSize: "0.64rem", fontWeight: 700, padding: 0, cursor: "pointer", whiteSpace: "nowrap" }}
                >
                  Try again
                </button>
                <button
                  aria-label="Dismiss location message"
                  onClick={() => setLocationError("")}
                  style={{ background: "none", border: "none", color: "rgba(255,255,255,0.55)", padding: 0, cursor: "pointer", display: "flex" }}
                >
                  <X size={13} />
                </button>
              </div>
            )}
            <AnimatePresence>
              {selectedStay && (
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", damping: 26, stiffness: 260 }}
                  onClick={() => onSelectStay(selectedStay)}
                  style={{
                    position: "absolute", left: 10, right: 10, bottom: 10,
                    display: "flex", alignItems: "center", gap: 10,
                    padding: 10, borderRadius: 14, cursor: "pointer",
                    background: "rgba(20,20,20,0.94)", backdropFilter: "blur(12px)",
                    border: "1px solid rgba(255,255,255,0.16)", boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
                  }}
                >
                  {selectedStay.profileImageUrl ? (
                    <img src={selectedStay.profileImageUrl} alt="" style={{ width: 58, height: 58, borderRadius: 10, objectFit: "cover", flexShrink: 0 }} />
                  ) : (
                    <div style={{ width: 58, height: 58, borderRadius: 10, background: "rgba(58,125,68,0.24)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <MapPin size={19} style={{ color: "#75c27e" }} />
                    </div>
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p style={{ color: "#fff", fontSize: "0.8rem", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{selectedStay.businessName ?? "Stay"}</p>
                    {selectedStay.pricePerNight != null && <p style={{ color: "#fff", fontSize: "0.72rem", fontWeight: 700, marginTop: 3 }}>K{selectedStay.pricePerNight.toLocaleString()} <span style={{ color: "rgba(255,255,255,0.5)", fontWeight: 400 }}>/night</span></p>}
                    <p style={{ color: "rgba(255,255,255,0.58)", fontSize: "0.62rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 3 }}>{selectedStay.address ?? "Address unavailable"}</p>
                    {userLocation && selectedStay.addressLat != null && selectedStay.addressLng != null && (
                      <p style={{ color: "#75c27e", fontSize: "0.6rem", marginTop: 3 }}>
                        {haversineKm(userLocation.lat, userLocation.lng, selectedStay.addressLat, selectedStay.addressLng).toFixed(1)} km from your location
                      </p>
                    )}
                  </div>
                  <button
                    aria-label="Close stay preview"
                    onClick={(event) => { event.stopPropagation(); setSelectedStay(null); }}
                    style={{ background: "rgba(255,255,255,0.08)", border: "none", borderRadius: "50%", width: 26, height: 26, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}
                  >
                    <X size={13} style={{ color: "#fff" }} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function createMarkerElement(name: string, price?: number, currentLocation = false): HTMLDivElement {
  const element = document.createElement("div");
  element.style.display = "flex";
  element.style.flexDirection = "column";
  element.style.alignItems = "center";
  element.style.width = "max-content";
  element.style.maxWidth = "118px";
  element.style.cursor = currentLocation ? "default" : "pointer";
  element.style.filter = "drop-shadow(0 2px 3px rgba(0,0,0,0.5))";

  const label = document.createElement("span");
  label.textContent = name;
  label.title = name;
  label.style.order = "-1";
  label.style.maxWidth = "118px";
  label.style.overflow = "hidden";
  label.style.textOverflow = "ellipsis";
  label.style.whiteSpace = "nowrap";
  label.style.color = "rgba(255,255,255,0.96)";
  label.style.font = "700 10px/1.15 system-ui, sans-serif";
  label.style.textShadow = "0 1px 3px rgba(0,0,0,0.95), 0 0 4px rgba(0,0,0,0.8)";
  label.style.marginBottom = "2px";

  const detail = document.createElement("span");
  detail.textContent = currentLocation ? "" : price != null ? `K${price.toLocaleString()}/night` : "Price unavailable";
  detail.style.color = "rgba(255,255,255,0.9)";
  detail.style.font = "600 9px/1.1 system-ui, sans-serif";
  detail.style.textShadow = "0 1px 3px rgba(0,0,0,0.95), 0 0 4px rgba(0,0,0,0.8)";
  detail.style.whiteSpace = "nowrap";
  detail.style.marginBottom = "3px";

  if (currentLocation) {
    const currentPin = document.createElement("span");
    currentPin.style.width = "17px";
    currentPin.style.height = "17px";
    currentPin.style.borderRadius = "50%";
    currentPin.style.background = "#2f80ed";
    currentPin.style.border = "3px solid #fff";
    currentPin.style.boxShadow = "0 0 0 3px rgba(47,128,237,0.35)";
    element.append(label, currentPin);
    return element;
  }

  const pin = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  pin.setAttribute("viewBox", "0 0 32 42");
  pin.setAttribute("width", "25");
  pin.setAttribute("height", "33");
  pin.setAttribute("aria-hidden", "true");
  pin.style.display = "block";
  pin.innerHTML = `
    <path d="M16 41C14.7 38.7 3 27.1 3 16.1 3 8.9 8.8 3 16 3s13 5.9 13 13.1C29 27.1 17.3 38.7 16 41Z" fill="#3a7d44"/>
    <circle cx="16" cy="16" r="5" fill="#fff"/>
  `;

  element.append(label, detail, pin);
  return element;
}