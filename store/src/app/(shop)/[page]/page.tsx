import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { delivery, store } from "@/lib/config";
import { taka } from "@/lib/format";

type Section = { heading?: string; body: string[] };
type InfoPage = { title: string; sections: Section[] };

const z = delivery.zones;

/** Edit the wording of these pages here. Text in [brackets] still needs your details. */
const pages: Record<string, InfoPage> = {
  shipping: {
    title: "Delivery & returns",
    sections: [
      {
        heading: "Delivery",
        body: [
          `${z.inside.label}: ${z.inside.eta}, ${taka(z.inside.fee)}.`,
          `${z.outside.label}: ${z.outside.eta}, ${taka(z.outside.fee)}.`,
          `Delivery is free on orders of ${taka(delivery.freeThreshold)} or more.`,
          "We call or text to confirm every order before it ships. You get an SMS with a tracking link at each step.",
        ],
      },
      {
        heading: "Payment",
        body: ["Pay cash on delivery, or pay online with bKash, Nagad or a debit or credit card."],
      },
      {
        heading: `Returns within ${delivery.returnDays} days`,
        body: [
          `If an item arrives damaged or is not what you ordered, request a return from your order tracking page within ${delivery.returnDays} days of delivery. We will arrange pickup and send a replacement or a refund.`,
          "Opened attar and books cannot be returned unless they arrived damaged.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy policy",
    sections: [
      {
        body: [
          `${store.name} collects only what we need to deliver your order: your name, mobile number, address and, if you give it, your email.`,
          "We use your number to confirm orders and send delivery updates by SMS. We share your name, number and address only with our courier, to deliver the order.",
          "We never store card details; card payments are handled by our payment partner. We do not sell your information.",
          "To see or delete the information we hold about you, contact us on WhatsApp.",
        ],
      },
      {
        heading: "Noor app accounts",
        body: [
          "The Noor app works without an account. Only its daily tracker asks you to log in, with Google or with a code sent to your email.",
          "For a tracker account we store your name and email address, and what you mark in the tracker, such as prayers, Quran, dhikr and duas. We use this only to log you in and to show your tracker on your devices.",
          "If you log in with Google, we receive your name and email address, and never your password. Login codes are sent through our email provider, Brevo.",
          "We do not sell this information, share it with advertisers or use it for the shop. You can delete your account and everything in your tracker at any time in the app: open the tracker, then My account.",
        ],
      },
    ],
  },
  about: {
    title: `About ${store.name}`,
    sections: [
      {
        body: [
          `${store.name} brings carefully chosen Islamic essentials to homes across Bangladesh: prayer mats, Qurans, tasbih, alcohol-free attar, modest wear and gifts.`,
          "We check every product for quality and authenticity, price honestly, and deliver with care.",
          "[Add your story: who you are, why you started, and where you are based.]",
        ],
      },
    ],
  },
  contact: {
    title: "Contact us",
    sections: [
      {
        body: [
          `WhatsApp: +${store.whatsapp} (fastest reply)`,
          "Hours: Saturday to Thursday, 10 am to 8 pm.",
          "[Add your email address and business address.]",
        ],
      },
    ],
  },
};

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  const p = pages[(await params).page];
  return p ? { title: p.title } : {};
}

export default async function InfoPage({ params }: PageProps<"/[page]">) {
  const page = pages[(await params).page];
  if (!page) notFound();
  return (
    <article className="mx-auto max-w-2xl px-4 pt-6">
      <h1 className="text-2xl font-extrabold">{page.title}</h1>
      {page.sections.map((s, i) => (
        <section key={i} className="mt-5">
          {s.heading && <h2 className="mb-2 text-lg font-extrabold">{s.heading}</h2>}
          {s.body.map((p) => (
            <p key={p} className="mb-3 leading-relaxed text-[#3a4440]">
              {p}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}
