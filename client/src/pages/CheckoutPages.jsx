import React, { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, Clock, CreditCard, Gift, Lock, Minus, Plus, Receipt, ShieldCheck, ShoppingBag, ShoppingCart, Tags, Trash2, Truck, Upload, User, Utensils, X
} from "lucide-react";
import { useApp } from "../utils/appContext.jsx";
import { Seo, SmartImage, money, localDateValue, localDateTimeValue, isValidPhoneNumber } from "../utils/helpers.jsx";
import { api, useAsync } from "../utils/api.js";
import { PageTitle, EmptyState, ErrorNotice, EmailVerifyWarning , SkeletonGrid } from "../utils/components.jsx";
import { DEFAULT_RESTAURANT_SETTINGS } from "../utils/constants.js";
import { ReservationSummaryCard, OrderRecord } from "./customer/CustomerRecords.jsx";

function CartPage() {
  const { cart, setCart, notify, restaurantSettings } = useApp();
  const [promoCode, setPromoCode] = useState(() => localStorage.getItem("passsna_promo") || "");
  const [promoResult, setPromoResult] = useState(null);
  const [promoError, setPromoError] = useState("");
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = subtotal * (Number(restaurantSettings.order?.taxRate || 0) / 100);
  const service = subtotal * (Number(restaurantSettings.order?.serviceChargeRate || 0) / 100);
  const discount = promoResult?.discountAmount || 0;
  const total = subtotal + tax + service - discount;
  const update = (key, delta) => setCart((items) => items.map((item) => item.key === key ? { ...item, quantity: Math.max(1, item.quantity + delta), subtotal: item.price * Math.max(1, item.quantity + delta) } : item));
  async function applyPromo() {
    setPromoError("");
    try {
      const result = await api("/cart/apply-promo", { method: "POST", body: { promoCode, items: cart, subtotal, orderType: "delivery" } });
      if (result.valid) {
        setPromoResult(result);
        localStorage.setItem("passsna_promo", result.promoCode || promoCode.toUpperCase());
        notify("Promo code applied");
      } else {
        setPromoResult(null);
        setPromoError(result.reason || "Promo code is not valid for this cart");
      }
    } catch (err) {
      setPromoResult(null);
      setPromoError(err.message || "Promo code could not be checked");
    }
  }
  function clearPromo() {
    setPromoResult(null);
    setPromoError("");
    setPromoCode("");
    localStorage.removeItem("passsna_promo");
  }
  return (
    <main className="page-shell cart-page-shell">
      <Seo title="Cart" description="Review your PaSSSna cart, apply promo codes, and continue to secure checkout." noIndex />
      <PageTitle title="Your Shopping Cart" text={cart.length ? "Review your selected dishes before checkout." : "Your favourites are waiting in the menu."} />
      {cart.length === 0 ? <EmptyState icon={<ShoppingCart />} title="Your cart is empty" action={<Link className="primary-btn" to="/menu"><Utensils size={17} /> Browse Menu</Link>} /> : (
        <>
        <div className="cart-perks">
          <span><Truck size={18} /> 30-45 minute delivery</span>
          <span><ShieldCheck size={18} /> Secure checkout</span>
          <span><Gift size={18} /> Promo codes ready</span>
        </div>
        <div className="checkout-grid cart-layout">
          <div className="list-panel">
            <div className="cart-header"><div /><b>Item</b><b>Price</b><b>Quantity</b><b>Total</b><div /></div>
            {cart.map((item) => (
              <div className="cart-line" key={item.key}>
                <div className="cart-thumb">{item.imageUrl ? <SmartImage src={item.imageUrl} alt={item.name} sizes="86px" /> : <Utensils />}</div>
                <div><h3>{item.name}</h3><p>{item.size || "Regular"} {item.flavor || ""}</p></div>
                <strong>{money(item.price)}</strong>
                <div className="qty"><button aria-label={`Decrease ${item.name} quantity`} onClick={() => update(item.key, -1)}><Minus size={16} /></button><span>{item.quantity}</span><button aria-label={`Increase ${item.name} quantity`} onClick={() => update(item.key, 1)}><Plus size={16} /></button></div>
                <strong className="line-total">{money(item.price * item.quantity)}</strong>
                <button className="icon-btn" onClick={() => setCart((items) => items.filter((line) => line.key !== item.key))} aria-label={`Remove ${item.name} from cart`}><Trash2 size={17} /></button>
              </div>
            ))}
            <div className="cart-actions"><button className="secondary-btn" onClick={() => setCart([])}><Trash2 size={16} /> Clear Cart</button><Link className="pill-btn" to="/menu"><ArrowLeft size={16} /> Continue Shopping</Link></div>
          </div>
          <Summary
            subtotal={subtotal}
            tax={tax}
            service={service}
            freeDeliveryThreshold={restaurantSettings.order?.freeDeliveryThreshold}
            discount={discount}
            total={total}
            promoCode={promoCode}
            onPromoCode={setPromoCode}
            onApplyPromo={applyPromo}
            onClearPromo={clearPromo}
            promoMessage={promoResult?.valid ? `Promo code applied: -${money(discount)}` : ""}
            promoError={promoError}
            action={<Link className="primary-btn full" to="/checkout"><Lock size={17} /> Proceed to Checkout</Link>}
          />
        </div>
        </>
      )}
    </main>
  );
}

