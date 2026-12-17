import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import Calendar from "react-calendar";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarDays, Check, Clock3, CreditCard, Loader2, MapPin, Minus, Plus, TriangleAlert, Users } from "lucide-react";
import {
  formatReservationDateForApi,
  getServiceBucketFromTime,
  getReservationTimeOptions,
  isReservationDateClosed,
  parseReservationDateValue,
} from "@/utils/reservations";
import { buildPublicBookingPayload, getSubmissionKey } from "@/utils/reservation-flow.mjs";
import { ADDRESS, SITE_NAME } from "@/utils/site";

const emptyCustomer = { firstName: "", lastName: "", companyName: "", email: "", phone: "", commentary: "" };
const pendingBankHoldStorageKey = "gm_pending_bank_hold";

export default function BookingReservationsComponent({ apiBaseUrl, restaurant }) {
  const router = useRouter();
  const submissionKeys = useRef(new Map());
  const submittingRequest = useRef(false);
  const availabilityRequest = useRef(null);
  const [step, setStep] = useState(1);
  const [date, setDate] = useState(new Date());
  const [guests, setGuests] = useState(2);
  const [time, setTime] = useState("");
  const [meal, setMeal] = useState("lunch");
  const [customer, setCustomer] = useState(emptyCustomer);
  const [reservations, setReservations] = useState([]);
  const [slotCoverUsage, setSlotCoverUsage] = useState([]);
  const [serviceCoverUsage, setServiceCoverUsage] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [returnLoading, setReturnLoading] = useState(false);
  const [returnIssue, setReturnIssue] = useState("");
  const [handledReturn, setHandledReturn] = useState(false);
  const [confirmationStatus, setConfirmationStatus] = useState("");
  const [pendingBankHold, setPendingBankHold] = useState(null);
  const [cancelingPendingBankHold, setCancelingPendingBankHold] = useState(false);
  const [pendingBankHoldError, setPendingBankHoldError] = useState("");

  const loadReservations = useCallback(async () => {
    if (!apiBaseUrl || !restaurant?._id) return;
    availabilityRequest.current?.abort();
    const request = new AbortController();
    availabilityRequest.current = request;
    setLoadingSlots(true);
    setAvailabilityError(false);
    try {
      const dateKey = formatReservationDateForApi(date);
      const query = new URLSearchParams({ from: dateKey, to: dateKey });
      const response = await fetch(`${apiBaseUrl}/public/restaurants/${restaurant._id}/reservations?${query.toString()}`, { signal: request.signal });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error("availability");
      if (request.signal.aborted) return;
      setReservations(Array.isArray(payload.reservations) ? payload.reservations : []);
      setSlotCoverUsage(Array.isArray(payload.slotCoverUsage) ? payload.slotCoverUsage : []);
      setServiceCoverUsage(Array.isArray(payload.serviceCoverUsage) ? payload.serviceCoverUsage : []);
    } catch {
      if (request.signal.aborted) return;
      setAvailabilityError(true);
      setReservations([]);
      setSlotCoverUsage([]);
      setServiceCoverUsage([]);
    } finally {
      if (!request.signal.aborted) setLoadingSlots(false);
    }
  }, [apiBaseUrl, date, restaurant?._id]);

  useEffect(() => {
    loadReservations();
    return () => availabilityRequest.current?.abort();
  }, [loadReservations]);

  useEffect(() => {
    if (!apiBaseUrl || !restaurant?._id) return;
    async function restorePendingBankHold() {
      try {
        const raw = localStorage.getItem(pendingBankHoldStorageKey);
        if (!raw) return;
        const stored = JSON.parse(raw);
        if (!stored?.reservationId || !stored?.restaurantId) {
          localStorage.removeItem(pendingBankHoldStorageKey);
          return;
        }
        if (String(stored.restaurantId) !== String(restaurant._id)) return;
        const response = await fetch(`${apiBaseUrl}/reservations/${encodeURIComponent(stored.reservationId)}`);
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload?.reservation) {
          localStorage.removeItem(pendingBankHoldStorageKey);
          return;
        }
        const reservation = payload.reservation;
        const expired = reservation?.bankHold?.expiresAt && new Date(reservation.bankHold.expiresAt).getTime() <= Date.now();
        if (String(reservation.restaurant_id) !== String(restaurant._id) || reservation.status !== "AwaitingBankHold" || !reservation?.bankHold?.enabled || expired) {
          localStorage.removeItem(pendingBankHoldStorageKey);
          return;
        }
        setPendingBankHold({
          reservationId: String(reservation._id),
          reservationDate: reservation.reservationDate || stored.reservationDate,
          reservationTime: reservation.reservationTime || stored.reservationTime,
          numberOfGuests: reservation.numberOfGuests || stored.numberOfGuests,
        });
      } catch {
        localStorage.removeItem(pendingBankHoldStorageKey);
      }
    }
    restorePendingBankHold();
  }, [apiBaseUrl, restaurant?._id]);

  useEffect(() => {
    if (!router.isReady || handledReturn) return;
    const reservationId = Array.isArray(router.query.confirmation) ? router.query.confirmation[0] : router.query.confirmation;
    const bankHoldResult = Array.isArray(router.query.bankHold) ? router.query.bankHold[0] : router.query.bankHold;
    if (!reservationId) {
      if (bankHoldResult === "failed" || bankHoldResult === "canceled") {
        setReturnIssue("L’empreinte bancaire n’a pas été validée. Vous pouvez reprendre la validation ou contacter L’Esprit Bouillon.");
      }
      setHandledReturn(true);
      return;
    }

    async function verifyReturnedReservation() {
      setReturnLoading(true);
      try {
        const response = await fetch(`${apiBaseUrl}/reservations/${encodeURIComponent(reservationId)}`);
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload?.reservation) throw new Error(payload.message || "Impossible de vérifier la réservation.");
        const returned = payload.reservation;
        if (String(returned.restaurant_id) !== String(restaurant._id)) throw new Error("Cette réservation ne correspond pas au restaurant.");
        if (["Pending", "Confirmed", "Active", "Late", "Finished"].includes(returned.status)) {
          setConfirmationStatus(String(returned.status || ""));
          const returnedDate = parseReservationDateValue(returned.reservationDate);
          if (returnedDate) setDate(returnedDate);
          setGuests(Number(returned.numberOfGuests) || 2);
          setTime(String(returned.reservationTime || "").slice(0, 5));
          localStorage.removeItem("gm_pending_bank_hold");
          setStep(3);
          setReturnIssue("");
        } else if (returned.status === "AwaitingBankHold") {
          setReturnIssue("La validation bancaire n’est pas finalisée. Reprenez-la pour confirmer votre table.");
        } else {
          setReturnIssue("Cette réservation ne peut pas être confirmée dans son état actuel. Contactez L’Esprit Bouillon si vous pensez qu’il s’agit d’une erreur.");
        }
      } catch (returnError) {
        setReturnIssue(returnError.message || "Impossible de vérifier le statut de la réservation.");
      } finally {
        setReturnLoading(false);
        setHandledReturn(true);
      }
    }
    verifyReturnedReservation();
  }, [apiBaseUrl, handledReturn, restaurant._id, router.isReady, router.query.bankHold, router.query.confirmation]);

  const timeOptions = useMemo(() => {
    if (!restaurant?._id || loadingSlots || availabilityError) return [];
    return getReservationTimeOptions({
      reservationDate: date,
      numberOfGuests: String(guests),
      restaurant,
      reservationsList: reservations,
      slotCoverUsage,
      serviceCoverUsage,
    });
  }, [availabilityError, date, guests, loadingSlots, restaurant, reservations, slotCoverUsage, serviceCoverUsage]);

  const visibleTimes = timeOptions.filter((option) => {
    return getServiceBucketFromTime(option.time) === meal;
  });
  const onWaitlist = timeOptions.some((option) => option.time === time && option.type === "waitlist");

  useEffect(() => {
    if (!loadingSlots && !availabilityError && step !== 3 && time && !timeOptions.some((option) => option.time === time)) setTime("");
  }, [availabilityError, loadingSlots, step, time, timeOptions]);

  function updateCustomer(event) {
    setCustomer((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError("");
  }

  function resumePendingBankHold() {
    if (!pendingBankHold?.reservationId) return;
    window.location.href = `/reservations/${encodeURIComponent(pendingBankHold.reservationId)}/bank-hold`;
  }

  async function cancelPendingBankHold() {
    if (!pendingBankHold?.reservationId) return;
    setCancelingPendingBankHold(true);
    setPendingBankHoldError("");
    try {
      const response = await fetch(`${apiBaseUrl}/reservations/${pendingBankHold.reservationId}/cancel-pending-bank-hold`, { method: "POST", headers: { "Content-Type": "application/json" } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Impossible d’annuler la réservation en attente.");
      localStorage.removeItem(pendingBankHoldStorageKey);
      setPendingBankHold(null);
      await loadReservations();
    } catch (cancelError) {
      setPendingBankHoldError(cancelError.message || "Impossible d’annuler la réservation en attente.");
    } finally {
      setCancelingPendingBankHold(false);
    }
  }

  async function submitReservation(event) {
    event.preventDefault();
    if (submittingRequest.current) return;
    if (![customer.firstName, customer.lastName, customer.email, customer.phone].every((value) => value.trim())) {
      setError("Merci de renseigner tous les champs obligatoires.");
      return;
    }
    const selectedOption = timeOptions.find((option) => option.time === time);
    if (!selectedOption) { setStep(1); setError("Choisissez un horaire disponible."); return; }
    submittingRequest.current = true;
    setSubmitting(true);
    setError("");
    try {
      const isWaitlist = selectedOption.type === "waitlist";
      const endpoint = isWaitlist
        ? `${apiBaseUrl}/restaurants/${restaurant._id}/reservations/waitlist`
        : `${apiBaseUrl}/restaurants/${restaurant._id}/reservations`;
      const booking = buildPublicBookingPayload({
        date: formatReservationDateForApi(date),
        time,
        guests,
        origin: window.location.origin,
        customer,
      });
      const idempotencyKey = getSubmissionKey(submissionKeys.current, { endpoint, ...booking }, () => crypto.randomUUID?.() || `resa_${Date.now()}_${Math.random().toString(36).slice(2)}`);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...booking, idempotencyKey }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "La réservation n’a pas pu être enregistrée.");
      if (payload.requiresAction) {
        const reservationId = payload.reservationId || payload.reservation?._id;
        if (!reservationId || !payload.redirectUrl) {
          throw new Error("Le lien de validation carte est indisponible. Contactez le restaurant.");
        }
        localStorage.setItem("gm_pending_bank_hold", JSON.stringify({
          reservationId: String(reservationId),
          restaurantId: String(restaurant._id),
          reservationDate: formatReservationDateForApi(date),
          reservationTime: time,
          numberOfGuests: String(guests),
        }));
        window.location.href = payload.redirectUrl;
        return;
      }
      setConfirmationStatus(
        isWaitlist ? "Waitlist" : payload.reservation?.status || (restaurant.reservationsSettings?.auto_accept ? "Confirmed" : "Pending"),
      );
      setStep(3);
      await loadReservations();
    } catch (submitError) {
      setError(submitError.message || "Une erreur est survenue.");
    } finally { submittingRequest.current = false; setSubmitting(false); }
  }

  const address = restaurant?.address;
  const addressText = address?.line1
    ? `${address.line1}, ${address.zipCode || ""} ${address.city || ""}`.trim()
    : ADDRESS;

  return (
    <>
      {pendingBankHold ? <div className="bouillon-pending-modal" role="dialog" aria-modal="true" aria-labelledby="pending-bank-hold-title">
        <div className="bouillon-pending-modal__backdrop" />
        <section className="bouillon-pending-modal__panel">
          <CreditCard size={40} strokeWidth={1.2} />
          <p className="bouillon-pending-modal__eyebrow">Empreinte bancaire</p>
          <h2 id="pending-bank-hold-title" className="bouillon-display">Réservation en attente</h2>
          <p>Votre table est temporairement conservée. Finalisez l’empreinte bancaire pour confirmer la réservation.</p>
          <div className="bouillon-pending-modal__summary">
            <span><small>Date</small><strong>{pendingBankHold.reservationDate ? format(new Date(pendingBankHold.reservationDate), "dd/MM/yyyy") : "—"}</strong></span>
            <span><small>Heure</small><strong>{pendingBankHold.reservationTime || "—"}</strong></span>
            <span><small>Convives</small><strong>{pendingBankHold.numberOfGuests || "—"}</strong></span>
          </div>
          {pendingBankHoldError ? <div className="bouillon-flow-alert bouillon-flow-alert--error"><TriangleAlert size={19} /><p>{pendingBankHoldError}</p></div> : null}
          <div className="bouillon-pending-modal__actions"><button type="button" onClick={cancelPendingBankHold} disabled={cancelingPendingBankHold}>{cancelingPendingBankHold ? "Annulation…" : "Annuler la réservation"}</button><button type="button" onClick={resumePendingBankHold}>Finaliser l’empreinte</button></div>
        </section>
      </div> : null}
    <section className="bouillon-booking" aria-labelledby="booking-title">
      <header className="bouillon-booking__heading">
        <h2 id="booking-title" className="bouillon-display">Choisir votre créneau</h2>
        <p>Sélectionnez le nombre de convives, la date et l’horaire de votre venue.</p>
      </header>

      {returnLoading ? <div className="bouillon-booking-return"><Loader2 className="animate-spin" /><p>Vérification de votre réservation…</p></div> : null}
      {returnIssue ? <div className="bouillon-booking-return bouillon-booking-return--error" role="status"><p>{returnIssue}</p>{typeof router.query.confirmation === "string" ? <a href={`/reservations/${encodeURIComponent(router.query.confirmation)}`}>Reprendre la validation</a> : null}</div> : null}

      <div className="bouillon-booking-steps" aria-label="Étapes de réservation">
        {["Disponibilités", "Vos informations", "Confirmation"].map((label, index) => (
          <button key={label} type="button" className={step === index + 1 ? "is-active" : step > index + 1 ? "is-done" : ""} aria-current={step === index + 1 ? "step" : undefined} disabled={step === 3 || index + 1 >= step} onClick={() => setStep(index + 1)}>
            <span>{index + 1}</span><small>{label}</small>
          </button>
        ))}
      </div>

      <div className="bouillon-booking__layout">
        <div className="bouillon-booking__main">
          {step === 1 ? <>
            <div className="bouillon-guest-picker">
              <label>Nombre de convives</label>
              <div><button type="button" aria-label="Retirer une personne" onClick={() => { setGuests((value) => Math.max(1, value - 1)); setTime(""); }}><Minus /></button><strong>{guests} {guests > 1 ? "personnes" : "personne"}</strong><button type="button" aria-label="Ajouter une personne" onClick={() => { setGuests((value) => Math.min(12, value + 1)); setTime(""); }}><Plus /></button></div>
            </div>
            <div className="bouillon-calendar"><label>Choisissez une date</label><Calendar value={date} onChange={(value) => { setDate(value); setTime(""); }} minDate={new Date()} locale="fr-FR" tileDisabled={({ date: tileDate, view }) => view === "month" && isReservationDateClosed({ reservationDate: tileDate, restaurant })} /></div>
            <div className="bouillon-meal-toggle"><button type="button" className={meal === "lunch" ? "is-active" : ""} onClick={() => { setMeal("lunch"); setTime(""); }}>Déjeuner</button><button type="button" className={meal === "dinner" ? "is-active" : ""} onClick={() => { setMeal("dinner"); setTime(""); }}>Dîner</button></div>
            <div className="bouillon-time-picker"><label>Horaires disponibles</label><div aria-live="polite">
              {loadingSlots ? <p><Loader2 className="animate-spin" size={18} /> Recherche des horaires…</p> : availabilityError ? <><p>Impossible de charger les horaires.</p><button type="button" onClick={loadReservations}>Réessayer</button></> : visibleTimes.length ? visibleTimes.map((option) => <button key={option.time} type="button" aria-pressed={time === option.time} className={time === option.time ? "is-active" : ""} onClick={() => { setTime(option.time); setError(""); }}>{option.time}{option.type === "waitlist" && <small>Liste d’attente</small>}</button>) : <p>Aucun horaire disponible pour ce service.</p>}
            </div></div>
            {error ? <p className="bouillon-booking__error" role="alert">{error}</p> : null}
            <button type="button" className="bouillon-booking__continue" disabled={!time || loadingSlots || availabilityError} onClick={() => setStep(2)}>{onWaitlist ? "Continuer en liste d’attente" : "Continuer"}</button>
          </> : null}

          {step === 2 ? <form className="bouillon-customer-form" onSubmit={submitReservation}>
            <h3 className="bouillon-display">Vos informations</h3>
            <div className="bouillon-customer-form__grid"><BookingField label="Prénom *" name="firstName" value={customer.firstName} onChange={updateCustomer} /><BookingField label="Nom *" name="lastName" value={customer.lastName} onChange={updateCustomer} /><BookingField label="E-mail *" name="email" type="email" value={customer.email} onChange={updateCustomer} /><BookingField label="Téléphone *" name="phone" type="tel" value={customer.phone} onChange={updateCustomer} /></div>
            <BookingField
              label="Si professionnel, raison sociale"
              name="companyName"
              autoComplete="organization"
              maxLength={160}
              required={false}
              value={customer.companyName || ""}
              onChange={updateCustomer}
            />
            <label className="bouillon-customer-form__message"><span>Demande particulière</span><textarea name="commentary" value={customer.commentary} onChange={updateCustomer} rows="4" placeholder="Allergie, accessibilité, anniversaire…" /></label>
            {error ? <p className="bouillon-booking__error">{error}</p> : null}
            <div className="bouillon-customer-form__actions"><button type="button" onClick={() => setStep(1)}>Modifier le créneau</button><button type="submit" disabled={submitting}>{submitting ? "Envoi…" : onWaitlist ? "M’inscrire en liste d’attente" : "Confirmer la réservation"}</button></div>
          </form> : null}

          {step === 3 ? <div className="bouillon-booking-confirmation" role="status">
            <Check size={42} strokeWidth={1.3} />
            <h3 className="bouillon-display">{confirmationStatus === "Waitlist" ? "Vous êtes sur la liste d’attente." : confirmationStatus === "Pending" ? "Votre demande est en attente de confirmation." : "Votre réservation est confirmée."}</h3>
            <p>{confirmationStatus === "Waitlist" ? "Si une table se libère, le restaurant pourra vous proposer ce créneau." : confirmationStatus === "Pending" ? "Le restaurant vous informera de la suite donnée à votre demande." : "Pour modifier ou annuler votre réservation, utilisez le lien prévu dans votre e-mail de confirmation."}</p>
            <button type="button" className="bouillon-button bouillon-button--outline" onClick={() => { submissionKeys.current.clear(); setStep(1); setTime(""); setCustomer(emptyCustomer); setReturnIssue(""); setConfirmationStatus(""); router.replace("/reservations", undefined, { shallow: true }); }}>Nouvelle réservation</button>
          </div> : null}
        </div>

        <aside className="bouillon-booking-summary">
          <h3>Votre réservation</h3>
          <SummaryLine icon={Users}>{guests} {guests > 1 ? "personnes" : "personne"}</SummaryLine>
          <SummaryLine icon={CalendarDays}>{format(date, "EEEE d MMMM yyyy", { locale: fr })}</SummaryLine>
          <SummaryLine icon={Clock3}>{time || "Horaire à choisir"}</SummaryLine>
          <div className="bouillon-booking-summary__rule" />
          <SummaryLine icon={MapPin}><strong>{SITE_NAME}</strong><small>{addressText}</small></SummaryLine>
        </aside>
      </div>
    </section>
    </>
  );
}

function BookingField({ label, ...props }) { return <label className="bouillon-booking-field"><span>{label}</span><input required {...props} /></label>; }
function SummaryLine({ icon: Icon, children }) { return <div className="bouillon-booking-summary__line"><Icon size={29} strokeWidth={1.25} /><div>{children}</div></div>; }
