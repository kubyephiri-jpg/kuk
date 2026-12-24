import { useEffect, useRef } from "react";
import { motion } from "framer-motion";

interface PlaceItem {
  id: string;
  name: string;
}

interface PlaceChipsProps {
  places: PlaceItem[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

export default function PlaceChips({ places, activeIndex, onSelect }: PlaceChipsProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chip = container.children[activeIndex] as HTMLElement | undefined;
    if (!chip) return;
    const chipLeft = chip.offsetLeft;
    const chipWidth = chip.offsetWidth;
    const containerWidth = container.offsetWidth;
    container.scrollTo({ left: chipLeft - (containerWidth - chipWidth) / 2, behavior: "smooth" });
  }, [activeIndex]);

  return (
    <div
      ref={containerRef}
      className="scrollbar-hide"
      style={{ display: "flex", gap: "8px", overflowX: "auto", padding: "0 16px" }}
    >
      {places.map((place, i) => (
        <motion.button
          key={place.id}
          whileTap={{ scale: 0.92 }}
          onClick={() => onSelect(i)}
          style={{
            flexShrink: 0,
            padding: "7px 16px",
            borderRadius: "20px",
            fontSize: "0.75rem",
            fontWeight: 600,
            cursor: "pointer",
            border: "none",
            transition: "background 0.2s, color 0.2s",
            background: activeIndex === i ? "#3a7d44" : "rgba(255,255,255,0.1)",
            color: activeIndex === i ? "#fff" : "rgba(255,255,255,0.7)",
          }}
        >
          {place.name}
        </motion.button>
      ))}
    </div>
  );
}
