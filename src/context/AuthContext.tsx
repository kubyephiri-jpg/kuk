import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
  type User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { getProvinceForUID } from "@/lib/contributorMap";
import { normalizePlaceId, normalizeProvinceId } from "@/data/zambia";

export type UserRole = "guest" | "contributor" | "business" | "admin" | null;

export interface AppUser {
  uid: string;
  email: string;
  role: UserRole;
  displayName?: string;
  province?: string;
  businessName?: string;
  status?: string;
  profileImageUrl?: string;
}

export interface GuestSignupData {
  displayName: string;
  email: string;
  password: string;
  phone: string;
}

export interface BusinessStep1Data {
  businessName: string;
  ownerName: string;
  email: string;
  password: string;
  phone: string;
}

export interface BusinessStep2Data {
  businessType: string;
  address: string;
  addressLat: number;
  addressLng: number;
  province: string;
  city?: string;
  pricePerNight: number;
  amenities: Record<string, boolean>;
  profileImageUrl: string;
  cloudinaryPublicId: string;
}

interface AuthContextType {
  user: AppUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  createGuestAccount: (data: GuestSignupData) => Promise<void>;
  createBusinessAccount: (step1: BusinessStep1Data, step2: BusinessStep2Data) => Promise<void>;
  sendPhoneOTP: (phone: string, recaptchaContainerId: string) => Promise<ConfirmationResult>;
  verifyPhoneOTP: (confirmationResult: ConfirmationResult, otp: string) => Promise<boolean>;
  refreshUser: () => Promise<void>;
  /** §item5 — "View as Guest": local UI-only state, not persisted; resets on refresh/logout. */
  previewingAsGuest: boolean;
  togglePreview: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  // §item5 — "View as Guest": local UI-only state, not persisted; resets on refresh/logout.
  const [previewingAsGuest, setPreviewingAsGuest] = useState(false);
  const togglePreview = () => setPreviewingAsGuest((v) => !v);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setFirebaseUser(fbUser);
        const snap = await getDoc(doc(db, "users", fbUser.uid));
        if (snap.exists()) {
          setUser({ uid: fbUser.uid, email: fbUser.email ?? "", ...snap.data() } as AppUser);
        } else {
          const province = getProvinceForUID(fbUser.uid);
          if (province) {
            const contribUser: AppUser = {
              uid: fbUser.uid,
              email: fbUser.email ?? "",
              role: "contributor",
              displayName: `Contributor (${province})`,
              province,
            };
            await setDoc(doc(db, "users", fbUser.uid), {
              ...contribUser,
              createdAt: serverTimestamp(),
            });
            setUser(contribUser);
          } else {
            setUser(null);
          }
        }
      } else {
        setFirebaseUser(null);
        setUser(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const refreshUser = async () => {
    if (!auth.currentUser) return;
    const snap = await getDoc(doc(db, "users", auth.currentUser.uid));
    if (snap.exists()) {
      setUser({ uid: auth.currentUser.uid, email: auth.currentUser.email ?? "", ...snap.data() } as AppUser);
    }
  };

  const signIn = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const snap = await getDoc(doc(db, "users", cred.user.uid));
    if (snap.exists()) {
      setUser({ uid: cred.user.uid, email: cred.user.email ?? "", ...snap.data() } as AppUser);
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setUser(null);
    setFirebaseUser(null);
    setPreviewingAsGuest(false);
  };

  const createGuestAccount = async (data: GuestSignupData) => {
    const cred = await createUserWithEmailAndPassword(auth, data.email, data.password);
    const appUser: AppUser = {
      uid: cred.user.uid,
      email: data.email,
      role: "guest",
      displayName: data.displayName,
    };
    await setDoc(doc(db, "users", cred.user.uid), {
      ...appUser,
      phone: data.phone,
      createdAt: serverTimestamp(),
    });
    setUser(appUser);
  };

  const createBusinessAccount = async (step1: BusinessStep1Data, step2: BusinessStep2Data) => {
    const cred = await createUserWithEmailAndPassword(auth, step1.email, step1.password);
    const province = normalizeProvinceId(step2.province);
    const city = normalizePlaceId(step2.city, province);
    const appUser: AppUser = {
      uid: cred.user.uid,
      email: step1.email,
      role: "business",
      displayName: step1.businessName,
      businessName: step1.businessName,
      status: "pending",
    };
    await setDoc(doc(db, "users", cred.user.uid), {
      uid: cred.user.uid,
      email: step1.email,
      role: "business",
      displayName: step1.businessName,
      businessName: step1.businessName,
      ownerName: step1.ownerName,
      phone: step1.phone,
      businessType: step2.businessType,
      address: step2.address,
      addressLat: step2.addressLat,
      addressLng: step2.addressLng,
      province,
      city,
      pricePerNight: step2.pricePerNight,
      amenities: step2.amenities,
      profileImageUrl: step2.profileImageUrl,
      cloudinaryPublicId: step2.cloudinaryPublicId,
      status: "pending",
      rating: 0,
      ratingTotal: 0,
      ratingCount: 0,
      totalBookings: 0,
      todayRevenue: 0,
      totalRevenue: 0,
      openingHours: {},
      createdAt: serverTimestamp(),
    });
    setUser(appUser);
  };

  const sendPhoneOTP = async (phone: string, recaptchaContainerId: string): Promise<ConfirmationResult> => {
    const recaptcha = new RecaptchaVerifier(auth, recaptchaContainerId, {
      size: "invisible",
    });
    const formattedPhone = `+260${phone.replace(/\D/g, "")}`;
    const confirmation = await signInWithPhoneNumber(auth, formattedPhone, recaptcha);
    return confirmation;
  };

  const verifyPhoneOTP = async (confirmationResult: ConfirmationResult, otp: string): Promise<boolean> => {
    try {
      await confirmationResult.confirm(otp);
      return true;
    } catch {
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        signIn,
        signOut,
        createGuestAccount,
        createBusinessAccount,
        sendPhoneOTP,
        verifyPhoneOTP,
        refreshUser,
        previewingAsGuest,
        togglePreview,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
