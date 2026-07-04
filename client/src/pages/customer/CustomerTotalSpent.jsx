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

function TotalSpentPage() {
  const { user } = useApp();
  const { data, loading, error } = useAsync(() => user ? api("/orders") : Promise.resolve(null), [user?._id]);
  if (loading) return <main className="page-shell narrow"><SkeletonGrid /></main>;
  if (error) return <main className="page-shell narrow"><ErrorNotice title="Could not load history" message={error.message} /></main>;
  const paidOrders = (data || []).filter((item) => item.paymentStatus?.toLowerCase() === "paid" && item.status?.toLowerCase() !== "cancelled");
  const total = paidOrders.reduce((sum, item) => sum + (item.totals?.total || 0), 0);
  return (
    <main className="page-shell narrow">
      <PageTitle title="Total Spent" text={`You have spent a total of ${money(total)} across ${paidOrders.length} paid order(s) at PaSSSna.`} />
      {paidOrders.length > 0 ? (
        <div className="customer-record-list" style={{ marginTop: "24px" }}>
          {paidOrders.map((order) => {
            const created = order.createdAt ? new Date(order.createdAt) : null;
            const dateLabel = created ? created.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) : "-";
            const timeLabel = created ? created.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "-";
            return (
              <article className="customer-record-row" key={order._id}>
                <div className="customer-record-main">
                  <h2>{order.orderNumber || "Order"} <span className="status-chip completed">Paid</span></h2>
                  <p>
                    <span><CalendarDays size={15} /> {dateLabel}</span>
                    <span><Clock size={15} /> {timeLabel}</span>
                    <span><ShoppingBag size={15} /> {labelize(order.orderType || "order")}</span>
                    <strong>{money(order.totals?.total || 0)}</strong>
                  </p>
                </div>
                <div className="customer-record-actions">
                  <Link className="secondary-btn compact" to={`/customer/orders/${order._id}`}><Eye size={16} /> Details</Link>
                  <a className="dark-filter-btn compact" href={`${API_URL}/orders/${order._id}/invoice`} target="_blank" rel="noreferrer"><Download size={15} /> Invoice</a>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={<Receipt size={48} />} title="No paid orders yet" message="Keep track of your total spending here once you place and pay for orders." action={<Link className="primary-btn" to="/menu">Browse Menu</Link>} />
      )}
    </main>
  );
}

export { TotalSpentPage };
