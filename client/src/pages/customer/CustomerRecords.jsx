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

function CustomerList({ endpoint, title, icon }) {
  const { user, live, notify } = useApp();
  const isReservations = endpoint.includes("reservations");
  const liveKey = latestLiveKey(live, isReservations ? ["reservation:new", "reservation:updated", "notification:new"] : ["order:new", "order:updated", "notification:new"]);
  const [refresh, setRefresh] = useState(0);
  const [filters, setFilters] = useState({ status: "", type: "" });
  const { data, loading, error } = useAsync(() => user ? api(endpoint) : Promise.resolve(null), [user?._id, endpoint, liveKey, refresh]);
  const rows = (data || []).filter((item) => {
    const statusOk = !filters.status || item.status === filters.status;
    const typeOk = isReservations || !filters.type || item.orderType === filters.type;
    return statusOk && typeOk;
  });
  const statusOptions = isReservations ? ["pending", "confirmed", "completed", "cancelled", "rejected", "no_show"] : ["pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "completed", "cancelled"];
  const [cancelTarget, setCancelTarget] = useState(null);
  async function doCancel(reason) {
    const item = cancelTarget;
    if (!item) return;
    setCancelTarget(null);
    try {
      await api(`${endpoint}/${item._id}/cancel`, { method: "POST", body: { reason } });
      notify(isReservations ? "Reservation cancelled" : "Order cancelled");
      setRefresh((value) => value + 1);
    } catch (cancelError) {
      notify(cancelError.message || "Cancel request failed");
    }
  }
  return (
    <main className="page-shell customer-records-page">
      <div className="customer-list-head">
        <div><h1>{title}</h1><p>{isReservations ? "View your table bookings and upcoming visit details." : "View your order history and download invoices."}</p></div>
        <Link className="primary-btn" to={isReservations ? "/reservation" : "/menu"}>{isReservations ? <CalendarDays size={17} /> : <Utensils size={17} />}{isReservations ? "Book Table" : "Browse Menu"}</Link>
      </div>
      <section className="customer-filter-panel">
        <label>Status<select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All</option>{statusOptions.map((status) => <option key={status} value={status}>{labelize(status)}</option>)}</select></label>
        {!isReservations && <label>Order Type<select value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value })}><option value="">All</option>{["dine_in", "takeaway", "delivery"].map((type) => <option key={type} value={type}>{labelize(type)}</option>)}</select></label>}

      </section>
      {error ? <ErrorNotice title={`${title} could not load`} message={error.message} /> : loading ? <SkeletonGrid /> : rows.length ? (
        <div className="customer-record-list">
          {rows.map((item) => <CustomerRecordRow item={item} type={isReservations ? "reservation" : "order"} onCancel={() => setCancelTarget(item)} key={item._id} />)}
        </div>
      ) : <EmptyState icon={icon} title={`No ${title.toLowerCase()} yet`} action={<Link className="primary-btn" to={isReservations ? "/reservation" : "/menu"}>{isReservations ? "Book a table" : "Browse menu"}</Link>} />}
      {cancelTarget && <CancelDialog label={isReservations ? "Reservation" : "Order"} onConfirm={doCancel} onClose={() => setCancelTarget(null)} />}
      {!isReservations && <span className="live-tracking-badge"><span /> Live Order Tracking</span>}
    </main>
  );
}

