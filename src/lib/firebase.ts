import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyAzKniqoTnwsOTSZJKIAMOaulnprN_Cccg",
  authDomain: "zambia-kuchalo-ce840.firebaseapp.com",
  projectId: "zambia-kuchalo-ce840",
  storageBucket: "zambia-kuchalo-ce840.firebasestorage.app",
  messagingSenderId: "45672558388",
  appId: "1:45672558388:web:84f28764b34c14c8607f61",
  measurementId: "G-83PRHE9B0K",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

isSupported()
  .then((supported) => {
    if (supported) getAnalytics(app);
  })
  .catch(() => {});
