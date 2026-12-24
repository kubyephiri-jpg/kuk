import {
  addDoc,
  collection,
  doc,
  increment,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export type TargetType = "province" | "place" | "placeMedia" | "business" | "room";
export type EventType = "view" | "tap" | "gallery_open" | "booking";

/** Collection name for each target type */
function collectionFor(t: TargetType): string {
  switch (t) {
    case "province":   return "provinces";
    case "place":      return "places";
    case "placeMedia": return "placeMedia";
    case "business":   return "users";
    case "room":       return "rooms";
  }
}

/**
 * Fire-and-forget analytics event.
 *
 * The event doc write is deliberately decoupled from the counter increment:
 * - If the counter update fails (e.g. target doc doesn't exist yet), the
 *   event is still recorded in `analyticsEvents`.
 * - If the event write fails, we swallow silently (never break the UI).
 *
 * This prevents the "batch fails entirely when target doc is missing"
 * data-loss path that a single writeBatch would cause.
 */
export function logEvent(
  targetType: TargetType,
  targetId: string,
  eventType: EventType,
  userId = "anonymous",
): void {
  void (async () => {
    // Step 1: Write the event — this is the durable record.
    try {
      await addDoc(collection(db, "analyticsEvents"), {
        targetType,
        targetId,
        eventType,
        userId,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Never break the UI for analytics
      return;
    }

    // Step 2: Best-effort increment on target doc — fire and forget separately.
    // If this fails (target doc missing, permission issue, etc.) it's fine;
    // trendingScore is recomputed from analyticsEvents by the Cloud Function.
    const targetRef = doc(db, collectionFor(targetType), targetId);
    const field =
      eventType === "booking"
        ? targetType === "business"
          ? "totalBookings"
          : "bookingCount"
        : "viewCount";
    updateDoc(targetRef, { [field]: increment(1) }).catch(() => {});
  })();
}
