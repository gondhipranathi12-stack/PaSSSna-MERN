import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Check, ChevronRight, ChevronDown, Clock, CreditCard, Crown, Flame, Gift, Home,
  MessageSquare, Minus, Plus, Search, Send, ShoppingCart, SlidersHorizontal, Sparkles, Star, Utensils, X
} from "lucide-react";
import { useApp } from "../utils/appContext.jsx";
import { Seo, SmartImage, money, categoryLabel, normalizeMenuCategory, menuCategoryHref } from "../utils/helpers.jsx";
import { api, useAsync } from "../utils/api.js";
import { ErrorNotice, SkeletonGrid } from "../utils/components.jsx";
import { Section, CardGrid } from "./HomePage.jsx";

function closestMenuName(input, items = []) {
  const query = input.toLowerCase();
  let best = null;
  for (const item of items) {
    const name = String(item.name || "").toLowerCase();
    if (!name) continue;
    const words = name.split(/\s+/).filter(Boolean);
    const candidates = [
      name.slice(0, Math.max(query.length, 3)),
      ...words,
      ...words.map((word) => word.slice(0, Math.max(query.length, 3)))
    ];
    const score = Math.min(...candidates.map((candidate) => simpleDistance(query, candidate)));
    if (!best || score < best.score) best = { score, name: item.name };
  }
  return best && best.score <= Math.max(2, Math.floor(query.length / 2)) ? best.name : "";
}

function simpleDistance(a = "", b = "") {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
}

function legacyCategoryFromPath(value = "") {
  const key = normalizeMenuCategory(String(value).replaceAll("-", "_"));
  return ["appetizer", "main", "dessert", "drink", "special"].includes(key) ? key : "";
}