function CardPaymentPanel({ form, setForm }) {
  const update = (field, value) => setForm({ ...form, cardInfo: { ...(form.cardInfo || {}), [field]: value } });
  const info = form.cardInfo || {};

  const getCardType = (number) => {
    if (!number) return null;
    const clean = number.replace(/\D/g, "");
    if (clean.startsWith("4")) return "visa";
    if (/^5[1-5]/.test(clean)) return "mastercard";
    if (/^3[47]/.test(clean)) return "amex";
    if (/^6(?:011|5)/.test(clean)) return "discover";
    return null;
  };

  const cardType = getCardType(info.number);
  
  const formatCardNumber = (e) => {
    let v = e.target.value.replace(/\D/g, "");
    if (v.length > 16 && cardType !== "amex") v = v.slice(0, 16);
    if (v.length > 15 && cardType === "amex") v = v.slice(0, 15);
    
    let formatted = v;
    if (cardType === "amex") {
      formatted = v.replace(/(\d{4})(\d{6})?(\d{5})?/, (m, p1, p2, p3) => [p1, p2, p3].filter(Boolean).join(" "));
    } else {
      formatted = v.replace(/(\d{4})/g, "$1 ").trim();
    }
    update("number", formatted);
  };

  const formatExpiry = (e) => {
    let v = e.target.value.replace(/\D/g, "");
    if (v.length > 4) v = v.slice(0, 4);
    if (v.length >= 2) v = `${v.slice(0, 2)}/${v.slice(2)}`;
    update("expiry", v);
  };

  const formatCvv = (e) => {
    let v = e.target.value.replace(/\D/g, "");
    const maxLen = cardType === "amex" ? 4 : 3;
    if (v.length > maxLen) v = v.slice(0, maxLen);
    update("cvv", v);
  };

  return (
    <div className="card-payment-panel fade-in">
      <label className="card-number-label">
        Card Number
        <div className="card-input-wrapper">
          <input type="text" placeholder="XXXX XXXX XXXX XXXX" value={info.number || ""} onChange={formatCardNumber} required />
          {cardType === "visa" && <img src="https://upload.wikimedia.org/wikipedia/commons/5/5e/Visa_Inc._logo.svg" alt="Visa" className="card-logo-img" />}
          {cardType === "mastercard" && <img src="https://upload.wikimedia.org/wikipedia/commons/b/b7/MasterCard_Logo.svg" alt="Mastercard" className="card-logo-img" />}
          {cardType === "amex" && <img src="https://upload.wikimedia.org/wikipedia/commons/f/fa/American_Express_logo_%282018%29.svg" alt="Amex" className="card-logo-img amex-logo" />}
          {cardType === "discover" && <img src="https://upload.wikimedia.org/wikipedia/commons/5/57/Discover_Card_logo.svg" alt="Discover" className="card-logo-img" />}
        </div>
      </label>
      <div className="two-col">
        <label>Expiration Date<input type="text" placeholder="MM/YY" value={info.expiry || ""} onChange={formatExpiry} required /></label>
        <label>CVV<input type="text" placeholder="123" value={info.cvv || ""} onChange={formatCvv} required /></label>
      </div>
      <label>Cardholder Name<input type="text" placeholder="Name on card" value={info.name || ""} onChange={(e) => update("name", e.target.value)} required /></label>
    </div>
  );
}

