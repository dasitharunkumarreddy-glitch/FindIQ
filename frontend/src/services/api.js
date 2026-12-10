const API_BASE_URL = import.meta.env.PROD
  ? ""
  : (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000").replace(/\/$/, "");

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    throw new Error("Cannot reach the FindIQ backend. Make sure the server is running.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.message || "The request could not be completed.");
  }
  return data;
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
      credentials: "include",
    });
  }

  const jsonPayload = { ...payload };
  delete jsonPayload.image;
  return request("/api/items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(jsonPayload),
    credentials: "include",
  });
}

export function authRegister(payload) {
  return request("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), credentials: "include" });
}

export function authLogin(payload) {
  return request("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), credentials: "include" });
}

export function authLogout() {
  return request("/api/auth/logout", { method: "POST", credentials: "include" });
}

export function getCurrentUser() {
  return request("/api/auth/me", { credentials: "include" });
}

export function getMatches() {
  return request("/api/matches", { credentials: "include" });
}

export function getNotifications() {
  return request("/api/notifications", { credentials: "include" });
}

export function getUnreadCount() {
  return request("/api/notifications/unread-count", { credentials: "include" });
}

export function markNotificationRead(id) {
  return request(`/api/notifications/${id}/read`, { method: "PATCH", credentials: "include" });
}

export function markAllNotificationsRead() {
  return request("/api/notifications/read-all", { method: "PATCH", credentials: "include" });
}

export function startVerification(matchId) {
  return request(`/api/verification/${matchId}/start`, { method: "POST", credentials: "include" });
}

export function submitVerification(matchId, answers) {
  return request(`/api/verification/${matchId}/submit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers }), credentials: "include" });
}

export function reviewVerification(matchId, decision) {
  return request(`/api/verification/${matchId}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision }), credentials: "include" });
}

export function getMyItems() {
  return request("/api/items/mine", { credentials: "include" });
}

export function getAdminStats() {
  return request("/api/admin/stats", { credentials: "include" });
}

export function getAIStatus() {
  return request("/api/ai/status", { credentials: "include" });
}

export function getAgentActivity() {
  return request("/api/matches/activity", { credentials: "include" });
}

export function getReviewQueue() {
  return request("/api/verification/review-queue", { credentials: "include" });
}

export function confirmRecovery(matchId, code) {
  return request(`/api/recovery/${matchId}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
    credentials: "include",
  });
}
