import SiteLayout from "@/components/_shared/site-layout.component";
import WaitlistOffer from "@/components/reservations/waitlist-offer.reservations.component";
import { API_URL } from "@/utils/site";

export default function WaitlistOfferPage({ token }) {
  return <SiteLayout title="Une table se libère" technical><div className="reservation-panel"><WaitlistOffer apiBaseUrl={API_URL} token={token} /></div></SiteLayout>;
}

export function getServerSideProps({ params }) {
  return { props: { token: encodeURIComponent(params.token) } };
}
