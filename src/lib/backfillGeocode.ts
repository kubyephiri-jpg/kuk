import { collection, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { geocodeText, geocodeWithFallback } from "@/lib/geocode";

/**
 * One-time backfill: fills in address/lat/lng, and — for placeMedia —
 * trendingScore/viewCount, on existing docs that predate that schema.
 * A doc missing trendingScore is silently dropped by any `orderBy("trendingScore")`
 * query (Firestore excludes docs missing the sorted field), which is why old
 * category uploads can appear as "nothing uploaded" even though they exist.
 * Scoped to the current contributor's own province and uploads (client SDK
 * has no admin rights, so this can't run globally from a standalone script —
 * it runs in-app under the contributor's own auth).
 */
export async function backfillGeocodeForContributor(
  contributorId: string,
  provinceId: string,
  provinceName: string,
): Promise<{ provinces: number; places: number; placeMedia: number }> {
  let provinces = 0, places = 0, placeMedia = 0;

  // Province doc
  const provinceRef = doc(db, "provinces", provinceId);
  const provinceSnap = await getDocs(query(collection(db, "provinces"), where("__name__", "==", provinceId)));
  const provinceDoc = provinceSnap.docs[0];
  if (provinceDoc && (!provinceDoc.data().address || provinceDoc.data().lat == null)) {
    const geo = await geocodeText(`${provinceName}, Zambia`);
    if (geo) {
      await updateDoc(provinceRef, { address: geo.formatted, lat: geo.lat, lng: geo.lng });
      provinces++;
    }
  }

  // Places docs (contributor's province) missing address/lat/lng
  const placesSnap = await getDocs(query(collection(db, "places"), where("province", "==", provinceName)));
  for (const d of placesSnap.docs) {
    const data = d.data();
    if (data.address && data.lat != null) continue;
    const geo = await geocodeWithFallback([data.mainImageCaption, data.placeSlug, provinceName]);
    if (geo) {
      await updateDoc(doc(db, "places", d.id), { address: geo.formatted, lat: geo.lat, lng: geo.lng });
      places++;
    }
  }

  // placeMedia docs owned by this contributor missing address/lat/lng and/or
  // trendingScore/viewCount (both backfilled in one pass when either is missing).
  const mediaSnap = await getDocs(query(collection(db, "placeMedia"), where("contributorId", "==", contributorId)));
  for (const d of mediaSnap.docs) {
    const data = d.data();
    const missingGeo = !data.address || data.lat == null;
    const missingScore = data.trendingScore == null || data.viewCount == null;
    if (!missingGeo && !missingScore) continue;

    const patch: Record<string, unknown> = {};
    if (missingScore) {
      patch.trendingScore = data.trendingScore ?? 0;
      patch.viewCount = data.viewCount ?? 0;
    }
    if (missingGeo) {
      const geo = await geocodeWithFallback([data.caption, data.placeSlug, provinceName]);
      if (geo) Object.assign(patch, { address: geo.formatted, lat: geo.lat, lng: geo.lng });
    }
    if (Object.keys(patch).length > 0) {
      await updateDoc(doc(db, "placeMedia", d.id), patch);
      placeMedia++;
    }
  }

  return { provinces, places, placeMedia };
}
