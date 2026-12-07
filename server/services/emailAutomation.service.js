const nodemailer = require("nodemailer");
const { Resend } = require("resend");
const { getPool, isMysqlConnected, loadFallbackStore, saveFallbackStore } = require("../config/db");

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.timexceramic.com";
const DEFAULT_SENDER_EMAIL = "timexwebsite@timexceramic.com";
const TIMEX_PHONE = "+91 22 2612 2960";
const TIMEX_WHATSAPP = "+91 90224 81760";

const DEFAULT_AUTOMATION_SETTINGS = {
  abandonedEnabled: true,
  stage1Minutes: 60,     // 1 hour
  stage2Minutes: 1440,   // 24 hours
  stage3Minutes: 4320,   // 72 hours (3 days)
  senderName: "Timex Ceramic",
  senderEmail: process.env.SMTP_USER || DEFAULT_SENDER_EMAIL,
};

const DEFAULT_TEMPLATES = [
  {
    id: "tpl-abandoned-1",
    slug: "abandoned-cart-stage-1",
    name: "Abandoned Basket — Reminder 1 (1 Hour)",
    category: "abandoned_cart",
    subject: "You left curated tiles in your Timex Ceramic Enquiry Basket",
    preheader: "Your selected tile sizes & colours are saved and ready.",
    heading: "Your Timex Tile Selection Is Waiting",
    bodyHtml:
      "<p>Hello {{name}},</p><p>We noticed you added these architectural tile surfaces to your Timex Ceramic Enquiry Basket. Our team is ready to share pricing, availability, and sample dispatch details whenever you are ready.</p>",
    ctaText: "Complete Your Enquiry",
    ctaUrl: `${SITE_URL}/world-of-tiles`,
    isActive: true,
  },
  {
    id: "tpl-abandoned-2",
    slug: "abandoned-cart-stage-2",
    name: "Abandoned Basket — Reminder 2 (24 Hours)",
    category: "abandoned_cart",
    subject: "Still planning your space? Request free guidance on your saved tiles",
    preheader: "Talk to our tile specialists or request physical samples.",
    heading: "Need Samples or Project Pricing?",
    bodyHtml:
      "<p>Hello {{name}},</p><p>Your curated Timex Ceramic tile list is still saved for you. Whether you are designing a residential bathroom, kitchen, or commercial facade, our surface experts can help with box calculations and sample dispatch.</p>",
    ctaText: "View Saved Tiles & Enquire",
    ctaUrl: `${SITE_URL}/world-of-tiles`,
    isActive: true,
  },
  {
    id: "tpl-abandoned-3",
    slug: "abandoned-cart-stage-3",
    name: "Abandoned Basket — Final Reminder (72 Hours)",
    category: "abandoned_cart",
    subject: "Final reminder: Your Timex Ceramic tile enquiry basket",
    preheader: "Last check-in regarding your selected surfaces.",
    heading: "Final Reminder for Your Tile Selection",
    bodyHtml:
      "<p>Hello {{name}},</p><p>This is a gentle final reminder about the tiles you selected on Timex Ceramic. Submit your enquiry anytime to receive priority trade quotes and stock confirmation from our Mumbai showroom team.</p>",
    ctaText: "Return to Timex Ceramic",
    ctaUrl: `${SITE_URL}/contact`,
    isActive: true,
  },
  {
    id: "tpl-promo-new-arrivals",
    slug: "promo-new-arrivals",
    name: "Promotional — New Arrivals Showcase",
    category: "promotional",
    subject: "New Arrivals: Designer European & Porcelain Tiles | Timex Ceramic",
    preheader: "Explore our newest textured, marble, and subway surfaces.",
    heading: "Discover Our Latest Tile Collections",
    bodyHtml:
      "<p>Hello {{name}},</p><p>Elevate your upcoming projects with Timex Ceramic's newest imported porcelain, fluted subway, and natural stone-look collections. Browse high-resolution room ambiences and request samples directly online.</p>",
    ctaText: "Explore New Arrivals",
    ctaUrl: `${SITE_URL}/world-of-tiles?filter=new-arrivals`,
    isActive: true,
  },
  {
    id: "tpl-promo-trade",
    slug: "promo-trade-architect",
    name: "Promotional — Architects & Trade Exclusive",
    category: "promotional",
    subject: "Exclusive Trade Support & Sample Dispatch | Timex Ceramic",
    preheader: "Dedicated assistance for architects, interior designers, and dealers.",
    heading: "Dedicated Trade & Architect Support",
    bodyHtml:
      "<p>Hello {{name}},</p><p>Planning an upcoming residential, hospitality, or commercial project? Timex Ceramic offers curated sample kits, custom catalogue PDFs, and priority dispatch across India.</p>",
    ctaText: "Visit Architect Studio",
    ctaUrl: `${SITE_URL}/architect-portal`,
    isActive: true,
  },
];

