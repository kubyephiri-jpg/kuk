import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Explore from "@/pages/Explore";
import ExploreCategories from "@/pages/ExploreCategories";
import Destinations from "@/pages/Destinations";
import Bookings from "@/pages/Bookings";
import Profile from "@/pages/Profile";
import PersonalInfo from "@/pages/PersonalInfo";
import Auth from "@/pages/Auth";
import PhoneVerification from "@/pages/PhoneVerification";
import BusinessDetails from "@/pages/BusinessDetails";
import BusinessDashboard from "@/pages/business/Dashboard";
import BusinessBookings from "@/pages/business/Bookings";
import BusinessProfile from "@/pages/business/BusinessProfile";
import AddRoom from "@/pages/business/AddRoom";
import BusinessInfo from "@/pages/business/BusinessInfo";
import OpeningHours from "@/pages/business/OpeningHours";
import ManageRooms from "@/pages/business/ManageRooms";
import EditRoom from "@/pages/business/EditRoom";
import BookingPayment from "@/pages/BookingPayment";
import MyBookings from "@/pages/MyBookings";
import GlobalBookingRequestListener from "@/components/GlobalBookingRequestListener";
import BusinessApprovalListener from "@/components/BusinessApprovalListener";
import ContributorDashboard from "@/pages/contributor/Dashboard";
import ContributorPlace from "@/pages/contributor/Place";
import ContributorDestinations from "@/pages/contributor/Destinations";
import ContributorCategoryUpload from "@/pages/contributor/CategoryUpload";
import ContributorProfile from "@/pages/contributor/Profile";
import ContributorPersonalInfo from "@/pages/contributor/PersonalInfo";

const queryClient = new QueryClient();

function AnimatedRoutes() {
  const [location, navigate] = useLocation();
  const { user, loading, previewingAsGuest } = useAuth();

  useEffect(() => {
    if (loading || !user) return;
    // §item5 — while "View as Guest" is active, let contributor/business
    // users stay on guest-facing routes instead of being bounced back.
    if (previewingAsGuest) return;
    if (location !== "/") return;
    if (user.role === "business") navigate("/business/dashboard");
    else if (user.role === "contributor") navigate("/contributor");
  }, [loading, user, location, navigate, previewingAsGuest]);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        style={{ width: "100%", height: "100%" }}
      >
        <Switch location={location}>
          <Route path="/" component={Home} />
          <Route path="/explore" component={Explore} />
          <Route path="/explore/categories" component={ExploreCategories} />
          <Route path="/destinations" component={Destinations} />
          <Route path="/bookings" component={Bookings} />
          <Route path="/profile" component={Profile} />
          <Route path="/profile/personal-info" component={PersonalInfo} />
          <Route path="/auth" component={Auth} />
          <Route path="/phone-verification" component={PhoneVerification} />
          <Route path="/business-details" component={BusinessDetails} />
          <Route path="/business/dashboard" component={BusinessDashboard} />
          <Route path="/business/bookings" component={BusinessBookings} />
          <Route path="/business/profile" component={BusinessProfile} />
          <Route path="/business/add-room" component={AddRoom} />
          <Route path="/business/business-info" component={BusinessInfo} />
          <Route path="/business/opening-hours" component={OpeningHours} />
          <Route path="/business/manage-rooms" component={ManageRooms} />
          <Route path="/business/edit-room/:roomId" component={EditRoom} />
          <Route path="/booking/:bookingId/payment" component={BookingPayment} />
          <Route path="/booking/:bookingId" component={MyBookings} />
          <Route path="/my-bookings" component={MyBookings} />
          <Route path="/contributor" component={ContributorDashboard} />
          <Route path="/contributor/place/:placeSlug" component={ContributorPlace} />
          <Route path="/contributor/destinations" component={ContributorDestinations} />
          <Route path="/contributor/upload/:placeSlug/:categorySlug" component={ContributorCategoryUpload} />
          <Route path="/contributor/profile" component={ContributorProfile} />
          <Route path="/contributor/personal-info" component={ContributorPersonalInfo} />
          <Route component={NotFound} />
        </Switch>
      </motion.div>
    </AnimatePresence>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AnimatedRoutes />
          {/* Global booking-request listener: renders a portal modal for business users only */}
          <GlobalBookingRequestListener />
          <BusinessApprovalListener />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
