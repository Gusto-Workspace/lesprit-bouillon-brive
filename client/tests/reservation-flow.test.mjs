import assert from "node:assert/strict";
import test from "node:test";
import * as flow from "../src/utils/reservation-flow.mjs";
const { getSubmissionKey, readStripeReturn } = flow;

test("the public booking lets Gusto assign the table and keeps the local card return", () => {
  const payload = flow.buildPublicBookingPayload({
    date: "2027-01-02", time: "19:00", guests: 2, origin: "http://localhost:8006",
    customer: { firstName: " Camille ", lastName: " Recette ", email: " test@example.invalid ", phone: " 0600000000 ", commentary: "" },
  });
  assert.equal(Object.hasOwn(payload, "table"), false);
  assert.equal(payload.returnUrl, "http://localhost:8006/reservations");
  assert.equal(payload.customerFirstName, "Camille");
  assert.equal(payload.numberOfGuests, "2");
});

test("reuses the key only for the same request within a booking draft", () => {
  const keys = new Map();
  let sequence = 0;
  const next = () => String(++sequence);
  const original = { date: "2027-01-02", time: "19:00", guests: 2 };
  assert.equal(getSubmissionKey(keys, original, next), "1");
  assert.equal(getSubmissionKey(keys, { ...original }, next), "1");
  assert.equal(getSubmissionKey(keys, { ...original, guests: 3 }, next), "2");
  assert.equal(getSubmissionKey(keys, original, next), "1");
  keys.clear();
  assert.equal(getSubmissionKey(keys, original, next), "3");
});

test("recognizes immediate and deferred Stripe returns without trusting a status string", () => {
  assert.deepEqual(readStripeReturn({ payment_intent: "pi_test", redirect_status: "succeeded" }), { type: "payment", id: "pi_test" });
  assert.deepEqual(readStripeReturn({ setup_intent: "seti_test" }), { type: "setup", id: "seti_test" });
  assert.equal(readStripeReturn({ payment_intent: "pi_test", setup_intent: "seti_test" }), null);
  assert.equal(readStripeReturn({ payment_intent: ["pi_test", "pi_other"] }), null);
  assert.equal(readStripeReturn({ redirect_status: "succeeded" }), null);
});
