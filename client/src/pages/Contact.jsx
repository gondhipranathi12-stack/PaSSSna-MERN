import { useCallback, useState } from "react";
import { CalendarDays, Clock, Info, Mail, MapPin, MessageSquare, Phone, Send, Utensils, Truck, Share2, ChevronRight } from "lucide-react";
import { useApp } from "../utils/appContext.jsx";
import { Seo, isValidPhoneNumber } from "../utils/helpers.jsx";
import { api } from "../utils/api.js";
import { useTurnstile, TurnstileWidget } from "../utils/turnstile.jsx";

export default function ContactPage() {
  const { notify, siteContent } = useApp();
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({ name: "", email: "", phone: "" });
  const footer = siteContent.footer || {};
  const turnstile = useTurnstile();
  const onTurnstileToken = useCallback((t) => turnstile.setToken(t), [turnstile]);

  const validateField = (name, value) => {
    let error = "";
    if (name === "name") {
      if (!value.trim()) {
        error = "Name is required";
      } else if (value.trim().length < 3) {
        error = "Name must be at least 3 characters";
      }
    } else if (name === "email") {
      if (!value.trim()) {
        error = "Email address is required";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        error = "Please enter a valid email address";
      }
    } else if (name === "phone") {
      if (value.trim() && !isValidPhoneNumber(value)) {
        error = "Please enter a valid phone number";
      }
    }
    setErrors(prev => ({ ...prev, [name]: error }));
  };

  const handleChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    validateField(field, value);
  };

  async function submit(e) {
    e.preventDefault();
    
    // Final validation sweep
    const nameErr = !form.name.trim() ? "Name is required" : form.name.trim().length < 3 ? "Name must be at least 3 characters" : "";
    const emailErr = !form.email.trim() ? "Email address is required" : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) ? "Please enter a valid email address" : "";
    const phoneErr = form.phone.trim() && !isValidPhoneNumber(form.phone) ? "Please enter a valid phone number" : "";
    
    if (nameErr || emailErr || phoneErr) {
      setErrors({ name: nameErr, email: emailErr, phone: phoneErr });
      notify("Please fix the validation errors before sending");
      return;
    }

    setSubmitting(true);
    try {
      await api("/contact", { method: "POST", body: { ...form, "cf-turnstile-response": turnstile.token } });
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
      setErrors({ name: "", email: "", phone: "" });
      turnstile.reset();
      notify("Message sent");
    } catch (error) {
      notify(error.message || "Message could not be sent");
    } finally {
      setSubmitting(false);
    }
  }

  const contactCards = [
    ["Phone", "Call us for immediate assistance", footer.phone, "Available 9 AM - 11 PM Daily", <Phone size={22} />],
    ["Email", "For detailed inquiries and feedback", footer.email, "Response within 4 hours", <Mail size={22} />],
    ["Reservations", "For table bookings and events", footer.email, "Or book online 24/7", <CalendarDays size={22} />],
    ["Catering", "For events and special occasions", footer.email, "Custom menus available", <Utensils size={22} />]
  ].filter(([, , value]) => value);

  return (
    <main className="page-shell">
      <Seo title="Contact" description="Contact PaSSSna Restaurant for reservations, catering, feedback, opening hours, and location details." />
      
      {/* 1. Hero Header */}
      <section className="contact-hero-banner">
        <h1>Contact PaSSSna</h1>
        <p>Reach out for reservations, catering services, feedback, or general inquiries. We'd love to assist you.</p>
      </section>

      {/* 2. Top row of 4 contact cards */}
      <section className="contact-quick-cards-section">
        <div className="contact-quick-grid">
          {contactCards.map(([title, text, value, note, icon]) => (
            <article className="contact-method-card" key={title}>
              <span className="icon-wrapper">{icon}</span>
              <h3>{title}</h3>
              <p>{text}</p>
              <strong>{value}</strong>
              <small>{note}</small>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Balanced 2-column section: Form vs Map & Hours */}
      <section className="contact-content-section">
        <div className="contact-content-grid">
          {/* Left: Message Form */}
          <form className="form-panel contact-form" onSubmit={submit}>
            <h2>Send Us a Message</h2>
            <p className="form-intro">Have a query or feedback? Shoot us a message directly.</p>
            
            <div className="two-col">
              <label className={errors.name ? "has-error" : ""}>
                Name *
                <input required value={form.name} onChange={(e) => handleChange("name", e.target.value)} autoComplete="name" placeholder="Your name" />
                {errors.name && <span className="field-error-msg">{errors.name}</span>}
              </label>
              <label className={errors.email ? "has-error" : ""}>
                Email Address *
                <input required type="email" value={form.email} onChange={(e) => handleChange("email", e.target.value)} autoComplete="email" placeholder="you@example.com" />
                {errors.email && <span className="field-error-msg">{errors.email}</span>}
              </label>
            </div>

            <label className={errors.phone ? "has-error" : ""}>
              Phone Number
              <input type="tel" value={form.phone} onChange={(e) => handleChange("phone", e.target.value)} autoComplete="tel" placeholder="e.g. +94 77 123 4567 (Optional)" />
              {errors.phone && <span className="field-error-msg">{errors.phone}</span>}
            </label>

            <label>
              Subject
              <select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="" disabled>Select inquiry type</option>
                <option>Reservation Inquiry</option>
                <option>Feedback & Suggestions</option>
                <option>Complaint</option>
                <option>Catering Services</option>
                <option>Business Partnership</option>
                <option>Other</option>
              </select>
            </label>

            <label>
              Message *
              <textarea required minLength={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Write your message here..." />
            </label>

            <TurnstileWidget siteKey={turnstile.siteKey} loaded={turnstile.loaded} onToken={onTurnstileToken} />
            
            <button className="primary-btn full" disabled={submitting}>
              <Send size={17} /> {submitting ? "Sending message..." : "Send Message"}
            </button>
          </form>

          {/* Right: Location details, Opening Hours & Response Times */}
          <div className="contact-details-panel">
            {/* Map Preview Card */}
            <article className="location-card-premium">
              <div className="map-preview-small">
                <MapPin size={38} className="map-pin-anim" />
                <h3>PaSSSna Restaurant</h3>
                <p>{footer.address || "Restaurant address will be updated soon."}</p>
              </div>
              <div className="location-info-small">
                <p><MapPin size={18} /><span><b>Address</b>{footer.address || "PaSSSna HQ, Colombo"}</span></p>
                <p><Send size={18} /><span><b>Getting Here</b>Free parking available - 5 min walk from nearest station</span></p>
                <p><Truck size={18} /><span><b>Parking</b>Complimentary valet & parking slots available</span></p>
              </div>
            </article>

            {/* Opening Hours & typical response card */}
            <article className="hours-card-premium">
              <div className="hours-card-header">
                <Clock size={20} />
                <h2>Opening Hours & Schedule</h2>
              </div>
              <div className="hours-grid-list">
                {(footer.hours || []).map((line, index) => (
                  <div className="hours-row-item" key={line.label}>
                    <span>{line.label}</span>
                    <strong>{line.value}</strong>
                  </div>
                ))}
                <div className="hours-row-item">
                  <span>Holidays</span>
                  <strong>12 PM - 8 PM</strong>
                </div>
              </div>
              
              <div className="response-time-box">
                <p><Info size={16} /> <b>Email replies:</b> ~2-4 hours | <b>Phone:</b> Immediate | <b>Reservations:</b> ~1 hour</p>
              </div>

              {/* Socials inside hours card */}
              <div className="socials-container-new">
                <span>Connect:</span>
                <div className="socials-pills-list">
                  {(footer.socials || []).filter((social) => social.url).map((social) => (
                    <a href={social.url} key={social.label} target="_blank" rel="noreferrer" className="social-pill-new">
                      {social.label}
                    </a>
                  ))}
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 4. Frequently Asked Questions accordion */}
      <section className="contact-faq-section">
        <div className="section-head centered">
          <h2><MessageSquare size={22} /> Frequently Asked Questions</h2>
          <p>Common inquiries about bookings, catering, and orders.</p>
        </div>
        <div className="faq-grid-two-col">
          {[
            ["Can I reserve for a special occasion?", "Yes. Mention birthdays, anniversaries or private events in the reservation notes and our team will get back to you with custom table decorations or specials."],
            ["How fast do you reply to contact form queries?", "Most messages are handled within 2-4 hours, while direct calls and reservations are prioritized immediately."],
            ["Do you offer catering services for external events?", "Yes! Catering requests go to the admin contact board. Fill out the contact form with details and our events coordinator will reach out to you."],
            ["Is there any vegetarian or vegan option available?", "Absolutely! PaSSSna features dedicated vegetarian and vegan items on the menu. You can use our menu filters to view them easily."]
          ].map(([q, a]) => (
            <details className="faq-details-card" key={q}>
              <summary><b>{q}</b><ChevronRight size={18} /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
