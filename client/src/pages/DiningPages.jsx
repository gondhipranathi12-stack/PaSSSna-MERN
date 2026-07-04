import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, Route, Routes } from "react-router-dom";
import { ArrowLeft, QrCode, Trash2 } from "lucide-react";
import { useApp } from "../utils/appContext.jsx";
import { Seo, SmartImage, money, categoryLabel, normalizeMenuCategory, menuCategoryHref, findMenuItemById, selectedMenuItems } from "../utils/helpers.jsx";
import { api, useAsync } from "../utils/api.js";
import { ErrorNotice, SkeletonGrid } from "../utils/components.jsx";
import { Section, CardGrid } from "./HomePage.jsx";

function DiningRoutes() {
  const [session, setSession] = useState(() => JSON.parse(localStorage.getItem("dining_session") || "null"));
  const [diningToken, setDiningToken] = useState(() => localStorage.getItem("dining_token") || "");
  const [checkingSession, setCheckingSession] = useState(Boolean(session));
  useEffect(() => {
    localStorage.setItem("dining_session", JSON.stringify(session));
    if (!session) localStorage.removeItem("dining_token");
  }, [session]);
  useEffect(() => localStorage.setItem("dining_token", diningToken), [diningToken]);
  useEffect(() => {
    let active = true;
    if (!session?.sessionCode) {
      setCheckingSession(false);
      return () => { active = false; };
    }
    setCheckingSession(true);
    api(`/dining/session/${session.sessionCode}`)
      .then((fresh) => {
        if (!active) return;
        setSession(fresh || null);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => { active = false; };
  }, [session?.sessionCode]);
  if (checkingSession) return <main className="kiosk"><div className="auth-card"><h1>Checking table access</h1><p>Confirming your dining session...</p></div></main>;
  if (!session) return <DiningLogin setSession={setSession} setDiningToken={setDiningToken} />;
  return (
    <Routes>
      <Route index element={<DiningMenu session={session} setSession={setSession} diningToken={diningToken} setDiningToken={setDiningToken} />} />
      <Route path="menu" element={<DiningMenu session={session} setSession={setSession} diningToken={diningToken} setDiningToken={setDiningToken} />} />
      <Route path="custom" element={<CustomMealPage session={session} diningToken={diningToken} setDiningToken={setDiningToken} />} />
    </Routes>
  );
}

function DiningLogin({ setSession, setDiningToken }) {
  const location = useLocation();
  const { notify } = useApp();
  const params = new URLSearchParams(location.search);
  const [tableNumber, setTableNumber] = useState(params.get("table") || 1);
  const [accessToken, setAccessToken] = useState(params.get("token") || "");
  const [entering, setEntering] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setEntering(true);
    try {
      const result = await api("/dining/login", { method: "POST", body: { tableNumber, accessToken } });
      setDiningToken(result.diningToken || accessToken);
      setSession(result);
    } catch (err) {
      notify(err.message || "Access denied");
    } finally { setEntering(false); }
  }
  return <main className="kiosk"><form className="auth-card dining-login-card" onSubmit={submit}><QrCode size={38} /><h1>Dining Table Access</h1><p>Scan the table QR link or enter the staff-provided access code.</p><label>Table number<input required min="1" type="number" value={tableNumber} onChange={(e) => setTableNumber(e.target.value)} /></label><label>Dining access code<input required type="password" value={accessToken} onChange={(e) => setAccessToken(e.target.value)} /></label><button className="primary-btn full" disabled={entering}>{entering ? "Entering..." : "Enter Dining"}</button><a href="#" onClick={(e) => { e.preventDefault(); if (window.history.length > 1) { window.history.back(); } else if (window.location.hostname.includes("admin")) { window.location.href = "/admin/dining"; } else { window.location.href = "/"; } }} style={{ display: "block", textAlign: "center", marginTop: "1rem", color: "var(--text-muted)", textDecoration: "underline", cursor: "pointer", fontSize: "0.9rem" }}>Back to Previous Page</a></form></main>;
}

function DiningMenu({ session, setSession, diningToken, setDiningToken }) {
  const { notify } = useApp();
  const { data } = useAsync(() => api("/dining/menu"), []);
  const [cart, setCart] = useState(session.cart || []);
  const [adminPassword, setAdminPassword] = useState("");
  const [placing, setPlacing] = useState(false);
  const cartTotal = cart.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);
  function handleResult(result) {
    if (result?.diningToken) setDiningToken(result.diningToken);
    return result;
  }
  function syncSession(next) {
    setCart(next.cart || []);
    setSession(next);
  }
  function diningHeaders() {
    return {
      "x-dining-token": diningToken,
      "x-dining-session": session.sessionCode
    };
  }
  function diningBody(extra = {}) {
    return { ...extra, sessionCode: session.sessionCode, accessToken: diningToken };
  }
  async function add(item) {
    try {
      const result = await api("/dining/cart/add", { method: "POST", headers: diningHeaders(), body: diningBody({ item: { ...item, price: item.currentPrice || item.basePrice, quantity: 1 } }) });
      syncSession(handleResult(result));
    } catch (err) {
      notify(err.message || "Could not add item");
    }
  }
  async function updateLine(line, quantity) {
    try {
      const lineId = line._id || cart.indexOf(line);
      const result = await api(`/dining/cart/${lineId}`, { method: "PATCH", headers: diningHeaders(), body: diningBody({ quantity }) });
      syncSession(handleResult(result));
    } catch (err) {
      notify(err.message || "Could not update quantity");
    }
  }
  async function removeLine(line) {
    try {
      const lineId = line._id || cart.indexOf(line);
      const result = await api(`/dining/cart/${lineId}`, { method: "DELETE", headers: diningHeaders(), body: diningBody() });
      syncSession(handleResult(result));
    } catch (err) {
      notify(err.message || "Could not remove item");
    }
  }
  async function clearDiningCart() {
    try {
      const result = await api("/dining/cart/clear", { method: "POST", headers: diningHeaders(), body: diningBody() });
      syncSession(handleResult(result));
    } catch (err) {
      notify(err.message || "Could not clear cart");
    }
  }
  async function place() {
    setPlacing(true);
    try {
      const result = await api("/dining/place-order", { method: "POST", headers: diningHeaders(), body: diningBody() });
      if (result?.diningToken) setDiningToken(result.diningToken);
      setCart([]);
      notify("Order placed");
    } catch (err) {
      notify(err.message || "Could not place order");
    } finally { setPlacing(false); }
  }
  async function close() {
    try {
      await api("/dining/close", { method: "POST", body: { sessionCode: session.sessionCode, adminPassword } });
      setSession(null);
    } catch (err) {
      notify(err.message || "Could not close table");
    }
  }
  return (
    <main className="kiosk-page">
      <header className="kiosk-head"><h1>Table #{session.tableNumber}</h1><Link to="/dining/custom">Build Custom Meal</Link></header>
      <div className="dining-grid">
        <CardGrid items={data || []} onAdd={add} />
        <aside className="summary dining-summary">
          <div className="section-row">
            <h2>Table Order</h2>
            {cart.length > 0 && <button type="button" className="ghost-link danger" onClick={clearDiningCart}>Clear</button>}
          </div>
          {cart.length ? cart.map((i) => (
            <article className="dining-cart-line" key={i._id || `${i.name}-${cart.indexOf(i)}`}>
              <div>
                <b>{i.name}</b>
                <small>{[i.flavor, i.size].filter(Boolean).join(" / ") || "Table item"}</small>
              </div>
              <div className="dining-cart-actions">
                <button type="button" onClick={() => updateLine(i, Number(i.quantity || 1) - 1)} disabled={Number(i.quantity || 1) <= 1}>-</button>
                <span>{i.quantity}</span>
                <button type="button" onClick={() => updateLine(i, Number(i.quantity || 1) + 1)}>+</button>
              </div>
              <strong>{money(i.subtotal)}</strong>
              <button type="button" className="icon-btn compact danger-soft" onClick={() => removeLine(i)} aria-label={`Remove ${i.name}`}><Trash2 size={16} /></button>
            </article>
          )) : <p className="dining-cart-empty">No table items yet.</p>}
          <div className="dining-total"><span>Total</span><strong>{money(cartTotal)}</strong></div>
          <button className="primary-btn full" disabled={!cart.length || placing} onClick={place}>{placing ? "Placing..." : "Place Order"}</button>
          <input placeholder="Admin password" aria-label="Admin password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} />
          <button className="secondary-btn full" onClick={close}>Close Table</button>
        </aside>
      </div>
    </main>
  );
}

