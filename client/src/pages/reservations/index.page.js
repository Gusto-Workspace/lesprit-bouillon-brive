import { Loader2 } from "lucide-react";
import SiteLayout from "@/components/_shared/site-layout.component";
import Booking from "@/components/reservations/booking.reservations.component";
import { RestaurantProvider, useRestaurant } from "@/contexts/restaurant.context";
import { API_URL, CONTACT_PHONE, PHONE_URL } from "@/utils/site";

function BookingContent() {
  const { restaurant, loading, error } = useRestaurant();
  if (loading) return <p className="booking-unavailable" role="status"><Loader2 className="animate-spin" /> Chargement des réservations…</p>;
  if (error) return <section className="booking-unavailable" aria-label="Réservations en ligne"><p role="status">{error}</p><p>Pour réserver une table, appelez le <a href={PHONE_URL}>{CONTACT_PHONE}</a>.</p></section>;
  return <Booking restaurant={restaurant} apiBaseUrl={API_URL} />;
}

export default function ReservationsPage() {
  return <SiteLayout title="Réserver une table"><RestaurantProvider><BookingContent /></RestaurantProvider></SiteLayout>;
}
