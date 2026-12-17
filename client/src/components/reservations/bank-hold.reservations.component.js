import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Check, CreditCard, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { readStripeReturn } from "@/utils/reservation-flow.mjs";
import { CONTACT_URL, RESTAURANT_ID } from "@/utils/site";

const completedStatuses = new Set(["Pending", "Confirmed", "Active", "Late", "Finished"]);

function confirmationUrl(reservationId) {
  return `/reservations?confirmation=${reservationId}&bankHold=success`;
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "Le service de réservation est momentanément indisponible.");
  return result;
}

async function recoverCompletedStatus(reservationUrl) {
  try {
    const response = await fetch(reservationUrl, { cache: "no-store" });
    const { reservation } = response.ok ? await response.json() : {};
    if (String(reservation?.restaurant_id) === RESTAURANT_ID && completedStatuses.has(reservation.status)) {
      return reservation.status;
    }
  } catch {
    // Keep the original API failure if the status cannot be verified.
  }
  return "";
}

function Status({ icon: Icon, title, children, error = false }) {
  return (
    <div className={`bouillon-flow-status${error ? " bouillon-flow-status--error" : ""}`} role={error ? "alert" : "status"}>
      <Icon aria-hidden="true" size={38} />
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function BankHoldForm({ reservationId, reservationUrl, data }) {
  const router = useRouter();
  const stripe = useStripe();
  const elements = useElements();
  const busy = useRef(false);
  const processedIntent = useRef("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const finalizeIntent = useCallback(async (intent) => {
    try {
      const result = await postJson(`${reservationUrl}/bank-hold/finalize-public`, { intentType: intent.type, intentId: intent.id });
      setStatus(result.reservation?.status || "complete");
    } catch (failure) {
      const recovered = await recoverCompletedStatus(reservationUrl);
      if (!recovered) throw failure;
      setStatus(recovered);
    }
    localStorage.removeItem("gm_pending_bank_hold");
  }, [reservationUrl]);

  const runValidation = useCallback(async (validate) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    try {
      await validate();
    } catch (failure) {
      setError(failure.message || "La validation a échoué. Vérifiez vos informations et réessayez.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  const { isReady, query: { payment_intent: paymentIntent, setup_intent: setupIntent } } = router;
  useEffect(() => {
    if (!isReady) return;
    const intent = readStripeReturn({ payment_intent: paymentIntent, setup_intent: setupIntent });
    if (!intent || processedIntent.current === intent.id) return;
    processedIntent.current = intent.id;
    runValidation(() => finalizeIntent(intent));
  }, [isReady, paymentIntent, setupIntent, runValidation, finalizeIntent]);

  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => router.replace(confirmationUrl(reservationId)), 1600);
    return () => window.clearTimeout(timer);
  }, [reservationId, router, status]);

  function submit(event) {
    event.preventDefault();
    if (!stripe || !elements) return;
    runValidation(async () => {
      const params = {
        elements,
        redirect: "if_required",
        confirmParams: { return_url: `${window.location.origin}/reservations/${reservationId}/bank-hold` },
      };
      const result = data.intentType === "setup" ? await stripe.confirmSetup(params) : await stripe.confirmPayment(params);
      if (result.error) throw new Error(result.error.message || "La carte n’a pas pu être validée.");
      const id = result.setupIntent?.id || result.paymentIntent?.id;
      if (!id) throw new Error("La validation est incomplète. Réessayez ou contactez le restaurant.");
      processedIntent.current = id;
      await finalizeIntent({ id, type: data.intentType });
    });
  }

  if (status) return <Status icon={Check} title="Carte validée"><p>{status === "Pending" ? "Votre demande est en attente de confirmation." : "Vous allez retrouver le suivi de votre réservation."}</p></Status>;

  return (
    <form className="bouillon-bank-form" onSubmit={submit}>
      <div className="bouillon-bank-form__intro"><ShieldCheck size={30} /><p>{data.flow === "scheduled" ? "Votre carte est enregistrée pour garantir votre réservation. Aucun débit immédiat n’est effectué." : "Une empreinte bancaire est nécessaire pour garantir votre réservation. Ce montant n’est pas débité lors de la validation."}</p></div>
      <div className="bouillon-bank-form__amount"><span>Montant de la garantie</span><strong>{new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(data.amountTotal)}</strong></div>
      <PaymentElement options={{ wallets: { link: "never" } }} />
      {error && <p className="bouillon-booking__error" role="alert">{error}</p>}
      <button className="bouillon-flow-primary" type="submit" disabled={!stripe || !elements || loading}><CreditCard size={18} />{loading ? "Validation en cours…" : "Valider la carte"}</button>
      <p className="bouillon-bank-form__secure">Vos données bancaires sont traitées par Stripe.</p>
    </form>
  );
}

export default function BankHoldReservationsComponent({ reservationId, apiBaseUrl, stripePublishableKey }) {
  const router = useRouter();
  const [prepared, setPrepared] = useState(null);
  const [error, setError] = useState("");
  const [stripe, setStripe] = useState(null);
  const prepare = useRef(null);
  const reservationUrl = apiBaseUrl && reservationId ? `${apiBaseUrl}/reservations/${reservationId}` : "";

  useEffect(() => {
    if (!reservationUrl || !stripePublishableKey) return;
    let active = true;
    loadStripe(stripePublishableKey).then((instance) => {
      if (!instance) throw new Error();
      if (active) setStripe(instance);
    }).catch(() => {
      if (active) setError("Impossible de charger le formulaire sécurisé. Réessayez ou contactez le restaurant.");
    });
    return () => { active = false; };
  }, [reservationUrl, stripePublishableKey]);

  useEffect(() => {
    if (!reservationUrl || !stripe) return;
    let active = true;
    if (prepare.current?.url !== reservationUrl) {
      prepare.current = { url: reservationUrl, request: postJson(`${reservationUrl}/bank-hold/prepare`) };
    }
    prepare.current.request.then((result) => {
      if (!result.clientSecret || !["payment", "setup"].includes(result.intentType)) {
        throw new Error("Impossible de préparer la validation de la carte.");
      }
      if (active) setPrepared(result);
    }).catch(async (failure) => {
      const recovered = await recoverCompletedStatus(reservationUrl);
      if (!active) return;
      if (recovered) {
        localStorage.removeItem("gm_pending_bank_hold");
        router.replace(confirmationUrl(reservationId));
        return;
      }
      setError(failure.message);
    });
    return () => { active = false; };
  }, [reservationId, reservationUrl, router, stripe]);

  if (!reservationUrl || !stripePublishableKey || error) {
    return <Status icon={TriangleAlert} title="Validation indisponible" error>
      <p>{error || "Le service de validation de la carte est momentanément indisponible."}</p>
      <div className="bouillon-flow-actions">{error && <Link href={`/reservations/${reservationId}`}>Reprendre la réservation</Link>}<a href={CONTACT_URL}>Contacter le restaurant</a></div>
    </Status>;
  }
  if (!prepared || !stripe) return <Status icon={Loader2} title="Préparation de la validation"><p>Chargement du formulaire sécurisé…</p></Status>;
  return <Elements stripe={stripe} options={{ clientSecret: prepared.clientSecret, appearance: { variables: { colorPrimary: "#890000", borderRadius: "2px" } } }}>
    <BankHoldForm reservationId={reservationId} reservationUrl={reservationUrl} data={prepared} />
  </Elements>;
}
