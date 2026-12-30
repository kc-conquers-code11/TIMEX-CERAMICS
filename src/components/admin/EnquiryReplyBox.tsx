"use client";

import React, { useState, useEffect } from "react";
import { Send, CheckCircle2, AlertCircle, MessageSquare } from "lucide-react";

interface EnquiryReplyBoxProps {
  enquiry: {
    id: string;
    name: string;
    email: string;
    status: string;
    details?: Record<string, any>;
  };
  onReplySuccess?: (updated: { status: string; details: Record<string, any> }) => void;
}

export function EnquiryReplyBox({ enquiry, onReplySuccess }: EnquiryReplyBoxProps) {
  const products = Array.isArray(enquiry.details?.products) ? enquiry.details.products : [];
  const pastReplies = Array.isArray(enquiry.details?.replies) ? enquiry.details.replies : [];

  const [subject, setSubject] = useState(`Quotation & Response for Your Enquiry (${enquiry.id}) — Timex Ceramic`);
  const [message, setMessage] = useState(
    `Thank you for your interest in Timex Ceramic. Please find below the details and quotation for your selected tile products. Let us know if you would like physical samples dispatched or further assistance.`
  );
  const [quotes, setQuotes] = useState<Record<number, string>>({});
  const [nextStatus, setNextStatus] = useState<"IN_PROGRESS" | "RESOLVED">("IN_PROGRESS");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    setSubject(`Quotation & Response for Your Enquiry (${enquiry.id}) — Timex Ceramic`);
    setQuotes({});
    setFeedback(null);
  }, [enquiry.id]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    setFeedback(null);
    try {
      const quotedItems = products.map((p: any, idx: number) => ({
        name: p.name,
        color: p.color || "",
        size: p.size || "",
        finish: p.finish || "",
        quantity: p.quantity || 1,
        quotePrice: quotes[idx] || "",
      }));

      const res = await fetch("/api/v1/emails/enquiry-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryId: enquiry.id,
          subject: subject.trim(),
          message: message.trim(),
          quotedItems,
          nextStatus,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({ type: "ok", text: `Quote / Reply sent to ${enquiry.email}!` });
        onReplySuccess?.({ status: data.status, details: data.details });
      } else {
        setFeedback({ type: "err", text: data.error || "Failed to send reply." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Network error sending reply." });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4 pt-3 border-t border-white/10">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#c5a880] flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5" />
          Reply / Send Quote to {enquiry.email}
        </span>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
              : "bg-red-500/15 text-red-300 border border-red-500/30"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSend} className="space-y-3">
        <div>
          <label className="block text-[10px] font-semibold uppercase text-gray-400 mb-1">Email Subject</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#c5a880]"
          />
        </div>

        {products.length > 0 && (
          <div className="space-y-1.5">
            <label className="block text-[10px] font-semibold uppercase text-gray-400">
              Optional Per-Item Quote / Rate / Availability
            </label>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {products.map((p: any, idx: number) => (
                <div key={idx} className="flex items-center gap-2 bg-[#111827] border border-white/5 rounded-xl px-3 py-1.5">
                  <span className="text-[11px] text-gray-200 flex-1 truncate">
                    {p.name} {p.color ? `(${p.color})` : ""} • {p.size || "Std"} × {p.quantity || 1}
                  </span>
                  <input
                    type="text"
                    value={quotes[idx] || ""}
                    onChange={(e) => setQuotes((prev) => ({ ...prev, [idx]: e.target.value }))}
                    placeholder="e.g. ₹145/sqft • In Stock"
                    className="w-44 bg-[#070b14] border border-white/10 rounded-lg px-2.5 py-1 text-[11px] text-white placeholder-gray-500 focus:outline-none focus:border-[#c5a880]"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-[10px] font-semibold uppercase text-gray-400 mb-1">Reply / Quote Message *</label>
          <textarea
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full bg-[#111827] border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-[#c5a880]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value as any)}
            className="bg-[#111827] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
          >
            <option value="IN_PROGRESS">Mark In Progress</option>
            <option value="RESOLVED">Mark Resolved</option>
          </select>

          <button
            type="submit"
            disabled={sending}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#c5a880] to-[#b09166] text-black font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? "Sending..." : "Send Quote / Reply"}</span>
          </button>
        </div>
      </form>

      {pastReplies.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <span className="text-[10px] font-semibold uppercase text-gray-400">Sent Replies ({pastReplies.length})</span>
          <div className="space-y-1.5 max-h-32 overflow-y-auto">
            {pastReplies.map((r: any) => (
              <div key={r.id} className="p-2.5 rounded-xl bg-[#111827]/70 border border-white/5 text-[11px] text-gray-300">
                <div className="flex items-center justify-between text-[10px] text-[#c5a880] font-semibold mb-0.5">
                  <span className="truncate">{r.subject}</span>
                  <span>{new Date(r.sentAt).toLocaleString()}</span>
                </div>
                <p className="line-clamp-2 text-gray-400">{r.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

