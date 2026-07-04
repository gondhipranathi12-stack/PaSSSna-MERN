import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowLeft, ChevronRight, Cookie, Info, ShieldCheck, Settings, Trash2, X, Mail, Bell, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { APP_TARGET } from "./constants.js";
import { api } from "./api.js";
import { useApp } from "./appContext.jsx";

export function Stats({ items }) {
  return <div className="stats-grid">{items.map(([label, value, icon, href]) => {
    const details = {
      "Active Orders": ["Orders being prepared or delivered", "View Details", "red"],
      "Upcoming Reservations": ["Your booked tables", "View Details", "gold"],
      "Loyalty Points": ["Earn rewards on every order", "Redeem", "blue"],
      "Total Spent": ["All-time spending", "View History", "green"]
    }[label] || ["Track your account activity", "Open", "red"];
    const content = <><span className={`stat-icon ${details[2]}`}>{icon}</span><span className={`stat-chip ${details[2]}`}>{value}</span><h3>{label}</h3><p>{details[0]}</p>{href && <small>{details[1]} <ChevronRight size={15} /></small>}</>;
    return href ? <Link className="stat stat-link" to={href} key={label}>{content}</Link> : <div className="stat" key={label}>{content}</div>;
  })}</div>;
}

export function QuickLinks({ links }) {
  return <div className="quick-links">{links.map(([label, href]) => <Link key={label} to={APP_TARGET === "admin" ? href.replace(/^\/admin/, "") || "/" : href}>{label}</Link>)}</div>;
}

export function StatusPanel({ item, icon }) {
  return <article className="status-panel">{icon || <ShieldCheck />}<div><h3>{item.orderNumber || item.reservationNumber || item.name || item.promoCode || "Record"}</h3><p>Status: {item.status || item.paymentStatus || "active"}</p><small>{item.createdAt && new Date(item.createdAt).toLocaleString()}</small></div></article>;
}

export function PageTitle({ title, text, style }) {
  return (
    <div className="page-header-title menu-hero-title" style={style}>
      <button className="back-link" onClick={() => window.history.length > 1 && window.history.back()} aria-label="Go back">
        <ArrowLeft size={14} /> Back
      </button>
      <h1>{title}</h1>
      {text && <p className="page-title-desc">{text}</p>}
    </div>
  );
}

export function EmptyState({ icon, title, message, action }) {
  return <div className="empty-state">{icon}<h2>{title}</h2>{message && <p className="empty-message">{message}</p>}{action}</div>;
}

export function ErrorNotice({ title = "Could not load", message = "Please try again." }) {
  return <div className="error-notice"><Info size={22} /><h2>{title}</h2><p>{message}</p></div>;
}

export function SkeletonGrid() {
  return (
    <div style={{ minHeight: "45vh", display: "flex", justifyContent: "center", alignItems: "center", width: "100%" }}>
      <div className="spinner-balls">
        <div></div>
        <div></div>
      </div>
    </div>
  );
}

export function formatCell(value) {
  if (value == null) return "-";
  if (typeof value === "object") return value.name || value.email || value.url || JSON.stringify(value).slice(0, 40);
  return String(value).slice(0, 80);
}

export function CancelDialog({ label, onConfirm, onClose }) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  async function handleConfirm() {
    setSubmitting(true);
    await onConfirm(reason || "Cancelled by customer");
    setSubmitting(false);
    onClose();
  }
  return createPortal(
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', display: 'grid', placeItems: 'center', padding: '20px' }}>
      <div className="admin-modal" style={{ maxWidth: 420, width: '100%', background: '#fff', borderRadius: '16px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden', border: '1px solid #e2e8f0' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ background: '#ef4444', padding: '16px 20px', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'white' }}>Cancel {label}</h2>
          <button onClick={onClose} aria-label="Close dialog" style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', cursor: 'pointer' }}><X size={18} /></button>
        </div>
        <div style={{ padding: '20px' }}>
          <p style={{ margin: "0 0 12px", color: "#64748b", fontSize: '0.9rem' }}>Please provide a reason for cancellation (optional).</p>
          <textarea className="cancel-reason-input" placeholder="Reason for cancellation..." rows={3} value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", resize: "vertical", fontSize: '0.9rem' }} />
          <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
            <button className="secondary-btn" onClick={onClose} style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: 'white', cursor: 'pointer' }}>Keep</button>
            <button className="primary-btn danger" onClick={handleConfirm} disabled={submitting} style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#ef4444', color: 'white', fontWeight: 600, cursor: 'pointer' }}>{submitting ? "Cancelling..." : `Cancel ${label}`}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function EmailVerifyWarning({ action }) {
  const { notify } = useApp();
  const [sending, setSending] = useState(false);
  async function resend() {
    if (sending) return;
    setSending(true);
    try {
      await api("/auth/resend-verification", { method: "POST" });
      notify("Verification email sent — check your inbox");
    } catch (error) {
      notify(error.message || "Could not resend verification");
    } finally {
      setSending(false);
    }
  }
  return (
    <div className="verify-warning">
      <Mail size={20} />
      <span><b>Email not verified.</b> Please verify your email to {action}. <button className="link-btn" onClick={resend} disabled={sending}>{sending ? "Sending..." : "Resend verification"}</button></span>
    </div>
  );
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!localStorage.getItem("cookieConsent")) setVisible(true);
  }, []);
  function accept() {
    localStorage.setItem("cookieConsent", "all");
    setVisible(false);
  }
  function reject() {
    localStorage.setItem("cookieConsent", "essential");
    setVisible(false);
  }
  if (!visible) return null;
  return (
    <div className="cookie-consent">
      <div className="cookie-consent-content">
        <Cookie size={22} />
        <p>We use cookies to enhance your experience. By continuing, you agree to our use of cookies.</p>
      </div>
      <div className="cookie-consent-actions">
        <button className="pill-btn" onClick={accept}>Accept all</button>
        <button className="pill-btn outline" onClick={reject}>Reject non-essential</button>
        <button className="icon-btn" onClick={reject} aria-label="Dismiss"><X size={18} /></button>
      </div>
    </div>
  );
}

