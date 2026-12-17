import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Loader2, RotateCcw, TriangleAlert } from "lucide-react";
import { CONTACT_URL } from "@/utils/site";

const confirmedStatuses = new Set(["Pending", "Confirmed", "Active", "Late", "Finished"]);

export default function ResumeReservationsComponent({ apiBaseUrl, reservationId }) {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!router.isReady || !reservationId || !apiBaseUrl) return;
    const request = new AbortController();
    async function resume() {
      try {
        const response = await fetch(`${apiBaseUrl}/reservations/${reservationId}/bank-hold/retry`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseUrl: window.location.origin }), signal: request.signal,
        });
        const payload = await response.json().catch(() => ({}));
        if (response.ok && payload.url) { window.location.href = payload.url; return; }

        const statusResponse = await fetch(`${apiBaseUrl}/reservations/${reservationId}`, { signal: request.signal });
        const statusPayload = await statusResponse.json().catch(() => ({}));
        const status = statusPayload?.reservation?.status;
        if (statusResponse.ok && confirmedStatuses.has(status)) {
          localStorage.removeItem("gm_pending_bank_hold");
          await router.replace(`/reservations?confirmation=${encodeURIComponent(reservationId)}&bankHold=success`);
          return;
        }
        if (["Canceled", "Rejected", "NoShow"].includes(status)) localStorage.removeItem("gm_pending_bank_hold");
        throw new Error(payload.message || "La validation ne peut plus être relancée.");
      } catch (resumeError) {
        if (!request.signal.aborted) setError(resumeError.message || "Impossible de relancer la validation.");
      }
    }
    resume();
    return () => request.abort();
  }, [apiBaseUrl, reservationId, router]);

  if (error || !apiBaseUrl) return <div className="bouillon-flow-status bouillon-flow-status--error"><TriangleAlert size={42} strokeWidth={1.2} /><h2>Validation indisponible</h2><p>{error || "Nous ne pouvons pas joindre le service de réservation."}</p><div className="bouillon-flow-actions"><Link href="/reservations">Nouvelle réservation</Link><a href={CONTACT_URL}>Nous contacter</a></div></div>;
  return <div className="bouillon-flow-status"><RotateCcw size={42} strokeWidth={1.2} /><h2>Reprise de votre réservation</h2><p>Nous vérifions son statut avant de vous rediriger vers l’étape nécessaire.</p><Loader2 className="animate-spin" /></div>;
}
