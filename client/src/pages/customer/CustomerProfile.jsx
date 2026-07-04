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

function ProfilePage() {
  const { user, setUser, notify } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState(user || {});
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", password: "", confirmPassword: "" });
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const strength = passwordStrength(passwordForm.password);

  async function submit(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await api("/profile", { method: "PUT", body: form });
      setUser(updated);
      setIsEditingProfile(false);
      notify("Profile updated");
    } catch (err) {
      notify(err.message || "Profile could not be updated");
    } finally { setSavingProfile(false); }
  }

  async function updatePassword(event) {
    event.preventDefault();
    if (passwordForm.password !== passwordForm.confirmPassword) return notify("New passwords do not match");
    setSavingPassword(true);
    try {
      await api("/profile/password", { method: "PUT", body: { currentPassword: passwordForm.currentPassword, password: passwordForm.password } });
      setPasswordForm({ currentPassword: "", password: "", confirmPassword: "" });
      setIsEditingPassword(false);
      notify("Password updated");
    } catch (err) {
      notify(err.message || "Failed to update password");
    } finally {
      setSavingPassword(false);
    }
  }

  async function deactivate() {
    if (!window.confirm("Deactivate your PaSSSna account? You will be signed out.")) return;
    try {
      await api("/profile", { method: "DELETE" });
      setUser(null);
      notify("Account deactivated");
      navigate("/");
    } catch (err) {
      notify(err.message || "Deactivation failed");
    }
  }

  return (
    <main className="page-shell narrow profile-page">
      <PageTitle title="Profile" text="Update your account, delivery details, and password." />
      <form className="form-panel profile-section" onSubmit={(e) => { e.preventDefault(); if (isEditingProfile) submit(e); else setIsEditingProfile(true); }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
          <div><h2 style={{ margin: "0 0 4px" }}>Account details</h2><p style={{ margin: 0 }}>Keep your contact details ready for reservations and deliveries.</p></div>
          {!isEditingProfile && <button type="button" className="secondary-btn compact" onClick={() => setIsEditingProfile(true)} style={{ display: "inline-flex", gap: "6px", alignItems: "center" }}><Edit2 size={15} /> Edit</button>}
        </div>
        <label>Full name<input disabled={!isEditingProfile} value={form?.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Phone number<input type="tel" disabled={!isEditingProfile} value={form?.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label>Birthday<input type="date" disabled={!isEditingProfile} value={form?.dateOfBirth || ""} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} /></label>
        <label>Delivery address<textarea disabled={!isEditingProfile} value={form?.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
        {isEditingProfile && <div style={{ display: "flex", gap: "12px", marginTop: "10px" }}><button type="button" className="secondary-btn" onClick={() => { setIsEditingProfile(false); setForm(user || {}); }}>Cancel</button><button type="submit" className="primary-btn" disabled={savingProfile}><Check size={17} /> {savingProfile ? "Saving..." : "Save details"}</button></div>}
      </form>
      <AddressBook />
      <SavedCards />
      <NotificationPreferences />
      <form className="form-panel profile-section" onSubmit={(e) => { e.preventDefault(); if (isEditingPassword) updatePassword(e); else setIsEditingPassword(true); }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
          <div><h2 style={{ margin: "0 0 4px" }}>Change password</h2><p style={{ margin: 0 }}>Use at least eight characters and keep your account private.</p></div>
          {!isEditingPassword && <button type="button" className="secondary-btn compact" onClick={() => setIsEditingPassword(true)} style={{ display: "inline-flex", gap: "6px", alignItems: "center" }}><Edit2 size={15} /> Edit</button>}
        </div>
        {isEditingPassword ? (
          <>
            {[
              ["currentPassword", "Current password"],
              ["password", "New password"],
              ["confirmPassword", "Confirm new password"]
            ].map(([field, label]) => (
              <label key={field}>{label}<span className="profile-password-field"><input required minLength={field === "currentPassword" ? undefined : 8} type={showPasswords ? "text" : "password"} autoComplete={field === "currentPassword" ? "current-password" : "new-password"} value={passwordForm[field]} onChange={(e) => setPasswordForm({ ...passwordForm, [field]: e.target.value })} />{field === "currentPassword" && <button type="button" onClick={() => setShowPasswords((value) => !value)} aria-label="Toggle password visibility"><Eye size={17} /></button>}</span></label>
            ))}
            {passwordForm.password && <div className={`password-strength level-${strength.level}`}><span><i style={{ width: `${strength.percent}%` }} /></span><small>{strength.label}</small></div>}
            <div style={{ display: "flex", gap: "12px", marginTop: "10px" }}><button type="button" className="secondary-btn" onClick={() => { setIsEditingPassword(false); setPasswordForm({ currentPassword: "", password: "", confirmPassword: "" }); }}>Cancel</button><button type="submit" className="primary-btn" disabled={savingPassword}><ShieldCheck size={17} /> {savingPassword ? "Updating..." : "Update password"}</button></div>
          </>
        ) : (
          <label>Password<input type="password" disabled value="••••••••" /></label>
        )}
      </form>
      <section className="form-panel profile-section profile-danger">
        <div><h2>Deactivate account</h2><p>This signs you out and prevents future access until an administrator reactivates the account.</p></div>
        <button type="button" className="secondary-btn danger" onClick={deactivate}><Trash2 size={17} /> Deactivate account</button>
      </section>
    </main>
  );
}

function AddressBook() {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ label: "Home", street: "", city: "", state: "", zip: "", isDefault: false });
  const { notify } = useApp();
  useEffect(() => { api("/addresses").then(setAddresses).catch((err) => notify(err.message || "Failed to load addresses")).finally(() => setLoading(false)); }, []);
  async function save() {
    if (!form.street.trim() || !form.city.trim()) { notify("Street and city are required"); return; }
    try {
      const res = editId ? await api(`/addresses/${editId}`, { method: "PUT", body: form }) : await api("/addresses", { method: "POST", body: form });
      setAddresses(res);
      setShowForm(false);
      setEditId(null);
      setForm({ label: "Home", street: "", city: "", state: "", zip: "", isDefault: false });
      notify("Address saved");
    } catch (err) { notify(err.message || "Failed to save address"); }
  }
  async function remove(id) {
    if (!window.confirm("Are you sure you want to remove this address?")) return;
    try {
      const res = await api(`/addresses/${id}`, { method: "DELETE" });
      setAddresses(res);
      notify("Address removed");
    } catch (err) { notify(err.message || "Failed to remove address"); }
  }
  async function setDefault(id) {
    try {
      const res = await api(`/addresses/${id}/default`, { method: "POST" });
      setAddresses(res);
      notify("Default address updated");
    } catch (err) { notify(err.message || "Failed to update default address"); }
  }
  function edit(addr) {
    setForm({ label: addr.label, street: addr.street, city: addr.city, state: addr.state || "", zip: addr.zip || "", isDefault: addr.isDefault });
    setEditId(addr._id);
    setShowForm(true);
  }
  return (
    <div className="form-panel profile-section">
      <div><h2>Saved Addresses</h2><p>Manage your delivery addresses for faster checkout.</p></div>
      {loading ? <SkeletonGrid /> : (
        <div className="address-list">
          {addresses.map((addr) => (
            <div key={addr._id} className="address-card">
              <div><b>{addr.label}</b>{addr.isDefault && <span className="pill" style={{marginLeft:8}}>Default</span>}</div>
              <p>{addr.street}, {addr.city}{addr.state ? `, ${addr.state}` : ""} {addr.zip || ""}</p>
              <div className="address-actions">
                <button onClick={() => edit(addr)}>Edit</button>
                {!addr.isDefault && <button onClick={() => setDefault(addr._id)}>Set Default</button>}
                <button className="danger" onClick={() => remove(addr._id)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {showForm ? (
        <div className="address-form">
          <label>Label<input value={form.label} onChange={(e) => setForm({...form, label: e.target.value})} placeholder="Home, Work, etc." /></label>
          <label>Street<input value={form.street} onChange={(e) => setForm({...form, street: e.target.value})} /></label>
          <label>City<input value={form.city} onChange={(e) => setForm({...form, city: e.target.value})} /></label>
          <label>State/Province<input value={form.state} onChange={(e) => setForm({...form, state: e.target.value})} /></label>
          <label>Zip/Postal Code<input value={form.zip} onChange={(e) => setForm({...form, zip: e.target.value})} /></label>
          <label className="check-field"><input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({...form, isDefault: e.target.checked})} /> Set as default</label>
          <div className="address-form-actions">
            <button className="primary-btn" onClick={save}>Save</button>
            <button className="secondary-btn" onClick={() => { setShowForm(false); setEditId(null); }}>Cancel</button>
          </div>
        </div>
      ) : <button className="secondary-btn" onClick={() => setShowForm(true)}><Plus size={16} /> Add Address</button>}
    </div>
  );
}

function SavedCards() {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const { notify } = useApp();
  useEffect(() => { api("/cards").then(setCards).catch((err) => notify(err.message || "Failed to load cards")).finally(() => setLoading(false)); }, []);
  async function remove(id) {
    if (!window.confirm("Are you sure you want to remove this card?")) return;
    try { const res = await api(`/cards/${id}`, { method: "DELETE" }); setCards(res); notify("Card removed"); }
    catch (err) { notify(err.message || "Failed to remove card"); }
  }
  async function setDefault(id) {
    try { const res = await api(`/cards/${id}/default`, { method: "POST" }); setCards(res); notify("Default card updated"); }
    catch (err) { notify(err.message || "Failed to update default card"); }
  }
  return (
    <div className="form-panel profile-section">
      <div><h2>Saved Cards</h2><p>Your saved payment cards for faster checkout.</p></div>
      {loading ? <SkeletonGrid /> : !cards.length ? <p className="empty-copy">No saved cards yet.</p> : (
        <div className="address-list">
          {cards.map((card) => (
            <div key={card._id} className="address-card">
              <div><b><CreditCard size={16} /> {card.brand} **** {card.lastFour}</b>{card.isDefault && <span className="pill" style={{marginLeft:8}}>Default</span>}</div>
              <p>Expires: {card.expiryMonth}/{card.expiryYear}</p>
              <div className="address-actions">
                {!card.isDefault && <button onClick={() => setDefault(card._id)}>Set Default</button>}
                <button className="danger" onClick={() => remove(card._id)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationPreferences() {
  const { user, notify } = useApp();
  const [prefs, setPrefs] = useState(user?.notificationPreferences || { emailOrders: true, emailPromotions: true, emailReservations: true });
  async function toggle(key) {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    try { await api("/profile/notifications", { method: "PUT", body: updated }); notify("Preference updated"); }
    catch (err) { setPrefs(prefs); notify(err.message || "Failed to update"); }
  }
  const items = [
    ["emailOrders", "Order updates", "Receive emails when order status changes"],
    ["emailPromotions", "Promotions & offers", "Get notified about special deals and discounts"],
    ["emailReservations", "Reservation reminders", "Email reminders for upcoming reservations"]
  ];
  return (
    <div className="form-panel profile-section">
      <div><h2>Notification Preferences</h2><p>Choose which emails you receive from PaSSSna.</p></div>
      {items.map(([key, label, desc]) => (
        <label key={key} className="check-field" style={{marginBottom:8}}>
          <input type="checkbox" checked={!!prefs[key]} onChange={() => toggle(key)} />
          <span><b>{label}</b><br /><small style={{color:"#666",fontSize:12}}>{desc}</small></span>
        </label>
      ))}
    </div>
  );
}

export { ProfilePage, AddressBook, SavedCards, NotificationPreferences };
