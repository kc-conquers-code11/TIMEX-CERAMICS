const express = require("express");
const router = express.Router();
const { getPool, isMysqlConnected, loadFallbackStore, saveFallbackStore } = require("../config/db");
const {
  getSmtpStatus,
  getAutomationSettings,
  getTemplatesList,
  ensureDefaultTemplatesSeeded,
  renderBrandedEmailHtml,
  sendAutomatedEmail,
  isEmailUnsubscribed,
  processDueAbandonedCarts,
} = require("../services/emailAutomation.service");

// POST /api/v1/emails/abandoned-cart (Save/update customer basket for interval recovery)
router.post("/abandoned-cart", async (req, res) => {
  const { sessionId, email, name, phone, items } = req.body || {};
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!sessionId || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ success: false, error: "Valid sessionId and email are required." });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.json({ success: true, skipped: "empty_cart" });
  }

  try {
    const settings = await getAutomationSettings();
    const id = `ac-${String(sessionId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48)}`;
    const delayMin = Math.max(5, Number(settings.stage1Minutes || 60));

    if (isMysqlConnected()) {
      const pool = getPool();
      const [existing] = await pool.query("SELECT id, status FROM abandoned_carts WHERE id = ? OR email = ? AND status = 'active' LIMIT 1", [id, cleanEmail]);
      if (existing.length > 0) {
        await pool.query(
          `UPDATE abandoned_carts
           SET session_id = ?, email = ?, name = COALESCE(?, name), phone = COALESCE(?, phone),
               items_json = ?, last_activity_at = NOW(),
               next_reminder_at = CASE WHEN reminder_stage = 0 THEN DATE_ADD(NOW(), INTERVAL ? MINUTE) ELSE next_reminder_at END
           WHERE id = ?`,
          [sessionId, cleanEmail, name || null, phone || null, JSON.stringify(items), delayMin, existing[0].id]
        );
      } else {
        await pool.query(
          `INSERT INTO abandoned_carts (id, session_id, email, name, phone, items_json, status, reminder_stage, last_activity_at, next_reminder_at)
           VALUES (?, ?, ?, ?, ?, ?, 'active', 0, NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
          [id, sessionId, cleanEmail, name || null, phone || null, JSON.stringify(items), delayMin]
        );
      }
    }
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/emails/abandoned-cart/convert (Mark converted when enquiry submitted)
router.post("/abandoned-cart/convert", async (req, res) => {
  const { sessionId, email } = req.body || {};
  try {
    if (isMysqlConnected()) {
      const pool = getPool();
      if (sessionId || email) {
        await pool.query(
          "UPDATE abandoned_carts SET status = 'converted', next_reminder_at = NULL WHERE (session_id = ? OR LOWER(email) = ?) AND status = 'active'",
          [sessionId || "", String(email || "").trim().toLowerCase()]
        );
      }
    }
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/emails/unsubscribe?email=...
router.get("/unsubscribe", async (req, res) => {
  const email = String(req.query.email || "").trim().toLowerCase();
  if (email) {
    try {
      if (isMysqlConnected()) {
        const pool = getPool();
        await pool.query("INSERT IGNORE INTO email_unsubscribes (email) VALUES (?)", [email]);
        await pool.query("UPDATE abandoned_carts SET status = 'unsubscribed', next_reminder_at = NULL WHERE LOWER(email) = ?", [email]);
      } else {
        const store = loadFallbackStore();
        store.email_unsubscribes = Array.from(new Set([...(store.email_unsubscribes || []), email]));
        saveFallbackStore(store);
      }
    } catch (_) {}
  }
  res.setHeader("Content-Type", "text/html");
  return res.send(`
    <html><body style="font-family:sans-serif;background:#F7F5F0;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
      <div style="background:#fff;padding:36px;border-radius:8px;max-width:460px;text-align:center;border:1px solid #EDEAE4;">
        <h2 style="color:#101B38;margin-top:0;">Unsubscribed</h2>
        <p style="color:#555;font-size:14px;">${email ? `<strong>${email}</strong> has been` : "You have been"} removed from Timex Ceramic automated reminders and promotional emails.</p>
        <a href="https://www.timexceramic.com" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#101B38;color:#fff;text-decoration:none;border-radius:4px;font-size:12px;">Return to Timex Ceramic</a>
      </div>
    </body></html>
  `);
});

// GET /api/v1/emails/overview (Admin dashboard data)
router.get("/overview", async (req, res) => {
  try {
    await ensureDefaultTemplatesSeeded();
    const templates = await getTemplatesList();
    const settings = await getAutomationSettings();
    const smtpStatus = getSmtpStatus();

    let campaigns = [];
    let abandonedCarts = [];
    let logs = [];
    let audienceCounts = { all_leads: 0, architects_dealers: 0, abandoned_carts: 0 };

    if (isMysqlConnected()) {
      const pool = getPool();
      const [campRows] = await pool.query("SELECT * FROM email_campaigns ORDER BY created_at DESC LIMIT 50");
      campaigns = campRows;

      const [cartRows] = await pool.query("SELECT * FROM abandoned_carts ORDER BY updated_at DESC LIMIT 100");
      abandonedCarts = cartRows.map((c) => {
        let items = [];
        try { items = JSON.parse(c.items_json || "[]"); } catch (_) {}
        return { ...c, items };
      });

      const [logRows] = await pool.query("SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 100");
      logs = logRows;

      const [enqRows] = await pool.query("SELECT id, type, name, email, phone, company, message, status, page_source, details_json, created_at FROM enquiries ORDER BY created_at DESC LIMIT 100");
      const allSet = new Set();
      const tradeSet = new Set();
      var enquiriesList = [];
      for (const r of enqRows) {
        let parsedDetails = {};
        try { parsedDetails = r.details_json ? JSON.parse(r.details_json) : {}; } catch (_) {}
        enquiriesList.push({
          id: r.id,
          type: r.type,
          name: r.name,
          email: r.email,
          phone: r.phone,
          company: r.company,
          message: r.message,
          status: r.status,
          page_source: r.page_source,
          details: parsedDetails,
          created_at: r.created_at,
        });
        if (!r.email) continue;
        const em = String(r.email).trim().toLowerCase();
        allSet.add(em);
        const t = String(r.type || "").toUpperCase();
        if (t.includes("ARCHITECT") || t.includes("DEALER") || t.includes("TRADE")) {
          tradeSet.add(em);
        }
      }
      audienceCounts = {
        all_leads: allSet.size,
        architects_dealers: tradeSet.size,
        abandoned_carts: abandonedCarts.filter((c) => c.status === "active").length,
      };
    } else {
      const store = loadFallbackStore();
      campaigns = store.email_campaigns || [];
      logs = store.email_logs || [];
      var enquiriesList = (store.enquiries || []).slice(0, 100);
    }

    return res.json({
      success: true,
      smtpStatus,
      settings,
      templates,
      campaigns,
      abandonedCarts,
      logs,
      enquiries: enquiriesList,
      audienceCounts,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/v1/emails/settings
router.put("/settings", async (req, res) => {
  try {
    const current = await getAutomationSettings();
    const updated = {
      ...current,
      abandonedEnabled: req.body.abandonedEnabled !== undefined ? Boolean(req.body.abandonedEnabled) : current.abandonedEnabled,
      stage1Minutes: Math.max(5, Number(req.body.stage1Minutes || current.stage1Minutes)),
      stage2Minutes: Math.max(15, Number(req.body.stage2Minutes || current.stage2Minutes)),
      stage3Minutes: Math.max(30, Number(req.body.stage3Minutes || current.stage3Minutes)),
      senderName: String(req.body.senderName || current.senderName).trim(),
    };

    if (isMysqlConnected()) {
      const pool = getPool();
      await pool.query(
        `INSERT INTO site_settings (id, setting_key, setting_value)
         VALUES ('set-email-auto', 'email_automation_settings', ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()`,
        [JSON.stringify(updated)]
      );
    }
    const store = loadFallbackStore();
    store.email_settings = updated;
    saveFallbackStore(store);

    return res.json({ success: true, settings: updated });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/emails/templates (Create) & PUT /api/v1/emails/templates/:id (Update)
router.post("/templates", async (req, res) => {
  const { name, category, subject, preheader, heading, bodyHtml, ctaText, ctaUrl } = req.body || {};
  if (!name || !subject || !heading) {
    return res.status(400).json({ success: false, error: "Template name, subject, and heading are required." });
  }
  try {
    const id = `tpl-${Date.now()}`;
    const slug = `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;
    if (isMysqlConnected()) {
      const pool = getPool();
      await pool.query(
        `INSERT INTO email_templates (id, slug, name, category, subject, preheader, heading, body_html, cta_text, cta_url, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
        [id, slug, name, category || "promotional", subject, preheader || "", heading, bodyHtml || "", ctaText || "", ctaUrl || ""]
      );
    }
    return res.status(201).json({ success: true, id, slug });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.put("/templates/:id", async (req, res) => {
  const { id } = req.params;
  const { name, subject, preheader, heading, bodyHtml, ctaText, ctaUrl, isActive } = req.body || {};
  try {
    if (isMysqlConnected()) {
      const pool = getPool();
      await pool.query(
        `UPDATE email_templates
         SET name = COALESCE(?, name), subject = COALESCE(?, subject), preheader = COALESCE(?, preheader),
             heading = COALESCE(?, heading), body_html = COALESCE(?, body_html),
             cta_text = COALESCE(?, cta_text), cta_url = COALESCE(?, cta_url),
             is_active = COALESCE(?, is_active)
         WHERE id = ?`,
        [name, subject, preheader, heading, bodyHtml, ctaText, ctaUrl, isActive, id]
      );
    }
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/emails/test (Verify SMTP from timexwebsite@timexceramic.com)
router.post("/test", async (req, res) => {
  const to = String(req.body?.to || "").trim();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return res.status(400).json({ success: false, error: "Valid recipient email is required." });
  }
  const html = renderBrandedEmailHtml({
    heading: "Timex Ceramic Email System Connected",
    preheader: "SMTP test from timexwebsite@timexceramic.com",
    bodyHtml: `<p>Hello,</p><p>This is a test email from the <strong>Timex Ceramic Admin Email &amp; Campaigns</strong> system. Your SMTP configuration is active and ready to send automated cart reminders and promotional campaigns.</p>`,
    ctaText: "Visit Timex Ceramic",
    ctaUrl: "https://www.timexceramic.com",
    recipientEmail: to,
    name: "Timex Admin",
  });
  const result = await sendAutomatedEmail({
    to,
    subject: "SMTP Test — Timex Ceramic Email System",
    html,
    emailType: "test",
  });
  return res.status(result.success ? 200 : 500).json(result);
});

// POST /api/v1/emails/campaigns/send
router.post("/campaigns/send", async (req, res) => {
  const { name, templateId, subject, preheader, heading, bodyHtml, ctaText, ctaUrl, audience, customEmails } = req.body || {};
  if (!subject || !heading || !bodyHtml) {
    return res.status(400).json({ success: false, error: "Subject, heading, and body content are required." });
  }

  try {
    const recipientsMap = new Map(); // email -> name
    if (audience === "custom") {
      const list = Array.isArray(customEmails)
        ? customEmails
        : String(customEmails || "").split(/[\s,;]+/).filter(Boolean);
      for (const raw of list) {
        const em = String(raw).trim().toLowerCase();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) recipientsMap.set(em, "Valued Client");
      }
    } else if (isMysqlConnected()) {
      const pool = getPool();
      if (audience === "abandoned_carts") {
        const [rows] = await pool.query("SELECT email, name FROM abandoned_carts WHERE status = 'active'");
        for (const r of rows) {
          if (r.email) recipientsMap.set(String(r.email).trim().toLowerCase(), r.name || "Valued Client");
        }
      } else {
        const [rows] = await pool.query("SELECT email, name, type FROM enquiries WHERE email IS NOT NULL AND email != ''");
        for (const r of rows) {
          const em = String(r.email).trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) continue;
          if (audience === "architects_dealers") {
            const t = String(r.type || "").toUpperCase();
            if (!t.includes("ARCHITECT") && !t.includes("DEALER") && !t.includes("TRADE")) continue;
          }
          if (!recipientsMap.has(em)) recipientsMap.set(em, r.name || "Valued Client");
        }
      }
    }

    const recipients = [];
    for (const [email, recName] of recipientsMap.entries()) {
      if (!(await isEmailUnsubscribed(email))) {
        recipients.push({ email, name: recName });
      }
    }

    const campaignId = `camp-${Date.now()}`;
    let sentCount = 0;
    let failedCount = 0;

    for (const rec of recipients) {
      const html = renderBrandedEmailHtml({
        heading,
        preheader,
        bodyHtml,
        ctaText,
        ctaUrl,
        recipientEmail: rec.email,
        name: rec.name,
      });
      const r = await sendAutomatedEmail({
        to: rec.email,
        subject,
        html,
        emailType: "campaign",
        campaignId,
      });
      if (r.success) sentCount++;
      else failedCount++;
    }

    if (isMysqlConnected()) {
      const pool = getPool();
      await pool.query(
        `INSERT INTO email_campaigns (id, name, template_id, subject, audience, recipients_count, sent_count, failed_count, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'sent')`,
        [campaignId, name || subject, templateId || null, subject, audience || "custom", recipients.length, sentCount, failedCount]
      );
    }

    return res.json({
      success: true,
      campaignId,
      recipientsCount: recipients.length,
      sentCount,
      failedCount,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/emails/abandoned-cart/:id/send-now
router.post("/abandoned-cart/:id/send-now", async (req, res) => {
  const { id } = req.params;
  try {
    if (!isMysqlConnected()) {
      return res.status(400).json({ success: false, error: "MySQL required for abandoned cart lookup." });
    }
    const pool = getPool();
    const [rows] = await pool.query("SELECT * FROM abandoned_carts WHERE id = ? LIMIT 1", [id]);
    if (rows.length === 0) return res.status(404).json({ success: false, error: "Abandoned cart not found." });
    const cart = rows[0];
    let items = [];
    try { items = JSON.parse(cart.items_json || "[]"); } catch (_) {}

    const templates = await getTemplatesList();
    const tpl = templates.find((t) => t.slug === "abandoned-cart-stage-1") || templates[0];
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
    if (result.success) {
      await pool.query("UPDATE abandoned_carts SET reminder_stage = GREATEST(reminder_stage, 1) WHERE id = ?", [cart.id]);
    }
    return res.status(result.success ? 200 : 500).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/emails/enquiry-reply (Send formal Quote / Reply to customer enquiry)
router.post("/enquiry-reply", async (req, res) => {
  const { enquiryId, subject, message, quotedItems = [], nextStatus = "IN_PROGRESS" } = req.body || {};
  if (!enquiryId || !message || !String(message).trim()) {
    return res.status(400).json({ success: false, error: "Enquiry ID and reply message are required." });
  }

  try {
    const store = loadFallbackStore();
    let enquiry = null;

    if (isMysqlConnected()) {
      const pool = getPool();
      const [rows] = await pool.query("SELECT * FROM enquiries WHERE id = ? LIMIT 1", [enquiryId]);
      if (rows.length > 0) {
        const r = rows[0];
        let details = {};
        try { details = r.details_json ? JSON.parse(r.details_json) : {}; } catch (_) {}
        enquiry = { ...r, details };
      }
    }
    if (!enquiry) {
      enquiry = (store.enquiries || []).find((e) => e.id === enquiryId) || null;
      if (enquiry && !enquiry.details && enquiry.details_json) {
        try { enquiry.details = JSON.parse(enquiry.details_json); } catch (_) { enquiry.details = {}; }
      }
    }

    if (!enquiry) {
      return res.status(404).json({ success: false, error: "Enquiry not found." });
    }

    const toEmail = String(enquiry.email || "").trim();
    if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
      return res.status(400).json({ success: false, error: "Customer enquiry does not have a valid email address." });
    }

    const itemsList = Array.isArray(quotedItems) && quotedItems.length > 0
      ? quotedItems
      : Array.isArray(enquiry.details?.products)
      ? enquiry.details.products
      : [];

    const quoteTableHtml = itemsList.length > 0 ? `
      <div style="margin: 20px 0;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #C95745; margin-bottom: 8px;">
          Product Quotation &amp; Specifications
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 12.5px; border: 1px solid #e5e7eb;">
          <thead>
            <tr style="background-color: #101B38; color: #ffffff;">
              <th style="padding: 8px 10px; text-align: left;">Product</th>
              <th style="padding: 8px 10px; text-align: left;">Color</th>
              <th style="padding: 8px 10px; text-align: left;">Size</th>
              <th style="padding: 8px 10px; text-align: left;">Qty</th>
              <th style="padding: 8px 10px; text-align: left;">Quote / Note</th>
            </tr>
          </thead>
          <tbody>
            ${itemsList.map((it) => `
              <tr style="border-bottom: 1px solid #e5e7eb;">
                <td style="padding: 8px 10px; font-weight: 600; color: #101B38;">${it.name || "Tile Product"}</td>
                <td style="padding: 8px 10px; color: #374151;">${it.color || "—"}</td>
                <td style="padding: 8px 10px; color: #374151;">${it.size || "Standard"}</td>
                <td style="padding: 8px 10px; font-weight: 600; color: #101B38;">${it.quantity || 1} Box(es)</td>
                <td style="padding: 8px 10px; font-weight: 600; color: #C95745;">${it.quotePrice || it.availability || "Available on Request"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    ` : "";

    const formattedMsg = String(message).trim().replace(/\n/g, "<br>");
    const finalSubject = String(subject || `Quotation & Response for Your Enquiry (${enquiry.id}) — Timex Ceramic`).trim();

    const html = renderBrandedEmailHtml({
      heading: `Response to Your Enquiry (${enquiry.id})`,
      preheader: finalSubject,
      bodyHtml: `<p>Dear ${enquiry.name || "Valued Client"},</p><p>${formattedMsg}</p>${quoteTableHtml}`,
      ctaText: "Explore More Collections",
      ctaUrl: "https://www.timexceramic.com/collections",
      recipientEmail: toEmail,
      name: enquiry.name || "Valued Client",
    });

    const result = await sendAutomatedEmail({
      to: toEmail,
      subject: finalSubject,
      html,
      emailType: "enquiry_reply",
    });

    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error || "Failed to send reply email." });
    }

    const replyRecord = {
      id: `rep-${Date.now()}`,
      subject: finalSubject,
      message: String(message).trim(),
      quotedItems: itemsList,
      sentAt: new Date().toISOString(),
    };

    const updatedDetails = {
      ...(enquiry.details || {}),
      replies: [replyRecord, ...(Array.isArray(enquiry.details?.replies) ? enquiry.details.replies : [])],
    };
    const updatedDetailsJson = JSON.stringify(updatedDetails);
    const validStatus = ["PENDING", "IN_PROGRESS", "RESOLVED"].includes(nextStatus) ? nextStatus : "IN_PROGRESS";

    if (isMysqlConnected()) {
      const pool = getPool();
      await pool.query("UPDATE enquiries SET status = ?, details_json = ? WHERE id = ?", [validStatus, updatedDetailsJson, enquiryId]);
    }
    const targetStore = (store.enquiries || []).find((e) => e.id === enquiryId);
    if (targetStore) {
      targetStore.status = validStatus;
      targetStore.details = updatedDetails;
      targetStore.details_json = updatedDetailsJson;
      saveFallbackStore(store);
    }

    return res.json({ success: true, reply: replyRecord, status: validStatus, details: updatedDetails });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/emails/abandoned-cart/run-scheduler (Manual trigger for testing)
router.post("/abandoned-cart/run-scheduler", async (req, res) => {
  try {
    const out = await processDueAbandonedCarts();
    return res.json({ success: true, ...out });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

