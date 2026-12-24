/**
 * §1.3 — Scheduled Cloud Function: compute trendingScore for all target types.
 *
 * Formula: (views_last_24h * 3) + (views_last_7d * 1) + (bookings_last_7d * 5)
 *
 * Deploy with: firebase deploy --only functions
 * Requires Firebase CLI + Functions SDK (firebase-functions, firebase-admin).
 *
 * Schedule: every 2 hours (adjust in onSchedule below).
 */

import * as admin from "firebase-admin";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { Timestamp } from "firebase-admin/firestore";

admin.initializeApp();
const db = admin.firestore();

type TargetType = "province" | "place" | "placeMedia" | "business" | "room";

const TARGET_COLLECTIONS: Record<TargetType, string> = {
  province: "provinces",
  place: "places",
  placeMedia: "placeMedia",
  business: "users",
  room: "rooms",
};

async function computeScoreForTarget(
  targetType: TargetType,
  targetId: string,
  now: Date
): Promise<number> {
  const ago24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const ago7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const baseQuery = db
    .collection("analyticsEvents")
    .where("targetType", "==", targetType)
    .where("targetId", "==", targetId);

  const [snap24h, snap7d, bookings7d] = await Promise.all([
    baseQuery
      .where("eventType", "in", ["view", "tap", "gallery_open"])
      .where("createdAt", ">=", Timestamp.fromDate(ago24h))
      .get(),
    baseQuery
      .where("eventType", "in", ["view", "tap", "gallery_open"])
      .where("createdAt", ">=", Timestamp.fromDate(ago7d))
      .get(),
    baseQuery
      .where("eventType", "==", "booking")
      .where("createdAt", ">=", Timestamp.fromDate(ago7d))
      .get(),
  ]);

  return snap24h.size * 3 + snap7d.size * 1 + bookings7d.size * 5;
}

export const computeTrending = onSchedule(
  { schedule: "every 2 hours", timeZone: "Africa/Lusaka" },
  async () => {
    const now = new Date();
    const BATCH_SIZE = 400; // Firestore batch limit

    for (const [targetType, collectionName] of Object.entries(TARGET_COLLECTIONS)) {
      const snap = await db.collection(collectionName).get();
      const chunks: admin.firestore.QueryDocumentSnapshot[][] = [];
      for (let i = 0; i < snap.docs.length; i += BATCH_SIZE) {
        chunks.push(snap.docs.slice(i, i + BATCH_SIZE));
      }

      for (const chunk of chunks) {
        const scores = await Promise.all(
          chunk.map((doc) =>
            computeScoreForTarget(targetType as TargetType, doc.id, now)
          )
        );

        const batch = db.batch();
        chunk.forEach((doc, i) => {
          batch.update(doc.ref, { trendingScore: scores[i] });
        });
        await batch.commit();
      }

      console.log(`[computeTrending] Updated trendingScore for ${snap.size} ${collectionName} docs`);
    }
  }
);