const CustomerRecordRow = React.memo(function CustomerRecordRow({ item, type, onCancel }) {
  const isReservation = type === "reservation";
  const base = isReservation ? "/customer/reservations" : "/customer/orders";
  const canCancel = isReservation ? ["pending", "confirmed"].includes(item.status) : ["pending", "confirmed", "preparing"].includes(item.status);
  const created = item.createdAt ? new Date(item.createdAt) : null;
  const dateLabel = isReservation ? formatReservationDate(item) : created ? created.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }) : "-";
  const timeLabel = isReservation ? formatTimeValue(item.reservationTime) : created ? created.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "-";
  return (
    <article className="customer-record-row">
      <div className="customer-record-main">
        <h2>{item.orderNumber || item.reservationNumber || "Record"} <span className={`status-chip ${item.status || "pending"}`}>{labelize(item.status || "pending")}</span></h2>
        <p>
          <span><CalendarDays size={15} /> {dateLabel}</span>
          <span><Clock size={15} /> {timeLabel}</span>
          {isReservation ? <span><Users size={15} /> {item.numberOfPeople || item.guests || 1} guests</span> : <span><ShoppingBag size={15} /> {labelize(item.orderType || "order")}</span>}
          {isReservation ? <span><Table size={15} /> {(item.tableNumbers || []).join(", ") || item.preferredTable || "Auto"}</span> : <span><Receipt size={15} /> {(item.items || []).length} item{(item.items || []).length === 1 ? "" : "s"}</span>}
          {!isReservation && <strong>{money(item.totals?.total || 0)}</strong>}
        </p>
      </div>
      <div className="customer-record-actions">
        <Link className="secondary-btn compact" to={`${base}/${item._id}`}><Eye size={16} /> Details</Link>
        {!isReservation && <a className="dark-filter-btn compact" href={`${API_URL}/orders/${item._id}/invoice`} target="_blank" rel="noreferrer"><Download size={15} /> Invoice</a>}
        {canCancel && <button type="button" className="secondary-btn danger compact" onClick={onCancel}><X size={15} /> Cancel</button>}
      </div>
    </article>
  );
});

function CustomerDetail({ type }) {
  const { id } = useParams();
  const endpoint = type === "reservation" ? `/reservations/${id}` : `/orders/${id}`;
  const { user, notify, live } = useApp();
  const [refresh, setRefresh] = useState(0);
  const liveKey = latestLiveKey(live, ["reservation:new", "reservation:updated", "notification:new"]);
  const { data, loading, error } = useAsync(() => user && type !== "order" ? api(endpoint) : Promise.resolve(null), [user?._id, endpoint, refresh, liveKey, type]);
  const [showCancel, setShowCancel] = useState(false);

  if (type === "order") return <OrderRecord id={id} title="Order Details" />;
  async function doCancelReservation(reason) {
    try {
      await api(`/reservations/${id}/cancel`, { method: "POST", body: { reason } });
      notify("Reservation cancelled");
      setRefresh((value) => value + 1);
    } catch (cancelError) {
      notify(cancelError.message);
    }
  }
  const canCancel = data && ["pending", "confirmed"].includes(data.status);
  return (
    <main className="page-shell narrow">
      <PageTitle title={type === "reservation" ? "Reservation Details" : "Order Details"} text="Status, totals, timeline and PDF actions." />
      {error ? <ErrorNotice title="Details could not load" message={error.message} /> : loading ? <SkeletonGrid /> : data && <><ReservationSummaryCard reservation={data} />{canCancel && <button type="button" className="secondary-btn danger detail-cancel" onClick={() => setShowCancel(true)}><X size={16} /> Cancel reservation</button>}</>}
      {showCancel && <CancelDialog label="Reservation" onConfirm={doCancelReservation} onClose={() => setShowCancel(false)} />}
    </main>
  );
}

