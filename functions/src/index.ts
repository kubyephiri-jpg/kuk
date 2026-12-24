import * as admin from "firebase-admin";

// Initialize once — all other files import from admin without re-initializing
if (!admin.apps.length) {
  admin.initializeApp();
}

// ── Exports ────────────────────────────────────────────────────────────────────

export { computeTrending } from "./computeTrending";
