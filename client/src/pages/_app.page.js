import "react-calendar/dist/Calendar.css";
import "@/styles/site.css";
import "@/styles/reservations.css";

import { useRouter } from "next/router";
import { useEffect } from "react";
import { API_URL, RESTAURANT_ID } from "@/utils/site";

const SESSION_TIMEOUT = 5 * 60 * 1000;

export default function App({ Component, pageProps }) {
  const { isReady, pathname } = useRouter();

  useEffect(() => {
    if (!isReady || pathname !== "/reservations" || !API_URL || !RESTAURANT_ID) {
      return;
    }

    const sessionKey = `lastVisitSession:${RESTAURANT_ID}`;
    const timeout = window.setTimeout(async () => {
      const now = String(Date.now());
      let storage;
      try {
        storage = window.localStorage;
        if (Number(now) - Number(storage.getItem(sessionKey)) < SESSION_TIMEOUT) return;
        storage.setItem(sessionKey, now);
      } catch {
        storage = undefined;
      }

      try {
        const response = await fetch(
          `${API_URL}/restaurants/${encodeURIComponent(RESTAURANT_ID)}/visits`,
          { method: "POST", keepalive: true },
        );
        if (response.ok) return;
      } catch {
        // A later visit can retry if the counter is temporarily unavailable.
      }
      try {
        if (storage?.getItem(sessionKey) === now) storage.removeItem(sessionKey);
      } catch {
        // Visit tracking must not interfere with reservations.
      }
    }, 2500);

    return () => window.clearTimeout(timeout);
  }, [isReady, pathname]);

  return <Component {...pageProps} />;
}