function OrderRecord({ id, title = "Order Details" }) {
  const { user, notify, live } = useApp();
  const [refresh, setRefresh] = useState(0);
  const [showCancel, setShowCancel] = useState(false);
  const liveKey = latestLiveKey(live, ["order:new", "order:updated", "notification:new"]);
  const { data, loading, error } = useAsync(() => user ? api(`/orders/${id}`) : Promise.resolve(null), [user?._id, id, refresh, liveKey]);
  if (loading) return <main className="page-shell"><SkeletonGrid /></main>;
  if (error || !data) return <main className="page-shell narrow"><ErrorNotice title="Order could not load" message={error?.message || "Order record is unavailable."} /></main>;
  const order = data;
  const isDelivery = order.orderType === "delivery";
  const isDining = order.orderType === "dine_in";
  const finalStep = isDelivery ? ["delivered", "Delivered", <Truck size={18} />] : isDining ? ["delivered", "Served", <Utensils size={18} />] : ["delivered", "Picked Up", <ShoppingBag size={18} />];
  const statusSteps = [
    ["pending", "Pending", <Info size={18} />],
    ["confirmed", "Confirmed", <ShieldCheck size={18} />],
    ["preparing", "Preparing", <ChefHat size={18} />],
    ["ready", "Ready", <Package size={18} />],
    finalStep
  ];
  const statusAlias = order.status === "out_for_delivery" ? "ready" : ["completed", "served"].includes(order.status) ? "delivered" : order.status;
  const activeIndex = statusSteps.findIndex(([key]) => key === statusAlias);
  const estimated = order.estimatedDeliveryTime ? new Date(order.estimatedDeliveryTime) : null;
  const deliveryCopy = estimated ? estimated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "30-45 minutes";
  const fulfillment = isDelivery
    ? { icon: <Truck size={18} />, title: "Delivery Information", label: "Delivery Address", value: order.deliveryAddress || "Address pending", timingLabel: "Estimated Delivery", timing: deliveryCopy }
    : isDining
      ? { icon: <Utensils size={18} />, title: "Dining Information", label: "Table", value: order.tableNumber ? `Table ${order.tableNumber}` : "Assigned on arrival", timingLabel: "Reservation", timing: order.reservationNumber || "Walk-in dining" }
      : { icon: <ShoppingBag size={18} />, title: "Pickup Information", label: "Pickup Location", value: "PaSSSna Restaurant", timingLabel: "Estimated Pickup", timing: `${order.estimatedPreparationTime || 30} minutes` };
  async function shareOrder() {
    try {
      const text = `${order.orderNumber} - ${money(order.totals?.total || 0)}`;
      if (navigator.share) await navigator.share({ title: "PaSSSna order", text });
      else await navigator.clipboard?.writeText(text);
    } catch (err) {
      notify(err.message || "Could not share order");
    }
  }

  async function doCancelOrder(reason) {
    try {
      await api(`/orders/${id}/cancel`, { method: "POST", body: { reason } });
      notify("Order cancelled");
      setRefresh((value) => value + 1);
    } catch (cancelError) {
      notify(cancelError.message);
    }
  }
  const canCancel = ["pending", "confirmed", "preparing"].includes(order.status);
  return (
    <main className="page-shell order-record-page">
      <PageTitle title={title} text="Track kitchen progress, totals, fulfillment details and invoice actions." />
      <section className="order-record">
        <div className="status-steps">
          {statusSteps.map(([key, label, icon], index) => (
            <div className={activeIndex >= 0 && index <= activeIndex ? "step done" : "step"} key={key}>
              <span>{icon}</span>
              <b>{label}</b>
            </div>
          ))}
        </div>
        <div className="current-status">
          <Info size={20} />
          <p><b>Current Status: <span>{order.status}</span></b>Your order has been received and is being processed by the PaSSSna team.</p>
        </div>
        <h2>Order Details</h2>
        <div className="ordered-items">
          {(order.items || []).map((item, idx) => (
            <div className="ordered-item" key={item._id || `${item.name}-${idx}`}>
              <div className="cart-thumb">{item.imageUrl ? <SmartImage src={item.imageUrl} alt={item.name} sizes="86px" /> : <Utensils />}</div>
              <div><b>{item.name}</b><span>Qty: {item.quantity} {item.size ? `- Size: ${item.size}` : ""} {item.flavor ? `- ${item.flavor}` : ""}</span></div>
              <strong>{money(item.subtotal)}</strong>
            </div>
          ))}
        </div>
        <div className="record-summary">
          <p><span>Subtotal</span><strong>{money(order.totals?.subtotal)}</strong></p>
          <p><span>Tax</span><strong>{money(order.totals?.taxAmount)}</strong></p>
          {order.totals?.serviceCharge > 0 && <p><span>Service Charge</span><strong>{money(order.totals.serviceCharge)}</strong></p>}
          {order.totals?.discountAmount > 0 && <p><span>Discount</span><strong>-{money(order.totals.discountAmount)}</strong></p>}
          <p className="total"><span>Total</span><strong>{money(order.totals?.total)}</strong></p>
        </div>
        <div className="record-info-grid">
          <article className="record-info delivery">
            {fulfillment.icon}
            <h3>{fulfillment.title}</h3>
            <span>{fulfillment.label}</span>
            <b>{fulfillment.value}</b>
            <span>{fulfillment.timingLabel}</span>
            <strong>{fulfillment.timing}</strong>
          </article>
          <article className="record-info payment">
            <CreditCard size={18} />
            <h3>Payment Information</h3>
            <span>Payment Method</span>
            <b>{String(order.paymentMethod || "").replaceAll("_", " ")}</b>
            <span>Payment Status</span>
            <strong>{order.paymentStatus}</strong>
            <span>Order ID</span>
            <code>{order.orderNumber}</code>
            {order.scheduledFor && <><span>Scheduled For</span><strong>{new Date(order.scheduledFor).toLocaleString()}</strong></>}
            {order.bankTransfer?.receipt?.url && <><span>Bank Receipt</span><a href={order.bankTransfer.receipt.url} target="_blank" rel="noreferrer">View uploaded receipt</a></>}
            {order.reservationNumber && <><span>Linked Reservation</span><strong>{order.reservationNumber}</strong></>}
          </article>
        </div>
      </section>
      <div className="record-actions">
        <a className="secondary-btn" href={`${API_URL}/orders/${id}/invoice`} target="_blank" rel="noreferrer"><Download size={17} /> Download Invoice (PDF)</a>
        <Link className="pill-btn" to="/customer/orders"><Clock size={17} /> View Order History</Link>
        <Link className="primary-btn" to="/menu"><Utensils size={17} /> Order More Food</Link>
        <button className="blue-btn" onClick={shareOrder}><Send size={17} /> Share Order</button>
        {canCancel && <button type="button" className="secondary-btn danger" onClick={() => setShowCancel(true)}><X size={16} /> Cancel order</button>}
      </div>
      {showCancel && <CancelDialog label="Order" onConfirm={doCancelOrder} onClose={() => setShowCancel(false)} />}
    </main>
  );
}

