"use client";

import React, { useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, FileText, Trash2, X } from "lucide-react";

export type BulkActionType = "" | "draft" | "delete";

interface AdminCheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  ariaLabel: string;
  className?: string;
}

export function AdminCheckbox({
  checked,
  indeterminate = false,
  onChange,
  ariaLabel,
  className = "",
}: AdminCheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate && !checked;
    }
  }, [indeterminate, checked]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      onClick={(e) => e.stopPropagation()}
      aria-label={ariaLabel}
      className={`w-4 h-4 rounded border border-white/25 bg-[#090d16] accent-[#c5a880] cursor-pointer focus:ring-1 focus:ring-[#c5a880] ${className}`}
    />
  );
}

interface BulkActionBarProps {
  selectedCount: number;
  supportsDraft: boolean;
  action: BulkActionType;
  onActionChange: (action: BulkActionType) => void;
  onApply: () => void;
  onClearSelection?: () => void;
  selectAll?: {
    checked: boolean;
    indeterminate?: boolean;
    onChange: () => void;
    label?: string;
  };
  disabled?: boolean;
  className?: string;
}

export function BulkActionBar({
  selectedCount,
  supportsDraft,
  action,
  onActionChange,
  onApply,
  onClearSelection,
  selectAll,
  disabled = false,
  className = "",
}: BulkActionBarProps) {
  const noSelection = selectedCount === 0 || disabled;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#111827] border border-white/10 rounded-xl text-xs ${className}`}
    >
      <div className="flex items-center gap-3 text-gray-300">
        {selectAll && (
          <label className="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none">
            <AdminCheckbox
              checked={selectAll.checked}
              indeterminate={selectAll.indeterminate}
              onChange={selectAll.onChange}
              ariaLabel={selectAll.label || "Select all visible items"}
            />
            <span>{selectAll.label || "Select All"}</span>
          </label>
        )}
        <span
          className={`px-2 py-0.5 rounded-md font-bold text-[11px] ${
            selectedCount > 0
              ? "bg-[#c5a880]/15 text-[#c5a880] border border-[#c5a880]/30"
              : "bg-white/5 text-gray-400 border border-white/10"
          }`}
        >
          {selectedCount} selected
        </span>
        {selectedCount > 0 && onClearSelection && (
          <button
            type="button"
            onClick={onClearSelection}
            className="text-[11px] text-gray-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <select
          aria-label="Bulk action"
          value={action}
          disabled={noSelection}
          onChange={(e) => onActionChange(e.target.value as BulkActionType)}
          className="bg-[#090d16] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#c5a880] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <option value="">Bulk Actions</option>
          {supportsDraft && <option value="draft">Move to Draft</option>}
          <option value="delete">Delete Selected</option>
        </select>

        <button
          type="button"
          disabled={noSelection || !action}
          onClick={onApply}
          className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#c5a880] hover:bg-[#b09166] text-black transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          Apply
        </button>
      </div>
    </div>
  );
}

interface BulkConfirmModalProps {
  isOpen: boolean;
  mode: "draft" | "delete";
  entityLabel: string;
  count: number;
  loading: boolean;
  note?: string;
  warningItems?: { name: string; detail?: string }[];
  onCancel: () => void;
  onConfirm: () => void;
}

export function BulkConfirmModal({
  isOpen,
  mode,
  entityLabel,
  count,
  loading,
  note,
  warningItems = [],
  onCancel,
  onConfirm,
}: BulkConfirmModalProps) {
  if (!isOpen) return null;

  const isDelete = mode === "delete";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !loading && onCancel()}
    >
      <div
        className="bg-[#0d1424] border border-white/10 p-6 rounded-2xl max-w-md w-full space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`flex items-center gap-3 ${isDelete ? "text-red-400" : "text-amber-400"}`}>
          {isDelete ? <Trash2 className="w-6 h-6 shrink-0" /> : <FileText className="w-6 h-6 shrink-0" />}
          <h3 className="font-serif text-lg font-bold text-white">
            {isDelete ? `Delete ${count} ${entityLabel}?` : `Move ${count} ${entityLabel} to Draft?`}
          </h3>
        </div>

        <p className="text-xs text-gray-300 leading-relaxed">
          {isDelete ? (
            <>
              Are you sure you want to delete <strong className="text-white">{count}</strong> selected{" "}
              {entityLabel}? Only the selected records will be affected.
            </>
          ) : (
            <>
              Move <strong className="text-white">{count}</strong> selected {entityLabel} to{" "}
              <strong className="text-amber-300">Draft</strong>? Draft content is hidden from the public website and
              remains editable in the Admin Panel.
            </>
          )}
        </p>

        {note && (
          <div className="p-3 bg-white/5 border border-white/10 rounded-xl text-[11px] text-gray-300 leading-relaxed">
            {note}
          </div>
        )}

        {warningItems.length > 0 && (
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl space-y-1.5 text-[11px] text-amber-300">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{warningItems.length} selected item(s) are used by active content and will be skipped:</span>
            </div>
            <ul className="list-disc pl-4 space-y-0.5 max-h-28 overflow-y-auto text-[10px] text-amber-200/90">
              {warningItems.slice(0, 6).map((w, idx) => (
                <li key={idx}>
                  <strong>{w.name}</strong>
                  {w.detail ? ` — ${w.detail}` : ""}
                </li>
              ))}
              {warningItems.length > 6 && (
                <li>...and {warningItems.length - 6} more protected item(s).</li>
              )}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold rounded-xl cursor-pointer disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-4 py-2 text-white text-xs font-bold rounded-xl cursor-pointer shadow-lg flex items-center gap-1.5 disabled:opacity-50 ${
              isDelete ? "bg-red-600 hover:bg-red-700" : "bg-amber-600 hover:bg-amber-700"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {loading
                ? "Processing..."
                : isDelete
                ? `Confirm Delete (${count})`
                : `Move to Draft (${count})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
