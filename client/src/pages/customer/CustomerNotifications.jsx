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

function NotificationsPage() {
  const [refresh, setRefresh] = useState(0);
  const { user, live, notify } = useApp();
  const { data, loading, error } = useAsync(() => user ? api("/notifications") : Promise.resolve(null), [user?._id, refresh]);
  useEffect(() => {
    if (live[0]?.event === "notification:new") setRefresh((value) => value + 1);
  }, [live]);
  async function markAll() {
    try {
      await api("/notifications/read-all", { method: "POST", body: {} });
      setRefresh((value) => value + 1);
    } catch (err) {
      notify(err.message || "Could not mark notifications as read");
    }
  }
  async function markOne(id) {
    try {
      await api("/notifications/read", { method: "POST", body: { ids: [id] } });
      setRefresh((value) => value + 1);
    } catch (err) {
      notify(err.message || "Could not mark notification as read");
    }
  }
  const notifications = Array.isArray(data) ? data : data?.items || [];
  const unread = notifications.filter((item) => !item.readAt).length;
  return (
    <main className="page-shell notification-page">
      <PageTitle title="Notifications" text="Order, reservation, loyalty and admin updates." />
      <div className="notification-toolbar">
        <span><Bell size={17} /> {unread} unread</span>
        <button className="secondary-btn compact" onClick={markAll}><Check size={16} /> Mark all read</button>
      </div>
      {error ? <ErrorNotice title="Notifications could not load" message={error.message} /> : loading ? <SkeletonGrid /> : notifications.length ? (
        <div className="notification-list">
          {notifications.map((item) => (
            <article className={item.readAt ? "notification-card read" : "notification-card"} key={item._id}>
              <span><Bell size={18} /></span>
              <div>
                <b>{item.title || "PaSSSna update"}</b>
                <p>{item.message || "Your account has a new update."}</p>
                <small>{item.createdAt && new Date(item.createdAt).toLocaleString()}</small>
              </div>
              {item.actionUrl && <Link to={item.actionUrl}>Open</Link>}
              {!item.readAt && <button type="button" onClick={() => markOne(item._id)}>Mark read</button>}
            </article>
          ))}
        </div>
      ) : <EmptyState icon={<Bell />} title="No notifications yet" />}
    </main>
  );
}

export { NotificationsPage };