function ReservationSummaryCard({ reservation }) {
  return (
    <section className="reservation-summary-card">
      <div className="reservation-summary-head">
        <div><h1>Reservation Submitted</h1><p>We'll review and confirm your reservation shortly.</p></div>
        <span><small>Reservation #</small><b>{reservation.reservationNumber || reservation._id}</b></span>
      </div>
      <div className="reservation-summary-body">
        <div className="reservation-summary-grid">
          <article><span>Date</span><b>{formatReservationDate(reservation)}</b></article>
          <article><span>Time</span><b>{formatTimeValue(reservation.reservationTime)}</b></article>
          <article><span>Guests</span><b>{reservation.numberOfPeople || reservation.guests || 1}</b></article>
          <article><span>Tables</span><b>{(reservation.tableNumbers || []).join(", ") || reservation.preferredTable || reservation.tableNumber || "Auto"}</b></article>
        </div>
        <span className={`reservation-status ${reservation.status || "pending"}`}>Status: {labelize(reservation.status || "pending")}</span>
        {reservation.specialRequests && <p className="reservation-special"><MessageSquare size={16} /><b>Special requests:</b> {reservation.specialRequests}</p>}
        <div className="reservation-summary-actions">
          <Link className="primary-btn" to="/menu"><Utensils size={17} /> View Menu</Link>
          <Link className="secondary-btn" to="/customer/reservations"><CalendarDays size={17} /> My Reservations</Link>
        </div>
        <small className="reservation-help"><Info size={15} /> If you need changes, please contact us via the Contact page.</small>
      </div>
    </section>
  );
}

export { CustomerList, CustomerRecordRow, CustomerDetail, OrderRecord, ReservationSummaryCard };
