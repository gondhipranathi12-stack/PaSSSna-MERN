import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell, Cake, CalendarDays, ChefHat, ChevronLeft, ChevronRight, Clock, Copy, CreditCard, Crown, Eye, Flame, Gift,
  Image, MessageSquare, Receipt, Search, ShieldCheck, ShoppingBag, ShoppingCart, Soup, Sparkles, Star,
  Truck, User, Utensils
} from "lucide-react";
import { useApp } from "../utils/appContext.jsx";
import { Seo, JsonLd, SmartImage, money, categoryLabel, selectedMenuItems, menuItemId, absoluteUrl, looksLikeLaunchPlaceholder, cleanPublicText, normalizeMenuCategory, findMenuItemById, menuCategoryHref } from "../utils/helpers.jsx";
import { api, useAsync } from "../utils/api.js";
import { PUBLIC_SITE_URL } from "../utils/constants.js";
import { defaultSiteContent } from "../utils/defaultSite.js";
import { EmptyState } from "../utils/components.jsx";

function HomePage() {
  const { brand, siteContent, addCart } = useApp();
  const { data } = useAsync(() => api("/menu?limit=100"), []);
  const reviews = useAsync(() => api("/reviews"), []);
  const promotions = useAsync(() => api("/promotions"), []);
  const content = siteContent || defaultSiteContent;

  const hero = content.hero || defaultSiteContent.hero;

  const allItems = data?.items || [];
  const items = data?.fastMoving?.length ? data.fastMoving : allItems;
  const homeSelections = content.homeSelections || defaultSiteContent.homeSelections;
  const menuItemCount = Number(data?.total ?? allItems.length);
  const featuredItemCount = Number(data?.totalFastMoving ?? items.length);
  const averageRating = data?.averageRating ? data.averageRating.toFixed(1) : "New";

  return (
    <main>
      <Seo title="PaSSSna Restaurant" description="Order Sri Lankan-inspired meals, browse offers, and book a table online at PaSSSna Restaurant." image="/hero-restaurant.jpg" />
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Restaurant",
        name: "PaSSSna Restaurant",
        url: PUBLIC_SITE_URL,
        image: absoluteUrl("/hero-restaurant.jpg"),
        servesCuisine: ["Sri Lankan", "International"],
        priceRange: "LKR",
        acceptsReservations: true
      }} />
      <section className="hero">
        <div className="hero-float-image hero-float-top-left">
          <SmartImage src={hero.topLeftImage?.url || "/home-grilled-salmon.jpg"} alt={hero.topLeftImage?.alt || "PaSSSna plated special"} loading="eager" sizes="(max-width: 760px) 15vw, 18vw" />
        </div>
        <div className="hero-float-image hero-float-top-right">
          <SmartImage src={hero.topRightImage?.url || "/home-orange-juice.jpg"} alt={hero.topRightImage?.alt || "PaSSSna fresh drink"} loading="eager" sizes="(max-width: 760px) 15vw, 18vw" />
        </div>
        <div className="hero-side-image hero-side-left">
          <SmartImage src={hero.leftImage?.url || "/home-special-platter.jpg"} alt={hero.leftImage?.alt || "PaSSSna special"} loading="eager" sizes="(max-width: 1000px) 20vw, 24vw" />
        </div>
        <div className="hero-side-image hero-side-right">
          <SmartImage src={hero.rightImage?.url || "/home-beef-burger.jpg"} alt={hero.rightImage?.alt || "PaSSSna dish"} loading="eager" sizes="(max-width: 1000px) 20vw, 24vw" />
        </div>
        <div className="hero-copy">
          <SmartImage className="hero-logo" src={brand.logo?.url || "/passsna-logo.png"} alt={brand.logo?.alt || "PaSSSna Logo"} loading="eager" sizes="320px" />
          <h1><span>{hero.titleTop}</span><em>{hero.titleAccent}</em></h1>
          <p>{hero.subtitle}</p>
          <HeroActions />
          <div className="hero-stats">
            <span><strong>{menuItemCount}</strong>MENU ITEMS</span>
            <span><strong>{featuredItemCount}</strong>FEATURED ITEMS</span>
            <span><strong>{averageRating}</strong>AVG RATING</span>
          </div>
        </div>
      </section>

      <InteractiveShowcase items={allItems} />

      <FeaturedDishShowcase items={allItems} selectedId={homeSelections.spotlightItemId} />

      <Section title="Fast Moving Items" icon={<Flame />} action={<Link to="/menu">View menu</Link>} className="fast-section">
        <FastMovingCarousel items={items} />
      </Section>
      <HomeOfferBanner offer={content.homeOffer || defaultSiteContent.homeOffer} />
      <ChefShowcase items={allItems} selectedIds={homeSelections.collectionItemIds} addCart={addCart} />
      <div className="value-props-section">
        <section className="promise-row">
          {(content.promiseCards || defaultSiteContent.promiseCards).map((card) => <div className="promise-card reveal-card" key={card.title}>{homeIcon(card.icon)}<h3>{card.title}</h3><p>{card.text}</p></div>)}
        </section>
        <HomeExperienceStrip />
      </div>
      <HowItWorks />
      <DiningModesSection />
      <StatsCounter itemCount={menuItemCount} featuredCount={featuredItemCount} promotions={promotions.data || []} averageRating={averageRating} />
      <SpecialOffers promotions={promotions.data || []} />
      <GalleryStrip items={allItems} selectedIds={homeSelections.galleryItemIds} />
      <ReviewStrip reviews={reviews.data || []} />
    </main>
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