const Summary = React.memo(function Summary({ subtotal, tax, service, delivery = 0, discount = 0, total, action, promoCode = "", onPromoCode, onApplyPromo, onClearPromo, promoMessage, promoError, freeDeliveryThreshold }) {
  const { restaurantSettings } = useApp();
  const taxRate = restaurantSettings.order?.taxRate || 8;
  const serviceRate = restaurantSettings.order?.serviceChargeRate || 10;
  return (
    <aside className="summary">
      <h2>Order Summary</h2>
      <p><span>Subtotal</span><strong>{money(subtotal)}</strong></p>
      <p><span>Tax ({taxRate}%)</span><strong>{money(tax)}</strong></p>
      <p><span>Service Charge ({serviceRate}%)</span><strong>{money(service)}</strong></p>
      {delivery > 0 && <p><span>Delivery</span><strong>{money(delivery)}</strong></p>}
      {discount > 0 && <p><span>Discount</span><strong>-{money(discount)}</strong></p>}
      <div className="promo-row">
        <input placeholder="Enter promo code" aria-label="Promo code" value={promoCode} onChange={(e) => onPromoCode?.(e.target.value)} />
        <button type="button" onClick={onApplyPromo}>Apply</button>
      </div>
      {(promoMessage || promoError) && (
        <div className={promoError ? "promo-feedback error" : "promo-feedback"}>
          <span>{promoError || promoMessage}</span>
          <button type="button" onClick={onClearPromo} aria-label="Remove promo"><X size={15} /></button>
        </div>
      )}
      <p className="total"><span>Total</span><strong>{money(total)}</strong></p>
      {action}
      <div className="payment-icons-container">
        <p className="payment-icons-title">We accept:</p>
        <div className="payment-icons">
          <svg width="34" height="22" viewBox="0 0 38 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Visa">
            <rect width="38" height="24" rx="4" fill="#1A1F71"/>
            <text x="50%" y="60%" dominantBaseline="middle" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="bold" fontFamily="sans-serif">VISA</text>
          </svg>
          <svg width="34" height="22" viewBox="0 0 38 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Mastercard">
            <rect width="38" height="24" rx="4" fill="#222222"/>
            <circle cx="15" cy="12" r="7" fill="#EB001B"/>
            <circle cx="23" cy="12" r="7" fill="#F79E1B" fillOpacity="0.8"/>
          </svg>
          <svg width="34" height="22" viewBox="0 0 38 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="American Express">
            <rect width="38" height="24" rx="4" fill="#016FD0"/>
            <text x="50%" y="60%" dominantBaseline="middle" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="bold" fontFamily="sans-serif">AMEX</text>
          </svg>
          <svg width="34" height="22" viewBox="0 0 38 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="PayPal">
            <rect width="38" height="24" rx="4" fill="#003087"/>
            <text x="50%" y="60%" dominantBaseline="middle" textAnchor="middle" fill="#FFF" fontSize="8" fontWeight="bold" fontFamily="sans-serif">PayPal</text>
          </svg>
        </div>
      </div>
      <div className="delivery-note">
        <Truck />
        <div>
          <h4>Delivery Information</h4>
          <p>
            Estimated delivery time: <strong>30-45 minutes</strong><br />
            {Number(freeDeliveryThreshold) > 0 ? (
              <>Free delivery on orders over <strong>{money(freeDeliveryThreshold)}</strong></>
            ) : (
              "Delivery fee is calculated at checkout"
            )}
          </p>
        </div>
      </div>
    </aside>
  );
});

function paymentOptionsForOrderType(orderType) {
  if (orderType === "delivery") {
    return [
      ["card", "Card Payment", "Pay securely with Credit/Debit Card", <CreditCard />],
      ["cash_on_delivery", "Cash on Delivery", "Pay when the rider arrives", <Truck />],
      ["bank_transfer", "Bank Transfer", "Upload receipt after transfer", <Receipt />]
    ];
  }
  if (orderType === "dine_in") {
    return [
      ["cash", "Pay at Table", "Cash payment at restaurant", <Receipt />]
    ];
  }
  return [
    ["card", "Card Payment", "Pay securely with Credit/Debit Card", <CreditCard />],
    ["cash", "Pay at Counter", "Cash payment at restaurant", <Receipt />],
    ["bank_transfer", "Bank Transfer", "Upload receipt before checkout", <ShieldCheck />]
  ];
}

