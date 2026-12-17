import SiteLayout from "@/components/_shared/site-layout.component";
import Resume from "@/components/reservations/resume.reservations.component";
import { API_URL } from "@/utils/site";

export default function ReservationResumePage({ reservationId }) {
  return <SiteLayout title="Reprendre la réservation" technical><div className="reservation-panel"><Resume apiBaseUrl={API_URL} reservationId={reservationId} /></div></SiteLayout>;
}

export function getServerSideProps({ params }) {
  return { props: { reservationId: encodeURIComponent(params.reservationId) } };
}
