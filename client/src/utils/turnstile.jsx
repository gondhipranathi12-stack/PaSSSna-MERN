import { useEffect, useRef, useState } from "react";
import { api } from "./api";

export function useTurnstile() {
  const [siteKey, setSiteKey] = useState("");
  const [token, setToken] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    api("/config").then((config) => setSiteKey(config.turnstileSiteKey || "")).catch(() => setSiteKey(""));
  }, []);
  useEffect(() => {
    if (!siteKey || loaded) return;
    if (document.querySelector('script[src*="turnstile"]')) { setLoaded(true); return; }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => setLoaded(true);
    document.head.appendChild(script);
  }, [siteKey, loaded]);
  return { siteKey, loaded, token, setToken, reset: () => setToken("") };
}

export function TurnstileWidget({ siteKey, loaded, onToken }) {
  const ref = useRef(null);
  const widgetId = useRef(null);
  useEffect(() => {
    if (!loaded || !siteKey || !ref.current || widgetId.current) return;
    if (!window.turnstile) return;
    widgetId.current = window.turnstile.render(ref.current, {
      sitekey: siteKey,
      callback: (t) => onToken(t),
      "expired-callback": () => onToken(""),
      "error-callback": () => onToken("")
    });
    return () => {
      if (widgetId.current && window.turnstile) {
        try { window.turnstile.remove(widgetId.current); } catch {}
        widgetId.current = null;
      }
    };
  }, [loaded, siteKey, onToken]);
  if (!siteKey) return null;
  return <div ref={ref} className="turnstile-widget" />;
}
