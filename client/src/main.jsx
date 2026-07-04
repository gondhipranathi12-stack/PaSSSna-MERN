import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import { Link, NavLink, Outlet, Route, BrowserRouter as Router, Routes, useLocation, useNavigate, useParams, useOutlet } from "react-router-dom";
import { io } from "socket.io-client";
import { AnimatePresence, motion } from "framer-motion";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  ChefHat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Crown,
  DollarSign,
  Download,
  Eye,
  Flame,
  Gift,
  Home,
  Image,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Menu as MenuIcon,
  MessageSquare,
  Minus,
  Package,
  Phone,
  Plus,
  Receipt,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Star,
  Table,
  Tags,
  Trash2,
  Truck,
  Upload,
  User,
  Users,
  Utensils,
  X,
  CheckCircle,
  XCircle,
  AlertCircle,
  Filter,
  ThumbsUp,
  TrendingUp
} from "lucide-react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import "./styles.css";
import "./admin.css";
import { AppContext, useApp } from "./utils/appContext.jsx";
import { CustomerRoutes } from "./pages/CustomerPages.jsx";
import HomePage, { MenuCard } from "./pages/HomePage.jsx";
import { MenuPage, MenuDetailPage, MenuFilterDrawer } from "./pages/MenuPages.jsx";
import ReservationPage from "./pages/ReservationPage.jsx";
import { api, useAsync } from "./utils/api.js";
import { API_URL, SOCKET_URL, APP_TARGET, ADMIN_SITE_URL, CUSTOMER_SITE_URL, DEFAULT_RESTAURANT_SETTINGS, GOOGLE_CLIENT_ID, GOOGLE_AUTH_ENABLED } from "./utils/constants.js";
import { CartPage, CheckoutPage, OrderConfirmationPage, ReservationSuccessPage } from "./pages/CheckoutPages.jsx";
import ContactPage from "./pages/Contact.jsx";
import FaqPage from "./pages/Faq.jsx";
import StaticPage from "./pages/Static.jsx";
import AuthPage from "./pages/Auth.jsx";
import AdminLoginPage from "./pages/AdminLogin.jsx";
import DiningRoutes from "./pages/DiningPages.jsx";
import NotFoundPage from "./pages/NotFound.jsx";

import { NotificationBell } from "./utils/components.jsx";
const PUBLIC_SITE_URL = (import.meta.env.VITE_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, "");
const DEFAULT_DESCRIPTION = "PaSSSna Restaurant serves Sri Lankan-inspired food with online ordering, table reservations, offers, and customer-friendly service.";
const DEFAULT_OG_IMAGE = `${PUBLIC_SITE_URL}/hero-restaurant.jpg`;

function absoluteUrl(path = "/") {
  if (/^https?:\/\//i.test(path)) return path;
  return `${PUBLIC_SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

function setMeta(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    document.head.appendChild(element);
  }
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
}

function Seo({ title = "PaSSSna Restaurant", description = DEFAULT_DESCRIPTION, image = DEFAULT_OG_IMAGE, noIndex = false }) {
  const location = useLocation();
  useEffect(() => {
    const pageTitle = title.includes("PaSSSna") ? title : `${title} | PaSSSna Restaurant`;
    const canonicalUrl = absoluteUrl(location.pathname);
    document.title = pageTitle;
    setMeta('meta[name="description"]', { name: "description", content: description });
    setMeta('meta[name="robots"]', { name: "robots", content: noIndex ? "noindex,nofollow" : "index,follow" });
    setMeta('meta[property="og:title"]', { property: "og:title", content: pageTitle });
    setMeta('meta[property="og:description"]', { property: "og:description", content: description });
    setMeta('meta[property="og:type"]', { property: "og:type", content: "website" });
    setMeta('meta[property="og:url"]', { property: "og:url", content: canonicalUrl });
    setMeta('meta[property="og:image"]', { property: "og:image", content: absoluteUrl(image) });
    setMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary_large_image" });
    setMeta('meta[name="twitter:title"]', { name: "twitter:title", content: pageTitle });
    setMeta('meta[name="twitter:description"]', { name: "twitter:description", content: description });
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [description, image, location.pathname, noIndex, title]);
  return null;
}

function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

function responsiveSrcSet(url) {
  if (!url) return undefined;
  if (url.includes("res.cloudinary.com") && url.includes("/upload/")) {
    return [480, 768, 1080, 1440].map((width) => `${url.replace("/upload/", `/upload/f_auto,q_auto,w_${width}/`)} ${width}w`).join(", ");
  }
  const picsum = url.match(/^(https:\/\/picsum\.photos\/seed\/[^/]+)\/\d+\/\d+$/);
  if (picsum) {
    return [360, 640, 900, 1200].map((width) => `${picsum[1]}/${width}/${Math.round(width * 0.78)} ${width}w`).join(", ");
  }
  return undefined;
}

function SmartImage({ image, src, alt, loading = "lazy", sizes = "100vw", ...props }) {
  const source = src || image?.url;
  if (!source) return null;
  return (
    <img
      {...props}
      src={source}
      srcSet={responsiveSrcSet(source)}
      sizes={sizes}
      alt={alt || image?.alt || ""}
      loading={loading}
      decoding={loading === "eager" ? "sync" : "async"}
      fetchPriority={props.fetchPriority || (loading === "eager" ? "high" : "auto")}
    />
  );
}
const money = (value = 0) => `LKR ${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

const defaultSiteContent = {
  hero: {
    titleTop: "Sri Lankan Soul.",
    titleAccent: "International Finish.",
    subtitle: "Crafted with island spice, plated with modern elegance. Discover dishes that feel like home and taste like a celebration.",
    leftImage: { url: "/home-special-platter.jpg", alt: "PaSSSna chef special platter" },
    rightImage: { url: "/home-beef-burger.jpg", alt: "PaSSSna burger special" },
    topLeftImage: { url: "/home-grilled-salmon.jpg", alt: "PaSSSna plated special" },
    topRightImage: { url: "/home-orange-juice.jpg", alt: "PaSSSna fresh drink" }
  },
  promiseCards: [
    { icon: "truck", title: "Fast Delivery", text: "Hot and fresh meals delivered to your doorstep within 45 minutes." },
    { icon: "shield", title: "Premium Quality", text: "Fresh ingredients and authentic recipes prepared by expert chefs." },
    { icon: "user", title: "Customer First", text: "Your satisfaction is our priority with exceptional service." }
  ],
  homeOffer: {
    label: "Offer",
    title: "PaSSSna Feast Deal",
    text: "Build a family meal with burgers, fries, drinks and Lankan bites, then use the offers below at checkout.",
    ctaLabel: "Order the deal",
    ctaHref: "/menu",
    image: { url: "/home-beef-burger.jpg", alt: "PaSSSna offer meal" }
  },
  footer: {
    about: "Experience culinary excellence with authentic flavors and exceptional service.",
    address: "123 Gourmet Street, Food City, FC 12345",
    phone: "+1 (555) 123-4567",
    email: "info@passsna.com",
    reservationPhone: "(555) 123-4567",
    hours: [
      { label: "Monday - Thursday", value: "11 AM - 10 PM" },
      { label: "Friday - Saturday", value: "11 AM - 11 PM" },
      { label: "Sunday", value: "12 PM - 9 PM" }
    ],
    socials: [
      { label: "f", url: "#" },
      { label: "ig", url: "#" },
      { label: "x", url: "#" },
      { label: "yt", url: "#" }
    ]
  }
};



class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <main className="page-shell narrow">
          <ErrorNotice title="Something went wrong" message={this.state.error.message || "Please refresh and try again."} />
        </main>
      );
    }
    return this.props.children;
  }
}



function AppProvider() {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem("passsna_cart") || "[]"));
  const [toast, setToast] = useState("");
  const [live, setLive] = useState([]);
  const [brand, setBrand] = useState({ name: "PaSSSna", logo: { url: "/passsna-logo.png", alt: "PaSSSna Logo" } });
  const [siteContent, setSiteContent] = useState(defaultSiteContent);
  const [restaurantSettings, setRestaurantSettings] = useState(DEFAULT_RESTAURANT_SETTINGS);

  useEffect(() => {
    Promise.allSettled([
      api("/auth/me").then(setUser).catch(() => setUser(null)),
      api("/site/brand").then(setBrand).catch(() => {}),
      api("/site/content").then(setSiteContent).catch(() => {}),
      api("/site/config").then(setRestaurantSettings).catch(() => {})
    ]).finally(() => setLoadingUser(false));
  }, []);
  useEffect(() => localStorage.setItem("passsna_cart", JSON.stringify(cart)), [cart]);
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    const socket = io(SOCKET_URL, { withCredentials: true, transports: ["websocket"] });
    ["order:new", "order:updated", "reservation:new", "reservation:updated", "notification:new", "delivery:location", "inventory:updated", "contact:new"].forEach((event) => {
      socket.on(event, (payload) => {
        setLive((items) => [{ id: `${event}-${Date.now()}-${Math.random().toString(36).slice(2)}`, event, payload, at: new Date().toLocaleTimeString() }, ...items].slice(0, 8));
        if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
          let title = "PaSSSna Update";
          let body = "You have a new update.";
          if (payload?.title) title = payload.title;
          else if (event === "order:new") title = "New Order Received";
          else if (event === "contact:new") title = "New Message";
          
          if (payload?.message) body = payload.message;
          else if (event === "order:new" && payload?.customerName) body = `Order from ${payload.customerName}`;
          
          new Notification(title, { body, icon: "/passsna-logo.png" });
        }
      });
    });
    return () => socket.disconnect();
  }, []);

  const notify = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2600);
  };

  const addCart = (item, options = {}) => {
    const price = Number(options.price || item.currentPrice || item.offerPrice || item.basePrice);
    const line = {
      key: `${item.id || item._id}-${options.size || "regular"}-${options.flavor || "classic"}-${Date.now()}`,
      id: item.id || item._id,
      menuItem: item.id || item._id,
      name: item.name,
      imageUrl: options.imageUrl || item.image?.url,
      price,
      quantity: options.quantity || 1,
      size: options.size,
      flavor: options.flavor,
      extraToppings: options.extraToppings || [],
      specialInstructions: options.specialInstructions,
      subtotal: price * (options.quantity || 1)
    };
    setCart((items) => [...items, line]);
    setToast({ type: "cart", item: line });
    setTimeout(() => setToast(""), 3800);
  };

  const value = useMemo(
    () => ({ user, setUser, loadingUser, cart, setCart, addCart, notify, live, brand, setBrand, siteContent, setSiteContent, restaurantSettings }),
    [user, loadingUser, cart, live, brand, siteContent, restaurantSettings]
  );

  if (loadingUser) {
    return (
      <div className="initial-loader">
        <div className="spinner-balls">
          <div></div>
          <div></div>
        </div>
      </div>
    );
  }

  const app = (
    <AppContext.Provider value={value}>
      <Router>
        {toast && (
          typeof toast === "string" ? (
            <div className={`toast ${toast.toLowerCase().match(/fail|error|unauthorized|invalid|check/) ? "error" : ""}`}>{toast}</div>
          ) : toast?.type === "cart" ? (
            <div className="toast-notification" style={{ zIndex: 999999 }}>
              <div className="toast-cart-body">
                <div className="toast-cart-thumb">
                  <img src={toast.item.imageUrl || "/home-beef-burger.jpg"} alt={toast.item.name} />
                </div>
                <div className="toast-cart-details">
                  <span className="toast-cart-tag">Added to Cart</span>
                  <p className="toast-cart-name">{toast.item.name}</p>
                  <p className="toast-cart-meta">LKR {toast.item.price} × {toast.item.quantity}</p>
                </div>
                <Link to="/cart" className="toast-cart-link" onClick={() => setToast("")}>
                  View Cart
                </Link>
              </div>
            </div>
          ) : null
        )}
        {APP_TARGET === "admin" ? <AdminApp /> : <CustomerApp includeAdmin={APP_TARGET === "all"} />}
      </Router>
    </AppContext.Provider>
  );

  return GOOGLE_AUTH_ENABLED ? <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{app}</GoogleOAuthProvider> : app;
}

