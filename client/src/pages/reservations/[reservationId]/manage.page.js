import SiteLayout from "@/components/_shared/site-layout.component";
import Manage from "@/components/reservations/manage.reservations.component";
import { RestaurantProvider } from "@/contexts/restaurant.context";
import { API_URL } from "@/utils/site";

export default function ReservationManagePage({ reservationId, manageToken }) {
  return <SiteLayout title="Votre réservation" technical><div className="reservation-panel"><RestaurantProvider><Manage apiBaseUrl={API_URL} reservationId={reservationId} manageToken={manageToken} /></RestaurantProvider></div></SiteLayout>;
}

export function getServerSideProps({ params, query }) {
  return { props: { reservationId: encodeURIComponent(params.reservationId), manageToken: typeof query.token === "string" ? query.token : "" } };
}
