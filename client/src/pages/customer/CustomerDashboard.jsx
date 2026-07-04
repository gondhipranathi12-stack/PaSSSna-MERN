import React, { useState, useEffect } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom";
import {
  Bell, CalendarDays, Check, ChefHat, Clock, Copy, CreditCard, Crown, Download, Edit2, Eye, Gift, Info, MessageSquare,
  Package, Plus, Receipt, Send, ShieldCheck, ShoppingBag, ShoppingCart, SlidersHorizontal, Sparkles, Table, Trash2, Truck, User, Users, Utensils, X
} from "lucide-react";
import { useApp } from "../../utils/appContext.jsx";
import { Seo, SmartImage, money, formatReservationDate, formatTimeValue, labelize, passwordStrength } from "../../utils/helpers.jsx";
import { PageTitle, EmptyState, ErrorNotice, SkeletonGrid, Stats, QuickLinks, CancelDialog } from "../../utils/components.jsx";
import { api, useAsync, latestLiveKey } from "../../utils/api.js";
import { API_URL, APP_TARGET, ADMIN_SITE_URL } from "../../utils/constants.js";

function CustomerDashboard() {
  const { user, live, brand } = useApp();
  const orderLiveKey = latestLiveKey(live, ["order:new", "order:updated", "notification:new"]);
  const reservationLiveKey = latestLiveKey(live, ["reservation:new", "reservation:updated", "notification:new"]);
  const orders = useAsync(() => user ? api("/orders") : Promise.resolve(null), [user?._id, orderLiveKey]);
  const reservations = useAsync(() => user ? api("/reservations") : Promise.resolve(null), [user?._id, reservationLiveKey]);
  const orderList = orders.data || [];
  const reservationList = reservations.data || [];
  const activeOrders = orderList.filter((o) => !["delivered", "served", "completed", "cancelled"].includes(o.status));
  const upcomingReservations = reservationList
    .filter((reservation) => !["rejected", "completed", "cancelled", "no_show"].includes(reservation.status))
    .filter((reservation) => new Date(reservation.startAt || `${reservation.reservationDate}T${reservation.reservationTime}`).getTime() >= Date.now())
    .sort((a, b) => new Date(a.startAt || `${a.reservationDate}T${a.reservationTime}`).getTime() - new Date(b.startAt || `${b.reservationDate}T${b.reservationTime}`).getTime());
  const nextReservation = upcomingReservations[0];
  return (
    <main className="page-shell customer-dashboard-page">
      <section className="customer-welcome">
        <SmartImage src={brand.logo?.url || "/passsna-logo.png"} alt="PaSSSna Logo" sizes="250px" />
        <div><h1>Welcome back, {user?.name || "Customer"}!</h1><p>Manage your orders, reservations, and dining experience</p></div>
        <div className="customer-status"><span className="live-dot">Live Updates</span><small>Table Status</small><b>Not in dining</b></div>
      </section>
      <Stats items={[
        ["Active Orders", activeOrders.length, <ShoppingCart />, "/customer/orders"],
        ["Upcoming Reservations", upcomingReservations.length, <CalendarDays />, "/customer/reservations"],
        ["Loyalty Points", user?.loyaltyPoints || 0, <Crown />, "/customer/loyalty"],
        ["Total Spent", money(orderList.filter((item) => item.paymentStatus === "paid").reduce((sum, item) => sum + (item.totals?.total || 0), 0)), <CreditCard />, "/customer/total-spent"]
      ]} />

      <section className="dashboard-next-card">
        <div><Sparkles size={22} /><h2>Next best action</h2><p>{activeOrders[0] ? `Track ${activeOrders[0].orderNumber}` : nextReservation ? `Prepare for table ${nextReservation.reservationNumber}` : "Start with a fast moving dish or reserve a table for tonight."}</p></div>
        <Link className="primary-btn compact" to={activeOrders[0] ? `/customer/orders/${activeOrders[0]._id}` : nextReservation ? `/customer/reservations/${nextReservation._id}` : "/menu"}>Open</Link>
      </section>
      <div className="dashboard-panels">
        <section className="mini-card"><h2>Recent Orders</h2>{orderList.slice(0, 3).length ? orderList.slice(0, 3).map((order) => <Link className="mini-record" to={`/customer/orders/${order._id}`} key={order._id}><Receipt size={17} /><span><b>{order.orderNumber}</b><small>{order.status} / {money(order.totals?.total || 0)}</small></span></Link>) : <EmptyState icon={<ShoppingCart />} title="No orders yet" action={<Link to="/menu">Start Ordering</Link>} />}</section>
        <section className="mini-card"><h2>Notifications</h2>{live.length ? live.map((item, idx) => <p className="mini-record" key={item.id || `${item.event}-${idx}-${item.at}`}><Bell size={17} /><span><b>{item.event.replaceAll(":", " ")}</b><small>{item.at}</small></span></p>) : <EmptyState icon={<Bell />} title="No notifications yet" />}</section>
      </div>
    </main>
  );
}

export { CustomerDashboard };
