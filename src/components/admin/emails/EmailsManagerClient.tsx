"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Mail,
  Send,
  FileText,
  ShoppingBag,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Plus,
  Eye,
  Save,
  Sparkles,
  Server,
  Inbox,
} from "lucide-react";
import { EnquiryReplyBox } from "../EnquiryReplyBox";

const API_BASE = "/api/v1/emails";

interface EmailTemplate {
  id: string;
  slug: string;
  name: string;
  category: string;
  subject: string;
  preheader?: string;
  heading: string;
  bodyHtml: string;
  ctaText?: string;
  ctaUrl?: string;
  isActive: boolean;
}

export function EmailsManagerClient() {
  const [activeTab, setActiveTab] = useState<"enquiries" | "campaign" | "templates" | "abandoned" | "logs">("enquiries");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);

  const [smtpStatus, setSmtpStatus] = useState<any>({});
  const [settings, setSettings] = useState({
    abandonedEnabled: true,
    stage1Minutes: 60,
    stage2Minutes: 1440,
    stage3Minutes: 4320,
    senderName: "Timex Ceramic",
    senderEmail: "timexwebsite@timexceramic.com",
  });
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [selectedEnquiry, setSelectedEnquiry] = useState<any | null>(null);
  const [audienceCounts, setAudienceCounts] = useState({ all_leads: 0, architects_dealers: 0, abandoned_carts: 0 });

  // Campaign composer state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [campForm, setCampForm] = useState({
    name: "",
    subject: "",
    preheader: "",
    heading: "",
    bodyHtml: "",
    ctaText: "Explore Collections",
    ctaUrl: "https://www.timexceramic.com/collections",
    audience: "all_leads",
    customEmails: "",
  });
  const [sendingCampaign, setSendingCampaign] = useState(false);

  // Template editor state
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [isNewTemplate, setIsNewTemplate] = useState(false);

  // Test email state
  const [testEmailTo, setTestEmailTo] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const fetchOverview = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/overview?_t=${Date.now()}`);
      const data = await res.json();
      if (data.success) {
        setSmtpStatus(data.smtpStatus || {});
        if (data.settings) setSettings(data.settings);
        const tpls: EmailTemplate[] = data.templates || [];
        setTemplates(tpls);
        setCampaigns(data.campaigns || []);
        setAbandonedCarts(data.abandonedCarts || []);
        setLogs(data.logs || []);
        if (Array.isArray(data.enquiries)) {
          setEnquiries(data.enquiries);
          if (!selectedEnquiry && data.enquiries.length > 0) {
            setSelectedEnquiry(data.enquiries[0]);
          }
        }
        if (data.audienceCounts) setAudienceCounts(data.audienceCounts);

        if (!selectedTemplateId && tpls.length > 0) {
          const promo = tpls.find((t) => t.category === "promotional") || tpls[0];
          setSelectedTemplateId(promo.id);
          setCampForm((prev) => ({
            ...prev,
            name: promo.name,
            subject: promo.subject,
            preheader: promo.preheader || "",
            heading: promo.heading,
            bodyHtml: promo.bodyHtml,
            ctaText: promo.ctaText || "",
            ctaUrl: promo.ctaUrl || "",
          }));
          setEditingTemplate(promo);
        }
      }
    } catch (err: any) {
      showToast(err?.message || "Failed to load email overview", "err");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleSelectCampaignTemplate = (id: string) => {
    setSelectedTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    if (tpl) {
      setCampForm((prev) => ({
        ...prev,
        name: tpl.name,
        subject: tpl.subject,
        preheader: tpl.preheader || "",
        heading: tpl.heading,
        bodyHtml: tpl.bodyHtml,
        ctaText: tpl.ctaText || "",
        ctaUrl: tpl.ctaUrl || "",
      }));
    }
  };

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campForm.subject.trim() || !campForm.heading.trim() || !campForm.bodyHtml.trim()) {
      showToast("Subject, heading, and message body are required.", "err");
      return;
    }
    setSendingCampaign(true);
    try {
      const res = await fetch(`${API_BASE}/campaigns/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...campForm, templateId: selectedTemplateId }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Campaign processed: ${data.sentCount} sent, ${data.failedCount} failed (out of ${data.recipientsCount}).`);
        fetchOverview();
      } else {
        showToast(data.error || "Failed to send campaign", "err");
      }
    } catch (err: any) {
      showToast(err?.message || "Campaign send error", "err");
    } finally {
      setSendingCampaign(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate) return;
    setSavingTemplate(true);
    try {
      const url = isNewTemplate ? `${API_BASE}/templates` : `${API_BASE}/templates/${editingTemplate.id}`;
      const method = isNewTemplate ? "POST" : "PUT";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingTemplate),
      });
      const data = await res.json();
      if (data.success) {
        showToast(isNewTemplate ? "Template created!" : "Template updated!");
        setIsNewTemplate(false);
        fetchOverview();
      } else {
        showToast(data.error || "Failed to save template", "err");
      }
    } catch (err: any) {
      showToast(err?.message || "Error saving template", "err");
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch(`${API_BASE}/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Abandoned cart intervals & settings saved!");
        setSettings(data.settings);
      } else {
        showToast(data.error || "Failed to save settings", "err");
      }
    } catch (err: any) {
      showToast(err?.message || "Failed to save settings", "err");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailTo.trim()) {
      showToast("Enter a recipient email for the test.", "err");
      return;
    }
    setSendingTest(true);
    try {
      const res = await fetch(`${API_BASE}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: testEmailTo.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Test email sent via ${data.method}!`);
        fetchOverview();
      } else {
        showToast(data.error || "Test email failed", "err");
      }
    } catch (err: any) {
      showToast(err?.message || "Test email failed", "err");
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendCartReminderNow = async (cartId: string) => {
    try {
      const res = await fetch(`${API_BASE}/abandoned-cart/${cartId}/send-now`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        showToast("Reminder email sent!");
        fetchOverview();
      } else {
        showToast(data.error || "Failed to send reminder", "err");
      }
    } catch (err: any) {
      showToast(err?.message || "Error sending reminder", "err");
    }
  };

  const previewHtml = useMemo(() => {
    const src = activeTab === "templates" && editingTemplate ? editingTemplate : campForm;
    return `
      <div style="font-family:sans-serif;background:#f3f4f6;padding:16px;border-radius:8px;">
        <div style="max-width:540px;margin:0 auto;background:#fff;border-radius:6px;overflow:hidden;border:1px solid #e5e7eb;">
          <div style="background:#101B38;padding:18px;text-align:center;border-bottom:3px solid #C95745;">
            <div style="color:#fff;font-weight:800;letter-spacing:2px;font-size:16px;">TIMEX CERAMIC</div>
            <div style="color:#EDEAE4;font-size:9px;letter-spacing:2px;margin-top:4px;">WORLD-CLASS TILES FOR INSPIRING SPACES</div>
          </div>
          <div style="padding:20px;color:#374151;font-size:13px;line-height:1.6;">
            <h3 style="color:#101B38;margin:0 0 10px 0;font-size:16px;">${src.heading || "Email Heading"}</h3>
            <div>${(src.bodyHtml || "").replace(/\{\{name\}\}/gi, "Ritesh")}</div>
            ${
              src.ctaText
                ? `<div style="text-align:center;margin-top:18px;"><span style="display:inline-block;background:#101B38;color:#fff;padding:10px 20px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #C95745;">${src.ctaText} &rarr;</span></div>`
                : ""
            }
          </div>
        </div>
      </div>
    `;
  }, [activeTab, editingTemplate, campForm]);

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl text-xs font-bold flex items-center gap-2 ${
            toast.type === "err" ? "bg-red-600 text-white" : "bg-[#c5a880] text-black"
          }`}
        >
          {toast.type === "err" ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#c5a880] mb-1">
            <Mail className="w-4 h-4" />
            <span>E-COMMERCE EMAIL AUTOMATION</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-white">Email &amp; Campaigns</h1>
          <p className="text-xs text-gray-400 mt-1">
            Sender: <span className="text-[#c5a880] font-mono">{smtpStatus.senderEmail || "timexwebsite@timexceramic.com"}</span>
            {" • "}
            Status:{" "}
            <span className={smtpStatus.ready ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>
              {smtpStatus.smtpConfigured ? "SMTP Connected" : smtpStatus.resendConfigured ? "Resend Active" : "SMTP Password Needed in .env.production"}
            </span>
          </p>
        </div>

        <button
          onClick={fetchOverview}
          className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 flex items-center gap-2 cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "enquiries", label: `Enquiry Quotes (${enquiries.length})`, icon: Inbox },
          { id: "campaign", label: "Send Campaign", icon: Send },
          { id: "templates", label: `Templates (${templates.length})`, icon: FileText },
          { id: "abandoned", label: `Abandoned Carts (${abandonedCarts.filter((c) => c.status === "active").length})`, icon: ShoppingBag },
          { id: "logs", label: `SMTP & Delivery Logs (${logs.length})`, icon: Server },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                active
                  ? "bg-[#c5a880] text-black shadow-lg shadow-[#c5a880]/20"
                  : "bg-[#0d1424] text-gray-300 border border-white/10 hover:bg-white/5"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 0: ENQUIRY INBOX & QUOTES */}
      {activeTab === "enquiries" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-[#0d1424] border border-white/10 rounded-2xl p-4 space-y-2 max-h-[680px] overflow-y-auto">
            <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
              Customer Enquiries ({enquiries.length})
            </h3>
            {enquiries.length === 0 ? (
              <p className="text-xs text-gray-500">No enquiries received yet.</p>
            ) : (
              enquiries.map((enq) => {
                const prods = Array.isArray(enq.details?.products) ? enq.details.products : [];
                const active = selectedEnquiry?.id === enq.id;
                return (
                  <button
                    key={enq.id}
                    onClick={() => setSelectedEnquiry(enq)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? "bg-[#c5a880]/15 border-[#c5a880]/40 text-white"
                        : "bg-[#111827] border-white/5 text-gray-300 hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate">{enq.name}</span>
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/10 text-[#c5a880]">
                        {enq.status}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-gray-400 truncate mt-0.5">{enq.email}</p>
                    <p className="text-[10px] text-gray-500 mt-1">
                      {prods.length > 0 ? `${prods.length} Product(s) • ` : ""}
                      {new Date(enq.created_at).toLocaleDateString()}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-2 bg-[#0d1424] border border-white/10 rounded-2xl p-6 space-y-4">
            {!selectedEnquiry ? (
              <p className="text-xs text-gray-500">Select an enquiry on the left to view selected tiles and send a quote or reply.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#c5a880]">
                      {selectedEnquiry.type || "ENQUIRY"} • {selectedEnquiry.id}
                    </span>
                    <h2 className="text-lg font-serif font-bold text-white">{selectedEnquiry.name}</h2>
                    <p className="text-xs text-gray-400 font-mono">
                      {selectedEnquiry.email} • {selectedEnquiry.phone}
                      {selectedEnquiry.company ? ` • ${selectedEnquiry.company}` : ""}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase bg-white/10 text-[#c5a880]">
                    {selectedEnquiry.status}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#111827] border border-white/5 text-xs text-gray-300">
                  <span className="text-[10px] uppercase text-gray-500 font-bold block mb-1">Customer Message</span>
                  {selectedEnquiry.message || "No message provided."}
                </div>

                {Array.isArray(selectedEnquiry.details?.products) && selectedEnquiry.details.products.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#c5a880]">
                      Selected Tiles ({selectedEnquiry.details.products.length})
                    </span>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {selectedEnquiry.details.products.map((p: any, idx: number) => (
                        <div key={idx} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#111827] border border-white/5">
                          {p.image && (
                            <img src={p.image} alt={p.name} className="w-11 h-11 rounded-lg object-cover border border-white/10 shrink-0" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-white truncate">{p.name}</p>
                            <div className="flex flex-wrap gap-2 mt-1 text-[11px] text-gray-300">
                              {p.color && <span>Color: <strong className="text-white">{p.color}</strong></span>}
                              {p.size && <span>Size: <strong className="text-white">{p.size}</strong></span>}
                              {p.finish && p.finish !== "—" && <span>Finish: <strong className="text-white">{p.finish}</strong></span>}
                              <span className="text-[#c5a880] font-bold">Qty: {p.quantity || 1} Box(es)</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <EnquiryReplyBox
                  enquiry={selectedEnquiry}
                  onReplySuccess={({ status, details }) => {
                    setEnquiries((prev) =>
                      prev.map((item) =>
                        item.id === selectedEnquiry.id ? { ...item, status, details } : item
                      )
                    );
                    setSelectedEnquiry((prev: any) => (prev ? { ...prev, status, details } : prev));
                    showToast(`Quote / Reply sent to ${selectedEnquiry.email}!`);
                    fetchOverview();
                  }}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: SEND CAMPAIGN */}
      {activeTab === "campaign" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSendCampaign} className="bg-[#0d1424] border border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#c5a880]" />
              Compose Promotional / Broadcast Email
            </h2>

            <div>
              <label className="block text-[11px] font-semibold text-gray-400 mb-1">Load Pre-built Template</label>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleSelectCampaignTemplate(e.target.value)}
                className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-400 mb-1">Target Audience</label>
              <select
                value={campForm.audience}
                onChange={(e) => setCampForm({ ...campForm, audience: e.target.value })}
                className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
              >
                <option value="all_leads">All Customer Enquiry Leads ({audienceCounts.all_leads})</option>
                <option value="architects_dealers">Architects &amp; Trade Dealers ({audienceCounts.architects_dealers})</option>
                <option value="abandoned_carts">Active Abandoned Carts ({audienceCounts.abandoned_carts})</option>
                <option value="custom">Custom Email List (Comma/Line separated)</option>
              </select>
            </div>

            {campForm.audience === "custom" && (
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Recipient Emails</label>
                <textarea
                  rows={2}
                  value={campForm.customEmails}
                  onChange={(e) => setCampForm({ ...campForm, customEmails: e.target.value })}
                  placeholder="client1@example.com, architect@studio.com"
                  className="w-full bg-[#111827] border border-white/10 rounded-xl p-3 text-xs text-white"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-gray-400 mb-1">Email Subject *</label>
              <input
                type="text"
                required
                value={campForm.subject}
                onChange={(e) => setCampForm({ ...campForm, subject: e.target.value })}
                className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-400 mb-1">Email Heading *</label>
              <input
                type="text"
                required
                value={campForm.heading}
                onChange={(e) => setCampForm({ ...campForm, heading: e.target.value })}
                className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                Body HTML * <span className="text-gray-500">(supports {"{{name}}"})</span>
              </label>
              <textarea
                rows={5}
                required
                value={campForm.bodyHtml}
                onChange={(e) => setCampForm({ ...campForm, bodyHtml: e.target.value })}
                className="w-full bg-[#111827] border border-white/10 rounded-xl p-3 text-xs text-white font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Button Text</label>
                <input
                  type="text"
                  value={campForm.ctaText}
                  onChange={(e) => setCampForm({ ...campForm, ctaText: e.target.value })}
                  className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Button URL</label>
                <input
                  type="text"
                  value={campForm.ctaUrl}
                  onChange={(e) => setCampForm({ ...campForm, ctaUrl: e.target.value })}
                  className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={sendingCampaign}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#c5a880] to-[#b09166] text-black font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{sendingCampaign ? "Sending Campaign..." : "Send Campaign Now"}</span>
            </button>
          </form>

          <div className="space-y-4">
            <div className="bg-[#0d1424] border border-white/10 rounded-2xl p-5">
              <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#c5a880]" />
                Live Branded Email Preview
              </h3>
              <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
            </div>

            <div className="bg-[#0d1424] border border-white/10 rounded-2xl p-5">
              <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-3">Recent Campaigns ({campaigns.length})</h3>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {campaigns.length === 0 ? (
                  <p className="text-xs text-gray-500">No campaigns sent yet.</p>
                ) : (
                  campaigns.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-[#111827] border border-white/5 flex items-center justify-between text-xs">
                      <div className="min-w-0 pr-3">
                        <p className="font-bold text-white truncate">{c.subject}</p>
                        <p className="text-[10px] text-gray-400">
                          Audience: {c.audience} • {new Date(c.created_at).toLocaleString()}
                        </p>
                      </div>
                      <span className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-400 font-bold text-[10px] shrink-0">
                        {c.sent_count}/{c.recipients_count} Sent
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TEMPLATES */}
      {activeTab === "templates" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-[#0d1424] border border-white/10 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider">Email Templates</h3>
              <button
                onClick={() => {
                  setIsNewTemplate(true);
                  setEditingTemplate({
                    id: "",
                    slug: "",
                    name: "New Promotional Template",
                    category: "promotional",
                    subject: "",
                    preheader: "",
                    heading: "",
                    bodyHtml: "<p>Hello {{name}},</p><p></p>",
                    ctaText: "Explore Tiles",
                    ctaUrl: "https://www.timexceramic.com/collections",
                    isActive: true,
                  });
                }}
                className="px-2.5 py-1 rounded-lg bg-[#c5a880] text-black text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> New
              </button>
            </div>
            {templates.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setIsNewTemplate(false);
                  setEditingTemplate(t);
                }}
                className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                  editingTemplate?.id === t.id && !isNewTemplate
                    ? "bg-[#c5a880]/15 border-[#c5a880]/40 text-white"
                    : "bg-[#111827] border-white/5 text-gray-300 hover:bg-white/5"
                }`}
              >
                <p className="text-xs font-bold truncate">{t.name}</p>
                <p className="text-[10px] text-gray-400 uppercase mt-0.5">{t.category.replace("_", " ")}</p>
              </button>
            ))}
          </div>

          {editingTemplate && (
            <form onSubmit={handleSaveTemplate} className="lg:col-span-2 bg-[#0d1424] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 mb-1">Template Name</label>
                  <input
                    type="text"
                    required
                    value={editingTemplate.name}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                    className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 mb-1">Category</label>
                  <select
                    value={editingTemplate.category}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, category: e.target.value })}
                    className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="promotional">Promotional</option>
                    <option value="abandoned_cart">Abandoned Cart</option>
                    <option value="transactional">Transactional</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={editingTemplate.subject}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })}
                  className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Heading</label>
                <input
                  type="text"
                  required
                  value={editingTemplate.heading}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, heading: e.target.value })}
                  className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Body HTML</label>
                <textarea
                  rows={5}
                  value={editingTemplate.bodyHtml}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, bodyHtml: e.target.value })}
                  className="w-full bg-[#111827] border border-white/10 rounded-xl p-3 text-xs text-white font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="CTA Button Text"
                  value={editingTemplate.ctaText || ""}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, ctaText: e.target.value })}
                  className="bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="CTA Button URL"
                  value={editingTemplate.ctaUrl || ""}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, ctaUrl: e.target.value })}
                  className="bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                disabled={savingTemplate}
                className="px-6 py-2.5 rounded-xl bg-[#c5a880] text-black font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{savingTemplate ? "Saving..." : "Save Template"}</span>
              </button>
              <div className="pt-2" dangerouslySetInnerHTML={{ __html: previewHtml }} />
            </form>
          )}
        </div>
      )}

      {/* TAB 3: ABANDONED CARTS & INTERVAL SETTINGS */}
      {activeTab === "abandoned" && (
        <div className="space-y-6">
          <div className="bg-[#0d1424] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#c5a880]" />
                  Abandoned Basket Reminder Schedule
                </h2>
                <p className="text-xs text-gray-400">Automatically follows up with customers who added tiles &amp; entered email without submitting.</p>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.abandonedEnabled}
                  onChange={(e) => setSettings({ ...settings, abandonedEnabled: e.target.checked })}
                  className="accent-[#c5a880] w-4 h-4"
                />
                <span>Automation Enabled</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Reminder 1 Delay (Minutes)</label>
                <input
                  type="number"
                  min={5}
                  value={settings.stage1Minutes}
                  onChange={(e) => setSettings({ ...settings, stage1Minutes: Number(e.target.value) })}
                  className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
                <span className="text-[10px] text-gray-500">Default: 60 min (1 hour)</span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Reminder 2 Delay (Minutes)</label>
                <input
                  type="number"
                  min={15}
                  value={settings.stage2Minutes}
                  onChange={(e) => setSettings({ ...settings, stage2Minutes: Number(e.target.value) })}
                  className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
                <span className="text-[10px] text-gray-500">Default: 1440 min (24 hours)</span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">Reminder 3 Delay (Minutes)</label>
                <input
                  type="number"
                  min={30}
                  value={settings.stage3Minutes}
                  onChange={(e) => setSettings({ ...settings, stage3Minutes: Number(e.target.value) })}
                  className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
                <span className="text-[10px] text-gray-500">Default: 4320 min (72 hours)</span>
              </div>
            </div>

            <button
              onClick={handleSaveSettings}
              disabled={savingSettings}
              className="px-5 py-2 rounded-xl bg-[#c5a880] text-black font-bold text-xs cursor-pointer"
            >
              {savingSettings ? "Saving..." : "Save Schedule Settings"}
            </button>
          </div>

          <div className="bg-[#0d1424] border border-white/10 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-white mb-4">Tracked Enquiry Baskets ({abandonedCarts.length})</h3>
            {abandonedCarts.length === 0 ? (
              <p className="text-xs text-gray-500">No abandoned baskets recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {abandonedCarts.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl bg-[#111827] border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">{c.email}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-white/10 text-[#c5a880]">
                          {c.status} • Stage {c.reminder_stage}/3
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11px] text-gray-300">
                        {(c.items || []).map((it: any, idx: number) => (
                          <span key={idx} className="px-2 py-0.5 rounded bg-black/30 border border-white/10">
                            {it.name} {it.color ? `(${it.color})` : ""} {it.size ? `• ${it.size}` : ""} × {it.quantity || 1}
                          </span>
                        ))}
                      </div>
                    </div>
                    {c.status === "active" && (
                      <button
                        onClick={() => handleSendCartReminderNow(c.id)}
                        className="px-3.5 py-2 rounded-xl bg-[#c5a880]/20 hover:bg-[#c5a880] hover:text-black text-[#c5a880] text-xs font-bold transition-all cursor-pointer shrink-0"
                      >
                        Send Reminder Now
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SMTP & DELIVERY LOGS */}
      {activeTab === "logs" && (
        <div className="space-y-6">
          <div className="bg-[#0d1424] border border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white">SMTP Connection Test (`{smtpStatus.senderEmail || "timexwebsite@timexceramic.com"}`)</h2>
            <p className="text-xs text-gray-400">
              Google Workspace App Password: Set <code className="text-[#c5a880]">SMTP_HOST=smtp.gmail.com</code>,{" "}
              <code className="text-[#c5a880]">SMTP_PORT=465</code>,{" "}
              <code className="text-[#c5a880]">SMTP_USER=timexwebsite@timexceramic.com</code>, and{" "}
              <code className="text-[#c5a880]">SMTP_PASS=&lt;16-char-app-password&gt;</code> in VPS <code className="text-white">.env.production</code>.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                placeholder="Enter test recipient email..."
                className="flex-1 bg-[#111827] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white"
              />
              <button
                onClick={handleSendTestEmail}
                disabled={sendingTest}
                className="px-5 py-2.5 rounded-xl bg-[#c5a880] text-black font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {sendingTest ? "Sending..." : "Send Test Email"}
              </button>
            </div>
          </div>

          <div className="bg-[#0d1424] border border-white/10 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-white/10">
              <h3 className="text-sm font-bold text-white">Recent Email Delivery Logs</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0c1220] text-gray-400 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-mono text-gray-200">{l.recipient_email}</td>
                      <td className="px-4 py-3 text-gray-300 max-w-xs truncate">{l.subject}</td>
                      <td className="px-4 py-3 uppercase text-[10px] text-gray-400">{l.email_type}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-bold ${
                            l.status === "SENT" ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                          }`}
                          title={l.error_message || ""}
                        >
                          {l.status === "SENT"
                            ? "SENT"
                            : /535|BadCredentials|Invalid login|Username and Password/i.test(l.error_message || "")
                              ? "SMTP AUTH FAILED (CHECK APP PASSWORD)"
                              : "FAILED TO SEND TO EMAIL"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-[11px]">{new Date(l.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

