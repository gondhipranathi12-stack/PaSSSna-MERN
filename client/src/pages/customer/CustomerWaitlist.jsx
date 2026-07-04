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

function WaitlistPage() {
  const { notify, user } = useApp();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ reservationDate: "", reservationTime: "19:00", numberOfPeople: 2 });
  useEffect(() => { api("/reservations/waitlist").then(setEntries).catch((err) => notify(err.message || "Failed to load waitlist")).finally(() => setLoading(false)); }, []);
  async function join(e) {
    e.preventDefault();
    try {
      const res = await api("/reservations/waitlist", { method: "POST", body: { ...form, customerName: user?.name, customerEmail: user?.email } });
      setEntries([res, ...entries]);
      setForm({ reservationDate: "", reservationTime: "19:00", numberOfPeople: 2 });
      notify("Added to waitlist");
    } catch (err) { notify(err.message || "Failed"); }
  }
  async function leave(id) {
    try {
      await api(`/reservations/waitlist/${id}/leave`, { method: "POST" });
      setEntries(entries.filter((e) => e._id !== id));
      notify("Left waitlist");
    } catch (err) { notify(err.message || "Failed"); }
  }
  return (
    <main className="page-shell narrow">
      <PageTitle title="Reservation Waitlist" text="Join the waitlist for a fully-booked time slot and we will notify you when a table becomes available." />
      <form className="form-panel" onSubmit={join} style={{marginBottom:24}}>
        <label>Date<input type="date" value={form.reservationDate} onChange={(e) => setForm({...form, reservationDate: e.target.value})} required /></label>
        <label>Time<input type="time" value={form.reservationTime} onChange={(e) => setForm({...form, reservationTime: e.target.value})} required /></label>
        <label>Party size<input type="number" min={1} max={20} value={form.numberOfPeople} onChange={(e) => setForm({...form, numberOfPeople: Number(e.target.value)})} required /></label>
        <button className="primary-btn"><Clock size={17} /> Join Waitlist</button>
      </form>
      {loading ? <SkeletonGrid /> : !entries.length ? <p className="empty-copy">You are not on any waitlists.</p> : (
        <div className="customer-record-list">{entries.map((e) => (
          <article key={e._id} className="customer-record-row">
            <div className="customer-record-main"><h2>{e.reservationDate} at {e.reservationTime} <span className="status-chip">{labelize(e.status)}</span></h2><p><Users size={15} /> {e.numberOfPeople} guest{e.numberOfPeople === 1 ? "" : "s"}</p></div>
            <div className="customer-record-actions">{e.status === "waiting" && <button className="secondary-btn compact danger" onClick={() => leave(e._id)}><X size={16} /> Leave</button>}</div>
          </article>
        ))}</div>
      )}
    </main>
  );
}

export { WaitlistPage };
