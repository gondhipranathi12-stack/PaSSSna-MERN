import { env, restaurantConfig } from "./config.js";
import logger from "./logger.js";
import { sendMail } from "./integrations.js";
import { cleanInternalPath } from "./utils.js";

export function escapeMailHtml(value = "") {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function absoluteUrl(baseUrl, internalPath) {
  const path = cleanInternalPath(internalPath || "/", "/");
  if (!baseUrl) return path;
  return `${String(baseUrl).replace(/\/$/, "")}${path}`;
}

function mailShell({ tone = "customer", eyebrow, title, body, actionLabel, actionUrl }) {
  const isAdmin = tone === "admin";
  const gradient = isAdmin ? "linear-gradient(135deg,#7b1012,#d9342e)" : "linear-gradient(135deg,#d9342e,#f8bd2f)";
  const baseUrl = isAdmin ? env.adminUrl || env.clientUrl : env.clientUrl;
  const href = actionUrl ? absoluteUrl(baseUrl, actionUrl) : "";
  return `
    <div style="margin:0;background:#fff8ec;padding:28px;font-family:Arial,sans-serif;color:#141923">
      <div style="max-width:640px;margin:auto;background:#fff;border:1px solid #f0ddc4;border-radius:18px;overflow:hidden">
        <div style="background:${gradient};padding:22px 26px;color:#fff">
          <div style="font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">${escapeMailHtml(eyebrow)}</div>
          <h1 style="margin:8px 0 0;font-size:28px;line-height:1.15">${escapeMailHtml(title)}</h1>
        </div>
        <div style="padding:26px;font-size:16px;line-height:1.6">
          <p style="margin:0 0 22px">${escapeMailHtml(body)}</p>
          ${href && actionLabel ? `<a href="${escapeMailHtml(href)}" style="display:inline-block;background:#d9342e;color:#fff;text-decoration:none;font-weight:700;border-radius:12px;padding:12px 18px">${escapeMailHtml(actionLabel)}</a>` : ""}
          <p style="margin:24px 0 0;color:#7a7068;font-size:13px">This message was sent by PaSSSna automated updates.</p>
        </div>
      </div>
    </div>`;
}

async function sendSafeMail({ to, subject, html, label, attachments }) {
  if (!to) return false;
  try {
    await sendMail({ to, subject, html, attachments });
    return true;
  } catch (error) {
    logger.error(`${label || "Email"} could not be sent`, error);
    return false;
  }
}

export function buildIcsEvent({ summary, description, startDate, startTime, durationMinutes = 60, location, organizer }) {
  const start = new Date(`${startDate}T${startTime}:00`);
  const end = new Date(start.getTime() + durationMinutes * 60000);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PaSSSna//Reservation//EN",
    "BEGIN:VEVENT",
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${summary}`,
    description ? `DESCRIPTION:${description.replace(/\n/g, "\\n")}` : "",
    location ? `LOCATION:${location}` : "",
    organizer ? `ORGANIZER;CN=${organizer}:mailto:${restaurantConfig.contactEmail || "info@passsna.com"}` : "",
    "END:VEVENT", "END:VCALENDAR"
  ].filter(Boolean).join("\r\n");
  return lines;
}

export async function sendCustomerMail({ to, subject, title, body, actionLabel, actionUrl, eyebrow = "PaSSSna Restaurant", attachments } = {}) {
  return sendSafeMail({
    to,
    subject,
    label: "Customer email",
    html: mailShell({ tone: "customer", eyebrow, title, body, actionLabel, actionUrl }),
    attachments
  });
}

export async function sendAdminMail({ to, subject, title, body, actionLabel, actionUrl }) {
  return sendSafeMail({
    to,
    subject,
    label: "Admin email",
    html: mailShell({ tone: "admin", eyebrow: "PaSSSna admin", title, body, actionLabel, actionUrl })
  });
}
