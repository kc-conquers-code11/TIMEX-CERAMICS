import { PageItem } from "@/types/admin";

const API_BASE = "/api/v1";

export async function getPagesList(): Promise<PageItem[]> {
  try {
    const res = await fetch(`${API_BASE}/pages?_t=${Date.now()}`);
    if (!res.ok) throw new Error("Failed to load pages");
    const data = await res.json();
    return data.pages || [];
  } catch (err) {
    console.error("Error in getPagesList:", err);
    return [];
  }
}

export async function softDeletePage(
  id: string
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/pages/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function updatePage(
  id: string,
  updates: Partial<PageItem>
): Promise<{ success: boolean; page?: PageItem; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/pages/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function bulkUpdatePageStatus(
  ids: string[],
  status: "Draft" | "Published"
): Promise<{ success: boolean; updatedCount?: number; message?: string; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/pages/bulk-status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, status }),
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function bulkDeletePages(
  ids: string[]
): Promise<{ success: boolean; deletedCount?: number; message?: string; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/pages/bulk-delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function restorePage(
  id: string
): Promise<{ success: boolean; message?: string; page?: PageItem; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/pages/${encodeURIComponent(id)}/restore`, {
      method: "POST",
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
