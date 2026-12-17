import { createContext, useContext, useEffect, useState } from "react";
import { API_URL, RESTAURANT_ID } from "@/utils/site";

const RestaurantContext = createContext(null);

export function RestaurantProvider({ children }) {
  const [data, setData] = useState({ restaurant: null, loading: true, error: "" });

  useEffect(() => {
    if (!API_URL || !RESTAURANT_ID) {
      setData({ restaurant: null, loading: false, error: "Les réservations en ligne ne sont pas encore disponibles." });
      return;
    }

    const request = new AbortController();
    async function load() {
      try {
        const response = await fetch(`${API_URL}/restaurants/${encodeURIComponent(RESTAURANT_ID)}`, { signal: request.signal });
        const { restaurant } = await response.json();
        if (!response.ok || !restaurant?._id) throw new Error();
        if (!request.signal.aborted) setData({ restaurant, loading: false, error: "" });
      } catch {
        if (!request.signal.aborted) setData({ restaurant: null, loading: false, error: "Impossible de charger les réservations. Réessayez dans quelques instants." });
      }
    }

    load();
    return () => request.abort();
  }, []);

  return <RestaurantContext.Provider value={data}>{children}</RestaurantContext.Provider>;
}

export function useRestaurant() {
  return useContext(RestaurantContext);
}