function getSmtpStatus() {
  const user = process.env.SMTP_USER || DEFAULT_SENDER_EMAIL;
  const pass = process.env.SMTP_PASS || "";
  const host = process.env.SMTP_HOST || (user.includes("@gmail.com") || pass ? "smtp.gmail.com" : "");
  const port = Number(process.env.SMTP_PORT || 465);
  const resendConfigured = Boolean(process.env.RESEND_API_KEY);
  return {
    senderEmail: process.env.SMTP_FROM_EMAIL || user,
    smtpUser: user,
    smtpHost: host || "smtp.gmail.com",
    smtpPort: port,
    smtpConfigured: Boolean(user && pass),
    resendConfigured,
    ready: Boolean((user && pass) || resendConfigured),
  };
}

function createTransporter() {
  const user = process.env.SMTP_USER || DEFAULT_SENDER_EMAIL;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return null;

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE !== undefined ? process.env.SMTP_SECURE === "true" : port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    tls: { rejectUnauthorized: false },
  });
}

function buildBasketItemsHtml(items = []) {
  if (!Array.isArray(items) || items.length === 0) return "";
  return `
    <div style="margin: 22px 0;">
      <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.2px; color: #C95745; margin-bottom: 10px;">
        Saved Tiles in Your Basket (${items.length})
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 13px; border: 1px solid #e5e7eb;">
        <thead>
          <tr style="background-color: #101B38; color: #ffffff;">
            <th style="padding: 9px 10px; text-align: left;">Product</th>
            <th style="padding: 9px 10px; text-align: left;">Color</th>
            <th style="padding: 9px 10px; text-align: left;">Size</th>
            <th style="padding: 9px 10px; text-align: left;">Qty</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map((p) => {
              const link = p.slug ? `${SITE_URL}/product/${p.slug}${p.color ? `?color=${encodeURIComponent(p.color)}` : ""}` : SITE_URL;
              return `
                <tr style="border-bottom: 1px solid #e5e7eb;">
                  <td style="padding: 9px 10px; font-weight: 600; color: #101B38;">
                    <a href="${link}" style="color: #101B38; text-decoration: none;">${p.name || "Tile Surface"}</a>
                  </td>
                  <td style="padding: 9px 10px; color: #374151;">${p.color || "—"}</td>
                  <td style="padding: 9px 10px; color: #374151;">${p.size || "Standard"}</td>
                  <td style="padding: 9px 10px; font-weight: 600; color: #101B38;">${p.quantity || 1} Box(es)</td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderBrandedEmailHtml({ heading, preheader, bodyHtml, ctaText, ctaUrl, items = [], recipientEmail = "", name = "Valued Client" }) {
  const safeName = name && name.trim() ? name.trim() : "Valued Client";
  const resolvedBody = String(bodyHtml || "")
    .replace(/\{\{name\}\}/gi, safeName)
    .replace(/\{\{site_url\}\}/gi, SITE_URL);
  const itemsHtml = buildBasketItemsHtml(items);
  const unsubUrl = recipientEmail
    ? `${SITE_URL}/api/v1/emails/unsubscribe?email=${encodeURIComponent(recipientEmail)}`
    : `${SITE_URL}/contact`;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${heading || "Timex Ceramic"}</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f3f4f6; margin: 0; padding: 24px; color: #1f2937;">
      ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>` : ""}
      <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 6px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); border: 1px solid #e5e7eb;">
        <div style="background-color: #101B38; padding: 26px 32px; text-align: center; border-bottom: 3px solid #C95745;">
          <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 800; letter-spacing: 2px;">TIMEX CERAMIC</h1>
          <p style="color: #EDEAE4; margin: 6px 0 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 2.5px;">World-Class Tiles for Inspiring Spaces</p>
        </div>

        <div style="padding: 32px;">
          <h2 style="font-size: 20px; color: #101B38; margin: 0 0 16px 0;">${heading || "Timex Ceramic"}</h2>
          <div style="font-size: 14px; line-height: 1.65; color: #374151;">
            ${resolvedBody}
          </div>

          ${itemsHtml}

          ${
            ctaText && ctaUrl
              ? `
            <div style="text-align: center; margin: 28px 0 12px 0;">
              <a href="${ctaUrl}" style="display: inline-block; background-color: #101B38; color: #FCFBF8; text-decoration: none; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.4px; padding: 14px 28px; border-radius: 3px; border-bottom: 2px solid #C95745;">
                ${ctaText} &rarr;
              </a>
            </div>
          `
              : ""
          }

          <div style="font-size: 12.5px; color: #64748b; line-height: 1.6; margin-top: 24px; border-top: 1px solid #e5e7eb; padding-top: 14px;">
            <strong style="color: #101B38;">Timex Ceramic</strong> | Chandan Exports<br>
            402 Pratik Avenue, Opp. Shiv Sagar Restaurant, Nehru Road, Vile Parle (E), Mumbai – 400 057<br>
            <strong>Phone:</strong> ${TIMEX_PHONE} &nbsp;|&nbsp; <strong>WhatsApp:</strong> ${TIMEX_WHATSAPP}<br>
            <strong>Email:</strong> <a href="mailto:timexwebsite@timexceramic.com" style="color: #C95745; text-decoration: none;">timexwebsite@timexceramic.com</a>
          </div>
        </div>

        <div style="background-color: #f8fafc; padding: 14px 24px; text-align: center; border-top: 1px solid #e5e7eb; font-size: 11px; color: #94a3b8;">
          &copy; ${new Date().getFullYear()} Timex Ceramic. All rights reserved. &nbsp;|&nbsp;
          <a href="${unsubUrl}" style="color: #64748b; text-decoration: underline;">Unsubscribe</a>
        </div>
      </div>
    </body>
    </html>
  `;
}

async function logEmailDelivery({ campaignId = null, recipientEmail, subject, emailType, status, errorMessage = null }) {
  const id = `elog-${Date.now()}-${Math.round(Math.random() * 1e5)}`;
  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      await pool.query(
        `INSERT INTO email_logs (id, campaign_id, recipient_email, subject, email_type, status, error_message, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
        [id, campaignId, recipientEmail, subject, emailType, status, errorMessage]
      );
      return;
    } catch (_) {}
  }
  const store = loadFallbackStore();
  store.email_logs = store.email_logs || [];
  store.email_logs.unshift({
    id,
    campaign_id: campaignId,
    recipient_email: recipientEmail,
    subject,
    email_type: emailType,
    status,
    error_message: errorMessage,
    created_at: new Date().toISOString(),
  });
  store.email_logs = store.email_logs.slice(0, 300);
  saveFallbackStore(store);
}

async function sendAutomatedEmail({ to, subject, html, text = "", emailType = "campaign", campaignId = null }) {
  const from = process.env.SMTP_FROM_EMAIL || `"Timex Ceramic" <${process.env.SMTP_USER || DEFAULT_SENDER_EMAIL}>`;
  const transporter = createTransporter();

  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from,
        to,
        replyTo: process.env.ADMIN_NOTIFICATION_EMAIL || "info@timexceramic.com",
        subject,
        html,
        text: text || subject,
      });
      await logEmailDelivery({ campaignId, recipientEmail: to, subject, emailType, status: "SENT" });
      return { success: true, method: "smtp", messageId: info.messageId };
    } catch (err) {
      await logEmailDelivery({
        campaignId,
        recipientEmail: to,
        subject,
        emailType,
        status: "FAILED",
        errorMessage: err.message,
      });
      return { success: false, method: "smtp", error: err.message };
    }
  }

  if (process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { data, error } = await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL || from,
        to: [to],
        subject,
        html,
        text: text || subject,
      });
      if (error) {
        await logEmailDelivery({ campaignId, recipientEmail: to, subject, emailType, status: "FAILED", errorMessage: error.message });
        return { success: false, method: "resend", error: error.message };
      }
      await logEmailDelivery({ campaignId, recipientEmail: to, subject, emailType, status: "SENT" });
      return { success: true, method: "resend", messageId: data?.id };
    } catch (err) {
      await logEmailDelivery({ campaignId, recipientEmail: to, subject, emailType, status: "FAILED", errorMessage: err.message });
      return { success: false, method: "resend", error: err.message };
    }
  }

  const errMsg = "SMTP credentials (SMTP_USER / SMTP_PASS) not configured on server.";
  await logEmailDelivery({ campaignId, recipientEmail: to, subject, emailType, status: "FAILED", errorMessage: errMsg });
  return { success: false, method: "none", error: errMsg };
}

async function ensureDefaultTemplatesSeeded() {
  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      const [rows] = await pool.query("SELECT COUNT(*) AS count FROM email_templates");
      if (rows[0].count === 0) {
        for (const tpl of DEFAULT_TEMPLATES) {
          await pool.query(
            `INSERT IGNORE INTO email_templates (id, slug, name, category, subject, preheader, heading, body_html, cta_text, cta_url, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [tpl.id, tpl.slug, tpl.name, tpl.category, tpl.subject, tpl.preheader, tpl.heading, tpl.bodyHtml, tpl.ctaText, tpl.ctaUrl, tpl.isActive]
          );
        }
      }
      return;
    } catch (_) {}
  }
  const store = loadFallbackStore();
  if (!Array.isArray(store.email_templates) || store.email_templates.length === 0) {
    store.email_templates = DEFAULT_TEMPLATES;
    saveFallbackStore(store);
  }
}

