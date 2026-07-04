import { useState, useEffect } from "react";
import { API_URL } from "./constants";

export async function api(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  if (path === "/auth/logout") {
    try { localStorage.removeItem("passsna_token"); } catch {}
  }
  const token = typeof window !== "undefined" ? localStorage.getItem("passsna_token") : null;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers,
    ...options,
    body: options.body && !isFormData && typeof options.body !== "string" ? JSON.stringify(options.body) : options.body
  });
  const data = await response.json().catch(() => ({}));
  if (data?.data?.token) {
    try { localStorage.setItem("passsna_token", data.data.token); } catch {}
  }
  if (!response.ok || data.success === false) {
    if (response.status === 401 && path === "/auth/me") {
      try { localStorage.removeItem("passsna_token"); } catch {}
    }
    throw new Error(data.message || "Request failed");
  }
  return data.data;
}

export function useAsync(factory, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    factory()
      .then((data) => active && setState({ loading: false, data, error: null }))
      .catch((error) => active && setState({ loading: false, data: null, error }));
    return () => { active = false; };
  }, deps);
  return state;
}

export function latestLiveKey(live, events = []) {
  const item = Array.isArray(live) ? live.find((entry) => events.includes(entry?.event)) : null;
  if (!item) return null;
  return item.id || item.payload?._id || item.payload?.id || item.payload?.updatedAt || item.payload?.createdAt || `${item.event}:${item.at || ""}`;
}