function MenuPage() {
  const { addCart } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("popular");
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const [showFloatingFilters, setShowFloatingFilters] = useState(false);
  const [filters, setFilters] = useState({ foodType: "all", maxPrice: 5000, fastOnly: false, customOnly: false });

  useEffect(() => {
    function handleClickOutside(event) {
      if (categoryDropdownOpen && dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setCategoryDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [categoryDropdownOpen]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQuery(params.get("search") || "");
    setCategory(normalizeMenuCategory(params.get("category") || "all"));
  }, [location.search]);
  useEffect(() => {
    const onScroll = () => setShowFloatingFilters(window.scrollY > 420);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  function chooseCategory(nextCategory) {
    const next = normalizeMenuCategory(nextCategory);
    setCategory(next);
    setCategoryOpen(false);
    const params = new URLSearchParams(location.search);
    if (next === "all") params.delete("category");
    else params.set("category", next);
    const search = params.toString();
    navigate(search ? `/menu?${search}` : "/menu");
  }
  function clearMenuFilters() {
    setFilters({ foodType: "all", maxPrice: 5000, fastOnly: false, customOnly: false });
    setCategory("all");
    setQuery("");
    navigate("/menu");
  }
  const { data, loading, error } = useAsync(() => api(`/menu?search=${encodeURIComponent(query)}&category=${category}&sort=${sort}&limit=60`), [query, category, sort]);
  const categories = [
    ["all", "All Items", <Star size={18} />],
    ["appetizer", "Appetizers", <Flame size={18} />],
    ["main", "Main Course", <Utensils size={18} />],
    ["dessert", "Desserts", <Gift size={18} />],
    ["drink", "Drinks", <CreditCard size={18} />],
    ["special", "Specials", <Crown size={18} />]
  ];
  const activeCategory = categories.find(([key]) => key === category) || categories[0];
  const rawItems = data?.items || [];
  const filteredItems = rawItems.filter((item) => {
    const price = Number(item.currentPrice || item.offerPrice || item.basePrice || 0);
    const matchesFood = filters.foodType === "all" || item.foodType === filters.foodType;
    const matchesFast = !filters.fastOnly || item.isFastMoving;
    const matchesCustom = !filters.customOnly || item.isCustomizable;
    const matchesPrice = price <= Number(filters.maxPrice || 5000);
    return matchesFood && matchesFast && matchesCustom && matchesPrice;
  });
  const total = filteredItems.length;
  const activeFilterCount = [
    category !== "all",
    Boolean(query),
    filters.foodType !== "all",
    filters.fastOnly,
    filters.customOnly,
    Number(filters.maxPrice || 5000) < 5000
  ].filter(Boolean).length;
  function handleSearchChange(event) {
    const newQuery = event.target.value;
    setQuery(newQuery);
    const params = new URLSearchParams(location.search);
    if (newQuery.trim()) params.set("search", newQuery.trim());
    else params.delete("search");
    if (category !== "all") params.set("category", category);
    else params.delete("category");
    navigate(params.toString() ? `/menu?${params.toString()}` : "/menu", { replace: true });
  }
  function submitMenuSearch(event) {
    event.preventDefault();
    handleSearchChange({ target: { value: query } });
  }
  return (
    <main>
      <Seo title="Menu" description="Browse PaSSSna menu items, filter by category, compare prices, and add Sri Lankan-inspired dishes to your cart." image="/home-special-platter.jpg" />
      <MenuFilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        filters={filters}
        setFilters={setFilters}
        categories={categories}
        category={category}
        setCategory={chooseCategory}
        sort={sort}
        setSort={setSort}
        onClear={clearMenuFilters}
      />
      <section className="menu-hero">
        <div className="menu-hero-title">
          <h1>Our Menu</h1>
          <p>{query ? `Showing results for "${query}"` : "Fresh PaSSSna favourites, filtered fast and ready to order."}</p>
        </div>
        <form className="menu-search-panel" onSubmit={submitMenuSearch}>
          <Search size={18} />
          <input value={query} onChange={handleSearchChange} placeholder="Search dishes, drinks, desserts..." aria-label="Search menu" autoComplete="off" />
          {query && <button type="button" className="search-clear" onClick={() => handleSearchChange({ target: { value: "" } })} aria-label="Clear menu search"><X size={16} /></button>}
          <button aria-label="Search menu"><ChevronRight size={17} /></button>
        </form>
      </section>
      <section className="menu-shell">
        <div className="menu-toolbar">
          <button className="filter-toggle" onClick={() => setFilterOpen(true)}><SlidersHorizontal size={18} /> Filters{activeFilterCount > 0 && <span>{activeFilterCount}</span>}</button>
          
          <div className="category-dropdown-wrapper" ref={dropdownRef}>
            <button 
              className="category-dropdown-btn" 
              onClick={() => setCategoryDropdownOpen(!categoryDropdownOpen)}
            >
              {activeCategory[2]} {activeCategory[1]}
              <ChevronDown size={16} className={categoryDropdownOpen ? "rotate" : ""} />
            </button>
            <AnimatePresence>
              {categoryDropdownOpen && (
                <motion.div 
                  className="category-popover"
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ type: "spring", damping: 28, stiffness: 380, mass: 0.6 }}
                >
                  {categories.map(([key, label, icon]) => (
                    <button 
                      key={key}
                      className={category === key ? "active" : ""} 
                      onClick={() => { chooseCategory(key); setCategoryDropdownOpen(false); }}
                    >
                      {icon} {label}
                      {category === key && <Check size={14} className="check-icon" />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <label className="sort-select">Sort by:
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="popular">Most Popular</option>
              <option value="price_low">Price Low to High</option>
              <option value="price_high">Price High to Low</option>
              <option value="newest">Newest</option>
            </select>
          </label>
        </div>
        <div className="result-sort">
          <p>Showing <b>{total ? `1-${Math.min(total, filteredItems.length)}` : "0"}</b> of <b>{total}</b> items</p>
          <div className="active-filter-strip">
            {query && <button type="button" onClick={() => { setQuery(""); navigate(category !== "all" ? `/menu?category=${category}` : "/menu"); }}><Search size={13} /> {query} <X size={12} className="chip-remove" /></button>}
            {category !== "all" && <button type="button" onClick={() => chooseCategory("all")}>{activeCategory[2]} {activeCategory[1]} <X size={12} className="chip-remove" /></button>}
            {filters.foodType !== "all" && <button type="button" onClick={() => setFilters((current) => ({ ...current, foodType: "all" }))}>{filters.foodType.replaceAll("_", " ")} <X size={12} className="chip-remove" /></button>}
            {filters.fastOnly && <button type="button" onClick={() => setFilters((current) => ({ ...current, fastOnly: false }))}><Flame size={13} /> Fast <X size={12} className="chip-remove" /></button>}
            {filters.customOnly && <button type="button" onClick={() => setFilters((current) => ({ ...current, customOnly: false }))}><Sparkles size={13} /> Custom <X size={12} className="chip-remove" /></button>}
            {Number(filters.maxPrice || 5000) < 5000 && <button type="button" onClick={() => setFilters((current) => ({ ...current, maxPrice: 5000 }))}>Under {money(filters.maxPrice)} <X size={12} className="chip-remove" /></button>}
          </div>
        </div>
        {showFloatingFilters && <button className="floating-filter" onClick={() => setFilterOpen(true)}><SlidersHorizontal size={17} /><span>{activeFilterCount || ""}</span></button>}
        {error ? <ErrorNotice title="Menu could not load" message={error.message} /> : loading ? <SkeletonGrid /> : !filteredItems.length && !query && category === "all" ? <p className="empty-copy">No menu items available right now.</p> : !filteredItems.length ? <p className="empty-copy">No items match your search. Try different filters or keywords.</p> : <CardGrid items={filteredItems} />}
        {!error && !!data?.offers?.length && <Section title="Special Offers">
          <div className="offer-grid">{data.offers.map((item) => <Offer item={item} addCart={addCart} key={item._id} />)}</div>
        </Section>}
      </section>
    </main>
  );
}

function MenuFilterDrawer({ open, onClose, filters, setFilters, categories, category, setCategory, sort, setSort, onClear }) {
  const update = (patch) => setFilters((current) => ({ ...current, ...patch }));
  const activeCount = [
    category !== "all",
    filters.foodType !== "all",
    filters.fastOnly,
    filters.customOnly,
    Number(filters.maxPrice || 5000) < 5000
  ].filter(Boolean).length;
  return (
    <AnimatePresence>
      {open && (
        <div className="filter-layer open">
          <motion.button
            className="filter-backdrop"
            onClick={onClose}
            aria-label="Close filters"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
          <motion.aside
            className="filter-drawer"
            role="dialog"
            aria-modal="true"
            initial={{ x: "-100%", opacity: 0.5 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "-100%", opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
          >
            <div className="drawer-head">
              <div className="drawer-head-left">
                <button type="button" className="drawer-back" onClick={onClose} aria-label="Go back"><ArrowLeft size={20} /></button>
                <div><b>Menu Filters</b><span>{activeCount ? `${activeCount} active filter${activeCount > 1 ? "s" : ""}` : "Fine tune your cravings"}</span></div>
              </div>
              <div className="drawer-head-actions">
                <button type="button" className="mini-clear" onClick={onClear}>Clear</button>
              </div>
            </div>
            <label className="field-label">Food Type
              <div className="filter-chips">
                {["all", "non_vegetarian", "vegetarian", "vegan"].map((type) => (
                  <button type="button" className={filters.foodType === type ? "active" : ""} onClick={() => update({ foodType: type })} key={type}>
                    {type.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
            </label>
            <label className="field-label drawer-range">Max Price <strong>{money(filters.maxPrice)}</strong>
              <input type="range" min="300" max="5000" step="100" value={filters.maxPrice} onChange={(event) => update({ maxPrice: Number(event.target.value) })} />
            </label>
            <div className="drawer-checks">
              <label><input type="checkbox" checked={filters.fastOnly} onChange={(event) => update({ fastOnly: event.target.checked })} /> Fast moving only</label>
              <label><input type="checkbox" checked={filters.customOnly} onChange={(event) => update({ customOnly: event.target.checked })} /> Customizable meals</label>
            </div>
            <div className="drawer-divider" />
            <div className="drawer-list">
              <b>Categories</b>
              {categories.map(([key, label, icon]) => (
                <button type="button" className={category === key ? "active" : ""} onClick={() => setCategory(key)} key={key}>{icon}{label}</button>
              ))}
            </div>
            <label className="field-label">Sort
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="popular">Most Popular</option>
                <option value="price_low">Price Low to High</option>
                <option value="price_high">Price High to Low</option>
                <option value="newest">Newest</option>
              </select>
            </label>
            <button className="drawer-apply" onClick={onClose}><Check size={16} /> Apply</button>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

function Offer({ item, addCart }) {
  return (
    <div className="offer">
      {item.image?.url ? (
        <div className="offer-thumb">
          <SmartImage image={item.image} alt={item.image.alt || item.name} sizes="80px" />
        </div>
      ) : (
        <Gift />
      )}
      <div><h3>{item.name}</h3><p>{item.description}</p><strong>{money(item.offerPrice || item.basePrice)}</strong></div>
      <button className="primary-btn compact" onClick={() => addCart(item)}>Grab</button>
    </div>
  );
}

function MenuDetailPage() {
  const { id } = useParams();
  const { addCart, notify, user } = useApp();
  const navigate = useNavigate();
  const legacyCategory = legacyCategoryFromPath(id);
  const { data, loading, error } = useAsync(() => legacyCategory ? Promise.resolve(null) : api(`/menu/${id}`), [id, legacyCategory]);
  const [flavor, setFlavor] = useState("");
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState("");
  const [review, setReview] = useState({ rating: 5, comment: "" });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewImages, setReviewImages] = useState([]);
  useEffect(() => {
    if (legacyCategory) navigate(menuCategoryHref(legacyCategory), { replace: true });
  }, [legacyCategory, navigate]);
  useEffect(() => {
    if (!loading && data?.item) {
      window.scrollTo(0, 0);
    }
  }, [loading, data]);
  if (legacyCategory) return <main className="page-shell narrow"><Seo title="Menu" description="Opening filtered PaSSSna menu." noIndex /><SkeletonGrid /></main>;
  if (loading) return <main className="page-shell"><Seo title="Menu Item" description="Loading PaSSSna menu item details." /><SkeletonGrid /></main>;
  if (error || !data?.item) {
    return <main className="page-shell narrow"><Seo title="Menu item unavailable" description="This PaSSSna menu item could not be loaded." noIndex /><ErrorNotice title="Item details could not load" message={error?.message || "This menu item is unavailable."} /></main>;
  }
  const item = data.item;
  const selectedSize = item.sizes?.find((s) => s.name === size) || item.sizes?.[0];
  const selectedFlavor = item.flavors?.find((f) => f.name === flavor) || item.flavors?.[0];
  const base = Number(item.currentPrice || item.offerPrice || item.basePrice || 0);
  const price = Number(selectedSize?.price ?? (base + Number(selectedSize?.priceModifier || 0))) + Number(selectedFlavor?.price || 0);
  const accent = selectedFlavor?.color || selectedFlavor?.background || "#d63a32";
  const variant = item.variantImages?.find((image) =>
    (!image.flavor || image.flavor === selectedFlavor?.name) && (!image.size || image.size === selectedSize?.name)
  );
  const visualImage = variant?.image?.url ? variant.image : selectedSize?.image?.url ? selectedSize.image : selectedFlavor?.image?.url ? selectedFlavor.image : item.image;
  const detailTone = selectedFlavor?.background || selectedFlavor?.color || selectedSize?.background || accent;
  function addSelected(orderNow = false) {
    addCart(item, {
      flavor: selectedFlavor?.name,
      size: selectedSize?.name,
      price,
      quantity,
      imageUrl: visualImage?.url,
      specialInstructions: instructions
    });
    if (orderNow) navigate("/checkout");
  }
  async function handleReviewImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file || reviewImages.length >= 5) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      const result = await api("/upload/review-image", { method: "POST", body: fd });
      setReviewImages((prev) => [...prev, result.image]);
    } catch (err) {
      notify(err.message || "Image upload failed");
    }
    e.target.value = "";
  }

  function removeReviewImage(index) {
    setReviewImages((prev) => prev.filter((_, i) => i !== index));
  }

  async function submitReview(event) {
    event.preventDefault();
    setReviewSubmitting(true);
    try {
      await api("/reviews", { method: "POST", body: { menuItem: item._id, ...review, images: reviewImages.length ? reviewImages : undefined } });
      setReview({ rating: 5, comment: "" });
      setReviewImages([]);
      notify("Review submitted for approval");
    } catch (err) {
      notify(err.message || "Review submission failed");
    } finally {
      setReviewSubmitting(false);
    }
  }
  const preloadUrls = [
    item.image?.url,
    ...(item.variantImages?.map((v) => v.image?.url) || []),
    ...(item.flavors?.map((f) => f.image?.url) || []),
    ...(item.sizes?.map((s) => s.image?.url) || [])
  ].filter(Boolean);

  return (
    <main>
      <div style={{ display: "none" }} aria-hidden="true">
        {preloadUrls.map((u, i) => (
          <SmartImage key={i} image={{ url: u }} loading="eager" sizes="800px" />
        ))}
      </div>
      <Seo title={item.name} description={item.shortDescription || item.description || `Order ${item.name} from PaSSSna Restaurant.`} image={visualImage?.url || "/home-special-platter.jpg"} />

      <section className="detail-page premium-detail" style={{ "--accent": accent, "--detail-bg": detailTone }}>
        <div style={{ position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none", overflow: "hidden", borderRadius: "inherit" }}>
          <AnimatePresence>
            <motion.div
              key={detailTone || "#f3b22f"}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.6, ease: "linear" }}
              style={{
                position: "absolute",
                inset: 0,
                background: `radial-gradient(circle at 20% 25%, color-mix(in srgb, ${detailTone || '#f3b22f'} 55%, transparent), transparent 65%), linear-gradient(135deg, color-mix(in srgb, ${detailTone || '#f3b22f'} 26%, #fffbf0), color-mix(in srgb, ${detailTone || '#f3b22f'} 42%, #fff4e4))`
              }}
            />
          </AnimatePresence>
        </div>
        <div className="detail-content-wrapper">
          <div className="detail-visual-stack">
            <div className="item-detail-hero-media" style={{ position: "relative", width: "100%", height: "420px", display: "flex", justifyContent: "center", alignItems: "center", overflow: "visible" }}>
              <AnimatePresence>
                <motion.div
                  key={visualImage?.url || selectedFlavor?.name || "placeholder"}
                  initial={{ opacity: 1, x: "-115%", y: 140, rotate: -42, scale: 0.65 }}
                  animate={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1, zIndex: 2, transition: { duration: 1.55, x: { duration: 1.55, ease: [0.16, 1, 0.3, 1] }, y: { duration: 1.55, ease: [0.33, 1, 0.68, 1] }, rotate: { duration: 1.55, ease: [0.16, 1, 0.3, 1] }, scale: { duration: 1.55, ease: [0.16, 1, 0.3, 1] } } }}
                  exit={{ opacity: 1, x: "-115%", y: -140, rotate: -42, scale: 0.65, zIndex: 1, transition: { duration: 1.55, x: { duration: 1.55, ease: [0.16, 1, 0.3, 1] }, y: { duration: 1.55, ease: [0.33, 1, 0.68, 1] }, rotate: { duration: 1.55, ease: [0.16, 1, 0.3, 1] }, scale: { duration: 1.55, ease: [0.16, 1, 0.3, 1] } } }}
                  className={`clean-detail-media ${visualImage?.url ? "has-photo" : "is-placeholder"}`}
                  style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", display: "flex", justifyContent: "center", alignItems: "center" }}
                >
                  <SmartImage image={visualImage} alt={visualImage?.alt || item.name} loading="eager" sizes="(max-width: 760px) 100vw, 50vw" />
                  {!visualImage?.url && <div className="placeholder-box"><h4>{selectedFlavor?.name || categoryLabel(item.category)}</h4><p>PaSSSna</p></div>}
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="detail-analyzer">
              <Sparkles size={19} />
              <p><b>Smart match</b> Customers who pick {categoryLabel(item.category)} often choose {selectedFlavor?.name || "classic"} flavor with {selectedSize?.name || "regular"} size.</p>
            </div>
          </div>
          <div className="detail-copy">
            <button type="button" className="back-link detail-page-back" onClick={() => navigate("/menu")} style={{ display: "inline-flex", alignItems: "center", gap: "6px", marginBottom: "14px", zIndex: 50, position: "relative", cursor: "pointer" }}><ArrowLeft size={16} /> Back to Menu</button>
            <div className="sticky-item-header" style={{ position: "sticky", top: "18px", zIndex: 40, background: "color-mix(in srgb, var(--surface) 90%, transparent)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)", borderRadius: "18px", padding: "18px 22px", border: "1px solid color-mix(in srgb, var(--accent) 24%, rgba(255,255,255,0.95))", boxShadow: "none", marginBottom: "8px", minHeight: "140px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <h1 style={{ margin: "0 0 6px" }}>{item.name}</h1>
              <div className="rating-line" style={{ margin: "6px 0" }}><Star /><span>{item.ratingCount ? `${Number(item.averageRating || 0).toFixed(1)} (${item.ratingCount} reviews)` : "New"}</span><Clock size={18} /><span>{item.preparationTime || 18} min prep time</span></div>
              <h2 style={{ margin: "8px 0 4px" }}>{money(price)}</h2>
              {item.isFastMoving && <span className="chip" style={{ display: "inline-flex", marginBottom: "6px" }}><Flame size={15} /> Fast Moving Item</span>}
              <p className="item-detail-desc" style={{ color: "#262626", fontWeight: 500, fontSize: "1.02rem", lineHeight: 1.55, margin: "6px 0 0" }}>{item.description}</p>
            </div>
            {!!item.flavors?.length && (
              <div className="option-block">
                <h3>Choose Category</h3>
                <div className="option-grid">
                  {item.flavors.map((option) => (
                    <button
                      className={(selectedFlavor?.name === option.name) ? "option-card active" : "option-card"}
                      style={{ "--option": option.color || accent }}
                      onClick={() => setFlavor(option.name)}
                      key={option.name}
                    >
                      <span>{option.image?.url ? <SmartImage image={option.image} alt={option.image?.alt || option.name} sizes="48px" /> : <Sparkles size={16} />}</span>
                      <b>{option.name}</b>
                      <small>{option.price ? `+ ${money(option.price)}` : "Signature option"}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {!!item.sizes?.length && (
              <div className="option-block">
                <h3>Select Size</h3>
                <div className="size-grid">
                  {item.sizes.map((option) => {
                    const optionPrice = Number(option.price ?? (base + Number(option.priceModifier || 0))) + Number(selectedFlavor?.price || 0);
                    return (
                      <button className={selectedSize?.name === option.name ? "active" : ""} style={{ "--size-bg": option.background || "#FBBF24" }} onClick={() => setSize(option.name)} key={option.name}>
                        {option.image?.url && <span className="size-option-thumb"><SmartImage image={option.image} alt={option.image?.alt || option.name} sizes="72px" /></span>}
                        <b>{option.name}</b>
                        <strong>{money(optionPrice)}</strong>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="detail-order-row">
              <label>Quantity:</label>
              <div className="qty"><button aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus size={16} /></button><span>{quantity}</span><button aria-label="Increase quantity" onClick={() => setQuantity((value) => Math.min(item.maxOrderQty || 10, value + 1))}><Plus size={16} /></button></div>
              <button className="primary-btn" onClick={() => addSelected(false)}><ShoppingCart size={18} /> Add to Cart {money(price * quantity)}</button>
              <button className="pill-btn order-now" onClick={() => addSelected(true)}><Sparkles size={18} /> Order Now</button>
            </div>
            <textarea className="instruction-box" value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Any special instructions? (e.g., no onions, extra spicy)" />
          </div>
        </div>
      </section>
      <Section title="You Might Also Like" icon={<Sparkles />} className="recommend-section">
        <p className="recommend-note">Based on this dish category, popular customer pairings, and current menu availability.</p>
        <CardGrid items={data.related || []} />
      </Section>
      {!!data.reviews?.length && (
        <Section title="Reviews" icon={<MessageSquare />}>
          <div className="review-list">{data.reviews.map((r) => (
            <blockquote key={r._id}>
              <Star size={16} /> {r.comment}
              {!!r.images?.length && <div className="review-images">{r.images.slice(0, 3).map((img, i) => <img key={i} src={img.url} alt={img.alt || "Review"} className="review-thumb" />)}</div>}
              <small>{r.name}</small>
            </blockquote>
          ))}</div>
        </Section>
      )}
      <Section title="Share Your Review" icon={<Star />}>
        {user ? (
          <form className="review-submit-panel premium-review-panel" onSubmit={submitReview}>
            <div className="review-rating-row">
              <label className="field-label">Overall Rating</label>
              <div className="star-rating-pills">
                {[5, 4, 3, 2, 1].map((r) => (
                  <button
                    type="button"
                    key={r}
                    className={`rating-pill-btn ${review.rating === r ? "active" : ""}`}
                    onClick={() => setReview({ ...review, rating: r })}
                  >
                    <Star size={15} fill={review.rating >= r ? "currentColor" : "none"} />
                    <span>{r} {r === 1 ? "Star" : "Stars"}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="review-comment-row">
              <label className="field-label">Your Review & Thoughts</label>
              <textarea
                required
                minLength="3"
                value={review.comment}
                onChange={(event) => setReview({ ...review, comment: event.target.value })}
                placeholder="Tell us what stood out about the taste, presentation, and service..."
                rows={3}
              />
            </div>
            <div className="review-footer-row">
              <div className="review-image-upload custom-file-upload">
                <label className="custom-upload-trigger">
                  <span>📷 Attach Photos ({reviewImages.length}/5)</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleReviewImageUpload} disabled={reviewImages.length >= 5} style={{ display: "none" }} />
                </label>
              </div>
              <button className="primary-btn submit-review-btn" disabled={reviewSubmitting}>
                <Send size={16} /> {reviewSubmitting ? "Publishing..." : "Publish Review"}
              </button>
            </div>
            {!!reviewImages.length && (
              <div className="review-image-previews premium-previews">
                {reviewImages.map((img, i) => (
                  <span className="review-thumb-item" key={i}>
                    <img src={img.url} alt="Preview" />
                    <button type="button" onClick={() => removeReviewImage(i)} aria-label={`Remove image ${i + 1}`}>&times;</button>
                  </span>
                ))}
              </div>
            )}
          </form>
        ) : (
          <div className="review-guest-prompt-card">
            <div className="guest-prompt-badge">
              <Star size={24} fill="#f3b22f" color="#f3b22f" />
            </div>
            <div className="guest-prompt-copy">
              <h4>Have you tried this dish?</h4>
              <p>Join our gourmet community! <Link to="/login" className="highlight-login-link">Sign in to your account</Link> to rate flavors, upload real photos, and share your dining experience.</p>
            </div>
            <Link to="/login" className="primary-btn guest-signin-action">
              Sign In to Review
            </Link>
          </div>
        )}
      </Section>
    </main>
  );
}

function Picker({ label, value, setValue, options }) {
  if (!options?.length) return null;
  return (
    <div className="picker">
      <label>{label}</label>
      <div>{options.map((option) => <button className={value === option ? "active" : ""} key={option} onClick={() => setValue(option)}>{option}</button>)}</div>
    </div>
  );
}

export default MenuPage;
export { MenuPage, MenuDetailPage, MenuFilterDrawer, Offer, Picker, closestMenuName, simpleDistance };