async function getAutomationSettings() {
  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      const [rows] = await pool.query("SELECT setting_value FROM site_settings WHERE setting_key = 'email_automation_settings' LIMIT 1");
      if (rows.length > 0 && rows[0].setting_value) {
        return { ...DEFAULT_AUTOMATION_SETTINGS, ...JSON.parse(rows[0].setting_value) };
      }
    } catch (_) {}
  }
  const store = loadFallbackStore();
  return { ...DEFAULT_AUTOMATION_SETTINGS, ...(store.email_settings || {}) };
}

async function isEmailUnsubscribed(email) {
  const norm = String(email || "").trim().toLowerCase();
  if (!norm) return true;
  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      const [rows] = await pool.query("SELECT email FROM email_unsubscribes WHERE LOWER(email) = ? LIMIT 1", [norm]);
      if (rows.length > 0) return true;
    } catch (_) {}
  }
  const store = loadFallbackStore();
  return (store.email_unsubscribes || []).some((e) => String(e).toLowerCase() === norm);
}

async function getTemplatesList() {
  await ensureDefaultTemplatesSeeded();
  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      const [rows] = await pool.query("SELECT * FROM email_templates ORDER BY category ASC, created_at ASC");
      return rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        category: r.category,
        subject: r.subject,
        preheader: r.preheader || "",
        heading: r.heading,
        bodyHtml: r.body_html,
        ctaText: r.cta_text || "",
        ctaUrl: r.cta_url || "",
        isActive: Boolean(r.is_active),
      }));
    } catch (_) {}
  }
  const store = loadFallbackStore();
  return store.email_templates || DEFAULT_TEMPLATES;
}

