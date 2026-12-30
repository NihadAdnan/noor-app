import "server-only";

/**
 * What is really connected on this server.
 *
 * On a development machine, SMS codes and online payments are simulated, so everything can be tried.
 * On the live site nothing is simulated: without an SMS provider no code is asked for or shown (orders are confirmed
 * by a phone call), and without a payment provider only cash on delivery is offered.
 */
const isDev = process.env.NODE_ENV !== "production";
const smsLive = process.env.SMS_MODE === "live";
const payLive = process.env.PAYMENT_MODE === "live";

/** Codes can be asked for: they arrive by SMS, or on a development machine on the screen. */
export const smsWorks = () => smsLive || isDev;
/** Show the code on the screen. Never on the live site: anyone could confirm any number. */
export const showsTestCodes = () => !smsLive && isDev;

export const onlinePaymentWorks = () => payLive || isDev;
/** The test page /pay/[token], where a payment can be approved without money. Never on the live site. */
export const hasTestPayments = () => !payLive && isDev;