function CheckoutPage() {
  const { user, cart, setCart, notify, restaurantSettings } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    orderType: "takeaway",
    paymentMethod: "cash",
    promoCode: localStorage.getItem("passsna_promo") || "",
    customerName: user?.name || "",
    customerEmail: user?.email || "",
    customerPhone: user?.phone || "",
    deliveryAddress: user?.address || "",
    specialInstructions: "",
    bankReference: "",
    bankReceiptUrl: "",
    bankReceiptPublicId: "",
    linkReservation: true,
    reservationDate: localDateValue(new Date(Date.now() + 86400000)),
    reservationTime: "19:00",
    numberOfPeople: 2,
    scheduledFor: "",
    agreed: false
  });
  const [promoResult, setPromoResult] = useState(null);
  const [promoError, setPromoError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderSettings = restaurantSettings.order || DEFAULT_RESTAURANT_SETTINGS.order;
  const bankTransfer = restaurantSettings.bankTransfer || DEFAULT_RESTAURANT_SETTINGS.bankTransfer;
  const hasBankTransferDetails = ["bankName", "branch", "accountName", "accountNumber"].every((key) => bankTransfer[key]);
  const tax = subtotal * (Number(orderSettings.taxRate || 0) / 100);
  const service = subtotal * (Number(orderSettings.serviceChargeRate || 0) / 100);
  const qualifiesForFreeDelivery = form.orderType === "delivery" && Number(orderSettings.freeDeliveryThreshold || 0) > 0 && subtotal >= Number(orderSettings.freeDeliveryThreshold);
  const delivery = form.orderType === "delivery" && !qualifiesForFreeDelivery ? Number(orderSettings.deliveryCharge || 0) : 0;
  const discount = promoResult?.discountAmount || 0;
  const total = subtotal + tax + service + delivery - discount;
  const eta = form.orderType === "takeaway" ? "15-20 minutes" : form.orderType === "dine_in" ? "Immediate" : "30-45 minutes";
  const paymentTypes = paymentOptionsForOrderType(form.orderType);
  useEffect(() => {
    setForm((current) => {
      const allowed = paymentOptionsForOrderType(current.orderType).map(([key]) => key);
      if (allowed.includes(current.paymentMethod)) return current;
      return { ...current, paymentMethod: allowed[0] };
    });
  }, [form.orderType]);
  async function applyPromo() {
    setPromoError("");
    try {
      const result = await api("/cart/apply-promo", { method: "POST", body: { promoCode: form.promoCode, items: cart, subtotal, orderType: form.orderType } });
      if (result.valid) {
        setPromoResult(result);
        localStorage.setItem("passsna_promo", result.promoCode || form.promoCode.toUpperCase());
        notify("Promo code applied");
      } else {
        setPromoResult(null);
        setPromoError(result.reason || "Promo code is not valid for this order");
      }
    } catch (error) {
      setPromoResult(null);
      setPromoError(error.message || "Promo code could not be checked");
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (!isValidPhoneNumber(form.customerPhone)) {
      notify("Please enter a valid phone number");
      return;
    }
    if (!form.agreed) {
      notify("Please agree to the terms");
      return;
    }
    if (form.paymentMethod === "bank_transfer") {
      if (!hasBankTransferDetails) {
        notify("Bank transfer details are not configured yet");
        return;
      }
      if (!form.bankReceiptUrl) {
        notify("Please upload the bank transfer receipt");
        return;
      }
    }
    setSubmitting(true);
    try {
      const order = await api("/checkout", { method: "POST", body: { ...form, items: cart } });
      setCart([]);
      localStorage.removeItem("passsna_promo");
      notify("Order placed");
      navigate(`/order-confirmation/${order.order._id}`);
    } catch (error) {
      notify(error.message || "Order could not be placed");
    } finally {
      setSubmitting(false);
    }
  }
  async function uploadBankReceipt(file) {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    body.append("title", `${form.customerName || "Customer"} bank transfer receipt`);
    try {
      const uploaded = await api("/payments/bank-receipt", { method: "POST", body });
      setForm((current) => ({ ...current, bankReceiptUrl: uploaded.url, bankReceiptPublicId: uploaded.publicId }));
      notify("Receipt uploaded");
    } catch (error) {
      notify(error.message || "Receipt upload failed");
    }
  }
  const deliveryTypes = [
    ["takeaway", "Takeaway", "Ready for pickup", "15-20 min", <ShoppingBag />],
    ["delivery", "Delivery", "Rider dispatch", "30-45 min", <Truck />],
    ["dine_in", "Dine In", "Table-ready order", "Immediate", <Utensils />]
  ];
  return (
    <main className="page-shell cart-page-shell">
      <Seo title="Checkout" description="Complete your PaSSSna order with pickup, delivery, dine-in, promo, and payment options." noIndex />
      <PageTitle title="Checkout" text="Complete your order" />
      {user && !user.emailVerifiedAt && <EmailVerifyWarning message="place orders" />}
      <form className="checkout-grid old-checkout" onSubmit={submit}>
        <div className="checkout-flow">
          <section className="form-panel">
            <h2><Truck size={22} /> Delivery Type</h2>
            <div className="checkout-option-grid">
              {deliveryTypes.map(([key, title, status, text, icon]) => (
                <button
                  type="button"
                  data-type={key}
                  className={form.orderType === key ? "checkout-option active" : "checkout-option"}
                  onClick={() => {
                    const allowed = paymentOptionsForOrderType(key).map(([paymentKey]) => paymentKey);
                    setForm({ ...form, orderType: key, paymentMethod: allowed.includes(form.paymentMethod) ? form.paymentMethod : allowed[0] });
                  }}
                  key={key}
                >
                  {icon}<b>{title}</b><em>{status}</em><span>{text}</span>
                </button>
              ))}
            </div>
          </section>
          <section className="form-panel">
            <h2><User size={22} /> Contact Information</h2>
            <div className="two-col">
              <label>Name<input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} autoComplete="name" /></label>
              <label>Phone<input required type="tel" value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} autoComplete="tel" /></label>
            </div>
            <label>Email<input type="email" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} autoComplete="email" /></label>
            {form.orderType === "delivery" && <label>Delivery Address<textarea required value={form.deliveryAddress} onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })} autoComplete="street-address" /></label>}
            {form.orderType === "dine_in" && (
              <div className="linked-reservation-panel">
                <label className="terms-row"><input type="checkbox" checked={form.linkReservation} onChange={(e) => setForm({ ...form, linkReservation: e.target.checked })} /> Link a table reservation to this order</label>
                {form.linkReservation && <CheckoutReservationFields form={form} setForm={setForm} maxPartySize={restaurantSettings.reservation?.maxPartySize} />}
              </div>
            )}
            <label>Special Instructions<textarea placeholder="Any special requests for your order?" value={form.specialInstructions} onChange={(e) => setForm({ ...form, specialInstructions: e.target.value })} /></label>
          </section>
          <section className="form-panel">
            <h2><CreditCard size={22} /> Payment Method</h2>
            <div className="checkout-option-grid pay-grid">
              {paymentTypes.map(([key, title, text, icon]) => (
                <button type="button" className={form.paymentMethod === key ? "checkout-option active" : "checkout-option"} onClick={() => setForm({ ...form, paymentMethod: key })} key={key}>
                  {icon}<b>{title}</b><span>{text}</span>
                </button>
              ))}
            </div>
            {form.paymentMethod === "bank_transfer" && (
              <div className="bank-transfer-panel">
                {hasBankTransferDetails ? (
                  <div className="bank-detail-grid">
                    <span><small>Bank</small><b>{bankTransfer.bankName}</b></span>
                    <span><small>Branch</small><b>{bankTransfer.branch}</b></span>
                    <span><small>Account Name</small><b>{bankTransfer.accountName}</b></span>
                    <span><small>Account No</small><b>{bankTransfer.accountNumber}</b></span>
                  </div>
                ) : <p className="admin-empty-line">Bank transfer details are not configured yet.</p>}
                <label>Transfer Reference<input placeholder="Your bank reference / slip number" value={form.bankReference} onChange={(e) => setForm({ ...form, bankReference: e.target.value })} /></label>
                <label className={form.bankReceiptUrl ? "receipt-upload attached" : "receipt-upload"}>
                  <Upload size={18} />
                  <span>{form.bankReceiptUrl ? "Receipt attached" : "Upload bank receipt"}</span>
                  <input type="file" accept="image/*" onChange={(e) => uploadBankReceipt(e.target.files?.[0])} />
                </label>
                {form.bankReceiptUrl && <a className="receipt-preview-link" href={form.bankReceiptUrl} target="_blank" rel="noreferrer">Preview uploaded receipt</a>}
              </div>
            )}
            {form.paymentMethod === "card" && <CardPaymentPanel form={form} setForm={setForm} />}
          </section>
          <section className="form-panel schedule-panel">
            <h2><Clock size={22} /> Schedule Order</h2>
            <p>Order for later (optional)</p>
            <input type="datetime-local" aria-label="Schedule order for later" min={localDateTimeValue(new Date(Date.now() + 15 * 60000))} value={form.scheduledFor} onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })} />
          </section>
        </div>
        <aside className="summary checkout-summary">
          <h2><Receipt size={22} /> Order Summary</h2>
          {cart.map((item) => <p className="summary-item" key={item.key}><span><b>{item.name}</b><small>Qty: {item.quantity} x {money(item.price)}</small></span><strong>{money(item.price * item.quantity)}</strong></p>)}
          <p><span>Subtotal</span><strong>{money(subtotal)}</strong></p>
          <p><span>Tax</span><strong>{money(tax)}</strong></p>
          <p><span>Service Charge</span><strong>{money(service)}</strong></p>
          <p><span>Delivery Fee</span><strong>{delivery ? money(delivery) : form.orderType === "delivery" ? "Free" : "N/A"}</strong></p>
          {discount > 0 && <p><span>Discount</span><strong>-{money(discount)}</strong></p>}
          {form.orderType === "delivery" && !delivery && <div className="free-delivery"><Gift size={17} /> Free delivery applied!</div>}
          <p className="total"><span>Total</span><strong>{money(total)}</strong></p>
          <p className="eta-line"><Clock size={18} /> Estimated Time: <b>{eta}</b></p>
          <label className="promo-code"><Tags size={17} /> Have a promo code?<span><input placeholder="Enter promo code" value={form.promoCode} onChange={(e) => setForm({ ...form, promoCode: e.target.value })} /><button type="button" onClick={applyPromo}>Apply</button></span></label>
          {(promoResult?.valid || promoError) && <div className={promoError ? "promo-feedback error" : "promo-feedback"}>{promoError || `Promo code applied: -${money(discount)}`}</div>}
          <label className="terms-row"><input type="checkbox" checked={form.agreed} onChange={(e) => setForm({ ...form, agreed: e.target.checked })} /> I agree to the <Link to="/terms-conditions">terms and conditions</Link></label>
          <button className="primary-btn full" disabled={!cart.length || submitting}><ShoppingCart size={18} /> {submitting ? "Placing Order..." : "Place Order"}</button>
          <small className="secure-line"><ShieldCheck size={16} /> Secure checkout powered by PaSSSna</small>
        </aside>
      </form>
    </main>
  );
}

