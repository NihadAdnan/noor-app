import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { delivery, store } from "@/lib/config";
import type { Translator } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { onlinePaymentWorks, smsWorks } from "@/lib/services";

type Section = { heading?: string; body: (string | false)[] };
type InfoPage = { title: string; sections: Section[] };

/**
 * The wording of the information pages. Every text also needs its Bangla in src/lib/bn.ts.
 * They say only what is true on this server: no SMS or online payment until it is connected (src/lib/services.ts),
 * and WhatsApp, email and address only when they are filled in (src/lib/config.ts).
 */
const pages: Record<string, (tools: Translator) => InfoPage> = {
  shipping: ({ t, tr, taka }) => {
    const { inside, outside } = delivery.zones;
    const days = delivery.returnDays;
    return {
      title: t("Delivery & returns"),
      sections: [
        {
          heading: t("Delivery"),
          body: [
            t("Inside Dhaka: {eta}, {price}.", { eta: tr(inside.eta), price: taka(inside.fee) }),
            t("Outside Dhaka: {eta} by courier, {price}.", { eta: tr(outside.eta), price: taka(outside.fee) }),
            t("Delivery is free on orders of {price} or more.", { price: taka(delivery.freeThreshold) }),
            smsWorks()
              ? t("We call or text to confirm every order before it ships. You get an SMS with a tracking link at each step.")
              : t("We call to confirm every order before it ships. You can follow it on its order page."),
          ],
        },
        {
          heading: t("Payment"),
          body: [
            onlinePaymentWorks()
              ? t("Pay cash on delivery, or pay online with bKash, Nagad or a debit or credit card.")
              : t("Pay in cash when the order arrives."),
          ],
        },
        {
          heading: t("Returns within {days} days", { days }),
          body: [
            t(
              "If an item arrives damaged or is not what you ordered, request a return from your order tracking page within {days} days of delivery. We will arrange pickup and send a replacement or a refund.",
              { days },
            ),
            t("Opened attar and books cannot be returned unless they arrived damaged."),
          ],
        },
      ],
    };
  },
  privacy: ({ t, tr }) => ({
    title: t("Privacy policy"),
    sections: [
      {
        body: [
          t(
            "{name} collects only what we need to deliver your order: your name, mobile number, address and, if you give it, your email.",
            { name: tr(store.name) },
          ),
          t(
            "We use your number to confirm orders and send delivery updates. We share your name, number and address only with our courier, to deliver the order.",
          ),
          onlinePaymentWorks()
            ? t("We never store card details; card payments are handled by our payment partner. We do not sell your information.")
            : t("We do not sell your information."),
          store.whatsapp || store.email
            ? t("To see or delete the information we hold about you, contact us.")
            : t("To see or delete the information we hold about you, tell us when we call about your order."),
        ],
      },
      {
        heading: t("Noor app accounts"),
        body: [
          t(
            "The Noor app works without an account. Its daily tracker works without one too, and is then kept only on your phone. An account keeps it safe and brings it back on a new phone. You log in with Google or with a code sent to your email.",
          ),
          t(
            "For a tracker account we store your name and email address, and what you mark in the tracker, such as prayers, Quran, dhikr and duas. We use this only to log you in and to show your tracker on your devices.",
          ),
          t(
            "If you log in with Google, we receive your name and email address, and never your password. Login codes are sent through our email provider, Brevo.",
          ),
          t(
            "We do not sell this information, share it with advertisers or use it for the shop. You can delete your account and everything in your tracker at any time in the app: open the tracker, then My account.",
          ),
        ],
      },
    ],
  }),
  about: ({ t, tr }) => {
    const name = tr(store.name);
    return {
      title: t("About {name}", { name }),
      sections: [
        {
          body: [
            t(
              "{name} brings carefully chosen Islamic essentials to homes across Bangladesh: prayer mats, Qurans, tasbih, alcohol-free attar, modest wear and gifts.",
              { name },
            ),
            t("We check every product for quality and authenticity, price honestly, and deliver with care."),
          ],
        },
      ],
    };
  },
  contact: ({ t, digits }) => ({
    title: t("Contact us"),
    sections: [
      {
        body: [
          !!store.whatsapp && t("WhatsApp: +{number}", { number: digits(store.whatsapp) }),
          !!store.email && t("Email: {email}", { email: store.email }),
          !!store.address && t("Address: {address}", { address: store.address }),
          !!store.whatsapp && t("Hours: Saturday to Thursday, 10 am to 8 pm."),
          t("We call you about every order before it ships, so you can ask us anything then."),
          t("To return an item, open your order from My orders and choose “Request a return”."),
        ],
      },
    ],
  }),
};

const find = async (params: Promise<{ page: string }>) => {
  const { page } = await params;
  return Object.hasOwn(pages, page) ? pages[page](await getT()) : null;
};

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  const page = await find(params);
  return page ? { title: page.title } : {};
}

export default async function InfoPage({ params }: PageProps<"/[page]">) {
  const page = await find(params);
  if (!page) notFound();
  return (
    <article className="mx-auto max-w-2xl px-4 pt-6">
      <h1 className="text-2xl font-extrabold">{page.title}</h1>
      {page.sections.map((s, i) => (
        <section key={i} className="mt-5">
          {s.heading && <h2 className="mb-2 text-lg font-extrabold">{s.heading}</h2>}
          {s.body.map(
            (p) =>
              p && (
                <p key={p} className="mb-3 leading-relaxed">
                  {p}
                </p>
              ),
          )}
        </section>
      ))}
    </article>
  );
}
