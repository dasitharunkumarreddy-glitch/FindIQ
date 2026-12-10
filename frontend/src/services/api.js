import { auth } from "../firebase";

const API_BASE_URL = import.meta.env.PROD
  ? ""
  : (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000").replace(/\/$/, "");

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = await auth?.currentUser?.getIdToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch {
    throw new Error("Cannot reach the FindIQ backend. Make sure the server is running.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error(data?.message || "The request could not be completed."), {
      code: data?.code || "",
      status: response.status
    });
  }
  return data;
}

export async function getPrivateImage(path) {
  const headers = new Headers();
  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw new Error("Sign in to view this private image.");
  headers.set("Authorization", `Bearer ${token}`);
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { headers });
  } catch {
    throw new Error("Cannot reach the FindIQ backend. Make sure the server is running.");
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw Object.assign(new Error(data?.message || "The private image could not be retrieved."), {
      code: data?.code || "",
      status: response.status
    });
  }
  return response.blob();
}

export function getHealth() {
  return request("/api/health");
}

export function getItems(reportType) {
  const query = reportType ? `?reportType=${encodeURIComponent(reportType)}` : "";
  return request(`/api/items${query}`);
}

export function createItem(payload) {
  if (payload.image instanceof File) {
    const form = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      if (key === "image") return;
      if (value !== undefined && value !== null) form.append(key, value);
    });
    form.append("image", payload.image);
    return request("/api/items", {
      method: "POST",
      body: form,
    });
  }

  const jsonPayload = { ...payload };
  delete jsonPayload.image;
  return request("/api/items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(jsonPayload),
  });
}

export function enrollFindIQ(demoCode) {
  return request("/api/auth/enroll", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ demoCode })
  });
}

export function linkLegacyAccount(legacyPassword) {
  return request("/api/auth/link-legacy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ legacyPassword })
  });
}

export function getCurrentUser() {
  return request("/api/auth/me");
}

export function getMatches() {
  return request("/api/matches");
}

export function getNotifications() {
  return request("/api/notifications");
}

export function getUnreadCount() {
  return request("/api/notifications/unread-count");
}

export function markNotificationRead(id) {
  return request(`/api/notifications/${id}/read`, { method: "PATCH" });
}

export function markAllNotificationsRead() {
  return request("/api/notifications/read-all", { method: "PATCH" });
}

export function startVerification(matchId) {
  return request(`/api/verification/${matchId}/start`, { method: "POST" });
}

export function submitVerification(matchId, answers) {
  return request(`/api/verification/${matchId}/submit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers }) });
}

export function reviewVerification(matchId, decision) {
  return request(`/api/verification/${matchId}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision }) });
}

export function getMyItems() {
  return request("/api/items/mine");
}

export function getAdminStats() {
  return request("/api/admin/stats");
}

export function getAIStatus() {
  return request("/api/ai/status");
}

export function getAgentActivity() {
  return request("/api/matches/activity");
}

export function getReviewQueue() {
  return request("/api/verification/review-queue");
}

export function confirmRecovery(matchId, code) {
  return request(`/api/recovery/${matchId}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
}