export function ResponsiveTable({ rows, onEdit, onDelete }) {
  const keys = Object.keys(rows[0] || {}).filter((k) => !["_id", "__v"].includes(k)).slice(0, 6);
  if (!rows.length) return <EmptyState icon={<Settings />} title="No records yet" />;
  return <div className="table-wrap"><table><thead><tr>{keys.map((k) => <th key={k}>{k}</th>)}{(onEdit || onDelete) && <th>Actions</th>}</tr></thead><tbody>{rows.map((row) => <tr key={row._id}>{keys.map((k) => <td key={k}>{formatCell(row[k])}</td>)}{(onEdit || onDelete) && <td>{onEdit && <button className="icon-btn" onClick={() => onEdit(row)} aria-label="Edit row"><Settings size={16} /></button>}{onDelete && <button className="icon-btn danger" onClick={() => onDelete(row)} aria-label="Delete row"><Trash2 size={16} /></button>}</td>}</tr>)}</tbody></table></div>;
}


export function NotificationBell({ role = "customer" }) {
  const { user, live, notify } = useApp();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);

  const fetchNotifs = async () => {
    if (!user) return;
    try {
      const res = await api("/notifications");
      setNotifications(res || []);
      setUnreadCount(res.filter(n => !n.readAt).length);
    } catch (e) {}
  };

  useEffect(() => {
    fetchNotifs();
  }, [user]);

  useEffect(() => {
    if (live.length > 0) {
      const latest = live[0];
      if (latest && latest.event === "notification:new") {
        fetchNotifs();
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(latest.payload?.title || "New Notification", {
            body: latest.payload?.message || "You have a new update from PaSSSna.",
            icon: "/passsna-logo.png"
          });
        }
      }
    }
  }, [live]);

  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    function handleClickOutside(e) {
      if (open && dropdownRef.current && !dropdownRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const markRead = async (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await api("/notifications/read", { method: "POST", body: { ids: [id] } });
      fetchNotifs();
    } catch (err) {}
  };

  const markAll = async (e) => {
    e.preventDefault();
    try {
      await api("/notifications/read-all", { method: "POST", body: {} });
      fetchNotifs();
    } catch (err) {}
  };

  if (!user) return null;

  return (
    <div className="notification-bell-container" ref={dropdownRef} style={{ position: "relative" }}>
      <button className={role === "admin" ? "admin-bell" : "icon-btn"} aria-label="Notifications" onClick={() => setOpen(!open)}>
        <Bell size={19} />
        {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div 
            className="notification-popup black-theme"
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: "spring", damping: 28, stiffness: 380, mass: 0.6 }}
          >
            <div className="popup-header">
              <h4>Recent Notifications</h4>
              {unreadCount > 0 && <button onClick={markAll}><Check size={14}/> Mark all read</button>}
            </div>
            <div className="popup-list">
              {notifications.length === 0 ? (
                <p className="empty-notifs">No notifications yet.</p>
              ) : (
                notifications.slice(0, 5).map(n => (
                  <div key={n._id} className={`popup-item ${n.readAt ? "read" : "unread"}`}>
                    <Link to={role === "admin" ? `/admin/notifications` : `/customer/notifications`} onClick={() => setOpen(false)}>
                      <b>{n.title || "Update"}</b>
                      <p>{n.message}</p>
                      <small>{new Date(n.createdAt).toLocaleTimeString()}</small>
                    </Link>
                    {!n.readAt && <button className="mark-read-btn" onClick={(e) => markRead(n._id, e)}>•</button>}
                  </div>
                ))
              )}
            </div>
            <Link className="popup-footer" to={role === "admin" ? `/admin/notifications` : `/customer/notifications`} onClick={() => setOpen(false)}>
              View all notifications
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
