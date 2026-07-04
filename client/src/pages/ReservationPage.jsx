import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays, Clock, Crown, Gift, Info, Lock, MapPin, Phone, Star, Table, Users
} from "lucide-react";
import { useApp } from "../utils/appContext.jsx";
import { Seo, localDateValue, isValidPhoneNumber } from "../utils/helpers.jsx";
import { api, useAsync } from "../utils/api.js";
import { PageTitle, EmptyState, ErrorNotice, EmailVerifyWarning } from "../utils/components.jsx";
import { DEFAULT_RESTAURANT_SETTINGS } from "../utils/constants.js";
import { defaultSiteContent } from "../utils/defaultSite.js";

function ReservationFloorPreview({ tables = [], selectedTable, guests = 1, onSelect }) {
  const list = [...tables].sort((a, b) => Number(a.tableNumber || 0) - Number(b.tableNumber || 0));
  if (!list.length) return null;
  return (
    <section className="floor-preview">
      <header><h3><MapPin size={18} /> Table placement preview</h3><p>Select a table on the floor map before submitting.</p></header>
      <div className="floor-map-scroll-container">
        <div className="floor-map" role="group" aria-label="Restaurant table placement">
          <span className="floor-zone entrance">Entrance</span>
          <span className="floor-zone kitchen">Kitchen</span>
          {list.slice(0, 18).map((table, index) => {
            const x = Number(table.position?.x);
            const y = Number(table.position?.y);
            const left = Number.isFinite(x) && x > 0 ? Math.min(88, Math.max(8, x / 10)) : 13 + (index % 6) * 14;
            const top = Number.isFinite(y) && y > 0 ? Math.min(78, Math.max(22, y / 8)) : 28 + Math.floor(index / 6) * 22;
            const tooSmall = Number(table.capacity || 0) < Number(guests || 1);
            const isSelected = Number(selectedTable) === Number(table.tableNumber);
            return (
              <button
                type="button"
                className={`${isSelected ? "floor-table selected" : "floor-table"}${tooSmall ? " too-small" : ""}`}
                style={{ left: `${left}%`, top: `${top}%` }}
                onClick={() => onSelect?.(table.tableNumber)}
                key={table._id || table.tableNumber}
                aria-label={`Table ${table.tableNumber}, ${table.capacity} seats${tooSmall ? ", too small" : ""}`}
              >
                <Table size={16} />
                <b>{table.tableNumber}</b>
                <small>{table.capacity}</small>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ReservationPage() {
  const { user, notify, restaurantSettings, siteContent } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    reservationDate: localDateValue(new Date(Date.now() + 86400000)),
    reservationTime: "19:00",
    numberOfPeople: 2,
    customerName: user?.name || "",
    customerEmail: user?.email || "",
    customerPhone: user?.phone || "",
    specialRequests: ""
  });
  const [errors, setErrors] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: ""
  });
  const [selectedTables, setSelectedTables] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const maxPartySize = Number(restaurantSettings?.reservation?.maxPartySize || DEFAULT_RESTAURANT_SETTINGS.reservation.maxPartySize);
  const footer = (siteContent?.footer) || defaultSiteContent.footer;
  const tables = useAsync(() => api(`/tables/available?date=${form.reservationDate}&time=${form.reservationTime}&numberOfPeople=${form.numberOfPeople}`), [form.reservationDate, form.reservationTime, form.numberOfPeople]);
  const times = useAsync(() => api(`/reservation/available-times?date=${form.reservationDate}&numberOfPeople=${form.numberOfPeople}`), [form.reservationDate, form.numberOfPeople]);
  const tablesData = tables.data || {};
  const availableTables = tablesData.tables || [];
  const suggestedCombo = tablesData.suggestedCombo || null;
  const selectedSeats = availableTables.filter((t) => selectedTables.includes(t.tableNumber)).reduce((sum, t) => sum + Number(t.capacity || 0), 0);
  const selectedEnough = selectedSeats >= Number(form.numberOfPeople || 1);
  const tableCapacityWarning = !selectedEnough && selectedTables.length > 0
    ? `Selected ${selectedSeats} seats total — need ${form.numberOfPeople - selectedSeats} more. Select additional tables to combine.`
    : "";
  function toggleTable(tableNumber) {
    // Always allow selection — user can combine multiple small tables to fit party
    setSelectedTables((prev) => prev.includes(tableNumber) ? prev.filter((n) => n !== tableNumber) : [...prev, tableNumber]);
  }

  const validateField = (name, value) => {
    let error = "";
    if (name === "customerName") {
      if (!value.trim()) {
        error = "Full Name is required";
      } else if (value.trim().length < 3) {
        error = "Name must be at least 3 characters";
      }
    } else if (name === "customerEmail") {
      if (!value.trim()) {
        error = "Email address is required";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        error = "Please enter a valid email address";
      }
    } else if (name === "customerPhone") {
      if (!value.trim()) {
        error = "Phone number is required";
      } else if (!isValidPhoneNumber(value)) {
        error = "Please enter a valid phone number";
      }
    }
    setErrors(prev => ({ ...prev, [name]: error }));
  };

  const handleChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (field === "numberOfPeople") setSelectedTables([]); // reset selection when guest count changes
    validateField(field, value);
  };

  async function submit(e) {
    e.preventDefault();
    
    const nameErr = !form.customerName.trim() ? "Full Name is required" : form.customerName.trim().length < 3 ? "Name must be at least 3 characters" : "";
    const emailErr = !form.customerEmail.trim() ? "Email address is required" : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.customerEmail) ? "Please enter a valid email address" : "";
    const phoneErr = !form.customerPhone.trim() ? "Phone number is required" : !isValidPhoneNumber(form.customerPhone) ? "Please enter a valid phone number" : "";
    
    if (nameErr || emailErr || phoneErr) {
      setErrors({
        customerName: nameErr,
        customerEmail: emailErr,
        customerPhone: phoneErr
      });
      notify("Please fix the validation errors before submitting");
      return;
    }

    if (tableCapacityWarning) {
      notify(tableCapacityWarning);
      return;
    }
    setSubmitting(true);
    try {
      const reservation = await api("/reservations", { method: "POST", body: { ...form, tableNumbers: selectedTables.length ? selectedTables : undefined } });
      notify("Reservation requested");
      navigate(`/reservation/success/${reservation._id}`);
    } catch (error) {
      notify(error.message || "Reservation could not be requested");
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <main className="page-shell reservation-page">
      <Seo title="Reservations" description="Book a PaSSSna table online, choose a time slot, and request preferred seating." />
      <PageTitle title="Book a Table" text="Choose your time, guest count, and preferred table." />
      {user && !user.emailVerifiedAt && <EmailVerifyWarning action="make reservations" />}
      <div className="reservation-grid">
        <form className="form-panel reservation-form" onSubmit={submit}>
          <h2>Reservation Details</h2>
          <div className="two-col">
            <label className={errors.customerName ? "has-error" : ""}>
              Full Name *
              <input required value={form.customerName} onChange={(e) => handleChange("customerName", e.target.value)} autoComplete="name" />
              {errors.customerName && <span className="field-error-msg">{errors.customerName}</span>}
            </label>
            <label className={errors.customerEmail ? "has-error" : ""}>
              Email Address *
              <input required type="email" value={form.customerEmail} onChange={(e) => handleChange("customerEmail", e.target.value)} autoComplete="email" />
              {errors.customerEmail && <span className="field-error-msg">{errors.customerEmail}</span>}
            </label>
            <label className={errors.customerPhone ? "has-error" : ""}>
              Phone Number *
              <input required type="tel" value={form.customerPhone} onChange={(e) => handleChange("customerPhone", e.target.value)} autoComplete="tel" />
              {errors.customerPhone && <span className="field-error-msg">{errors.customerPhone}</span>}
            </label>
            <label>Number of Guests *
              <select value={form.numberOfPeople} onChange={(e) => handleChange("numberOfPeople", Number(e.target.value))}>
                {Array.from({ length: maxPartySize }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value} guest{value > 1 ? "s" : ""}</option>)}
              </select>
            </label>
            <label>Reservation Date *<input required type="date" value={form.reservationDate} onChange={(e) => setForm({ ...form, reservationDate: e.target.value })} /></label>
            <label>Preferred Time *
              <select value={form.reservationTime} onChange={(e) => setForm({ ...form, reservationTime: e.target.value })}>
                {(times.data || ["19:00"]).map((time) => <option key={time} value={time}>{time}</option>)}
              </select>
            </label>
          </div>
          <div className="table-legend">
            <span className="available" /> Fits your party
            <span className="too-small-legend" /> Can combine
            <span className="selected" /> Selected
            {suggestedCombo ? <><span className="suggested" /> Suggested combo</> : null}
          </div>
          {/* Capacity progress bar */}
          {selectedTables.length > 0 && (
            <div className="table-capacity-bar">
              <div className="table-capacity-bar-inner">
                <div className="tcb-icon"><Users size={15} /></div>
                <div className="tcb-progress-wrap">
                  <div
                    className={`tcb-progress-fill${selectedEnough ? " enough" : ""}`}
                    style={{ width: `${Math.min(100, (selectedSeats / Number(form.numberOfPeople || 1)) * 100)}%` }}
                  />
                </div>
                <span className={`tcb-label${selectedEnough ? " enough" : " short"}`}>
                  {selectedSeats}/{form.numberOfPeople} seats{selectedEnough ? " ✓ Enough" : " — need more"}
                </span>
              </div>
            </div>
          )}
          <div className="table-grid">
            {tables.error && <ErrorNotice title="Tables could not load" message={tables.error.message} />}
            {availableTables.slice(0, 12).map((table) => {
              const tooSmall = Number(table.capacity || 0) < Number(form.numberOfPeople || 1);
              const tabNum = table.tableNumber;
              const isSelected = selectedTables.includes(tabNum);
              const isSuggested = suggestedCombo?.includes(tabNum) && !isSelected;
              return (
              <button
                  type="button"
                  className={`table-card${isSelected ? " selected" : ""}${isSuggested ? " suggested" : ""}${tooSmall ? " too-small" : " fits-guests"}`}
                  onClick={() => toggleTable(tabNum)}
                  title={tooSmall ? `Table ${tabNum} seats ${table.capacity} — combine with other tables to seat ${form.numberOfPeople} guests` : `Table ${tabNum} — seats ${table.capacity} guests`}
                  key={table._id}
                >
                  {tooSmall ? <Users size={20} /> : <Table size={24} />}
                  <b>Table {tabNum}</b>
                  <small>{table.capacity} Persons</small>
                  <span className="table-status-badge">
                    {isSelected ? "Selected ✓" : tooSmall ? `+${table.capacity} seats` : `Fits ${table.capacity}`}
                  </span>
                  {isSuggested && <span className="combo-badge">Suggested</span>}
                </button>
              );
            })}
            {!tables.loading && !tables.error && !availableTables.length && <EmptyState icon={<Table />} title="No tables available for this slot" />}
          </div>
          {tableCapacityWarning && <p className="reservation-warning"><Info size={16} /> {tableCapacityWarning}</p>}
          <p className="table-selection-note">{selectedTables.length ? `Selected ${selectedTables.length} table${selectedTables.length > 1 ? "s" : ""} (${selectedSeats} seats). Leave empty for auto-assignment.` : "Select specific tables or leave empty for auto-assignment."}</p>
          <ReservationFloorPreview tables={availableTables} selectedTable={selectedTables.length === 1 ? selectedTables[0] : null} guests={form.numberOfPeople} onSelect={(num) => toggleTable(num)} />
          <label>Special Requests<textarea value={form.specialRequests} onChange={(e) => setForm({ ...form, specialRequests: e.target.value })} /></label>
          <button className="primary-btn full" disabled={submitting}><CalendarDays size={18} /> {submitting ? "Requesting..." : "Request Reservation"}</button>
        </form>
        <aside className="reservation-side">
          <article className="hours-card-premium">
            <div className="hours-card-header">
              <Clock size={22} />
              <h2>Opening Hours</h2>
            </div>
            <div className="hours-grid-list">
              {(footer.hours || []).map(({ label, value }) => (
                <div className="hours-row-item" key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </article>
          <div className="reserve-benefits">
            <h2>Why Reserve With Us?</h2>
            <p><Star size={18} /><span><b>Guaranteed Seating</b> Skip the wait and enjoy immediate seating upon arrival.</span></p>
            <p><Gift size={18} /><span><b>Special Occasions</b> We prepare special arrangements for birthdays and anniversaries.</span></p>
            <p><Crown size={18} /><span><b>Priority Service</b> Reserved guests receive priority attention from our staff.</span></p>
          </div>
          <div className="info-panel cream"><h2>Need Assistance?</h2>{footer.phone ? <a className="primary-btn full" href={`tel:${footer.phone}`}><Phone size={17} /> Call: {footer.phone}</a> : <p>Reservation phone details will be updated soon.</p>}</div>
        </aside>
      </div>
    </main>
  );
}

export { ReservationFloorPreview };
export default ReservationPage;