function CustomerApp({ includeAdmin = false }) {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<StaticPage type="about" />} />
        <Route path="/privacy-policy" element={<StaticPage type="privacy" />} />
        <Route path="/terms-conditions" element={<StaticPage type="terms" />} />
        <Route path="/menu" element={<MenuPage />} />
        <Route path="/menu/:id" element={<MenuDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/order-confirmation/:id" element={<OrderConfirmationPage />} />
        <Route path="/reservation" element={<ReservationPage />} />
        <Route path="/reservation/success/:id" element={<ReservationSuccessPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
        <Route path="/reset-password/:token" element={<AuthPage mode="reset" />} />
        <Route path="/customer/*" element={<CustomerRoutes />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="/dining/*" element={<DiningRoutes />} />
      {includeAdmin && (
        <>
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/*" element={<AdminRoutes />} />
        </>
      )}
    </Routes>
  );
}

function AdminApp() {
  return (
    <Routes>
      <Route path="/login" element={<AdminLoginPage />} />
      <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
      <Route path="/reset-password/:token" element={<AuthPage mode="reset" />} />
      <Route path="/*" element={<AdminRoutes standalone />} />
      <Route path="/admin/*" element={<AdminRoutes standalone />} />
    </Routes>
  );
}

function SiteLayout() {
  const { user, cart, setUser, brand } = useApp();
  const [open, setOpen] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [navSearchResults, setNavSearchResults] = useState([]);
  const [isNavSearching, setIsNavSearching] = useState(false);
  const [navSearchFocused, setNavSearchFocused] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const outlet = useOutlet();
  const navRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    if (location.pathname.startsWith("/menu")) {
      setNavSearch(new URLSearchParams(location.search).get("search") || "");
    }
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname, location.search]);

  useEffect(() => {
    let active = true;
    if (!navSearch.trim()) {
      setNavSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsNavSearching(true);
      try {
        const res = await api(`/menu?search=${encodeURIComponent(navSearch.trim())}&limit=5`);
        if (active) setNavSearchResults(res?.items || []);
      } catch (err) {
        if (active) setNavSearchResults([]);
      } finally {
        if (active) setIsNavSearching(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [navSearch]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        open &&
        navRef.current &&
        !navRef.current.contains(event.target) &&
        toggleRef.current &&
        !toggleRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
    navigate("/");
  }
  function submitNavSearch(event) {
    event.preventDefault();
    const value = navSearch.trim();
    navigate(value ? `/menu?search=${encodeURIComponent(value)}` : "/menu");
    setOpen(false);
  }
  const nav = [
    ["/", "Home", <Home size={18} />],
    ["/menu", "Menu", <Utensils size={18} />],
    ["/reservation", "Reservation", <CalendarDays size={18} />],
    ["/contact", "Contact", <Phone size={18} />]
  ];
  return (
    <>
      <header className="site-header">
        <Link className="brand" to="/">
          <SmartImage src={brand.logo?.url || "/passsna-logo.png"} alt={brand.logo?.alt || "PaSSSna Logo"} loading="eager" sizes="122px" />
        </Link>
        <nav ref={navRef} className={open ? "nav open" : "nav"}>
          {nav.map(([href, label, icon]) => (
            <NavLink key={href} to={href}>{icon}{label}</NavLink>
          ))}
          {user?.role === "admin" && (
            APP_TARGET === "customer" ? (
              <a href={`${ADMIN_SITE_URL}/admin`}><ShieldCheck size={18} />Admin</a>
            ) : (
              <NavLink to="/admin"><ShieldCheck size={18} />Admin</NavLink>
            )
          )}
        </nav>
        <form className="nav-search" onSubmit={submitNavSearch}>
          <Search size={17} />
          <input
            value={navSearch}
            onChange={(event) => setNavSearch(event.target.value)}
            placeholder="Search menu"
            autoComplete="off"
            onFocus={() => setNavSearchFocused(true)}
            onBlur={() => setTimeout(() => setNavSearchFocused(false), 200)}
          />
          <button aria-label="Search menu"><ChevronRight size={16} /></button>
          <AnimatePresence>
            {navSearchFocused && navSearch.trim() && (
              <motion.div
                className="nav-search-popover"
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ type: "spring", damping: 28, stiffness: 380, mass: 0.6 }}
              >
                {isNavSearching && <div style={{ padding: "12px", color: "var(--muted)", textAlign: "center" }}>Searching...</div>}
                {!isNavSearching && navSearchResults.length === 0 && <div style={{ padding: "12px", color: "var(--muted)", textAlign: "center" }}>No matches found</div>}
                {!isNavSearching && navSearchResults.map(item => (
                  <Link key={item._id} to={`/menu/${item._id}`} onClick={() => setNavSearchFocused(false)}>
                    {item.image?.url ? <img src={item.image.url} alt={item.name} /> : <div style={{ width: "44px", height: "44px", borderRadius: "8px", background: "var(--surface)", display: "grid", placeItems: "center" }}><Utensils size={16} /></div>}
                    <div>
                      <span>{item.name}</span>
                      <small>{String(item.category).replace("-", " ")}</small>
                    </div>
                  </Link>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </form>
        <div className="header-actions">
          {user && <NotificationBell role="customer" />}
          <Link className="icon-btn" to="/cart" aria-label="Cart">
            <ShoppingCart size={19} />
            {cart.length > 0 && <span>{cart.length}</span>}
          </Link>
          {user ? (
            <div className="user-menu">
              <button className="plain-user"><User size={17} />{user.name}<ChevronDown size={15} /></button>
              <div className="user-dropdown">
                <Link to="/customer" className="desktop-only"><LayoutDashboard size={16} />Dashboard</Link>
                <Link to="/customer/orders"><Receipt size={16} />My Orders</Link>
                <Link to="/customer/profile"><User size={16} />Profile</Link>
                <button onClick={logout}><LogOut size={16} />Logout</button>
              </div>
            </div>
          ) : (
            <Link className="pill-btn" to="/login"><User size={16} />Login</Link>
          )}
        </div>
      </header>
      <main key={location.pathname}>
        {outlet}
      </main>
      <Footer />
      <MobileBottomNav user={user} />
    </>
  );
}

function MobileBottomNav({ user }) {
  return (
    <nav className="mobile-bottom-nav">
      <NavLink to="/" end><Home size={22} /><span>Home</span></NavLink>
      <NavLink to="/menu"><Utensils size={22} /><span>Menu</span></NavLink>
      <NavLink to="/reservation"><CalendarDays size={22} /><span>Table</span></NavLink>
      {user ? (
        <NavLink to="/customer"><LayoutDashboard size={22} /><span>Dashboard</span></NavLink>
      ) : (
        <NavLink to="/login"><LogIn size={22} /><span>Login</span></NavLink>
      )}
    </nav>
  );
}

function Footer() {
  const { brand, siteContent } = useApp();
  const footer = siteContent.footer || defaultSiteContent.footer;
  return (
    <footer className="footer">
      <div className="footer-brand">
        <SmartImage src={brand.logo?.url || "/passsna-logo.png"} alt={brand.logo?.alt || "PaSSSna Logo"} loading="lazy" sizes="150px" />
        <p>{footer.about}</p>
        <div className="footer-socials">
          {(footer.socials || []).filter(social => social.url && social.url !== "#" && social.url.trim() !== "").map((social) => <a href={social.url} key={social.label} target="_blank" rel="noopener noreferrer">{social.label}</a>)}
        </div>
      </div>
      <div>
        <h4>Quick Links</h4>
        <Link to="/menu">Menu</Link>
        <Link to="/reservation">Reservation</Link>
        <Link to="/contact">Contact Us</Link>
        <Link to="/privacy-policy">Privacy Policy</Link>
      </div>
      <div>
        <h4>Contact Info</h4>
        <p><MapPin size={17} /> {footer.address}</p>
        <p><Phone size={17} /> {footer.phone}</p>
        <p><Mail size={17} /> {footer.email}</p>
      </div>
      <div>
        <h4>Opening Hours</h4>
        {(footer.hours || []).map((line) => <p className="hours-line" key={line.label}><span>{line.label}</span><b>{line.value}</b></p>)}
        <a className="reservation-call" href={`tel:${footer.phone}`}>Call for reservations: <b>{footer.reservationPhone}</b></a>
      </div>
      <small>&copy; 2026 PaSSSna Restaurant. All rights reserved.<br />Website designed with heart for food lovers</small>
    </footer>
  );
}

function HeroActions() {
  return (
    <div className="hero-actions">
      <Link className="secondary-btn hero-menu-btn" to="/menu"><Utensils size={18} /> View Our Menu</Link>
      <Link className="secondary-btn hero-book-btn" to="/reservation"><CalendarDays size={18} /> Book a Table</Link>
    </div>
  );
}

// HomePage is imported from pages/HomePage.jsx (full version with all sections)

function Section({ title, icon, action, children, className = "" }) {
  return (
    <section className={`section ${className}`}>
      <div className="section-head">
        <h2>{icon}{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function CardGrid({ items = [], onAdd }) {
  const { addCart } = useApp();
  const add = onAdd || addCart;
  return <div className="card-grid">{items.map((item) => <MenuCard item={item} onAdd={add} key={item._id || item.id} />)}</div>;
}


function FastMovingCarousel({ items = [] }) {
  const rail = useRef(null);
  const move = (direction) => rail.current?.scrollBy({ left: direction * Math.min(460, window.innerWidth * 0.82), behavior: "smooth" });
  return (
    <div className="carousel-shell">
      <button className="carousel-btn left" onClick={() => move(-1)} aria-label="Previous fast moving item"><ChevronLeft /></button>
      <div className="fast-carousel" ref={rail}>
        {items.map((item) => <MenuCard item={item} key={item._id || item.id} />)}
      </div>
      <button className="carousel-btn right" onClick={() => move(1)} aria-label="Next fast moving item"><ChevronRight /></button>
    </div>
  );
}


function HomeOfferBanner({ offer }) {
  return (
    <section className="home-offer-banner">
      <div className="offer-image">
        <SmartImage src={offer.image?.url || "/home-beef-burger.jpg"} alt={offer.image?.alt || offer.title} sizes="(max-width: 760px) 100vw, 46vw" />
      </div>
      <div className="offer-copy">
        <p>{offer.label}</p>
        <h2>{offer.title}</h2>
        <span>{offer.text}</span>
        <Link className="secondary-btn" to={offer.ctaHref || "/menu"}>{offer.ctaLabel || "View offer"}</Link>
      </div>
    </section>
  );
}



function categoryLabel(category = "main") {
  const labels = { all: "All Items", appetizer: "Appetizer", main: "Main Course", main_course: "Main Course", dessert: "Dessert", drink: "Drink", beverage: "Drink", special: "Special" };
  return labels[category] || String(category).replaceAll("_", " ");
}



function Offer({ item, addCart }) {
  return (
    <div className="offer">
      <Gift />
      <div><h3>{item.name}</h3><p>{item.description}</p><strong>{money(item.offerPrice || item.basePrice)}</strong></div>
      <button className="primary-btn compact" onClick={() => addCart(item)}>Grab</button>
    </div>
  );
}


function AdminRoutes({ standalone = false }) {
  const { user, setUser, loadingUser, brand } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: shellStats } = useAsync(() => user && (user.role === "admin" || user.role === "staff") ? api("/admin/dashboard/stats") : Promise.resolve(null), [user]);
  const base = standalone ? "" : "/admin";
  const href = (path = "") => `${base}${path}` || "/";

  const getPageName = () => {
    let pathStr = location.pathname;
    if (pathStr.startsWith("/admin")) {
      pathStr = pathStr.replace("/admin", "");
    } else if (base && pathStr.startsWith(base)) {
      pathStr = pathStr.replace(base, "");
    }
    let path = pathStr.split("/").filter(Boolean)[0] || "Dashboard";
    if (path.toLowerCase() === "interface") path = "Interface Edit";
    if (path.toLowerCase() === "settings") path = "System Settings";
    return path.charAt(0).toUpperCase() + path.slice(1);
  };

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
    navigate(standalone ? "/login" : "/");
  }

  if (loadingUser) {
    return (
      <div className="admin-denied-screen" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100vh", gap: "1rem", color: "#6B7280" }}>
        <div className="spinner" style={{ width: "40px", height: "40px", border: "3px solid #E5E7EB", borderTopColor: "#DC2626", borderRadius: "50%", animation: "spin 1s linear infinite" }}></div>
        <p style={{ fontSize: "1.1rem", fontWeight: 500 }}>Verifying credentials...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  useEffect(() => {
    if (!loadingUser && !user) {
      const loginPath = standalone ? "/login" : "/admin/login";
      navigate(`${loginPath}?redirect=${encodeURIComponent(location.pathname + location.search)}`, { replace: true });
    }
  }, [loadingUser, user, navigate, standalone, location]);

  if (!user) return null;

  if (user.role !== "admin" && user.role !== "staff") {
    return (
      <div className="admin-denied-screen" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100vh", gap: "1.5rem", padding: "2rem", textAlign: "center", backgroundColor: "#F9FAFB" }}>
        <div style={{ padding: "1.5rem", borderRadius: "50%", backgroundColor: "#FEE2E2", color: "#EF4444" }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m0-6v2m0-6h.01M12 2a10 10 0 110 20 10 10 0 010-20z" /></svg>
        </div>
        <h2 style={{ fontSize: "2rem", fontWeight: 700, color: "#111827", margin: 0 }}>Access Denied</h2>
        <p style={{ fontSize: "1.1rem", color: "#4B5563", maxWidth: "400px", margin: 0 }}>You do not have the required permissions to view the administration panel.</p>
        <button onClick={() => {
          logout();
          navigate(standalone ? "/login" : "/admin/login");
        }} className="primary-btn" style={{ padding: "0.75rem 2rem", fontSize: "1rem", fontWeight: 600, cursor: "pointer", backgroundColor: "#DC2626", color: "#FFF", border: "none", borderRadius: "8px", boxShadow: "0 4px 6px -1px rgba(220, 38, 38, 0.2)" }}>Sign in as Admin</button>
      </div>
    );
  }

  return (
    <div className={standalone ? "admin-layout admin-layout-standalone" : "admin-layout"}>
      <Seo title="PaSSSna Admin" description="PaSSSna administration dashboard." noIndex />
      <aside className="admin-sidebar">
        <Link className="admin-wordmark" to={href()}>
          <img className="admin-wordmark-logo" src={brand?.logo?.url || "/passsna-logo.png"} alt={brand?.logo?.alt || "PaSSSna Logo"} />
        </Link>
        {[
          [href(), "Dashboard", <Home />],
          [href("/orders"), "Orders", <ShoppingCart />, shellStats?.pendingOrders],
          [href("/reservations"), "Reservations", <CalendarDays />],
          [href("/menu"), "Menu", <Utensils />],
          [href("/inventory"), "Inventory", <Package />],
          [href("/tables"), "Tables", <Table />],
          [href("/dining"), "Dining", <ChefHat />, shellStats?.activeDining],
          [href("/staff"), "Staff", <Users />],
          [href("/promotions"), "Promotions", <Tags />],
          [href("/contact"), "Messages", <Mail />],
          [href("/reports"), "Reports", <BarChart3 />]
        ].map(([to, label, icon, badge]) => (
          <NavLink key={to} to={to} end={to === href()}>{icon}<span>{label}</span>{badge > 0 && <b className="admin-nav-badge">{badge}</b>}</NavLink>
        ))}
        <div className="admin-sidebar-extra">
          <NavLink to={href("/reviews")}><Star /><span>Reviews</span></NavLink>
          <NavLink to={href("/settings")}><Settings /><span>System Settings</span></NavLink>
          <NavLink to={href("/interface")}><Settings /><span>Interface Edit</span></NavLink>
        </div>
        <div className="admin-sidebar-footer">
          <a href={CUSTOMER_SITE_URL} target="_blank" rel="noreferrer"><Eye /> <span>View Site</span></a>
          <button type="button" onClick={logout}><LogOut /> <span>Logout</span></button>
        </div>
      </aside>
      <section className="admin-content">
        <header className="admin-topbar">
          <h2 style={{ fontSize: "1.15rem", fontWeight: 700, color: "var(--ink)", margin: 0, textTransform: "capitalize" }}>
            {getPageName()}
          </h2>
          <div className="admin-topbar-user">
            <NotificationBell role="admin" />
            <div>
              <strong>{user?.name || "PaSSSna Admin"}</strong>
              <small>Administrator</small>
            </div>
            <span className="admin-avatar"><User size={22} /></span>
          </div>
        </header>
        <Routes>
          <Route index element={<AdminDashboard />} />
          <Route path="notifications" element={<AdminNotificationsPage />} />
          <Route path="dining" element={<AdminDiningPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="interface" element={<InterfaceEditor />} />
          {["orders", "reservations", "menu", "inventory", "tables", "staff", "promotions", "reviews", "contact", "reports"].map((r) => <Route key={r} path={`${r}/*`} element={<AdminResource resource={r} title={r} />} />)}
        </Routes>
      </section>
    </div>
  );
}

function AdminDiningPage() {
  const { data, loading } = useAsync(() => api("/admin/tables?limit=100"), []);
  return <main className="admin-main old-admin-page"><AdminDiningResource rows={data?.items || []} loading={loading} /></main>;
}

export function AdminNotificationsPage() {
  const { data, loading, refetch } = useAsync(() => api("/notifications"), []);
  const list = Array.isArray(data) ? data : data?.items || [];
  const unread = list.filter((item) => !item.readAt).length;
  return (
    <main className="admin-main notification-page" style={{ paddingTop: 24 }}>
      <div className="notification-toolbar">
        <span><Bell size={17} /> {unread} unread</span>
        <button className="secondary-btn compact" onClick={async () => { await api("/notifications/read-all", { method: "POST" }); refetch(); }}><Check size={16} /> Mark all read</button>
      </div>
      {loading ? <SkeletonGrid /> : !list.length ? <p className="empty-copy">No notifications yet.</p> : (
        <div className="notification-list">
          {list.map((n) => (
            <article className={n.readAt ? "notification-card read" : "notification-card"} key={n._id}>
              <span><Bell size={18} /></span>
              <div>
                <b>{n.title}</b>
                <p>{n.message}</p>
                <small>{shortDate(n.createdAt)}</small>
              </div>
              {n.actionUrl && <a href={n.actionUrl}>View details</a>}
              {!n.readAt && <button type="button" onClick={async () => { await api("/notifications/read", { method: "POST", body: { ids: [n._id] } }); refetch(); }}>Mark read</button>}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

function AdminSettingsPage() {
  const { notify } = useApp();
  const [activeTab, setActiveTab] = useState("general");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api("/admin/settings").then((res) => setForm(res)).catch(() => {});
  }, []);

  if (!form) return <SkeletonGrid />;

  const handleChange = (path, val) => {
    const next = JSON.parse(JSON.stringify(form));
    const parts = path.split(".");
    let curr = next;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!curr[parts[i]]) curr[parts[i]] = {};
      curr = curr[parts[i]];
    }
    curr[parts[parts.length - 1]] = val;
    setForm(next);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api("/admin/settings", {
        method: "PUT",
        body: form
      });
      setForm(updated);
      notify("System settings saved successfully");
    } catch (err) {
      notify("Error saving settings: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: "general", label: "General Info" },
    { id: "delivery", label: "Delivery & Tax" },
    { id: "bank", label: "Bank Transfer" },
    { id: "reservation", label: "Reservations" }
  ];

  return (
    <main className="admin-main">
      <div className="interface-tabs-container">
        <div className="interface-tabs">
          {tabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`interface-tab-btn ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="interface-tab-content">
        {activeTab === "general" && (
          <form className="form-panel fade-in" onSubmit={handleSave}>
            <div className="form-panel-header">
              <h2>General Information</h2>
              <button type="submit" className="primary-btn" disabled={saving}>
                <Settings size={16} /> {saving ? "Saving..." : "Save Section"}
              </button>
            </div>
            
            <div className="admin-form-section">
              <h3>Restaurant Identity</h3>
              <div className="form-row">
                <TextInput label="Restaurant Name" value={form.name} onChange={(v) => handleChange("name", v)} />
                <TextInput label="Currency Symbol" value={form.currencySymbol} onChange={(v) => handleChange("currencySymbol", v)} />
              </div>
              <div className="form-row">
                <TextInput label="Contact Email" value={form.contactEmail} onChange={(v) => handleChange("contactEmail", v)} />
                <TextInput label="Contact Phone" value={form.contactPhone} onChange={(v) => handleChange("contactPhone", v)} />
              </div>
              <TextInput label="Address" value={form.address} onChange={(v) => handleChange("address", v)} />
            </div>
          </form>
        )}

        {activeTab === "delivery" && (
          <div className="form-panel fade-in">
            <form onSubmit={handleSave}>
              <div className="form-panel-header">
                <h2>Delivery & Tax Rules</h2>
                <button type="submit" className="primary-btn" disabled={saving}>
                  <Settings size={16} /> {saving ? "Saving..." : "Save Section"}
                </button>
              </div>

              <div className="admin-form-section">
                <h3>Delivery Fees</h3>
                <div className="form-row">
                  <TextInput label="Delivery Charge (LKR)" value={form.order?.deliveryCharge ?? 300} onChange={(v) => handleChange("order.deliveryCharge", Number(v) || 0)} />
                  <TextInput label="Free Delivery Threshold (LKR)" value={form.order?.freeDeliveryThreshold ?? 5000} onChange={(v) => handleChange("order.freeDeliveryThreshold", Number(v) || 0)} />
                </div>
              </div>

              <div className="admin-form-section">
                <h3>Taxes & Charges</h3>
                <div className="form-row">
                  <TextInput label="Tax Rate (%)" value={form.order?.taxRate ?? 8} onChange={(v) => handleChange("order.taxRate", Number(v) || 0)} />
                  <TextInput label="Service Charge Rate (%)" value={form.order?.serviceChargeRate ?? 10} onChange={(v) => handleChange("order.serviceChargeRate", Number(v) || 0)} />
                </div>
              </div>
            </form>
          </div>
        )}

        {activeTab === "bank" && (
          <form className="form-panel fade-in" onSubmit={handleSave}>
            <div className="form-panel-header">
              <h2>Bank Transfer Details</h2>
              <button type="submit" className="primary-btn" disabled={saving}>
                <Settings size={16} /> {saving ? "Saving..." : "Save Section"}
              </button>
            </div>

            <div className="admin-form-section">
              <h3>Account Info</h3>
              <p style={{ fontSize: "0.9rem", color: "var(--muted)", margin: "0 0 1rem 0" }}>These bank details are displayed to customers at checkout when selecting Bank Transfer.</p>
              <div className="form-row">
                <TextInput label="Bank Name" value={form.bankTransfer?.bankName} onChange={(v) => handleChange("bankTransfer.bankName", v)} />
                <TextInput label="Branch Name" value={form.bankTransfer?.branch} onChange={(v) => handleChange("bankTransfer.branch", v)} />
              </div>
              <div className="form-row">
                <TextInput label="Account Holder Name" value={form.bankTransfer?.accountName} onChange={(v) => handleChange("bankTransfer.accountName", v)} />
                <TextInput label="Account Number" value={form.bankTransfer?.accountNumber} onChange={(v) => handleChange("bankTransfer.accountNumber", v)} />
              </div>
            </div>
          </form>
        )}

        {activeTab === "reservation" && (
          <form className="form-panel fade-in" onSubmit={handleSave}>
            <div className="form-panel-header">
              <h2>Reservation Rules</h2>
              <button type="submit" className="primary-btn" disabled={saving}>
                <Settings size={16} /> {saving ? "Saving..." : "Save Section"}
              </button>
            </div>

            <div className="admin-form-section">
              <h3>Dining Limits</h3>
              <div className="form-row">
                <TextInput label="Standard Dining Duration (Minutes)" value={form.reservation?.durationMinutes ?? 90} onChange={(v) => handleChange("reservation.durationMinutes", Number(v) || 0)} />
                <TextInput label="Max Party Size (Guests)" value={form.reservation?.maxPartySize ?? 10} onChange={(v) => handleChange("reservation.maxPartySize", Number(v) || 0)} />
              </div>
            </div>

            <div className="admin-form-section">
              <h3>Table Deposit Policy</h3>
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0" }}>
                <input type="checkbox" id="depEn" checked={form.reservation?.depositEnabled || false} onChange={(e) => handleChange("reservation.depositEnabled", e.target.checked)} style={{ width: 18, height: 18, accentColor: "var(--accent)" }} />
                <label htmlFor="depEn" style={{ margin: 0, cursor: "pointer", fontWeight: 600, fontSize: "0.95rem" }}>Enable Mandatory Table Deposit</label>
              </div>
              {form.reservation?.depositEnabled && (
                <div style={{ marginTop: 10 }}>
                  <TextInput label="Deposit Amount (LKR)" value={form.reservation?.depositAmount ?? 1000} onChange={(v) => handleChange("reservation.depositAmount", Number(v) || 0)} />
                </div>
              )}
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

function AdminDashboard() {
  const { data } = useAsync(async () => {
    const [stats, orders, reservations, inventory] = await Promise.all([
      api("/admin/dashboard/stats"),
      api("/admin/orders?limit=6"),
      api("/admin/reservations?limit=5"),
      api("/admin/inventory?limit=8")
    ]);
    return { stats, orders: orders.items || [], reservations: reservations.items || [], lowStock: (inventory.items || []).filter((item) => Number(item.currentQuantity) <= Number(item.minimumQuantity)).slice(0, 6) };
  }, []);
  const stats = data?.stats || {};
  const ordersByType = [
    ["Dine In", data?.orders?.filter((order) => order.orderType === "dine_in").length || 0],
    ["Takeaway", data?.orders?.filter((order) => order.orderType === "takeaway").length || 0],
    ["Delivery", data?.orders?.filter((order) => order.orderType === "delivery").length || 0]
  ];
  const recentSales = Object.values((data?.orders || []).reduce((acc, order) => {
    const day = shortDate(order.createdAt);
    acc[day] ||= { day, revenue: 0, orders: 0 };
    acc[day].revenue += Number(order.totals?.total || 0);
    acc[day].orders += 1;
    return acc;
  }, {}));
  const maxRecentRevenue = Math.max(1, ...recentSales.map((entry) => entry.revenue));
  const maxOrdersByType = Math.max(1, ...ordersByType.map(([, count]) => count));
  return (
    <main className="admin-main admin-dashboard-page">
      <h1 className="admin-page-heading">Dashboard</h1>
      <div className="admin-kpi-grid">
        <AdminKpi title="Today's Revenue" value={money(stats.todayRevenue)} icon={<DollarIcon />} tone="green" note="0% vs last week" />
        <AdminKpi title="Today's Orders" value={stats.todayOrders || 0} icon={<ShoppingCart />} tone="blue" note={`${stats.pendingOrders || 0} pending`} />
        <AdminKpi title="Today's Reservations" value={stats.todayReservations || 0} icon={<CalendarDays />} tone="purple" note="upcoming today" />
        <AdminKpi title="Available Tables" value={`${stats.availableTables || 0} / ${stats.totalTables || 0}`} icon={<Table />} tone="orange" note={`${stats.occupiedTables || 0} occupied`} />
      </div>
      <div className="admin-chart-grid">
        <section className="admin-panel" style={{ height: "400px", paddingBottom: "20px" }}>
          <h2 style={{ marginBottom: "20px" }}>Weekly Sales</h2>
          {recentSales.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={recentSales} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: "#64748b" }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: "#64748b" }} width={60} tickFormatter={(val) => `Rs.${val/1000}k`} />
                <Tooltip
                  formatter={(value) => [money(value), "Revenue"]}
                  contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#ea580c" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", color: "#94a3b8" }}>No sales yet</div>
          )}
        </section>

        <section className="admin-panel" style={{ height: "400px", paddingBottom: "20px" }}>
          <h2 style={{ marginBottom: "20px" }}>Orders by Type</h2>
          {ordersByType.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ordersByType.map(([name, value]) => ({ name, value }))}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {ordersByType.map((entry, index) => {
                    const colors = ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b"];
                    return <Cell key={`cell-${index}`} fill={colors[index % colors.length]} stroke="transparent" />;
                  })}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value} orders`, "Count"]}
                  contentStyle={{ borderRadius: "8px", border: "1px solid #e2e8f0", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", color: "#94a3b8" }}>No orders yet</div>
          )}
        </section>
      </div>
      <div className="admin-activity-grid">
        <AdminActivity title="Recent Orders" link="/admin/orders" empty="No recent orders" items={(data?.orders || []).map((order) => ({ title: order.orderNumber || "Order", meta: order.customerName || "Guest", value: money(order.totals?.total), status: order.status }))} />
        <AdminActivity title="Upcoming Reservations" link="/admin/reservations" empty="No upcoming reservations" items={(data?.reservations || []).map((reservation) => ({ title: reservation.customerName || reservation.guestName || "Guest", meta: `${reservation.numberOfPeople || reservation.guests || 0} guests`, value: reservation.reservationDate, status: reservation.status }))} />
        <AdminActivity title="Low Stock Alerts" link="/admin/inventory" empty="All items in stock" danger items={(data?.lowStock || []).map((item) => ({ title: item.name, meta: item.category, value: `${item.currentQuantity} ${item.unit || ""}`, status: `Min: ${item.minimumQuantity}` }))} />
      </div>
      <div className="admin-panel">
        <h2>Quick Actions</h2>
        <QuickLinks links={[["New Order", "/admin/orders"], ["New Reservation", "/admin/reservations"], ["Add Menu Item", "/admin/menu"], ["Create Promotion", "/admin/promotions"], ["Export Report", "/admin/reports"]]} />
      </div>
    </main>
  );
}

function AdminKpi({ title, value, icon, tone, note }) {
  return <article className={`admin-kpi ${tone}`}><div><span>{title}</span><strong>{value}</strong></div><em>{icon}</em><p>{note}</p></article>;
}

function AdminActivity({ title, link, items, empty, danger = false }) {
  return (
    <section className="admin-panel admin-activity">
      <header><h2>{title}</h2><Link to={link}>View All</Link></header>
      {!items.length && <p className="admin-empty-line">{empty}</p>}
      {items.map((item, index) => (
        <article className={danger ? "admin-activity-row danger" : "admin-activity-row"} key={`${item.title}-${index}`}>
          <div><strong>{item.title}</strong><span>{item.meta}</span></div>
          <div><b>{item.value}</b><small>{item.status}</small></div>
        </article>
      ))}
    </section>
  );
}

function DollarIcon() {
  return <span className="dollar-icon">$</span>;
}

function InterfaceEditor() {
  const { notify, setBrand, siteContent, setSiteContent } = useApp();
  const [form, setForm] = useState(siteContent || defaultSiteContent);
  const [activeTab, setActiveTab] = useState("logo-hero");
  const [menuItems, setMenuItems] = useState([]);

  useEffect(() => {
    api("/admin/interface").then(setForm).catch(() => {});
    api("/admin/menu?limit=100").then((res) => setMenuItems(res?.items || [])).catch(() => {});
  }, []);

  function update(path, value) {
    setForm((current) => {
      const next = JSON.parse(JSON.stringify(current || defaultSiteContent));
      const keys = path.split(".");
      let cursor = next;
      keys.slice(0, -1).forEach((key) => {
        cursor[key] ||= {};
        cursor = cursor[key];
      });
      cursor[keys.at(-1)] = value;
      return next;
    });
  }

  async function uploadImage(path, file, title) {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    body.append("kind", path.includes("logo") ? "logo" : "site");
    body.append("folder", "passsna/interface");
    body.append("targetType", "site");
    body.append("saveAsset", "true");
    body.append("title", title || path);
    const uploaded = await api("/upload", { method: "POST", body });
    const image = uploaded.asset?.image || { url: uploaded.url, publicId: uploaded.publicId, alt: file.name };
    update(path, image);
    if (path === "logo") setBrand({ name: "PaSSSna", logo: image });
    notify("Image uploaded");
  }

  async function save(e) {
    e.preventDefault();
    const saved = await api("/admin/interface", { method: "PUT", body: form });
    setSiteContent(saved);
    notify("Interface updated");
  }

  const promiseCards = form.promiseCards || defaultSiteContent.promiseCards;
  const hours = form.footer?.hours || defaultSiteContent.footer.hours;

  const tabs = [
    { id: "logo-hero", label: "Logo & Hero" },
    { id: "home-selections", label: "Chef Signatures" },
    { id: "promise-cards", label: "Promise Cards" },
    { id: "home-offer", label: "Offer Banner" },
    { id: "footer", label: "Footer" }
  ];

  return (
    <main className="admin-main">

      <div className="interface-tabs-container">
        <div className="interface-tabs">
          {tabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`interface-tab-btn ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="interface-tab-content">
        {activeTab === "logo-hero" && (
          <form className="form-panel fade-in" onSubmit={save}>
            <div className="form-panel-header">
              <h2>Logo & Hero</h2>
              <button type="submit" className="primary-btn"><Settings size={16} /> Save Section</button>
            </div>
            
            <div className="admin-form-section">
              <h3>Brand Identity</h3>
              <AdminImageSlot label="Logo" image={form.logo} onUpload={(file) => uploadImage("logo", file, "Site logo")} />
            </div>

            <div className="admin-form-section">
              <h3>Hero Text Content</h3>
              <div className="form-row">
                <TextInput label="Hero Top Line" value={form.hero?.titleTop} onChange={(value) => update("hero.titleTop", value)} />
                <TextInput label="Hero Accent Line" value={form.hero?.titleAccent} onChange={(value) => update("hero.titleAccent", value)} />
              </div>
              <TextArea label="Hero Subtitle" value={form.hero?.subtitle} onChange={(value) => update("hero.subtitle", value)} />
            </div>

            <div className="admin-form-section">
              <h3>Hero Background Images</h3>
              <div className="admin-image-grid">
                <AdminImageSlot label="Hero Top Left Image" image={form.hero?.topLeftImage} onUpload={(file) => uploadImage("hero.topLeftImage", file, "Hero top left image")} />
                <AdminImageSlot label="Hero Top Right Image" image={form.hero?.topRightImage} onUpload={(file) => uploadImage("hero.topRightImage", file, "Hero top right image")} />
                <AdminImageSlot label="Hero Left Image" image={form.hero?.leftImage} onUpload={(file) => uploadImage("hero.leftImage", file, "Hero left image")} />
                <AdminImageSlot label="Hero Right Image" image={form.hero?.rightImage} onUpload={(file) => uploadImage("hero.rightImage", file, "Hero right image")} />
              </div>
            </div>
          </form>
        )}

        {activeTab === "home-selections" && (
          <form className="form-panel fade-in" onSubmit={save}>
            <div className="form-panel-header">
              <h2>Chef's Signatures & Collection</h2>
              <button type="submit" className="primary-btn"><Settings size={16} /> Save Section</button>
            </div>

            <div className="admin-form-section">
              <h3>Chef's Signature Spotlight (Banner Dish)</h3>
              <p style={{ color: "var(--admin-muted, #666)", fontSize: "0.9rem", marginBottom: "12px" }}>Select the single standout masterpiece dish featured in the Spotlight banner section on the home page.</p>
              <div className="form-row">
                <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontWeight: "600", fontSize: "0.85rem" }}>Spotlight Dish Selection</label>
                  <select
                    style={{ padding: "10px", borderRadius: "8px", border: "1px solid var(--admin-border, #ddd)", fontSize: "0.95rem", background: "var(--admin-card-bg, #fff)" }}
                    value={form.homeSelections?.spotlightItemId || ""}
                    onChange={(e) => update("homeSelections.spotlightItemId", e.target.value)}
                  >
                    <option value="">-- Automatic Recommended Item --</option>
                    {menuItems.map((item) => (
                      <option key={item._id || item.id} value={item._id || item.id}>
                        {item.name} ({item.category}) - LKR {item.basePrice || item.currentPrice || 0}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="admin-form-section">
              <h3>Chef's Signature Collection (Showcase Grid)</h3>
              <p style={{ color: "var(--admin-muted, #666)", fontSize: "0.9rem", marginBottom: "12px" }}>Select up to 4 dishes to feature in the Collection grid (1 featured left card + 3 stacked right cards).</p>
              <div className="admin-selection-grid">
                {menuItems.map((item) => {
                  const id = item._id || item.id;
                  const selected = (form.homeSelections?.collectionItemIds || []).includes(id);
                  return (
                    <label key={id} className={`admin-selection-card ${selected ? "selected" : ""}`}>
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={(e) => {
                          const current = form.homeSelections?.collectionItemIds || [];
                          const nextIds = e.target.checked
                            ? [...current, id].slice(0, 4)
                            : current.filter((x) => x !== id);
                          update("homeSelections.collectionItemIds", nextIds);
                        }}
                      />
                      <div className="card-info">
                        <span className="card-title">{item.name}</span>
                        <span className="card-sub">{item.category || "Menu Item"} • LKR {item.basePrice || item.currentPrice || 0}</span>
                      </div>
                    </label>
                  );
                })}
              </div>
              <small style={{ color: "var(--admin-muted, #777)", marginTop: "10px", display: "block", fontWeight: "600" }}>
                Selected Dishes: {(form.homeSelections?.collectionItemIds || []).length} / 4 (Maximum 4 allowed)
              </small>
            </div>
          </form>
        )}

        {activeTab === "promise-cards" && (
          <form className="form-panel fade-in" onSubmit={save}>
            <div className="form-panel-header">
              <h2>Promise Cards</h2>
              <button type="submit" className="primary-btn"><Settings size={16} /> Save Section</button>
            </div>
            <div className="nested-editor-grid">
              {promiseCards.map((card, index) => (
                <div className="nested-editor-card" key={index}>
                  <div className="nested-editor-card-header">
                    <h4>Card {index + 1}</h4>
                  </div>
                  <TextInput label="Icon Name" value={card.icon} onChange={(value) => update(`promiseCards.${index}.icon`, value)} />
                  <TextInput label="Title" value={card.title} onChange={(value) => update(`promiseCards.${index}.title`, value)} />
                  <TextArea label="Description Text" value={card.text} onChange={(value) => update(`promiseCards.${index}.text`, value)} />
                </div>
              ))}
            </div>
          </form>
        )}

        {activeTab === "home-offer" && (
          <form className="form-panel fade-in" onSubmit={save}>
            <div className="form-panel-header">
              <h2>Home Offer Banner</h2>
              <button type="submit" className="primary-btn"><Settings size={16} /> Save Section</button>
            </div>
            
            <div className="admin-form-section">
              <h3>Offer Details</h3>
              <div className="form-row">
                <TextInput label="Label" value={form.homeOffer?.label} onChange={(value) => update("homeOffer.label", value)} />
                <TextInput label="Title" value={form.homeOffer?.title} onChange={(value) => update("homeOffer.title", value)} />
              </div>
              <TextArea label="Details" value={form.homeOffer?.text} onChange={(value) => update("homeOffer.text", value)} />
            </div>

            <div className="admin-form-section">
              <h3>Call to Action</h3>
              <div className="form-row">
                <TextInput label="Button Text" value={form.homeOffer?.ctaLabel} onChange={(value) => update("homeOffer.ctaLabel", value)} />
                <TextInput label="Button Link" value={form.homeOffer?.ctaHref} onChange={(value) => update("homeOffer.ctaHref", value)} />
              </div>
            </div>

            <div className="admin-form-section">
              <h3>Banner Image</h3>
              <AdminImageSlot label="Offer Image" image={form.homeOffer?.image} onUpload={(file) => uploadImage("homeOffer.image", file, "Home offer image")} />
            </div>
          </form>
        )}

        {activeTab === "footer" && (
          <form className="form-panel fade-in" onSubmit={save}>
            <div className="form-panel-header">
              <h2>Footer</h2>
              <button type="submit" className="primary-btn"><Settings size={16} /> Save Section</button>
            </div>
            
            <div className="admin-form-section">
              <h3>Company Information</h3>
              <TextArea label="About Text" value={form.footer?.about} onChange={(value) => update("footer.about", value)} />
            </div>

            <div className="admin-form-section">
              <h3>Contact Details</h3>
              <div className="form-row">
                <TextInput label="Address" value={form.footer?.address} onChange={(value) => update("footer.address", value)} />
                <TextInput label="Phone" value={form.footer?.phone} onChange={(value) => update("footer.phone", value)} />
              </div>
              <div className="form-row">
                <TextInput label="Email" value={form.footer?.email} onChange={(value) => update("footer.email", value)} />
                <TextInput label="Reservation Phone" value={form.footer?.reservationPhone} onChange={(value) => update("footer.reservationPhone", value)} />
              </div>
            </div>

            <div className="admin-form-section">
              <h3>Operating Hours</h3>
              <div className="nested-editor-grid">
                {hours.map((line, index) => (
                  <div className="nested-editor-card" key={index}>
                    <div className="nested-editor-card-header">
                      <h4>Slot {index + 1}</h4>
                    </div>
                    <TextInput label="Label (e.g. Mon-Fri)" value={line.label} onChange={(value) => update(`footer.hours.${index}.label`, value)} />
                    <TextInput label="Value (e.g. 9 AM - 10 PM)" value={line.value} onChange={(value) => update(`footer.hours.${index}.value`, value)} />
                  </div>
                ))}
              </div>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

function TextInput({ label, value = "", onChange }) {
  return <label className="field-label">{label}<input value={value || ""} onChange={(event) => onChange(event.target.value)} /></label>;
}

function TextArea({ label, value = "", onChange }) {
  return <label className="field-label wide-field">{label}<textarea value={value || ""} onChange={(event) => onChange(event.target.value)} /></label>;
}

function AdminImageSlot({ label, image, onUpload }) {
  const imageUrl = typeof image === 'string' ? image : image?.url;
  return (
    <div className="field-label image-field-container" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <span>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ width: '80px', height: '80px', flexShrink: 0, border: '1px solid var(--line)', borderRadius: '8px', overflow: 'hidden', background: '#f9fafb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {imageUrl ? (
            <SmartImage src={imageUrl} alt={typeof image === 'object' ? image?.alt : label} sizes="80px" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          ) : (
            <span style={{ fontSize: '12px', color: '#9ca3af' }}>No Image</span>
          )}
        </div>
        <input type="file" accept="image/*" onChange={(event) => onUpload(event.target.files?.[0])} />
      </div>
    </div>
  );
}

function AdminResource({ resource, title }) {
  const { notify } = useApp();
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);
  const { data, loading } = useAsync(() => api(`/admin/${resource}?limit=80`), [resource, refresh]);
  const rows = data?.items || [];
  const fields = adminFields(resource);

  function openCreate() {
    setEditing(null);
    setForm(defaultAdminForm(resource));
  }
  function openEdit(row) {
    setEditing(row);
    const next = Object.fromEntries(fields.map((field) => [field, adminValueForField(row, field)]));
    if (resource === "menu") {
      next.flavors = row.flavors || [];
      next.sizes = row.sizes || [];
      next.variantImages = row.variantImages || [];
    }
    if (resource === "tables") next.position = row.position || { x: 0, y: 0 };
    if (resource === "orders") {
      next.items = row.items || [];
      next.amount = row.totals?.total || row.amount || 0;
    }
    if (resource === "reservations") next.tableNumbers = row.tableNumbers || [];
    setForm(next);
  }
  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (!editing && resource === "reports") {
        await api(`/admin/reports/generate?type=${form.type || "daily"}`);
        notify("Report generated");
        setForm(null);
        setRefresh((value) => value + 1);
        return;
      }
      const endpoint = editing ? `/admin/${resource}/${editing._id}` : resource === "orders" ? "/admin/orders/manual" : resource === "reservations" ? "/admin/reservations/manual" : resource === "reports" ? "/admin/reports/generate" : `/admin/${resource}`;
      const method = editing ? "PUT" : "POST";
      await api(endpoint, { method, body: prepareAdminPayload(resource, form) });
      notify(editing ? "Saved successfully!" : "Created successfully!");
      setForm(null);
      setRefresh((value) => value + 1);
    } catch (err) {
      notify(err.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }
  async function remove(row) {
    const expected = String(row.name || row.customerName || row.tableNumber || row.orderNumber || row.email || row.title || row._id).trim();
    const input = window.prompt(`To confirm deletion, please type exactly: ${expected}`);
    if (input !== expected) {
      if (input !== null) notify("Deletion cancelled: Input did not match.");
      return;
    }
    await api(`/admin/${resource}/${row._id}`, { method: "DELETE" });
    notify("Record deleted");
    setRefresh((value) => value + 1);
  }
  async function patchRow(row, endpoint, body = {}) {
    await api(endpoint, { method: "PATCH", body });
    notify("Record updated");
    setRefresh((value) => value + 1);
  }
  async function postRow(row, endpoint, body = {}) {
    await api(endpoint, { method: "POST", body });
    notify("Action completed");
    setRefresh((value) => value + 1);
  }
  async function exportRows() {
    if (!rows || rows.length === 0) {
      notify("No data to export");
      return;
    }
    try {
      notify("Preparing advanced CSV export...");
      const headers = Object.keys(rows[0]).filter(k => typeof rows[0][k] !== 'object');
      const csvRows = rows.map(row => 
        headers.map(field => JSON.stringify(row[field] || "")).join(",")
      );
      const csvString = [headers.join(","), ...csvRows].join("\n");
      const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `PaSSSna_${resource}_export_${new Date().toISOString().slice(0,10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify(`Advanced Export: ${rows.length} rows downloaded instantly`);
    } catch (err) {
      notify("Export failed: " + err.message);
    }
  }
  const common = { rows, loading, openCreate, openEdit, remove, patchRow, postRow, exportRows, setForm, setEditing, refresh: () => setRefresh((value) => value + 1) };
  const customRenderers = {
    orders: AdminOrdersResource,
    reservations: AdminReservationsResource,
    menu: AdminMenuResource,
    inventory: AdminInventoryResource,
    tables: AdminTablesResource,
    dining: AdminDiningResource,
    staff: AdminStaffResource,
    promotions: AdminPromotionsResource,
    reports: AdminReportsResource,
    reviews: AdminReviewsResource,
    contact: AdminContactResource
  };
  const CustomResource = customRenderers[resource];
  if (CustomResource) {
    return (
      <main className="admin-main old-admin-page">
        <CustomResource {...common} />
        {form && <AdminFormModal title={editing ? `Edit ${title}` : `Create ${title}`} onClose={() => setForm(null)} onSubmit={save} saving={saving}><AdminModuleFields resource={resource} fields={fields} form={form} setForm={setForm} editing={editing} /></AdminFormModal>}
      </main>
    );
  }
  return (
    <main className="admin-main">
      {resource !== "reviews" && (
        <PageTitle title={title[0].toUpperCase() + title.slice(1)} text={`${resource} management, status updates, CRUD-ready API, export-ready tables.`} />
      )}
      <div className="admin-actions"><button className="primary-btn compact" onClick={openCreate}><Plus size={16} /> Add</button><button className="secondary-btn compact" onClick={exportRows}><Download size={16} /> Export</button></div>
      {form && <form className="form-panel admin-form" onSubmit={save}>{fields.map((field) => <AdminFormField key={field} resource={resource} field={field} form={form} setForm={setForm} />)}<button className="primary-btn compact">{editing ? "Save" : "Create"}</button><button className="secondary-btn compact" type="button" onClick={() => setForm(null)}>Cancel</button></form>}
      {loading ? <SkeletonGrid /> : <ResponsiveTable rows={rows} onEdit={openEdit} onDelete={remove} />}
    </main>
  );
}

function AdminFormModal({ title, children, onSubmit, onClose, saving }) {
  return createPortal(
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
      <form className="admin-modal admin-form" onSubmit={onSubmit}>
        <div className="admin-modal-head"><h2>{title}</h2><button className="icon-btn" type="button" onClick={onClose} aria-label="Close modal"><X size={18} /></button></div>
        <div className="admin-modal-grid">{children}</div>
        <div className="admin-modal-actions"><button className="primary-btn compact" disabled={saving}>{saving ? "Saving..." : "Save"}</button><button className="secondary-btn compact" type="button" onClick={onClose}>Cancel</button></div>
      </form>
    </div>,
    document.body
  );
}

function AdminModuleFields({ resource, fields, form, setForm, editing }) {
  if (resource === "orders") return <AdminOrderFields form={form} setForm={setForm} editing={editing} />;
  if (resource === "reservations") return <AdminReservationFields form={form} setForm={setForm} editing={editing} />;
  if (resource === "menu") return <AdminMenuFields form={form} setForm={setForm} />;
  if (resource === "inventory") return <AdminInventoryFields form={form} setForm={setForm} />;
  if (resource === "tables") return <AdminTableFields form={form} setForm={setForm} />;
  if (resource === "staff") return <AdminStaffFields form={form} setForm={setForm} />;
  if (resource === "promotions") return <AdminPromotionFields form={form} setForm={setForm} />;
  return fields.map((field) => <AdminFormField key={field} resource={resource} field={field} form={form} setForm={setForm} />);
}

function AdminOrderFields({ form, setForm, editing }) {
  const { data: menuData } = useAsync(() => api("/admin/menu?limit=100"), []);
  const { data: tableData } = useAsync(() => api("/admin/tables?limit=100"), []);
  const items = menuData?.items || [];
  const selected = form.items || [];
  const set = (key, value) => setForm({ ...form, [key]: value });
  const toggleItem = (item, checked) => {
    const next = checked
      ? [...selected.filter((entry) => String(entry.menuItem || entry._id) !== String(item._id)), { menuItem: item._id, name: item.name, price: item.currentPrice || item.basePrice, quantity: 1, imageUrl: item.image?.url }]
      : selected.filter((entry) => String(entry.menuItem || entry._id) !== String(item._id));
    set("items", next);
  };
  const setQty = (id, quantity) => set("items", selected.map((entry) => String(entry.menuItem || entry._id) === String(id) ? { ...entry, quantity: Number(quantity || 1) } : entry));
  const total = selected.reduce((sum, entry) => sum + Number(entry.price || 0) * Number(entry.quantity || 1), 0);
  return (
    <>
      <section className="old-form-section"><h3>Customer Information</h3><div className="admin-modal-grid inner">
        <TextInput label="Customer Name" value={form.customerName} onChange={(value) => set("customerName", value)} />
        <TextInput label="Phone" value={form.customerPhone} onChange={(value) => set("customerPhone", value)} />
        <TextInput label="Email (optional)" value={form.customerEmail} onChange={(value) => set("customerEmail", value)} />
      </div></section>
      <section className="old-form-section"><h3>Order Type</h3><div className="segmented-row">
        {["dine_in", "takeaway", "delivery"].map((type) => <button type="button" key={type} className={form.orderType === type ? "active" : ""} onClick={() => set("orderType", type)}>{labelize(type)}</button>)}
      </div>
      {form.orderType === "dine_in" && <label className="field-label">Select Table<select value={form.tableNumber || ""} onChange={(e) => set("tableNumber", Number(e.target.value))}><option value="">-- Select Table --</option>{(tableData?.items || []).map((table) => <option key={table._id} value={table.tableNumber}>Table {table.tableNumber}</option>)}</select></label>}</section>
      <section className="old-form-section wide-field"><h3>Order Items</h3><div className="old-order-picker">{items.map((item) => {
        const picked = selected.find((entry) => String(entry.menuItem || entry._id) === String(item._id));
        return <label key={item._id} className="old-order-pick"><input type="checkbox" checked={Boolean(picked)} onChange={(e) => toggleItem(item, e.target.checked)} /><span><strong>{item.name}</strong><small>{item.shortDescription || item.description}</small></span><b>{money(item.currentPrice || item.basePrice)}</b><input type="number" min="1" disabled={!picked} value={picked?.quantity || 1} onChange={(e) => setQty(item._id, e.target.value)} /></label>;
      })}</div><div className="old-form-total"><span>Order Total</span><strong>{money(total || form.amount || 0)}</strong></div></section>
      {editing && <AdminFormField resource="orders" field="status" form={form} setForm={setForm} />}
      <section className="old-form-section"><h3>Payment Method</h3><div className="segmented-row">{["cash", "card", "online"].map((type) => <button type="button" key={type} className={form.paymentMethod === type ? "active" : ""} onClick={() => set("paymentMethod", type)}>{labelize(type)}</button>)}</div></section>
      <TextArea label="Special Instructions" value={form.specialInstructions} onChange={(value) => set("specialInstructions", value)} />
    </>
  );
}

function AdminReservationFields({ form, setForm }) {
  const { data: tableData } = useAsync(() => api("/admin/tables?limit=100"), []);
  const selected = form.tableNumbers || [];
  const set = (key, value) => setForm({ ...form, [key]: value });
  const toggleTable = (num) => set("tableNumbers", selected.includes(num) ? selected.filter((value) => value !== num) : [...selected, num]);
  return (
    <>
      <section className="old-form-section"><h3>Customer Information</h3><div className="admin-modal-grid inner">
        <TextInput label="Customer Name" value={form.customerName} onChange={(value) => set("customerName", value)} />
        <TextInput label="Email" value={form.customerEmail} onChange={(value) => set("customerEmail", value)} />
        <TextInput label="Phone" value={form.customerPhone} onChange={(value) => set("customerPhone", value)} />
      </div></section>
      <section className="old-form-section"><h3>Reservation Details</h3><div className="admin-modal-grid inner">
        <label className="field-label">Reservation Date<input type="date" value={form.reservationDate || ""} onChange={(e) => set("reservationDate", e.target.value)} /></label>
        <label className="field-label">Reservation Time<input type="time" value={form.reservationTime || ""} onChange={(e) => set("reservationTime", e.target.value)} /></label>
        <label className="field-label">Guest Count<input type="number" min="1" value={form.numberOfPeople || 2} onChange={(e) => set("numberOfPeople", Number(e.target.value))} /></label>
        <label className="field-label">Table Count<input type="number" min="1" value={form.tableCount || 1} onChange={(e) => set("tableCount", Number(e.target.value))} /></label>
      </div></section>
      <section className="old-form-section wide-field"><h3>Select Table</h3><div className="reservation-table-picker">{(tableData?.items || []).map((table) => <button type="button" key={table._id} className={selected.includes(table.tableNumber) ? "active" : table.status} onClick={() => toggleTable(table.tableNumber)}><span>Table {table.tableNumber}</span><small>{table.capacity} seats</small></button>)}</div></section>
      <TextArea label="Special Requests" value={form.specialRequests} onChange={(value) => set("specialRequests", value)} />
    </>
  );
}

function menuArray(form, key) {
  return Array.isArray(form[key]) ? form[key] : safeJson(form[`${key}Json`], []);
}

function AdminMenuFields({ form, setForm }) {
  const { notify } = useApp();
  const flavors = menuArray(form, "flavors");
  const sizes = menuArray(form, "sizes");
  const variantImages = menuArray(form, "variantImages");
  const set = (key, value) => setForm({ ...form, [key]: value });
  const setArray = (key, value) => setForm({ ...form, [key]: value, [`${key}Json`]: JSON.stringify(value, null, 2) });
  const updateArrayItem = (key, index, patch) => {
    const current = menuArray(form, key);
    setArray(key, current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  };
  const removeArrayItem = (key, index) => setArray(key, menuArray(form, key).filter((_, itemIndex) => itemIndex !== index));
  async function uploadMenuImage(file, callback, kind = "menu") {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    body.append("kind", kind);
    body.append("folder", `passsna/menu/${kind}`);
    body.append("saveAsset", "true");
    body.append("title", `${form.name || "Menu"} ${kind}`);
    const uploaded = await api("/upload", { method: "POST", body });
    callback(uploaded.asset?.image || { url: uploaded.url, publicId: uploaded.publicId, alt: file.name });
    notify("Image uploaded");
  }
  return (
    <>
      <section className="old-form-section wide-field menu-builder-section">
        <h3>Menu Item</h3>
        <div className="admin-modal-grid inner">
          {["name", "slug", "category", "foodType", "basePrice", "preparationTime"].map((field) => <AdminFormField key={field} resource="menu" field={field} form={form} setForm={setForm} />)}
        </div>
        <TextArea label="Short Description" value={form.shortDescription} onChange={(value) => set("shortDescription", value)} />
        <TextArea label="Description" value={form.description} onChange={(value) => set("description", value)} />
        <AdminFormField resource="menu" field="image" form={form} setForm={setForm} />
        <div className="menu-builder-checks">
          {["isAvailable", "isFastMoving", "isRecommended", "isCustomizable"].map((field) => <AdminFormField key={field} resource="menu" field={field} form={form} setForm={setForm} />)}
        </div>
      </section>

      <section className="old-form-section wide-field menu-builder-section">
        <header className="menu-builder-head"><h3>Sizes</h3><button type="button" className="old-admin-red-btn" onClick={() => setArray("sizes", [...sizes, { name: "Regular", price: Number(form.basePrice || 0), priceModifier: 0, background: "#FBBF24" }])}><Plus size={15} /> Add Size</button></header>
        <div className="menu-builder-list">
          {sizes.map((size, index) => (
            <div className="menu-builder-row" key={`${size.name}-${index}`}>
              <label>Name<input value={size.name || ""} onChange={(e) => updateArrayItem("sizes", index, { name: e.target.value })} /></label>
              <label>Price<input type="number" min="0" value={size.price ?? ""} onChange={(e) => updateArrayItem("sizes", index, { price: Number(e.target.value || 0) })} /></label>
              <label>Modifier<input type="number" value={size.priceModifier ?? 0} onChange={(e) => updateArrayItem("sizes", index, { priceModifier: Number(e.target.value || 0) })} /></label>
              <label>Color<input type="color" value={size.background || "#FBBF24"} onChange={(e) => updateArrayItem("sizes", index, { background: e.target.value })} /></label>
              <span className="size-swatch" style={{ background: size.background || "#FBBF24" }}>{size.name || "Size"}</span>
              <button type="button" className="icon-btn danger" onClick={() => removeArrayItem("sizes", index)}><Trash2 size={16} /></button>
            </div>
          ))}
          {!sizes.length && <p className="empty-copy">Add sizes to show customer-ready options without editing JSON.</p>}
        </div>
      </section>

      <section className="old-form-section wide-field menu-builder-section">
        <header className="menu-builder-head"><h3>Flavors</h3><button type="button" className="old-admin-red-btn" onClick={() => setArray("flavors", [...flavors, { name: "Classic", price: 0, color: "#DC2626", image: null }])}><Plus size={15} /> Add Flavor</button></header>
        <div className="menu-builder-list">
          {flavors.map((flavor, index) => (
            <div className="menu-builder-row flavor-row" key={`${flavor.name}-${index}`}>
              <label>Name<input value={flavor.name || ""} onChange={(e) => updateArrayItem("flavors", index, { name: e.target.value })} /></label>
              <label>Extra Price<input type="number" min="0" value={flavor.price ?? 0} onChange={(e) => updateArrayItem("flavors", index, { price: Number(e.target.value || 0) })} /></label>
              <label>Color<input type="color" value={flavor.color || "#DC2626"} onChange={(e) => updateArrayItem("flavors", index, { color: e.target.value })} /></label>

              <span className="flavor-swatch" style={{ background: flavor.color || "#DC2626" }}>{flavor.name || "Flavor"}</span>
              <button type="button" className="icon-btn danger" onClick={() => removeArrayItem("flavors", index)}><Trash2 size={16} /></button>
            </div>
          ))}
          {!flavors.length && <p className="empty-copy">Add flavors with colors for customer previews.</p>}
        </div>
      </section>

      <section className="old-form-section wide-field menu-builder-section">
        <header className="menu-builder-head"><h3>Variant Images</h3><button type="button" className="old-admin-red-btn" onClick={() => setArray("variantImages", [...variantImages, { flavor: flavors[0]?.name || "", size: sizes[0]?.name || "", image: null }])}><Plus size={15} /> Add Variant</button></header>
        <div className="menu-builder-list">
          {variantImages.map((variant, index) => (
            <div className="menu-builder-row variant-row" key={`${variant.flavor}-${variant.size}-${index}`}>
              <label>Flavor<select value={variant.flavor || ""} onChange={(e) => updateArrayItem("variantImages", index, { flavor: e.target.value })}><option value="">Any flavor</option>{flavors.map((flavor) => <option key={flavor.name} value={flavor.name}>{flavor.name}</option>)}</select></label>
              <label>Size<select value={variant.size || ""} onChange={(e) => updateArrayItem("variantImages", index, { size: e.target.value })}><option value="">Any size</option>{sizes.map((size) => <option key={size.name} value={size.name}>{size.name}</option>)}</select></label>
              <div className="menu-image-mini">
                <SmartImage image={variant.image} alt={variant.image?.alt || "Variant"} sizes="120px" />
                <input type="file" accept="image/*" onChange={(e) => uploadMenuImage(e.target.files?.[0], (image) => updateArrayItem("variantImages", index, { image }), "variant")} />
                <input placeholder="Variant image URL" value={variant.image?.url || ""} onChange={(e) => updateArrayItem("variantImages", index, { image: { ...(variant.image || {}), url: e.target.value } })} />
              </div>
              <button type="button" className="icon-btn danger" onClick={() => removeArrayItem("variantImages", index)}><Trash2 size={16} /></button>
            </div>
          ))}
          {!variantImages.length && <p className="empty-copy">Match a flavor and size to a specific product photo.</p>}
        </div>
      </section>
    </>
  );
}

function AdminInventoryFields({ form, setForm }) {
  return (
    <>
      {["name", "category", "unit"].map((field) => <AdminFormField key={field} resource="inventory" field={field} form={form} setForm={setForm} />)}
      {["currentQuantity", "minimumQuantity", "maxStock", "costPerUnit"].map((field) => <AdminFormField key={field} resource="inventory" field={field} form={form} setForm={setForm} />)}
      {["supplierName", "supplierContact", "expiryDate"].map((field) => <AdminFormField key={field} resource="inventory" field={field} form={form} setForm={setForm} />)}
    </>
  );
}

function AdminTableFields({ form, setForm }) {
  const position = form.position || { x: 0, y: 0 };
  const setPosition = (key, value) => setForm({ ...form, position: { ...position, [key]: Number(value || 0) } });
  return (
    <>
      {["tableNumber", "capacity", "type", "status", "location", "floor"].map((field) => <AdminFormField key={field} resource="tables" field={field} form={form} setForm={setForm} />)}
      <section className="old-form-section wide-field">
        <h3>Floor Position</h3>
        <div className="admin-modal-grid inner">
          <label className="field-label">X Coordinate<input type="number" min="0" max="1000" value={position.x ?? 0} onChange={(e) => setPosition("x", e.target.value)} /></label>
          <label className="field-label">Y Coordinate<input type="number" min="0" max="700" value={position.y ?? 0} onChange={(e) => setPosition("y", e.target.value)} /></label>
        </div>
      </section>
    </>
  );
}

function AdminStaffFields({ form, setForm }) {
  return ["name", "email", "phone", "role", "department", "status", "hourlyRate", "hireDate", "emergencyContact"].map((field) => <AdminFormField key={field} resource="staff" field={field} form={form} setForm={setForm} />);
}

function AdminPromotionFields({ form, setForm }) {
  return ["promoCode", "name", "description", "type", "discountValue", "minimumOrderAmount", "maximumUses", "usesPerCustomer", "startDate", "endDate", "image", "isActive", "isVisible"].map((field) => <AdminFormField key={field} resource="promotions" field={field} form={form} setForm={setForm} />);
}

function AdminToolbar({ children, actions }) {
  return <div className="old-admin-toolbar"><div className="old-admin-toolbar-actions">{actions}</div><div className="old-admin-toolbar-filters">{children}</div></div>;
}

function MiniStatGrid({ items }) {
  return <div className="old-admin-stats">{items.map((item) => <article className={`old-admin-stat ${item.tone || ""}`} key={item.label}><strong>{item.value}</strong><span>{item.label}</span></article>)}</div>;
}

function AdminActionButtons({ row, onEdit, onDelete, onView }) {
  const handleView = onView || (onEdit ? () => onEdit(row) : null);
  return (
    <div className="old-admin-row-actions">
      <button type="button" title="View Details" onClick={() => handleView && handleView(row)}><Eye size={16} /></button>
      <button type="button" title="Edit" className="blue" onClick={() => onEdit?.(row)}><Settings size={16} /></button>
      <button type="button" title="Delete" className="red" onClick={() => onDelete?.(row)}><Trash2 size={16} /></button>
    </div>
  );
}

function AdminOrdersResource({ rows, loading, openCreate, openEdit, remove, patchRow }) {
  const statuses = ["pending", "confirmed", "preparing", "ready", "served", "completed", "cancelled"];
  const [filters, setFilters] = useState({ search: "", status: "", type: "", date: "" });
  const shownRows = rows.filter((row) => {
    const term = filters.search.toLowerCase();
    const displayId = row.orderNumber?.replace(/\D/g, "").slice(-4) || String(row._id).slice(-4);
    const matchesSearch = !term || [row.orderNumber, displayId, `#${displayId}`, row._id, row.customerName, row.customerPhone, row.customerEmail].filter(Boolean).some((value) => String(value).toLowerCase().includes(term));
    const matchesStatus = !filters.status || row.status === filters.status;
    const matchesType = !filters.type || row.orderType === filters.type;
    const matchesDate = !filters.date || String(row.createdAt || "").startsWith(filters.date);
    return matchesSearch && matchesStatus && matchesType && matchesDate;
  });
  const update = (key, value) => setFilters({ ...filters, [key]: value });
  return (
    <>
      <AdminToolbar actions={<button className="old-admin-red-btn" onClick={openCreate}><Plus size={16} /> New Order</button>}>
        <input placeholder="Order ID or customer..." value={filters.search} onChange={(e) => update("search", e.target.value)} />
        <select value={filters.status} onChange={(e) => update("status", e.target.value)}><option value="">All Status</option>{statuses.map((status) => <option key={status} value={status}>{labelize(status)}</option>)}</select>
        <select value={filters.type} onChange={(e) => update("type", e.target.value)}><option value="">All Types</option><option value="delivery">Delivery</option><option value="takeaway">Takeaway</option><option value="dine_in">Dine in</option></select>
        <input type="date" value={filters.date} onChange={(e) => update("date", e.target.value)} />
        <button className="old-admin-muted-btn" onClick={() => setFilters({ search: "", status: "", type: "", date: "" })}><X size={16} /></button>
      </AdminToolbar>
      <MiniStatGrid items={statuses.map((status) => ({ label: labelize(status), value: rows.filter((row) => row.status === status).length, tone: status }))} />
      <AdminTable loading={loading} headers={["Order ID", "Customer", "Type", "Items", "Total", "Status", "Date", "Actions"]}>
        {shownRows.map((row) => <tr key={row._id}>
          <td>#{row.orderNumber?.replace(/\D/g, "").slice(-4) || row._id.slice(-4)}</td>
          <td>{row.customerName || "Guest"}</td>
          <td><span className={`pill ${row.orderType}`}>{labelize(row.orderType)}</span></td>
          <td>{row.items?.length || 0} items</td>
          <td>{money(row.totals?.total || 0)}</td>
          <td><select className={`status-select ${row.status}`} value={row.status} onChange={(e) => patchRow(row, `/admin/orders/${row._id}/status`, { status: e.target.value, note: "Admin status update" })}>{statuses.map((status) => <option key={status} value={status}>{labelize(status)}</option>)}</select></td>
          <td>{shortDate(row.createdAt)}</td>
          <td><AdminActionButtons row={row} onEdit={openEdit} onDelete={remove} /></td>
        </tr>)}
      </AdminTable>
    </>
  );
}

function ReservationCalendarModal({ rows, onClose, onSelectDate }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  
  const days = [];
  for (let i = 0; i < firstDay; i++) days.push(null);
  for (let i = 1; i <= daysInMonth; i++) days.push(i);

  const today = new Date();
  const isToday = (d) => d && today.getFullYear() === year && today.getMonth() === month && today.getDate() === d;
  
  return createPortal(
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', display: 'grid', placeItems: 'center', padding: '20px' }}>
      <div className="admin-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '650px', width: '100%', background: '#ffffff', borderRadius: '16px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
        <div style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', padding: '20px 24px', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 700, color: 'white' }}>Reservation Calendar</h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', opacity: 0.85 }}>Select a date to filter table reservations</p>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', cursor: 'pointer' }}><X size={20} /></button>
        </div>
        
        <div style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', background: '#f8fafc', padding: '12px 16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <button type="button" onClick={() => setCurrentDate(new Date(year, month - 1, 1))} style={{ padding: '8px 14px', background: 'white', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, color: '#334155' }}>&larr; Previous</button>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#1e293b', fontWeight: 700 }}>{currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}</h3>
            <button type="button" onClick={() => setCurrentDate(new Date(year, month + 1, 1))} style={{ padding: '8px 14px', background: 'white', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, color: '#334155' }}>Next &rarr;</button>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '10px', textAlign: 'center', marginBottom: '10px' }}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, index) => (
              <div key={d} style={{ fontSize: '0.85rem', fontWeight: 700, color: index === 0 || index === 6 ? '#ef4444' : '#64748b', paddingBottom: '8px' }}>{d}</div>
            ))}
            {days.map((d, i) => {
              if (!d) return <div key={i} style={{ minHeight: '64px', background: '#fcfcfc', borderRadius: '10px' }} />;
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
              const dayRows = rows.filter(r => r.reservationDate === dateStr);
              const count = dayRows.length;
              const activeToday = isToday(d);
              
              return (
                <div 
                  key={i} 
                  onClick={() => { onSelectDate(dateStr); onClose(); }} 
                  style={{ 
                    minHeight: '64px', 
                    padding: '8px', 
                    border: count > 0 ? '2px solid #22c55e' : (activeToday ? '2px solid #4f46e5' : '1px solid #e2e8f0'), 
                    borderRadius: '10px', 
                    cursor: 'pointer', 
                    background: count > 0 ? 'linear-gradient(135deg, #f0fdf4, #dcfce7)' : '#ffffff', 
                    boxShadow: count > 0 ? '0 4px 10px rgba(34, 197, 94, 0.25)' : 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'all 0.2s ease',
                    transform: count > 0 ? 'scale(1.02)' : 'none'
                  }}
                >
                  <span style={{ fontSize: '0.95rem', fontWeight: count > 0 ? 900 : (activeToday ? 800 : 600), color: count > 0 ? '#15803d' : (activeToday ? '#4f46e5' : '#334155') }}>{d}</span>
                  {count > 0 ? (
                    <span style={{ fontSize: '0.75rem', padding: '3px 8px', borderRadius: '12px', background: 'linear-gradient(135deg, #16a34a, #15803d)', color: '#ffffff', fontWeight: 800, width: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', boxShadow: '0 2px 4px rgba(22, 163, 74, 0.4)' }}>
                      {count} Res
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.7rem', color: '#cbd5e1' }}>-</span>
                  )}
                </div>
              );
            })}
          </div>
          
          <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', gap: '16px', fontSize: '0.8rem', color: '#64748b' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><span style={{ width: '12px', height: '12px', borderRadius: '4px', background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', border: '2px solid #22c55e', display: 'inline-block' }}></span> Reserved</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><span style={{ width: '12px', height: '12px', borderRadius: '4px', border: '2px solid #4f46e5', display: 'inline-block' }}></span> Today</span>
            </div>
            <button type="button" onClick={() => { onSelectDate(''); onClose(); }} style={{ padding: '8px 16px', background: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}>Show All Dates</button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function AdminReservationsResource({ rows, loading, openCreate, openEdit, remove, patchRow }) {
  const statuses = ["pending", "confirmed", "completed", "cancelled"];
  const [filters, setFilters] = useState({ date: "", status: "" });
  const [calOpen, setCalOpen] = useState(false);
  const shownRows = rows.filter((row) => (!filters.date || row.reservationDate === filters.date) && (!filters.status || row.status === filters.status));
  return (
    <>
      {calOpen && <ReservationCalendarModal rows={rows} onClose={() => setCalOpen(false)} onSelectDate={(d) => setFilters({ ...filters, date: d })} />}
      <AdminToolbar actions={<><button className="old-admin-red-btn" onClick={openCreate}><Plus size={16} /> New Reservation</button><button className="old-admin-purple-btn" onClick={() => setCalOpen(true)}><CalendarDays size={16} /> Calendar View</button></>}>
        <input type="date" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} />
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All Status</option>{statuses.map((status) => <option key={status} value={status}>{labelize(status)}</option>)}</select>
      </AdminToolbar>
      <MiniStatGrid items={[{ label: "Total", value: rows.length }, ...statuses.slice(0, 3).map((status) => ({ label: labelize(status), value: rows.filter((row) => row.status === status).length, tone: status }))]} />
      <AdminTable loading={loading} headers={["Guest", "Date & Time", "Guests", "Table", "Status", "Source", "Actions"]}>
        {shownRows.map((row) => <tr key={row._id}>
          <td><strong>{row.customerName}</strong><small>{row.customerEmail}</small></td>
          <td>{row.reservationDate}<small>{row.reservationTime}</small></td>
          <td><Users size={15} /> {row.numberOfPeople}</td>
          <td>{row.tableNumbers?.length ? row.tableNumbers.join(", ") : "Not assigned"}</td>
          <td><select className={`status-select ${row.status}`} value={row.status} onChange={(e) => patchRow(row, `/admin/reservations/${row._id}/status`, { status: e.target.value })}>{statuses.map((status) => <option key={status} value={status}>{labelize(status)}</option>)}</select></td>
          <td>Website</td>
          <td><AdminActionButtons row={row} onEdit={openEdit} onDelete={remove} /></td>
        </tr>)}
      </AdminTable>
    </>
  );
}

function AdminMenuResource({ rows, loading, openCreate, openEdit, remove, patchRow }) {
  const categories = ["all", "appetizer", "main_course", "dessert", "beverage", "special"];
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const filtered = (category === "all" ? rows : rows.filter((row) => row.category === category)).filter((row) => !search || [row.name, row.category, row.description, row.shortDescription].filter(Boolean).some((value) => value.toLowerCase().includes(search.toLowerCase())));
  return (
    <>
      <AdminToolbar actions={<button className="old-admin-red-btn" onClick={openCreate}><Plus size={16} /> Add Item</button>}>
        <input placeholder="Search menu items..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((cat) => <option key={cat} value={cat}>{cat === "all" ? "All Items" : labelize(cat)}</option>)}
        </select>
      </AdminToolbar>
      {loading ? <SkeletonGrid /> : <div className="old-admin-menu-grid">{filtered.map((item) => <article className="old-admin-menu-card" key={item._id}>
        <div className={`food-art ${item.category}`} style={item.image?.url ? { backgroundImage: `linear-gradient(135deg, rgba(0,0,0,.08), rgba(0,0,0,.04)), url(${item.image.url})` } : {}}>
          <span>{labelize(item.category)}</span>{item.isFastMoving && <b>Popular</b>}<h3>{labelize(item.category)}</h3><p>PaSSSna Kitchen</p>
        </div>
        <div className="old-admin-menu-body">
          <div><h3>{item.name}</h3><strong>{money(item.basePrice)}</strong></div>
          <p>Prep: {item.preparationTime || 15} min</p><p>{item.shortDescription || item.description}</p>
          <small>Flavor Preview</small><div className="mini-chip-row">{(item.flavors || []).slice(0, 3).map((flavor) => <span key={flavor.name}>{flavor.name}</span>)}</div>
          <small>Size Preview</small><div className="mini-chip-row">{(item.sizes || []).slice(0, 3).map((size) => <span key={size.name}>{size.name}</span>)}</div>
          <span className={`stock-pill ${item.isAvailable ? "available" : "blocked"}`}>{item.isAvailable ? "Available" : "Unavailable"}</span>
          <AdminActionButtons row={item} onEdit={openEdit} onDelete={remove} onView={() => patchRow(item, `/admin/menu/${item._id}/toggle-availability`)} />
        </div>
      </article>)}</div>}
    </>
  );
}

function AdminInventoryResource({ rows, loading, openCreate, openEdit, remove, postRow, exportRows }) {
  const low = rows.filter((row) => Number(row.currentQuantity) <= Number(row.minimumQuantity));
  const [filters, setFilters] = useState({ search: "", category: "" });
  const [adjustItem, setAdjustItem] = useState(null);
  const [adjustQty, setAdjustQty] = useState("");
  const [adjustNotes, setAdjustNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const shownRows = rows.filter((row) => {
    const matchesSearch = !filters.search || row.name?.toLowerCase().includes(filters.search.toLowerCase());
    const matchesCategory = !filters.category || row.category === filters.category;
    return matchesSearch && matchesCategory;
  });
  const categories = [...new Set(rows.map((row) => row.category).filter(Boolean))];

  async function handleAdjustSubmit(e) {
    e.preventDefault();
    if (!adjustItem || !adjustQty || isNaN(Number(adjustQty)) || Number(adjustQty) === 0) return;
    setSubmitting(true);
    await postRow(adjustItem, `/admin/inventory/${adjustItem._id}/restock`, {
      quantity: Number(adjustQty),
      notes: adjustNotes || (Number(adjustQty) > 0 ? "Stock addition" : "Stock reduction")
    });
    setSubmitting(false);
    setAdjustItem(null);
    setAdjustQty("");
    setAdjustNotes("");
  }

  return (
    <>
      <AdminToolbar actions={<><button className="old-admin-red-btn" onClick={openCreate}><Plus size={16} /> Add Item</button><button className="old-admin-yellow-btn" onClick={exportRows}><Package size={16} /> Low Stock</button></>}>
        <input placeholder="Search items..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}><option value="">All Categories</option>{categories.map((cat) => <option key={cat} value={cat}>{labelize(cat)}</option>)}</select>
        <button className="old-admin-muted-btn" onClick={() => setFilters({ search: "", category: "" })}><X size={16} /> Clear</button>
      </AdminToolbar>
      <MiniStatGrid items={[{ label: "Low Stock Items", value: low.length, tone: "cancelled" }, { label: "In Stock", value: rows.length - low.length, tone: "confirmed" }, { label: "Need Restock", value: low.length, tone: "pending" }, { label: "Total Items", value: rows.length }]} />
      <AdminTable loading={loading} headers={["Item", "Category", "Current Stock", "Min Stock", "Unit", "Unit Cost", "Status", "Actions"]}>
        {shownRows.map((row) => <tr key={row._id}>
          <td><strong>{row.name}</strong><small>INV-{row._id.slice(-4).toUpperCase()}</small></td><td><span className="pill">{row.category}</span></td><td className={low.includes(row) ? "danger-text" : ""}>{Number(row.currentQuantity).toFixed(3)}</td><td>{Number(row.minimumQuantity).toFixed(3)}</td><td>{row.unit}</td><td>{money(row.costPerUnit || 0)}</td><td><span className={`stock-pill ${low.includes(row) ? "low" : "available"}`}>{low.includes(row) ? "Low Stock" : "In Stock"}</span></td>
          <td><div className="old-admin-row-actions"><button onClick={() => { setAdjustItem(row); setAdjustQty("1"); setAdjustNotes(""); }} title="Adjust Stock Count"><Plus size={16} /></button><button className="blue" onClick={() => openEdit(row)}><Settings size={16} /></button><button className="red" onClick={() => remove(row)}><Trash2 size={16} /></button></div></td>
        </tr>)}
      </AdminTable>

      {adjustItem && createPortal(
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setAdjustItem(null)} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', display: 'grid', placeItems: 'center', padding: '20px' }}>
          <div className="admin-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px', width: '100%', background: '#ffffff', borderRadius: '16px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
            <div style={{ background: 'linear-gradient(135deg, #10b981, #059669)', padding: '20px 24px', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'white' }}>Adjust Stock Count</h2>
                <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', opacity: 0.9 }}>{adjustItem.name}</p>
              </div>
              <button onClick={() => setAdjustItem(null)} aria-label="Close" style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleAdjustSubmit} style={{ padding: '24px' }}>
              <div style={{ background: '#f8fafc', padding: '14px 18px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 600 }}>Current Stock:</span>
                <span style={{ fontSize: '1.15rem', color: '#1e293b', fontWeight: 800 }}>{Number(adjustItem.currentQuantity).toFixed(3)} {adjustItem.unit}</span>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '10px' }}>Quantity Change (+ to add, - to reduce)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '6px', marginBottom: '12px' }}>
                  <button type="button" onClick={() => setAdjustQty((Number(adjustQty || 0) - 10).toString())} style={{ padding: '8px 4px', background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>-10</button>
                  <button type="button" onClick={() => setAdjustQty((Number(adjustQty || 0) - 5).toString())} style={{ padding: '8px 4px', background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>-5</button>
                  <button type="button" onClick={() => setAdjustQty((Number(adjustQty || 0) - 1).toString())} style={{ padding: '8px 4px', background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>-1</button>
                  <button type="button" onClick={() => setAdjustQty((Number(adjustQty || 0) + 1).toString())} style={{ padding: '8px 4px', background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>+1</button>
                  <button type="button" onClick={() => setAdjustQty((Number(adjustQty || 0) + 5).toString())} style={{ padding: '8px 4px', background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>+5</button>
                  <button type="button" onClick={() => setAdjustQty((Number(adjustQty || 0) + 10).toString())} style={{ padding: '8px 4px', background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>+10</button>
                </div>
                <input 
                  type="number" 
                  step="any" 
                  required 
                  placeholder="Enter amount (e.g. 5 or -2)" 
                  value={adjustQty} 
                  onChange={(e) => setAdjustQty(e.target.value)} 
                  style={{ width: '100%', padding: '12px 14px', fontSize: '1rem', fontWeight: 600, border: '2px solid #cbd5e1', borderRadius: '10px', outline: 'none', color: '#1e293b' }} 
                />
                {adjustQty && !isNaN(Number(adjustQty)) && Number(adjustQty) !== 0 && (
                  <div style={{ marginTop: '8px', fontSize: '0.85rem', color: Number(adjustQty) > 0 ? '#16a34a' : '#dc2626', fontWeight: 700 }}>
                    New Stock will be: {Math.max(0, Number(adjustItem.currentQuantity) + Number(adjustQty)).toFixed(3)} {adjustItem.unit}
                  </div>
                )}
              </div>

              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>Notes (Optional)</label>
                <input 
                  type="text" 
                  placeholder="Reason for adjustment..." 
                  value={adjustNotes} 
                  onChange={(e) => setAdjustNotes(e.target.value)} 
                  style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '0.9rem' }} 
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setAdjustItem(null)} style={{ padding: '10px 20px', background: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={submitting || !adjustQty || Number(adjustQty) === 0} style={{ padding: '10px 24px', background: '#10b981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 700, cursor: 'pointer', opacity: (submitting || !adjustQty || Number(adjustQty) === 0) ? 0.6 : 1 }}>
                  {submitting ? "Updating..." : "Update Stock"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

function AdminTablesResource({ rows, loading, openCreate, openEdit, remove, patchRow }) {
  const [filters, setFilters] = useState({ status: "", capacity: "" });
  const [floorMode, setFloorMode] = useState(false);
  const shownRows = rows.filter((row) => (!filters.status || row.status === filters.status) && (!filters.capacity || Number(row.capacity) >= Number(filters.capacity)));
  return (
    <>
      <AdminToolbar actions={<><button className="old-admin-red-btn" onClick={openCreate}><Plus size={16} /> Add Table</button><button className="old-admin-purple-btn" onClick={() => setFloorMode((value) => !value)}><Table size={16} /> {floorMode ? "Table Cards" : "Floor Plan"}</button></>}>
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All Status</option><option value="available">Available</option><option value="occupied">Occupied</option><option value="maintenance">Maintenance</option></select><select value={filters.capacity} onChange={(e) => setFilters({ ...filters, capacity: e.target.value })}><option value="">All Capacities</option><option value="2">2+ seats</option><option value="4">4+ seats</option><option value="8">8+ seats</option></select>
      </AdminToolbar>
      <MiniStatGrid items={[{ label: "Total Tables", value: rows.length }, { label: "Available", value: rows.filter((row) => row.status === "available").length, tone: "confirmed" }, { label: "Occupied", value: rows.filter((row) => row.status === "occupied").length, tone: "cancelled" }, { label: "Maintenance", value: rows.filter((row) => row.status === "maintenance").length }]} />
      {loading ? <SkeletonGrid /> : floorMode ? (
        <AdminFloorPlan rows={shownRows} onMove={(row, position) => patchRow(row, `/admin/tables/${row._id}/position`, { position })} onStatus={(row, status) => patchRow(row, `/admin/tables/${row._id}/toggle`, { status })} onEdit={openEdit} />
      ) : (
        <div className="old-admin-table-grid">{shownRows.map((row) => <article className={`old-admin-table-card ${row.status}`} key={row._id}><div><strong>{row.tableNumber}</strong><span><Users size={14} /> {row.capacity} seats</span></div><p><b>{labelize(row.status)}</b><em>{row.location || row.floor || "Main"}</em></p><div><button onClick={() => patchRow(row, `/admin/tables/${row._id}/toggle`)}><Settings size={14} /> Change</button><button className="blue" onClick={() => openEdit(row)}><Settings size={14} /></button><button className="red" onClick={() => remove(row)}><Trash2 size={14} /></button></div></article>)}</div>
      )}
    </>
  );
}

function floorPosition(row, index) {
  const x = Number(row.position?.x);
  const y = Number(row.position?.y);
  return {
    x: Number.isFinite(x) && x > 0 ? x : 90 + (index % 5) * 170,
    y: Number.isFinite(y) && y > 0 ? y : 95 + Math.floor(index / 5) * 150
  };
}

function AdminFloorPlan({ rows, onMove, onStatus, onEdit }) {
  const planRef = useRef(null);
  const [draft, setDraft] = useState({});
  const [dragging, setDragging] = useState(null);
  const dragRef = useRef(null);
  const statuses = ["available", "reserved", "occupied", "cleaning", "maintenance"];
  const positionFor = (row, index) => draft[row._id] || floorPosition(row, index);
  const pointFromEvent = (event) => {
    const rect = planRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return {
      x: Math.round(Math.min(Math.max(((event.clientX - rect.left) / rect.width) * 1000, 24), 976)),
      y: Math.round(Math.min(Math.max(((event.clientY - rect.top) / rect.height) * 700, 24), 676))
    };
  };
  const startDrag = (event, row) => {
    event.preventDefault();
    dragRef.current = row;
    setDragging(row._id);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const moveDrag = (event) => {
    if (!dragRef.current) return;
    const point = pointFromEvent(event);
    if (point) setDraft((current) => ({ ...current, [dragRef.current._id]: point }));
  };
  const stopDrag = async () => {
    const row = dragRef.current;
    if (!row) return;
    const point = draft[row._id];
    dragRef.current = null;
    setDragging(null);
    if (point) await onMove(row, point);
  };
  return (
    <section className="floor-plan-tool">
      <div className="floor-plan-toolbar">
        <strong>Main Floor Layout</strong>
        <div>{statuses.map((status) => <span key={status} className={`floor-legend ${status}`}>{labelize(status)}</span>)}</div>
      </div>
      <div className="floor-plan-canvas" ref={planRef} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerLeave={stopDrag}>
        <div className="floor-zone entrance">Entrance</div>
        <div className="floor-zone kitchen">Kitchen</div>
        <div className="floor-zone window">Window Side</div>
        {rows.map((row, index) => {
          const position = positionFor(row, index);
          return (
            <button
              type="button"
              key={row._id}
              className={`floor-table ${row.status} ${dragging === row._id ? "dragging" : ""}`}
              style={{ left: `${position.x / 10}%`, top: `${position.y / 7}%` }}
              onPointerDown={(event) => startDrag(event, row)}
              onDoubleClick={() => onEdit(row)}
              title="Drag to move. Double click to edit."
            >
              <strong>{row.tableNumber}</strong>
              <span>{row.capacity} seats</span>
            </button>
          );
        })}
      </div>
      <div className="floor-plan-status-grid">
        {rows.map((row) => (
          <label key={row._id}>Table {row.tableNumber}
            <select value={row.status} onChange={(event) => onStatus(row, event.target.value)}>{statuses.map((status) => <option value={status} key={status}>{labelize(status)}</option>)}</select>
          </label>
        ))}
      </div>
    </section>
  );
}

function AdminDiningResource({ rows, loading }) {
  return (
    <>
      <AdminToolbar actions={<a className="old-admin-red-btn" href={`${CUSTOMER_SITE_URL}/dining`} target="_blank" rel="noreferrer"><Eye size={16} /> Open Dining Login</a>}><span className="old-toolbar-copy">Monitor live dining sessions and table status.</span></AdminToolbar>
      {loading ? <SkeletonGrid /> : <div className="old-admin-dining-grid">{rows.map((row) => <article className="old-admin-dining-card" key={row._id}><div><span>Table</span><strong>#{row.tableNumber}</strong></div><b className={row.status === "available" ? "green" : "red"}>{row.status === "available" ? "Available" : labelize(row.status)}</b><p><strong>Capacity:</strong> {row.capacity}</p><p><strong>Area:</strong> {row.floor || "Main"}</p><p><strong>Status:</strong> {labelize(row.status)}</p><div style={{ marginTop: "1rem", paddingTop: "0.8rem", borderTop: "1px dashed var(--line)" }}><a className="primary-btn full" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.4rem", textDecoration: "none", fontSize: "0.85rem", padding: "0.5rem" }} href={`${CUSTOMER_SITE_URL}/dining?table=${row.tableNumber}`} target="_blank" rel="noreferrer"><Eye size={14} /> Open Kiosk #{row.tableNumber}</a></div></article>)}</div>}
    </>
  );
}

function AdminStaffResource({ rows, loading, openCreate, openEdit, remove, patchRow }) {
  const active = rows.filter((row) => row.status === "active" || row.isActive);
  const [filters, setFilters] = useState({ search: "", role: "", status: "" });
  const shownRows = rows.filter((row) => {
    const term = filters.search.toLowerCase();
    return (!term || [row.name, row.email, row.phone].filter(Boolean).some((value) => String(value).toLowerCase().includes(term))) && (!filters.role || row.role === filters.role) && (!filters.status || row.status === filters.status);
  });
  return (
    <>
      <AdminToolbar actions={<><button className="old-admin-red-btn" onClick={openCreate}><Plus size={16} /> Add Staff</button><button className="old-admin-purple-btn"><CalendarDays size={16} /> Schedule</button></>}>
        <input placeholder="Search staff..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} /><select value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })}><option value="">All Roles</option><option value="admin">Admin</option><option value="chef">Chef</option><option value="cashier">Cashier</option><option value="delivery_boy">Delivery boy</option></select><select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All Status</option><option value="active">Active</option><option value="on_leave">On Leave</option><option value="inactive">Inactive</option></select>
      </AdminToolbar>
      <MiniStatGrid items={[{ label: "Total Staff", value: rows.length }, { label: "Active", value: active.length, tone: "confirmed" }, { label: "On Leave", value: rows.filter((row) => row.status === "on_leave").length, tone: "pending" }, { label: "Inactive", value: rows.filter((row) => row.status === "inactive").length }]} />
      <AdminTable loading={loading} headers={["Employee", "Employee ID", "Role", "Contact", "Salary", "Status", "Actions"]}>
        {shownRows.map((row) => <tr key={row._id}><td><span className="avatar-mini">{initials(row.name)}</span><strong>{row.name}</strong><small>Hired: {shortDate(row.hireDate || row.createdAt)}</small></td><td>EMP{row.name?.slice(0, 3).toUpperCase() || "PAS"}{row._id.slice(-4)}</td><td><span className="pill">{labelize(row.role)}</span></td><td>{row.email}<small>{row.phone}</small></td><td>{money(row.hourlyRate || 0)}</td><td><button className={`status-select ${row.status || "active"}`} onClick={() => patchRow(row, `/admin/staff/${row._id}/toggle`)}>{labelize(row.status || (row.isActive ? "active" : "inactive"))}</button></td><td><AdminActionButtons row={row} onEdit={openEdit} onDelete={remove} /></td></tr>)}
      </AdminTable>
    </>
  );
}

function AdminPromotionsResource({ rows, loading, openCreate, openEdit, remove, patchRow }) {
  const [filters, setFilters] = useState({ status: "", type: "" });
  const shownRows = rows.filter((row) => {
    const now = new Date();
    const isExpired = row.endDate && new Date(row.endDate) < now;
    const status = isExpired ? "expired" : row.isActive ? "active" : "inactive";
    return (!filters.status || status === filters.status) && (!filters.type || row.type === filters.type);
  });
  return (
    <>
      <AdminToolbar actions={<button className="old-admin-red-btn" onClick={openCreate}><Plus size={16} /> Create Promotion</button>}><select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All Status</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="expired">Expired</option></select><select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}><option value="">All Types</option><option value="percentage">Percentage</option><option value="fixed">Fixed Amount</option><option value="free_item">Free Item</option></select></AdminToolbar>
      <MiniStatGrid items={[{ label: "Total Promotions", value: rows.length }, { label: "Active", value: rows.filter((row) => row.isActive).length, tone: "confirmed" }, { label: "Upcoming", value: 0, tone: "ready" }, { label: "Expired", value: rows.filter((row) => new Date(row.endDate) < new Date()).length }]} />
      {loading ? <SkeletonGrid /> : <div className="old-admin-promo-grid">{shownRows.map((row) => <article className="old-admin-promo-card" key={row._id}><header><h3>{row.name}</h3><button className={`switch ${row.isActive ? "on" : ""}`} onClick={() => patchRow(row, `/admin/promotions/${row._id}/toggle`)} /></header><p>{row.description}</p><strong>{row.type === "percentage" ? `${row.discountValue}% OFF` : `${money(row.discountValue)} OFF`}</strong><small>{shortDate(row.startDate)} - {shortDate(row.endDate)}</small>{row.minimumOrderAmount ? <small>Min. order: {money(row.minimumOrderAmount)}</small> : null}<AdminActionButtons row={row} onEdit={openEdit} onDelete={remove} /></article>)}</div>}
    </>
  );
}

function AdminReportsResource({ rows, loading, openCreate, exportRows }) {
  const [reportPeriod, setReportPeriod] = useState("today");
  const salesRows = rows.map((row) => row.summary?.sales || {}).filter(Boolean);
  const totalOrders = salesRows.reduce((sum, sales) => sum + Number(sales.orders || 0), 0);
  const totalRevenue = salesRows.reduce((sum, sales) => sum + Number(sales.revenue || 0), 0);
  const topItems = Object.values(rows.flatMap((row) => row.summary?.topItems || []).reduce((acc, item) => {
    const key = item._id || item.name || "Item";
    acc[key] ||= { name: key, quantity: 0, revenue: 0 };
    acc[key].quantity += Number(item.quantity || 0);
    acc[key].revenue += Number(item.revenue || 0);
    return acc;
  }, {})).sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, 5);
  const orderTypeTotals = rows.flatMap((row) => row.summary?.orderTypes || []).reduce((acc, item) => {
    acc[item._id || "unknown"] = (acc[item._id || "unknown"] || 0) + Number(item.orders || 0);
    return acc;
  }, {});
  const maxTypeTotal = Math.max(1, ...Object.values(orderTypeTotals));
  const latestReports = [...rows].slice(0, 7).reverse();
  const maxRevenue = Math.max(1, ...latestReports.map((row) => Number(row.summary?.sales?.revenue || 0)));

  return (
    <div className="admin-reports-page" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ background: 'linear-gradient(135deg, #1e293b, #0f172a)', padding: '24px', borderRadius: '16px', color: 'white', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px', boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.3)' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: 'white', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BarChart3 style={{ color: '#38bdf8' }} size={26} /> Sales & Analytics Intelligence
          </h2>
          <p style={{ margin: '6px 0 0 0', fontSize: '0.9rem', color: '#94a3b8' }}>Real-time revenue tracking, order fulfillment metrics, and downloadable business summaries.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <select 
            value={reportPeriod} 
            onChange={(e) => setReportPeriod(e.target.value)}
            style={{ padding: '10px 16px', borderRadius: '12px', border: '1px solid #334155', background: '#1e293b', color: 'white', fontWeight: 700, outline: 'none', cursor: 'pointer' }}
          >
            <option value="today">Today's Data</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="year">This Year</option>
          </select>
          <button type="button" onClick={openCreate} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 20px', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)' }}>
            <Plus size={18} /> Generate Report
          </button>
          <button type="button" onClick={exportRows} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 20px', background: 'linear-gradient(135deg, #3b82f6, #2563eb)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)' }}>
            <Download size={18} /> Export Sales CSV
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a' }}><DollarSign size={26} /></div>
          <div><div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Total Revenue</div><div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>{money(totalRevenue)}</div></div>
        </div>
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #eff6ff, #dbeafe)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}><ShoppingCart size={26} /></div>
          <div><div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Total Orders</div><div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>{totalOrders || rows.length}</div></div>
        </div>
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #f3e8ff, #e9d5ff)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9333ea' }}><TrendingUp size={26} /></div>
          <div><div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Avg Order Value</div><div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>{money(totalOrders ? totalRevenue / totalOrders : 0)}</div></div>
        </div>
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #fff7ed, #ffedd5)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ea580c' }}><CalendarDays size={26} /></div>
          <div><div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Generated Reports</div><div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>{rows.length}</div></div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
        <div style={{ background: '#ffffff', padding: '24px', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
          <h3 style={{ margin: '0 0 20px 0', fontSize: '1.15rem', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={20} style={{ color: '#10b981' }} /> Recent Daily Revenue Trend
          </h3>
          {latestReports.length ? (
            <div style={{ width: '100%', height: '320px', marginTop: '16px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={latestReports.map(row => ({ name: shortDate(row.createdAt), revenue: Number(row.summary?.sales?.revenue || 0) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(val) => `LKR ${val}`} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} width={80} />
                  <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }} formatter={(value) => [`LKR ${value}`, 'Revenue']} />
                  <Bar dataKey="revenue" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={50} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8' }}>
              <BarChart3 size={40} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
              <p style={{ margin: 0 }}>No sales reports available yet.</p>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div style={{ background: '#ffffff', padding: '24px', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <h3 style={{ margin: '0 0 18px 0', fontSize: '1.15rem', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Utensils size={20} style={{ color: '#3b82f6' }} /> Orders by Fulfillment Type
            </h3>
            {maxTypeTotal > 1 || Object.keys(orderTypeTotals).length > 0 ? (
              <div style={{ width: '100%', height: '240px', marginTop: '16px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Dine In", value: orderTypeTotals.dine_in || 0, fill: "#8b5cf6" },
                        { name: "Takeaway", value: orderTypeTotals.takeaway || 0, fill: "#3b82f6" },
                        { name: "Delivery", value: orderTypeTotals.delivery || 0, fill: "#f97316" }
                      ].filter(d => d.value > 0)}
                      cx="50%" cy="45%" innerRadius={60} outerRadius={85} paddingAngle={5} dataKey="value" stroke="none"
                    >
                      {[
                        { name: "Dine In", value: orderTypeTotals.dine_in || 0, fill: "#8b5cf6" },
                        { name: "Takeaway", value: orderTypeTotals.takeaway || 0, fill: "#3b82f6" },
                        { name: "Delivery", value: orderTypeTotals.delivery || 0, fill: "#f97316" }
                      ].filter(d => d.value > 0).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8' }}>No order types data yet.</div>
            )}
          </div>

          <div style={{ background: '#ffffff', padding: '24px', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '1.15rem', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Star size={20} style={{ color: '#f59e0b', fill: '#f59e0b' }} /> Top Performing Menu Items
            </h3>
            {topItems.length ? (
              <div style={{ width: '100%', height: '300px', marginTop: '16px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topItems} layout="vertical" margin={{ top: 0, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                    <XAxis type="number" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }} width={110} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }} formatter={(value, name) => [name === 'revenue' ? `LKR ${value}` : value, name === 'revenue' ? 'Revenue' : 'Quantity Sold']} />
                    <Bar dataKey="quantity" fill="#f59e0b" radius={[0, 4, 4, 0]} barSize={12} name="Quantity Sold" />
                    <Bar dataKey="revenue" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={12} name="Revenue" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p style={{ color: '#94a3b8', margin: 0 }}>No top item statistics available.</p>
            )}
          </div>
        </div>
      </div>

      <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#1e293b' }}>Generated Reports Archive</h3>
          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Showing {rows.length} reports</span>
        </div>
        {loading ? <SkeletonGrid /> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <tr>
                  <th style={{ padding: '14px 24px', fontSize: '0.85rem', fontWeight: 700, color: '#475569' }}>Report ID</th>
                  <th style={{ padding: '14px 24px', fontSize: '0.85rem', fontWeight: 700, color: '#475569' }}>Type</th>
                  <th style={{ padding: '14px 24px', fontSize: '0.85rem', fontWeight: 700, color: '#475569' }}>Generated Date</th>
                  <th style={{ padding: '14px 24px', fontSize: '0.85rem', fontWeight: 700, color: '#475569', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '16px 24px', fontWeight: 800, color: '#1e293b' }}>{row.reportNumber || 'REP-001'}</td>
                    <td style={{ padding: '16px 24px' }}>
                      <span style={{ padding: '4px 12px', borderRadius: '20px', background: '#eff6ff', color: '#2563eb', fontWeight: 700, fontSize: '0.8rem', textTransform: 'capitalize' }}>
                        {labelize(row.type || 'daily')}
                      </span>
                    </td>
                    <td style={{ padding: '16px 24px', color: '#64748b', fontWeight: 600 }}>{shortDate(row.createdAt)}</td>
                    <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                      <a 
                        href={`${API_URL}/admin/reports/${row._id}/pdf`} 
                        target="_blank" 
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: '#f1f5f9', color: '#334155', textDecoration: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '0.8rem', border: '1px solid #cbd5e1' }}
                      >
                        <Download size={14} /> Download PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}


function AdminReviewsResource({ rows, loading, openCreate, openEdit, remove, refresh }) {
  const { notify } = useApp();
  const [filters, setFilters] = useState({ status: "all", search: "", rating: "" });

  const shownRows = rows.filter((row) => {
    const matchesStatus = filters.status === "all" || row.status === filters.status;
    const matchesSearch = !filters.search || [row.name, row.comment].filter(Boolean).some(v => String(v).toLowerCase().includes(filters.search.toLowerCase()));
    const matchesRating = !filters.rating || Number(row.rating) === Number(filters.rating);
    return matchesStatus && matchesSearch && matchesRating;
  });

  const totalReviews = rows.length;
  const approvedCount = rows.filter(r => r.status === "approved").length;
  const pendingCount = rows.filter(r => r.status === "pending").length;
  const rejectedCount = rows.filter(r => r.status === "rejected").length;
  const avgRating = totalReviews ? (rows.reduce((sum, r) => sum + Number(r.rating || 5), 0) / totalReviews).toFixed(1) : "5.0";
  const fiveStarCount = rows.filter(r => Number(r.rating) === 5).length;

  async function handleStatusChange(row, newStatus) {
    try {
      await api(`/admin/reviews/${row._id}`, { method: "PUT", body: { status: newStatus } });
      notify(`Review marked as ${newStatus}`);
      if (refresh) refresh();
    } catch (err) {
      notify(err.message || "Failed to update review status");
    }
  }

  return (
    <div className="admin-reviews-page" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ background: 'linear-gradient(135deg, #1e293b, #0f172a)', padding: '24px', borderRadius: '16px', color: 'white', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px', boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.3)' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: 'white', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Star style={{ color: '#f59e0b', fill: '#f59e0b' }} size={26} /> Customer Reviews & Ratings
          </h2>
          <p style={{ margin: '6px 0 0 0', fontSize: '0.9rem', color: '#94a3b8' }}>Manage user feedback, approve testimonials, and curate restaurant reputation.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #fef3c7, #fde68a)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d97706' }}><Star size={26} style={{ fill: '#d97706' }} /></div>
          <div><div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Average Rating</div><div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>{avgRating} <span style={{ fontSize: '1rem', color: '#f59e0b' }}>★</span></div></div>
        </div>
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #eff6ff, #dbeafe)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}><MessageSquare size={26} /></div>
          <div><div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Total Reviews</div><div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>{totalReviews}</div></div>
        </div>
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #fef9c3, #fef08a)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ca8a04' }}><AlertCircle size={26} /></div>
          <div><div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Pending Approval</div><div style={{ fontSize: '1.6rem', fontWeight: 900, color: pendingCount > 0 ? '#ca8a04' : '#1e293b' }}>{pendingCount}</div></div>
        </div>
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
          <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a' }}><ThumbsUp size={26} /></div>
          <div><div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>5-Star Ratings</div><div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#1e293b' }}>{fiveStarCount}</div></div>
        </div>
      </div>

      <div style={{ background: '#ffffff', padding: '16px 20px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `All (${totalReviews})`, color: '#334155' },
            { id: 'pending', label: `Pending (${pendingCount})`, color: '#ca8a04', highlight: pendingCount > 0 },
            { id: 'approved', label: `Approved (${approvedCount})`, color: '#16a34a' },
            { id: 'rejected', label: `Rejected (${rejectedCount})`, color: '#dc2626' }
          ].map(tab => (
            <button 
              key={tab.id} 
              type="button" 
              onClick={() => setFilters({ ...filters, status: tab.id })}
              style={{
                padding: '8px 16px',
                borderRadius: '10px',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
                background: filters.status === tab.id ? tab.color : '#f8fafc',
                color: filters.status === tab.id ? '#ffffff' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s ease',
                boxShadow: filters.status === tab.id ? '0 2px 6px rgba(0,0,0,0.15)' : 'none'
              }}
            >
              {tab.label}
              {tab.highlight && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: filters.status === tab.id ? '#ffffff' : '#ef4444', display: 'inline-block' }} />}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '12px', flex: '1 1 280px', justifyContent: 'flex-end' }}>
          <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: '320px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input 
              type="text" 
              placeholder="Search reviewer or content..." 
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', outline: 'none' }}
            />
          </div>
          <select 
            value={filters.rating} 
            onChange={(e) => setFilters({ ...filters, rating: e.target.value })}
            style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600, color: '#334155', outline: 'none', cursor: 'pointer' }}
          >
            <option value="">All Stars</option>
            <option value="5">5 Stars ★★★★★</option>
            <option value="4">4 Stars ★★★★</option>
            <option value="3">3 Stars ★★★</option>
            <option value="2">2 Stars ★★</option>
            <option value="1">1 Star ★</option>
          </select>
        </div>
      </div>

      {loading ? <SkeletonGrid /> : shownRows.length === 0 ? (
        <div style={{ background: '#ffffff', padding: '60px 20px', borderRadius: '16px', border: '1px dashed #cbd5e1', textAlign: 'center' }}>
          <MessageSquare size={48} style={{ color: '#cbd5e1', margin: '0 auto 16px' }} />
          <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#334155' }}>No reviews match your filter</h3>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '6px' }}>Try adjusting your search query or status tab above.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '20px' }}>
          {shownRows.map((row) => {
            const urls = Array.isArray(row.images) ? row.images.map((img) => typeof img === "string" ? img : img.url).filter(Boolean) : [];
            const ratingNum = Number(row.rating || 5);
            const statusColor = row.status === 'approved' ? { bg: '#dcfce7', text: '#15803d', border: '#86efac', icon: CheckCircle } : row.status === 'rejected' ? { bg: '#fee2e2', text: '#b91c1c', border: '#fca5a5', icon: XCircle } : { bg: '#fef9c3', text: '#a16207', border: '#fde047', icon: AlertCircle };
            const StatusIcon = statusColor.icon;

            return (
              <div key={row._id} style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '22px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.03)', transition: 'transform 0.2s ease, box-shadow 0.2s ease' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)', color: 'white', fontWeight: 800, fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(59, 130, 246, 0.3)' }}>
                        {initials(row.name || "Customer")}
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#1e293b' }}>{row.name || "Anonymous Customer"}</h4>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{shortDate(row.createdAt)}</span>
                      </div>
                    </div>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 10px', borderRadius: '20px', background: statusColor.bg, color: statusColor.text, border: `1px solid ${statusColor.border}`, fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase' }}>
                      <StatusIcon size={13} /> {row.status || 'pending'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '3px', marginBottom: '12px' }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={16} style={{ fill: star <= ratingNum ? '#f59e0b' : '#e2e8f0', color: star <= ratingNum ? '#f59e0b' : '#e2e8f0' }} />
                    ))}
                  </div>

                  <p style={{ margin: 0, fontSize: '0.95rem', color: '#334155', lineHeight: '1.5', background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', borderLeft: '3px solid #cbd5e1', fontStyle: 'italic' }}>
                    "{row.comment || 'No written comment provided.'}"
                  </p>

                  {urls.length > 0 && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                      {urls.map((url, i) => (
                        <a key={i} href={url} target="_blank" rel="noreferrer">
                          <img src={url} alt="Review attachment" style={{ width: '56px', height: '56px', borderRadius: '8px', objectFit: 'cover', border: '1px solid #cbd5e1' }} />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ paddingTop: '16px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {row.status !== 'approved' && (
                      <button 
                        type="button" 
                        onClick={() => handleStatusChange(row, 'approved')}
                        style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', background: '#10b981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                      >
                        <Check size={14} /> Approve
                      </button>
                    )}
                    {row.status !== 'rejected' && (
                      <button 
                        type="button" 
                        onClick={() => handleStatusChange(row, 'rejected')}
                        style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                      >
                        <X size={14} /> Reject
                      </button>
                    )}
                    {row.status !== 'pending' && (
                      <button 
                        type="button" 
                        onClick={() => handleStatusChange(row, 'pending')}
                        style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', background: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '8px', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer' }}
                      >
                        Pending
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button type="button" onClick={() => remove(row)} title="Delete Review" style={{ padding: '6px', background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '6px', cursor: 'pointer' }}><Trash2 size={15} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AdminContactResource({ rows, loading, openEdit, remove, postRow, refresh }) {
  const [filters, setFilters] = useState({ status: "", type: "" });
  const shownRows = rows.filter((row) => {
    const status = row.status === "replied" ? "replied" : row.isRead ? "read" : "unread";
    const type = String(row.subject || "").toLowerCase();
    return (!filters.status || status === filters.status) && (!filters.type || type.includes(filters.type));
  });
  return (
    <>
      <AdminToolbar actions={<button className="old-admin-blue-btn" onClick={() => api("/admin/contact/mark-all-read").then(refresh)}><Check size={16} /> Mark All as Read</button>}><select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="">All Messages</option><option value="unread">Unread</option><option value="read">Read</option><option value="replied">Replied</option></select><select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}><option value="">All Types</option><option value="general">General</option><option value="reservation">Reservation</option><option value="feedback">Feedback</option><option value="complaint">Complaint</option></select></AdminToolbar>
      <MiniStatGrid items={[{ label: "Total Messages", value: rows.length }, { label: "Unread", value: rows.filter((row) => !row.isRead).length, tone: "cancelled" }, { label: "Read", value: rows.filter((row) => row.isRead && row.status !== "replied").length, tone: "ready" }, { label: "Replied", value: rows.filter((row) => row.status === "replied").length, tone: "confirmed" }]} />
      {loading ? <SkeletonGrid /> : <div className="old-contact-list">{shownRows.map((row) => <article className={!row.isRead ? "unread" : ""} key={row._id}><div><h3>{row.name}</h3>{!row.isRead && <b>New</b>}{row.status === "replied" && <b className="green">Replied</b>}<p>{row.email}</p><small>{row.phone}</small><p>{row.message}</p></div><div><span className="pill">{row.subject || "general"}</span><small>{shortDate(row.createdAt)}</small><AdminActionButtons row={row} onEdit={openEdit} onDelete={remove} onView={() => postRow(row, `/admin/contact/${row._id}/reply`, { reply: "Thank you for contacting PaSSSna. We will follow up shortly." })} /></div></article>)}</div>}
    </>
  );
}

function AdminTable({ headers, children, loading }) {
  if (loading) return <SkeletonGrid />;
  return <div className="old-admin-table-wrap"><table><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

function labelize(value = "") {
  return String(value || "").replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function shortDate(value) {
  if (!value) return "N/A";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "2-digit" });
}

function initials(name = "PaSSSna") {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function adminFields(resource) {
  const map = {
    menu: ["name", "slug", "category", "foodType", "shortDescription", "description", "basePrice", "preparationTime", "image", "flavorsJson", "sizesJson", "variantImagesJson", "isAvailable", "isFastMoving", "isRecommended", "isCustomizable"],
    orders: ["customerName", "customerPhone", "customerEmail", "orderType", "tableNumber", "name", "amount", "paymentMethod", "specialInstructions", "status"],
    reservations: ["customerName", "customerEmail", "customerPhone", "reservationDate", "reservationTime", "numberOfPeople", "tableCount", "tableNumbers", "specialRequests", "status"],
    inventory: ["name", "category", "currentQuantity", "minimumQuantity", "maxStock", "unit", "costPerUnit", "supplierName", "supplierContact", "expiryDate"],
    tables: ["tableNumber", "capacity", "type", "status", "location", "floor", "position"],
    staff: ["name", "email", "phone", "role", "department", "status", "hourlyRate", "hireDate", "emergencyContact"],
    promotions: ["promoCode", "name", "description", "type", "discountValue", "minimumOrderAmount", "maximumUses", "usesPerCustomer", "startDate", "endDate", "image", "isActive", "isVisible"],
    reviews: ["name", "rating", "comment", "status"],
    contact: ["name", "email", "subject", "message", "status"],
    reports: ["title", "type", "dateRange", "generatedAt"]
  };
  return map[resource] || ["name"];
}

function defaultAdminForm(resource) {
  const form = Object.fromEntries(adminFields(resource).map((field) => {
    const defaults = { orderType: "dine_in", paymentMethod: "cash", type: resource === "reports" ? "daily" : "regular", reservationDate: new Date().toISOString().slice(0, 10), reservationTime: "19:00", numberOfPeople: 2, tableCount: 1, tableNumbers: [], items: [], amount: 0, rating: 5, status: resource === "reviews" ? "approved" : resource === "staff" ? "active" : resource === "tables" ? "available" : "pending", isAvailable: true, isActive: true, isVisible: true, basePrice: 0, preparationTime: 15, foodType: "non_vegetarian", flavorsJson: "[]", sizesJson: "[]", variantImagesJson: "[]" };
    return [field, defaults[field] ?? ""];
  }));
  if (resource === "menu") Object.assign(form, { flavors: [], sizes: [], variantImages: [] });
  if (resource === "tables") form.position = { x: 80, y: 80 };
  return form;
}

function adminValueForField(row, field) {
  if (field === "flavorsJson") return JSON.stringify(row.flavors || [], null, 2);
  if (field === "sizesJson") return JSON.stringify(row.sizes || [], null, 2);
  if (field === "variantImagesJson") return JSON.stringify(row.variantImages || [], null, 2);
  if (field === "image") return row.image || "";
  if (field === "position") return row.position || { x: 0, y: 0 };
  return row[field] ?? "";
}

function safeJson(value, fallback) {
  if (!value) return fallback;
  if (Array.isArray(value) || typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function prepareAdminPayload(resource, form) {
  if (resource === "orders") {
    const items = (form.items || []).filter((item) => item.name && Number(item.quantity || 1) > 0);
    return {
      ...form,
      tableNumber: form.tableNumber ? Number(form.tableNumber) : undefined,
      amount: Number(form.amount || 0),
      items: items.length ? items.map((item) => ({ ...item, quantity: Number(item.quantity || 1), price: Number(item.price || 0) })) : undefined
    };
  }
  if (resource === "reservations") {
    return {
      ...form,
      numberOfPeople: Number(form.numberOfPeople || 1),
      tableCount: Number(form.tableCount || 1),
      tableNumbers: (form.tableNumbers || []).map(Number)
    };
  }
  if (["inventory", "tables", "staff", "promotions"].includes(resource)) {
    const numeric = ["currentQuantity", "minimumQuantity", "maxStock", "costPerUnit", "tableNumber", "capacity", "hourlyRate", "discountValue", "minimumOrderAmount", "maximumUses", "usesPerCustomer"];
    const payload = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, numeric.includes(key) ? Number(value || 0) : value]));
    if (resource === "tables") {
      payload.position = {
        x: Number(form.position?.x || 0),
        y: Number(form.position?.y || 0)
      };
    }
    return payload;
  }
  if (resource !== "menu") return form;
  const { flavorsJson, sizesJson, variantImagesJson, flavors, sizes, variantImages, ...rest } = form;
  return {
    ...rest,
    basePrice: Number(rest.basePrice || 0),
    preparationTime: Number(rest.preparationTime || 15),
    flavors: Array.isArray(flavors) ? flavors : safeJson(flavorsJson, []),
    sizes: Array.isArray(sizes) ? sizes : safeJson(sizesJson, []),
    variantImages: Array.isArray(variantImages) ? variantImages : safeJson(variantImagesJson, [])
  };
}

function AdminFormField({ resource, field, form, setForm }) {
  const { notify } = useApp();
  const value = form[field];
  const isJson = field.endsWith("Json");
  const isBool = typeof value === "boolean" || field.startsWith("is");
  const label = field.replace(/Json$/, "").replace(/([A-Z])/g, " $1");
  async function uploadImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    body.append("kind", resource === "menu" ? "menu" : field === "image" ? "gallery" : resource);
    body.append("folder", `passsna/${resource}/${field}`);
    body.append("saveAsset", "true");
    body.append("title", `${resource} ${field}`);
    const uploaded = await api("/upload", { method: "POST", body });
    setForm({ ...form, [field]: uploaded.asset?.image || { url: uploaded.url, publicId: uploaded.publicId, alt: file.name } });
    notify("Image uploaded to Cloudinary adapter");
  }
  if (field === "image") {
    return (
      <label className="field-label image-field">{label}
        <SmartImage image={value} alt={value?.alt || "Uploaded"} sizes="160px" />
        <input type="file" accept="image/*" onChange={uploadImage} />
        <input placeholder="Image URL" value={value?.url || ""} onChange={(e) => setForm({ ...form, image: { ...(value || {}), url: e.target.value } })} />
      </label>
    );
  }
  if (isJson) {
    return <label className="field-label wide-field">{label}<textarea value={value || ""} onChange={(e) => setForm({ ...form, [field]: e.target.value })} /></label>;
  }
  if (isBool) {
    return <label className="check-field"><input type="checkbox" checked={Boolean(value)} onChange={(e) => setForm({ ...form, [field]: e.target.checked })} /> {label}</label>;
  }
  const selectOptions = {
    menu: { category: ["appetizer", "main_course", "dessert", "beverage", "special"], foodType: ["vegetarian", "vegan", "non_vegetarian"] },
    orders: { status: ["pending", "confirmed", "preparing", "ready", "served", "completed", "cancelled"], orderType: ["dine_in", "takeaway", "delivery"], paymentMethod: ["cash", "card", "online", "cash_on_delivery"] },
    reservations: { status: ["pending", "confirmed", "rejected", "seated", "completed", "cancelled", "no_show"] },
    tables: { status: ["available", "reserved", "occupied", "cleaning", "maintenance"], type: ["indoor", "outdoor", "private_room", "bar"] },
    staff: { status: ["active", "inactive", "on_leave", "terminated"], role: ["admin", "manager", "chef", "waiter", "bartender", "host", "cashier", "delivery_boy"] },
    promotions: { type: ["percentage", "fixed", "free_item", "bogo"] },
    reviews: { status: ["pending", "approved", "rejected"], rating: [5, 4, 3, 2, 1] }
  };
  const options = selectOptions[resource]?.[field];
  if (options) {
    if (field === "category") {
      return (
        <label className="field-label">
          {label}
          <input 
            type="text" 
            list={`datalist-${resource}-${field}`} 
            value={value || ""} 
            onChange={(e) => setForm({ ...form, [field]: e.target.value })} 
            placeholder={`Type or select ${labelize(field)}`} 
          />
          <datalist id={`datalist-${resource}-${field}`}>
            {options.map((option) => <option key={option} value={option}>{labelize(option)}</option>)}
          </datalist>
        </label>
      );
    }
    return <label className="field-label">{label}<select value={value || options[0]} onChange={(e) => setForm({ ...form, [field]: e.target.value })}>{options.map((option) => <option key={option} value={option}>{labelize(option)}</option>)}</select></label>;
  }
  if (["description", "message"].includes(field)) {
    return <label className="field-label wide-field">{label}<textarea value={value || ""} onChange={(e) => setForm({ ...form, [field]: e.target.value })} /></label>;
  }
  const numberFields = ["basePrice", "preparationTime", "amount", "numberOfPeople", "tableCount", "tableNumber", "currentQuantity", "minimumQuantity", "maxStock", "costPerUnit", "capacity", "hourlyRate", "discountValue", "minimumOrderAmount", "maximumUses", "usesPerCustomer", "rating"];
  const inputType = numberFields.includes(field) ? "number" : field.toLowerCase().includes("date") ? "date" : field.toLowerCase().includes("email") ? "email" : "text";
  return <label className="field-label">{label}<input type={inputType} placeholder={label} value={value || ""} onChange={(e) => setForm({ ...form, [field]: e.target.value })} /></label>;
}

function ResponsiveTable({ rows, onEdit, onDelete }) {
  const keys = Object.keys(rows[0] || {}).filter((k) => !["_id", "__v"].includes(k)).slice(0, 6);
  if (!rows.length) return <EmptyState icon={<Settings />} title="No records yet" />;
  return <div className="table-wrap"><table><thead><tr>{keys.map((k) => <th key={k}>{k}</th>)}<th>Actions</th></tr></thead><tbody>{rows.map((row) => <tr key={row._id}>{keys.map((k) => <td key={k}>{formatCell(row[k])}</td>)}<td><button className="icon-btn" onClick={() => onEdit(row)}><Settings size={16} /></button><button className="icon-btn danger" onClick={() => onDelete(row)}><Trash2 size={16} /></button></td></tr>)}</tbody></table></div>;
}

function Stats({ items }) {
  return <div className="stats-grid">{items.map(([label, value, icon]) => <div className="stat" key={label}>{icon}<span>{label}</span><strong>{value}</strong></div>)}</div>;
}

function QuickLinks({ links }) {
  return <div className="quick-links">{links.map(([label, href]) => <Link key={label} to={APP_TARGET === "admin" ? href.replace(/^\/admin/, "") || "/" : href}>{label}</Link>)}</div>;
}

function StatusPanel({ item, icon }) {
  return <article className="status-panel">{icon || <ShieldCheck />}<div><h3>{item.orderNumber || item.reservationNumber || item.name || item.promoCode || "Record"}</h3><p>Status: {item.status || item.paymentStatus || "active"}</p><small>{item.createdAt && new Date(item.createdAt).toLocaleString()}</small></div></article>;
}

function PageTitle({ title, text }) {
  return (
    <div className="page-header-title">
      <button className="back-link" onClick={() => history.length > 1 && history.back()} aria-label="Go back">
        <ArrowLeft size={14} /> Back
      </button>
      <h1 style={{
        fontSize: "clamp(3.2rem, 5vw, 4.5rem)",
        fontWeight: 850,
        letterSpacing: "-0.03em",
        lineHeight: 1.1,
        paddingBottom: "0.1em",
        margin: "0 0 10px",
        backgroundImage: "linear-gradient(135deg, var(--ink), #4a3629)",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        WebkitTextFillColor: "transparent",
        color: "transparent"
      }}>{title}</h1>
      {text && <p className="page-title-desc">{text}</p>}
    </div>
  );
}

function EmptyState({ icon, title, action }) {
  return <div className="empty-state">{icon}<h2>{title}</h2>{action}</div>;
}

function ErrorNotice({ title = "Could not load", message = "Please try again." }) {
  return <div className="error-notice"><Info size={22} /><h2>{title}</h2><p>{message}</p></div>;
}

function SkeletonGrid() {
  return (
    <div style={{ minHeight: "45vh", display: "flex", justifyContent: "center", alignItems: "center", width: "100%" }}>
      <div className="spinner-balls">
        <div></div>
        <div></div>
      </div>
    </div>
  );
}

function formatCell(value) {
  if (value == null) return "-";
  if (typeof value === "object") return value.name || value.email || value.url || JSON.stringify(value).slice(0, 40);
  return String(value).slice(0, 80);
}

if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}
createRoot(document.getElementById("root")).render(<AppErrorBoundary><AppProvider /></AppErrorBoundary>);
