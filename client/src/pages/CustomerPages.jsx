import { SkeletonGrid } from "../utils/components.jsx";
import React, { useEffect } from "react";
import { Route, Routes, useNavigate } from "react-router-dom";
import { Receipt, CalendarDays } from "lucide-react";
import { useApp } from "../utils/appContext.jsx";
import { APP_TARGET, ADMIN_SITE_URL } from "../utils/constants.js";

import { CustomerDashboard } from "./customer/CustomerDashboard.jsx";
import { CustomerList, CustomerDetail } from "./customer/CustomerRecords.jsx";
import { ProfilePage } from "./customer/CustomerProfile.jsx";
import { LoyaltyPage } from "./customer/CustomerLoyalty.jsx";
import { NotificationsPage } from "./customer/CustomerNotifications.jsx";
import { WaitlistPage } from "./customer/CustomerWaitlist.jsx";
import { TotalSpentPage } from "./customer/CustomerTotalSpent.jsx";

function CustomerRoutes() {
  const { user, loadingUser } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loadingUser && !user) {
      navigate("/login", { replace: true });
    }
  }, [user, loadingUser, navigate]);

  if (loadingUser) {
    return (
      <main className="page-shell">
        <SkeletonGrid />
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <Routes>
      <Route index element={<CustomerDashboard />} />
      <Route path="orders" element={<CustomerList endpoint="/orders" title="My Orders" icon={<Receipt />} />} />
      <Route path="orders/:id" element={<CustomerDetail type="order" />} />
      <Route path="reservations" element={<CustomerList endpoint="/reservations" title="My Reservations" icon={<CalendarDays />} />} />
      <Route path="reservations/:id" element={<CustomerDetail type="reservation" />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="loyalty" element={<LoyaltyPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="waitlist" element={<WaitlistPage />} />
      <Route path="total-spent" element={<TotalSpentPage />} />
    </Routes>
  );
}

export { CustomerRoutes };