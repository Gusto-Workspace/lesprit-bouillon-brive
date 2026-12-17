export function buildPublicBookingPayload({ date, time, guests, origin, customer }) {
  // The public API assigns an available table when no explicit table is sent.
  return {
    reservationDate: date,
    reservationTime: time,
    numberOfGuests: String(guests),
    customerFirstName: customer.firstName.trim(),
    customerLastName: customer.lastName.trim(),
    customerCompanyName: customer.companyName?.trim() || undefined,
    customerEmail: customer.email.trim(),
    customerPhone: customer.phone.trim(),
    commentary: customer.commentary,
    returnUrl: `${origin}/reservations`,
  };
}

export function getSubmissionKey(keys, payload, createKey) {
  const fingerprint = JSON.stringify(payload);
  if (!keys.has(fingerprint)) keys.set(fingerprint, createKey());
  return keys.get(fingerprint);
}

export function readStripeReturn({ payment_intent: payment, setup_intent: setup }) {
  if (payment && setup) return null;
  if (typeof payment === "string" && payment) return { type: "payment", id: payment };
  if (typeof setup === "string" && setup) return { type: "setup", id: setup };
  return null;
}