async function processDueAbandonedCarts() {
  const settings = await getAutomationSettings();
  if (!settings.abandonedEnabled) return { processed: 0, skipped: "disabled" };

  const templates = await getTemplatesList();
  const stageMap = {
    0: { slug: "abandoned-cart-stage-1", nextDelayMin: settings.stage2Minutes - settings.stage1Minutes, nextStage: 1 },
    1: { slug: "abandoned-cart-stage-2", nextDelayMin: settings.stage3Minutes - settings.stage2Minutes, nextStage: 2 },
    2: { slug: "abandoned-cart-stage-3", nextDelayMin: null, nextStage: 3 },
  };

  let dueCarts = [];
  if (isMysqlConnected()) {
    try {
      const pool = getPool();
      const [rows] = await pool.query(
        "SELECT * FROM abandoned_carts WHERE status = 'active' AND reminder_stage < 3 AND next_reminder_at IS NOT NULL AND next_reminder_at <= NOW() LIMIT 25"
      );
      dueCarts = rows;
    } catch (_) {}
  }

  let processed = 0;
  for (const cart of dueCarts) {
    if (await isEmailUnsubscribed(cart.email)) {
      if (isMysqlConnected()) {
        await getPool().query("UPDATE abandoned_carts SET status = 'unsubscribed' WHERE id = ?", [cart.id]).catch(() => {});
      }
      continue;
    }

    const stageCfg = stageMap[cart.reminder_stage];
    if (!stageCfg) continue;

    const tpl = templates.find((t) => t.slug === stageCfg.slug) || DEFAULT_TEMPLATES[cart.reminder_stage];
    let items = [];
    try {
      items = typeof cart.items_json === "string" ? JSON.parse(cart.items_json) : cart.items_json || [];
    } catch (_) {}
    if (!Array.isArray(items) || items.length === 0) continue;

    const html = renderBrandedEmailHtml({
      heading: tpl.heading,
      preheader: tpl.preheader,
      bodyHtml: tpl.bodyHtml,
      ctaText: tpl.ctaText,
      ctaUrl: tpl.ctaUrl,
      items,
      recipientEmail: cart.email,
      name: cart.name || "Valued Client",
    });

    const result = await sendAutomatedEmail({
      to: cart.email,
      subject: tpl.subject,
      html,
      emailType: "abandoned_cart",
    });

    if (result.success && isMysqlConnected()) {
      const nextStatus = stageCfg.nextStage >= 3 ? "completed" : "active";
      const nextAtSql =
        stageCfg.nextDelayMin && stageCfg.nextDelayMin > 0
          ? `DATE_ADD(NOW(), INTERVAL ${Math.max(15, Number(stageCfg.nextDelayMin))} MINUTE)`
          : "NULL";
      await getPool()
        .query(
          `UPDATE abandoned_carts SET reminder_stage = ?, status = ?, next_reminder_at = ${nextAtSql} WHERE id = ?`,
          [stageCfg.nextStage, nextStatus, cart.id]
        )
        .catch(() => {});
      processed++;
    }
  }

  return { processed };
}

let schedulerTimer = null;
function startAbandonedCartScheduler() {
  // Run only on primary PM2 cluster instance to avoid duplicate reminder emails
  if (process.env.NODE_APP_INSTANCE && process.env.NODE_APP_INSTANCE !== "0") {
    return;
  }
  if (schedulerTimer) return;
  schedulerTimer = setInterval(() => {
    processDueAbandonedCarts().catch((err) => {
      console.warn("[EmailAutomation] Scheduler error:", err.message);
    });
  }, 15 * 60 * 1000);
  if (schedulerTimer.unref) schedulerTimer.unref();
  console.log("[EmailAutomation] Abandoned Cart reminder scheduler active (15m interval).");
}

module.exports = {
  DEFAULT_AUTOMATION_SETTINGS,
  DEFAULT_TEMPLATES,
  getSmtpStatus,
  getAutomationSettings,
  getTemplatesList,
  ensureDefaultTemplatesSeeded,
  renderBrandedEmailHtml,
  logEmailDelivery,
  sendAutomatedEmail,
  isEmailUnsubscribed,
  processDueAbandonedCarts,
  startAbandonedCartScheduler,
};

