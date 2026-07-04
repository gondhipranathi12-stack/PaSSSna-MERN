import { Seo } from "../utils/helpers.jsx";
import { PageTitle } from "../utils/components.jsx";
import { Clock, Info, ShieldCheck, Heart, FileText, CheckCircle } from "lucide-react";

export default function StaticPage({ type }) {
  if (type === "about") {
    return (
      <main className="page-shell narrow static-page-content">
        <Seo title="About PaSSSna" description="Learn about the culinary philosophy, history, and modern operation system behind PaSSSna." />
        <PageTitle title="About PaSSSna" text="Sri Lankan Soul. International Finish." />
        
        <section className="static-section">
          <h3><Heart size={20} className="inline-icon" /> Our Culinary Philosophy</h3>
          <p>
            PaSSSna was born out of a passion to share the rich, bold, and vibrant heritage of Sri Lankan cuisine with a modern international finish. Our kitchen merges traditional family recipes, hand-ground spices, and authentic local techniques with contemporary plating and global culinary standards.
          </p>
          <p>
            From the fiery complexity of our signature curries to the delicate balance of our fresh juices and fusion desserts, every dish is crafted to tell a story of heritage, passion, and refinement.
          </p>
        </section>

        <section className="static-section">
          <h3><Info size={20} className="inline-icon" /> A Modern Dining Experience</h3>
          <p>
            Beyond the food, PaSSSna is built to deliver seamless convenience. Our advanced restaurant operation system provides our guests with instant online ordering, dynamic real-time table reservations, digital loyalty rewards, and interactive kiosk ordering directly at their table.
          </p>
          <p>
            Whether you are ordering hot and fresh meals to your doorstep, scheduling a takeaway, or celebrating a special occasion in our dining hall, our mission is to ensure every moment is memorable and effortless.
          </p>
        </section>
      </main>
    );
  }

  if (type === "privacy") {
    return (
      <main className="page-shell narrow static-page-content">
        <Seo title="Privacy Policy" description="Read our privacy policy to understand how PaSSSna manages and protects your customer data." />
        <PageTitle title="Privacy Policy" text="Your trust and security are our top priorities." />
        
        <section className="static-section">
          <h3><ShieldCheck size={20} className="inline-icon" /> Data Collection and Usage</h3>
          <p>
            We collect basic contact information (including your name, email address, phone number, and delivery address) solely to facilitate food orders, manage table bookings, verify accounts, and administer loyalty points.
          </p>
          <p>
            PaSSSna does not sell, rent, or distribute customer details to third-party marketing services. Your personal information is accessed only by authorized staff members to prepare and deliver your orders.
          </p>
        </section>

        <section className="static-section">
          <h3><ShieldCheck size={20} className="inline-icon" /> Cookie and Security Policy</h3>
          <p>
            Our web application uses secure, HTTP-only cookies to handle user authentication, remember login preferences, and protect checkout sessions. All communications are encrypted over secure channels (HTTPS) to safeguard your profile data and payment credentials.
          </p>
        </section>
      </main>
    );
  }

  if (type === "terms") {
    return (
      <main className="page-shell narrow static-page-content">
        <Seo title="Terms & Conditions" description="Review PaSSSna's customer terms of service, ordering policies, and reservation guidelines." />
        <PageTitle title="Terms & Conditions" text="Guidelines for orders, reservations, and rewards." />
        
        <section className="static-section">
          <h3><FileText size={20} className="inline-icon" /> Ordering & Fulfillment</h3>
          <p>
            All delivery and takeaway orders placed via the online portal are subject to kitchen availability and queue capacities. Estimated preparation and delivery times (typically 30-45 minutes) are approximations and may vary depending on peak hours or weather conditions.
          </p>
          <p>
            Orders marked as Cash on Delivery (COD) or Counter Payment must be paid in full during handover. Any fraudulent orders or refusal of payment will result in immediate suspension of the associated customer account.
          </p>
        </section>

        <section className="static-section">
          <h3><CheckCircle size={20} className="inline-icon" /> Table Reservations</h3>
          <p>
            Table bookings made online are held for a maximum of 15 minutes past the scheduled arrival time. Parties exceeding 10 guests must contact restaurant management directly to arrange custom seating and menu setups.
          </p>
        </section>
      </main>
    );
  }

  return null;
}
