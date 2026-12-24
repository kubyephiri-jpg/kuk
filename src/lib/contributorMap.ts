// Maps Firebase UID -> province name
// These are the pre-created contributor accounts
export const CONTRIBUTOR_UID_MAP: Record<string, string> = {
  DfSSSymqvLUSaosmTzkAhaaBOyq1: "Southern Province",
  "6EGcKWpmunQA6nXY3qsU03FrpL53": "Northern Province",
  vooTlilCR8RjwoTGrAHhn5SBlX62: "Eastern Province",
  "4ztigGc6DUNpGMEFFZqOi7MEtrF3": "Lusaka Province",
  U4CIDi6P0qeKXjWCiBryAv3TMX72: "Muchinga Province",
  GGJ9WTMooadfJKKXdzhm6B0XGtP2: "Western Province",
  XnRQLcR5ZxcKpFvkbZxJBjwMAwf2: "North Western Province",
  "7pZSPpdxHXgFkggnIDQCDsEgO6K2": "Luapula Province",
  UiSqqbtq8NPEUFEwXqUdfeUIIgY2: "Central Province",
  fE2BSyt6c4W8NvMWCB6gB9lGX6Y2: "Copperbelt Province",
};

export const getProvinceForUID = (uid: string): string | null =>
  CONTRIBUTOR_UID_MAP[uid] ?? null;

export const slugify = (s: string): string =>
  s.toLowerCase().trim().replace(/\s+/g, "-");

// Maps a full province name (e.g. "Southern Province") to the province id
// used as a key in PROVINCES / PROVINCE_PLACES (e.g. "southern").
const PROVINCE_NAME_TO_ID: Record<string, string> = {
  "Southern Province": "southern",
  "Copperbelt Province": "copperbelt",
  "Lusaka Province": "lusaka",
  "Eastern Province": "eastern",
  "Luapula Province": "luapula",
  "Northern Province": "northern",
  "North Western Province": "northwestern",
  "Muchinga Province": "muchinga",
  "Western Province": "western",
  "Central Province": "central",
};

export const getProvinceIdFromName = (name?: string | null): string | null =>
  name ? (PROVINCE_NAME_TO_ID[name] ?? null) : null;