function CheckoutReservationFields({ form, setForm, maxPartySize = 10 }) {
  return (
    <div className="checkout-reservation-fields">
      <label>Date<input required type="date" value={form.reservationDate} onChange={(e) => setForm({ ...form, reservationDate: e.target.value })} /></label>
      <label>Time<input required type="time" value={form.reservationTime} onChange={(e) => setForm({ ...form, reservationTime: e.target.value })} /></label>
      <label>Guests<input required type="number" min="1" max={maxPartySize} value={form.numberOfPeople} onChange={(e) => setForm({ ...form, numberOfPeople: Number(e.target.value) })} /></label>
    </div>
  );
}

function Select({ label, value, onChange, options }) {
  return <label className="field-label">{label}<select value={value} onChange={(e) => onChange(e.target.value)}>{options.map((option) => <option key={option} value={option}>{option.replaceAll("_", " ")}</option>)}</select></label>;
}

function OrderConfirmationPage() {
  const { id } = useParams();
  return <><Seo title="Order Confirmation" description="Review your PaSSSna order confirmation and status." noIndex /><OrderRecord id={id} title="Order Confirmation" /></>;
}

function ReservationSuccessPage() {
  const { id } = useParams();
  const { data, loading, error } = useAsync(() => api(`/reservations/${id}`), [id]);
  return (
    <main className="page-shell">
      <Seo title="Reservation Confirmed" description="Review your PaSSSna reservation confirmation." noIndex />
      {error ? <ErrorNotice title="Reservation could not load" message={error.message} /> : loading ? <SkeletonGrid /> : data && <ReservationSummaryCard reservation={data} />}
    </main>
  );
}

export default CartPage;
export { CartPage, CheckoutPage, OrderConfirmationPage, ReservationSuccessPage, Summary, paymentOptionsForOrderType, CheckoutReservationFields, Select };