function CustomMealPage({ session, diningToken, setDiningToken }) {
  const navigate = useNavigate();
  const { notify } = useApp();
  const { data: ingredients } = useAsync(() => api("/custom-ingredients"), []);
  const [selected, setSelected] = useState([]);
  const [refImage, setRefImage] = useState(null);
  const [addingMeal, setAddingMeal] = useState(false);
  async function addCustomMeal() {
    setAddingMeal(true);
    try {
      const body = { ingredientIds: selected };
      if (refImage) body.referenceImage = refImage;
      const custom = await api("/dining/custom-meal", { method: "POST", body });
      const cartBody = { sessionCode: session.sessionCode, item: custom, accessToken: diningToken };
      const result = await api("/dining/cart/add", { method: "POST", headers: { "x-dining-token": diningToken, "x-dining-session": session.sessionCode }, body: cartBody });
      if (result?.diningToken) setDiningToken(result.diningToken);
      navigate("/dining/menu");
    } catch (err) {
      notify(err.message || "Could not add custom meal");
    } finally { setAddingMeal(false); }
  }
  function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setRefImage(reader.result);
    reader.readAsDataURL(file);
  }
  return (
    <main className="kiosk-page">
      <header className="kiosk-head"><h1>Custom Meal</h1><Link to="/dining/menu"><ArrowLeft /> Menu</Link></header>
      <div className="builder-grid">
        {(ingredients || []).map((item) => (
          <label className="mini-card selectable" key={item._id}>
            <input type="checkbox" checked={selected.includes(item._id)} onChange={(e) => setSelected(e.target.checked ? [...selected, item._id] : selected.filter((id) => id !== item._id))} />
            {item.image?.url && <img src={item.image.url} alt={item.name} className="mini-thumb" />}
            <h3>{item.name}</h3>
            <p>{item.type}</p>
            <strong>{money(item.price)}</strong>
          </label>
        ))}
      </div>
      <div className="ref-image-upload">
        <label htmlFor="custom-meal-ref-image">Reference image (optional):</label>
        <input id="custom-meal-ref-image" type="file" accept="image/*" onChange={handleImageUpload} />
        {refImage && <img src={refImage} alt="Preview" className="ref-preview" />}
      </div>
      <button className="primary-btn full" disabled={!selected.length || addingMeal} onClick={addCustomMeal}>{addingMeal ? "Adding..." : "Add Custom Meal"}</button>
    </main>
  );
}

export default DiningRoutes;
export { DiningRoutes, DiningLogin, DiningMenu, CustomMealPage };
