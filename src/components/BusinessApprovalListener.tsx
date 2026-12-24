import { useEffect, useRef } from "react";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";

export default function BusinessApprovalListener() {
  const { user, firebaseUser } = useAuth();
  const previousStatus = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!user || user.role !== "business" || !firebaseUser) {
      previousStatus.current = undefined;
      return;
    }

    const userRef = doc(db, "users", firebaseUser.uid);
    return onSnapshot(userRef, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as { status?: string; approvalNoticeShown?: boolean };
      const transitionedToApproved = previousStatus.current === "pending" && data.status === "approved";
      const firstApprovedRead = previousStatus.current === undefined && data.status === "approved";
      previousStatus.current = data.status;
      if ((transitionedToApproved || firstApprovedRead) && data.approvalNoticeShown !== true) {
        toast.success("Your business has been approved!");
        updateDoc(userRef, { approvalNoticeShown: true }).catch((error) => {
          console.error("Could not mark approval notice as shown:", error);
        });
      }
    }, (error) => console.error("Business approval listener failed:", error));
  }, [user, firebaseUser]);

  return null;
}