function InteractiveShowcase({ items = [] }) {
  const [activeCategory, setActiveCategory] = useState("main");

  const categories = [
    { id: "appetizer", name: "Appetizers", icon: <Soup size={18} />, description: "Crispy bites, Lankan starters and share plates" },
    { id: "main", name: "Main Course", icon: <Utensils size={18} />, description: "Rice, curry, kottu, pasta, grills and signatures" },
    { id: "dessert", name: "Desserts", icon: <Cake size={18} />, description: "Sweet PaSSSna finishes" },
    { id: "drink", name: "Beverages", icon: <Flame size={18} />, description: "Fresh juices, Ceylon tea, coolers and shakes" },
    { id: "special", name: "Specials", icon: <Crown size={18} />, description: "Chef specials and limited deals" }
  ];

  const filteredItems = items.filter(item => item.category === activeCategory).slice(0, 4);

  return (
    <section className="interactive-showcase section">
      <div className="section-head centered-head interactive-showcase-head">
        <h2><Sparkles className="sparkles-icon" size={28} /><span>Explore Our Gastronomy</span></h2>
        <p>Browse our popular dishes by category and add them to your cart instantly</p>
      </div>

      <div className="showcase-tabs-container">
        <div className="showcase-tabs">
          {categories.map((cat) => (
            <button
              key={cat.id}
              className={`showcase-tab ${activeCategory === cat.id ? "active" : ""}`}
              onClick={() => setActiveCategory(cat.id)}
              type="button"
            >
              {activeCategory === cat.id && (
                <motion.div layoutId="active-tab-bg" className="active-tab-bg" transition={{ type: "spring", stiffness: 350, damping: 25 }} />
              )}
              <span className="tab-icon" style={{ position: "relative", zIndex: 1 }}>{cat.icon}</span>
              <span className="tab-label" style={{ position: "relative", zIndex: 1 }}>{cat.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="showcase-tab-desc">
        <p>{categories.find(c => c.id === activeCategory)?.description}</p>
      </div>

      <div className="showcase-items-grid-wrapper" key={activeCategory}>
        <div className="showcase-items-grid">
          {filteredItems.length > 0 ? (
            filteredItems.map(item => (
              <MenuCard item={item} key={item._id || item.id} />
            ))
          ) : (
            <div className="empty-category-showcase">
              <p>No items available in this category right now.</p>
            </div>
          )}
        </div>
      </div>

      <div className="showcase-footer">
        <Link to={`/menu?category=${activeCategory}`} className="secondary-btn showcase-view-all-btn">
          View All {categories.find(c => c.id === activeCategory)?.name} <ChevronRight size={16} />
        </Link>
      </div>
    </section>
  );
}

function FeaturedDishShowcase({ items = [], selectedId = "" }) {
  const recommendedItems = items.filter(item => item.isRecommended && item.category !== "drink");
  const recommended = findMenuItemById(items, selectedId) || recommendedItems[0] || items[0];
  if (!recommended) return null;

  const basePrice = Number(recommended.currentPrice || recommended.offerPrice || recommended.basePrice || 0);
  const categoryKey = normalizeMenuCategory(recommended.category);
  const detailHref = `/menu/${recommended._id || recommended.id}`;

  return (
    <section className="featured-dish-section">
      <div className="featured-dish-container reveal-card">
        <div className="featured-dish-badge">
          <Sparkles size={16} /> Chef's Signature Spotlight
        </div>

        <div className="featured-dish-content">
          <div className="featured-dish-image">
            <SmartImage image={recommended.image} alt={recommended.name} sizes="(max-width: 760px) 100vw, 50vw" />
            <span className="featured-rating-badge"><Star size={12} /> {recommended.ratingCount ? Number(recommended.averageRating || 0).toFixed(1) : "New"}</span>
          </div>

          <div className="featured-dish-info">
            <span className="featured-category">{categoryLabel(categoryKey)}</span>
            <h2>{recommended.name}</h2>
            <p className="featured-desc">{recommended.description || recommended.shortDescription}</p>

            <div className="featured-meta">
              <span className="meta-item"><Clock size={16} /> {recommended.preparationTime || 25} Mins Prep</span>
              <span className="meta-item"><Flame size={16} /> Popular Choice</span>
            </div>

            <div className="featured-price-action">
              <div className="featured-price">
                <span className="price-label">Price</span>
                <span className="price-val">{money(basePrice)}</span>
              </div>
              <div className="featured-actions">
                <Link to={detailHref} className="primary-btn">
                  Order This Masterpiece <ChevronRight size={18} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ChefShowcase({ items = [], selectedIds = [], addCart }) {
  const showcase = items.filter((item) => item.isFastMoving || Number(item.averageRating || 0) >= 4).slice(0, 4);
  const selected = selectedMenuItems(items, selectedIds, 4);
  const list = selected.length ? selected : showcase.length ? showcase : items.slice(0, 4);
  if (!list.length) return null;
  const featured = list[0];
  const rest = list.slice(1);
  return (
    <section className="chef-showcase">
      <div className="section-head centered">
        <h2><ChefHat />Chef's Signature Collection</h2>
        <p>Handpicked masterpieces from our head chef</p>
      </div>
      <div className="showcase-grid">
        <article className="showcase-featured-card reveal-card">
          <Link to={featured._id ? `/menu/${featured._id}` : "/menu"} className="showcase-featured-img">
            <SmartImage image={featured.image} alt={featured.name} sizes="(max-width: 760px) 100vw, 50vw" />
            <span className="showcase-chip chip-category">{categoryLabel(featured.category)}</span>
            <span className="showcase-chip chip-rating"><Star size={12} /> {featured.ratingCount ? Number(featured.averageRating || 0).toFixed(1) : "New"}</span>
          </Link>
          <div className="showcase-featured-info">
            <h3>{featured.name}</h3>
            <p>{featured.shortDescription || featured.description}</p>
            <div className="showcase-featured-bottom">
              <div>
                <span className="showcase-price-label">From</span>
                <strong className="showcase-price">{money(Number(featured.currentPrice || featured.offerPrice || featured.basePrice || 0))}</strong>
              </div>
              <div className="showcase-featured-actions">
                {addCart && <button className="showcase-cart-btn" aria-label={`Add ${featured.name} to cart`} onClick={(e) => { e.preventDefault(); addCart(featured); }}><ShoppingCart size={16} /></button>}
                <Link to={featured._id ? `/menu/${featured._id}` : "/menu"} className="showcase-view-btn">View</Link>
              </div>
            </div>
          </div>
        </article>
        <div className="showcase-side">
          {rest.map((item) => (
            <article className="showcase-side-card reveal-card" key={item._id || item.name}>
              <Link to={item._id ? `/menu/${item._id}` : "/menu"} className="showcase-side-img">
                <SmartImage image={item.image} alt={item.name} sizes="25vw" />
                <span className="showcase-chip chip-rating"><Star size={11} /> {item.ratingCount ? Number(item.averageRating || 0).toFixed(1) : "New"}</span>
              </Link>
              <div className="showcase-side-info">
                <h4>{item.name}</h4>
                <span className="showcase-chip chip-category-mini">{categoryLabel(item.category)}</span>
                <div className="showcase-side-bottom">
                  <strong className="showcase-price">{money(Number(item.currentPrice || item.offerPrice || item.basePrice || 0))}</strong>
                  {addCart && <button className="showcase-cart-btn small" aria-label={`Add ${item.name} to cart`} onClick={() => addCart(item)}><ShoppingCart size={14} /></button>}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { icon: <Search size={28} />, title: "Browse Menu", text: "Explore our diverse menu with live search, filters, and categories to find your perfect meal.", href: "/menu" },
    { icon: <ShoppingCart size={28} />, title: "Customize & Add", text: "Pick your flavour, choose a size, and add items to your cart - all in one tap.", href: "/menu" },
    { icon: <CreditCard size={28} />, title: "Place Order", text: "Checkout with cash, COD, or bank transfer. Track your order in real time.", href: "/cart" },
    { icon: <ChefHat size={28} />, title: "Enjoy Your Meal", text: "Freshly prepared by our chefs and served with love - dine in, takeaway, or delivery.", href: "/reservation" }
  ];
  return (
    <section className="how-it-works">
      <div className="section-head centered">
        <h2><Sparkles />How It Works</h2>
        <p>From browsing to biting - your order journey in four simple steps</p>
      </div>
      <div className="steps-track">
        {steps.map(({ icon, title, text, href }, index) => (
          <Link to={href} className="step-card reveal-card" key={title}>
            <div className="step-number">{index + 1}</div>
            <div className="step-icon">{icon}</div>
            <h3>{title}</h3>
            <p>{text}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

function StatsCounter({ itemCount = 0, featuredCount = 0, promotions = [], averageRating = "New" }) {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setVisible(true); }, { threshold: 0.3 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const stats = [
    [itemCount, "Menu Items", <Utensils size={30} />],
    [featuredCount, "Featured Items", <Flame size={30} />],
    [promotions.length, "Featured Offers", <Gift size={30} />],
    [averageRating, "Average Rating", <Star size={30} />]
  ];
  return (
    <section className={`stats-counter ${visible ? "stats-visible" : ""}`} ref={ref}>
      <div className="stats-counter-inner">
        {stats.map(([value, label, icon]) => (
          <div className="counter-item" key={label}>
            {icon}
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function GalleryStrip({ items = [], selectedIds = [] }) {
  const rail = useRef(null);
  const selected = selectedMenuItems(items, selectedIds, 8);
  const menuBacked = selected.length ? selected : items.filter((item) => item.image?.url).slice(0, 8);
  const staticFallback = [
    { src: "/home-grilled-salmon.jpg", alt: "Grilled Salmon", href: "/menu?category=main" },
    { src: "/home-special-platter.jpg", alt: "Chef's Platter", href: "/menu?category=special" },
    { src: "/home-beef-burger.jpg", alt: "Beef Burger", href: "/menu?search=burger" },
    { src: "/home-orange-juice.jpg", alt: "Fresh Juice", href: "/menu?category=drink" }
  ];
  const gallery = menuBacked.length
    ? menuBacked.map((item) => ({
      src: item.image?.url || "/home-special-platter.jpg",
      alt: item.name,
      href: item._id ? `/menu/${item._id}` : menuCategoryHref(item.category),
      category: categoryLabel(item.category)
    }))
    : staticFallback;
  const move = (direction) => rail.current?.scrollBy({ left: direction * Math.min(520, window.innerWidth * 0.84), behavior: "smooth" });
  return (
    <section className="gallery-strip">
      <div className="section-head centered">
        <h2><Image />From Our Kitchen</h2>
        <p>A visual feast - glimpses of artistry behind every PaSSSna plate</p>
      </div>
      <div className="gallery-shell">
        <button type="button" className="gallery-arrow left" onClick={() => move(-1)} aria-label="Previous kitchen item"><ChevronLeft size={22} /></button>
        <div className="gallery-scroll" ref={rail}>
        {gallery.map((entry, index) => (
          <Link className="gallery-item reveal-card" to={entry.href} key={`${entry.href}-${index}`} aria-label={`View ${entry.alt}`}>
            <SmartImage src={entry.src} alt={entry.alt} sizes="(max-width: 760px) 80vw, 28vw" />
            <span><b>{entry.alt}</b>{entry.category && <small>{entry.category}</small>}</span>
          </Link>
        ))}
        </div>
        <button type="button" className="gallery-arrow right" onClick={() => move(1)} aria-label="Next kitchen item"><ChevronRight size={22} /></button>
      </div>
    </section>
  );
}

function HomeExperienceStrip() {
  const items = [
    [<Search size={20} />, "Find faster", "Live menu search with close-match suggestions."],
    [<ShoppingCart size={20} />, "Pick variants", "Flavor and size are selected before cart."],
    [<Receipt size={20} />, "Pay your way", "Cash, delivery COD, or bank transfer receipt."],
    [<Bell size={20} />, "Track updates", "Order notifications and invoice downloads."]
  ];
  return <section className="experience-strip">{items.map(([icon, title, text]) => <article key={title}>{icon}<b>{title}</b><span>{text}</span></article>)}</section>;
}

function DiningModesSection() {
  const modes = [
    [<ShoppingBag size={24} />, "Takeaway", "Order ahead and collect hot meals at the counter.", "/menu"],
    [<Truck size={24} />, "Delivery", "Doorstep delivery with COD or bank transfer support.", "/menu"],
    [<Utensils size={24} />, "Dine in", "Link a table reservation directly to your order.", "/reservation"]
  ];
  return <section className="dining-modes">{modes.map(([icon, title, text, href]) => <Link to={href} key={title}>{icon}<b>{title}</b><span>{text}</span><ChevronRight size={18} /></Link>)}</section>;
}

function homeIcon(name) {
  const map = { truck: <Truck size={24} />, shield: <ShieldCheck size={24} />, user: <User size={24} />, gift: <Gift size={24} /> };
  return map[name] || <Sparkles size={24} />;
}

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
  return <div className="card-grid">{items.map((item) => <MenuCard item={item} onAdd={onAdd} key={item._id || item.id} />)}</div>;
}

function FastMovingCarousel({ items = [] }) {
  const rail = useRef(null);
  const move = (direction) => rail.current?.scrollBy({ left: direction * Math.min(460, window.innerWidth * 0.82), behavior: "smooth" });
  return (
    <div className="carousel-shell">
      <button className="carousel-btn left" onClick={() => move(-1)} aria-label="Previous fast moving item"><ChevronLeft /></button>
      <div className="fast-carousel" ref={rail}>
        {items.map((item) => <MenuCard item={item} key={item._id || item.id} />)}
        {!items.length && <p className="empty-copy">Fast-moving dishes will appear here.</p>}
      </div>
      <button className="carousel-btn right" onClick={() => move(1)} aria-label="Next fast moving item"><ChevronRight /></button>
    </div>
  );
}

const MenuCard = React.memo(function MenuCard({ item, onAdd }) {
  const { addCart } = useApp();
  const addItem = onAdd || addCart;
  const [flavor, setFlavor] = useState(item.flavors?.[0]?.name || "");
  const [size, setSize] = useState(item.sizes?.[0]?.name || "");
  const selectedFlavor = item.flavors?.find((option) => option.name === flavor) || item.flavors?.[0];
  const selectedSize = item.sizes?.find((option) => option.name === size) || item.sizes?.[0];
  const base = Number(item.currentPrice || item.offerPrice || item.basePrice || 0);
  const price = Number(selectedSize?.price ?? (base + Number(selectedSize?.priceModifier || 0))) + Number(selectedFlavor?.price || 0);
  const variant = item.variantImages?.find((image) =>
    (!image.flavor || image.flavor === selectedFlavor?.name) && (!image.size || image.size === selectedSize?.name)
  );
  const cartImage = variant?.image?.url ? variant.image : selectedSize?.image?.url ? selectedSize.image : selectedFlavor?.image?.url ? selectedFlavor.image : item.image;
  const previewImage = item.image;
  const categoryKey = normalizeMenuCategory(item.category);
  const detailHref = `/menu/${item._id || item.id}`;
  function addSelected() {
    addItem(item, {
      flavor: selectedFlavor?.name,
      size: selectedSize?.name,
      price,
      imageUrl: cartImage?.url || previewImage?.url
    });
  }
  return (
    <article className="menu-card reveal-card">
      <div className={`menu-preview clean-card-preview category-${categoryKey} ${previewImage?.url ? "has-photo" : "is-placeholder"}`}>
        <Link to={detailHref} className="img-link" aria-label={`View ${item.name} details`} style={{ display: 'block', width: '100%', height: '100%' }}>
          <SmartImage image={previewImage} alt={item.name} sizes="(max-width: 640px) 100vw, (max-width: 1200px) 50vw, 33vw" />
        </Link>
        <Link className="preview-tag" to={menuCategoryHref(categoryKey)} aria-label={`View ${categoryLabel(categoryKey)} items`}>{categoryLabel(categoryKey)}</Link>
        {item.isFastMoving && <strong className="popular-badge"><Flame size={14} />Popular</strong>}
        {!previewImage?.url && (
          <Link className="menu-preview-main" to={detailHref} aria-label={`View ${item.name} details`}>
            <div>
              <h4>{categoryLabel(categoryKey)}</h4>
              <p>PaSSSna Kitchen</p>
            </div>
          </Link>
        )}
        <Link className="preview-detail-cta" to={detailHref}><Eye size={14} /> View Details</Link>
        </div>
      <div>
        <div className="card-row card-title-row">
          <h3>{item.name}</h3>
          <strong>{money(price)}</strong>
        </div>
        <p>{item.shortDescription || item.description}</p>
        {!!item.flavors?.length && (
          <div className="preview-controls">
            <b>Choose Flavor</b>
            <div>{item.flavors.slice(0, 3).map((option) => (
              <button
                type="button"
                className={selectedFlavor?.name === option.name ? "active" : ""}
                aria-pressed={selectedFlavor?.name === option.name}
                onClick={() => setFlavor(option.name)}
                title={option.name}
                key={option.name}
              >
                {option.name.length > 9 ? option.name.split(" ")[0] : option.name}
              </button>
            ))}</div>
          </div>
        )}
        {!!item.sizes?.length && (
          <div className="preview-controls">
            <b>Choose Size</b>
            <div>{item.sizes.slice(0, 2).map((option) => (
              <button
                type="button"
                className={selectedSize?.name === option.name ? "active" : ""}
                aria-pressed={selectedSize?.name === option.name}
                onClick={() => setSize(option.name)}
                key={option.name}
              >
                {option.name}
              </button>
            ))}</div>
          </div>
        )}
        <small className="selection-summary">Selected: {selectedFlavor?.name || "Default"} / {selectedSize?.name || "Regular"}</small>
        <div className="card-row">
          <span className="mini-meta"><Clock size={17} /> {item.preparationTime || 15} min</span>
          <span className="mini-meta"><Star size={17} /> {item.ratingCount ? `${Number(item.averageRating || 0).toFixed(1)} (${item.ratingCount})` : "New"}</span>
        </div>
        <div className="menu-actions">
          <button className="primary-btn compact" onClick={addSelected}><ShoppingCart size={16} /> Add Cart</button>
        </div>
      </div>
      </article>
    );
  });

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

function SpecialOffers({ promotions = [] }) {
  const { notify } = useApp();
  return (
    <section className="special-offers">
      <div className="section-head centered">
        <h2><Gift />Special Offers</h2>
        <p>Don't miss out on our exclusive deals</p>
      </div>
      <div className="special-grid">
        {promotions.map((promo) => (
          <article className="special-card reveal-card" key={promo._id || promo.promoCode}>
            <div>
              <span>{promo.type === "free_item" ? "FREE ITEM" : promo.type === "bogo" ? "BUY 1 GET 1 FREE" : promo.type === "fixed" ? `${Number(promo.discountValue || 0).toLocaleString()} LKR OFF` : `${promo.discountValue || 0}% OFF`}</span>
              <small><Clock size={15} /> Valid until {promo.endDate ? new Date(promo.endDate).toLocaleDateString() : "limited time"}</small>
            </div>
            <p>{promo.description || promo.name}</p>
            <button onClick={() => { try { navigator.clipboard?.writeText(promo.promoCode); notify("Code copied"); } catch { notify("Could not copy code"); } }}><b>{promo.promoCode}</b><Copy size={18} /></button>
          </article>
        ))}
        {!promotions.length && <p className="empty-copy">New offers are being prepared.</p>}
      </div>
    </section>
  );
}

function ReviewStrip({ reviews = [] }) {
  return (
    <section className="review-section">
      <div className="section-head centered">
        <h2><MessageSquare />Customer Reviews</h2>
        <p>What our customers say about us</p>
      </div>
      <div className="review-grid">
        {reviews.slice(0, 3).map((review, index) => (
          <article className="review-card reveal-card" key={review._id || index}>
            <div><span>{review.name?.[0] || "A"}</span><b>{review.name || "PaSSSna Guest"}</b></div>
            <p>{"\u2605".repeat(Math.round(review.rating || 5))}</p>
            <blockquote>{review.comment}</blockquote>
            {!!review.images?.length && <div className="review-images">{review.images.slice(0, 2).map((img, i) => <img key={i} src={img.url} alt={img.alt || "Review"} className="review-thumb" />)}</div>}
          </article>
        ))}
        {!reviews.length && <p className="empty-copy">Approved customer reviews will appear here.</p>}
      </div>
    </section>
  );
}

export default HomePage;
export { ChefShowcase, HomeOfferBanner, Section, CardGrid, FastMovingCarousel, MenuCard, SpecialOffers, ReviewStrip, GalleryStrip, StatsCounter };
