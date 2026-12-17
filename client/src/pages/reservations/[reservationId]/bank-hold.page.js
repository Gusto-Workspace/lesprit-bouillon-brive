import SiteLayout from "@/components/_shared/site-layout.component";
import BankHold from "@/components/reservations/bank-hold.reservations.component";
import { API_URL, STRIPE_PUBLISHABLE_KEY } from "@/utils/site";

export default function ReservationCardPage({ reservationId }) {
  return <SiteLayout title="Validation de votre carte" technical><div className="reservation-panel"><BankHold apiBaseUrl={API_URL} stripePublishableKey={STRIPE_PUBLISHABLE_KEY} reservationId={reservationId} /></div></SiteLayout>;
}

export function getServerSideProps({ params }) {
  return { props: { reservationId: encodeURIComponent(params.reservationId) } };
}
