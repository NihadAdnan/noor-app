/** Store-wide settings. Change here; no database edit needed. */
export const store = {
  name: process.env.NEXT_PUBLIC_STORE_NAME ?? "Barakah",
  tagline: "Islamic essentials, delivered across Bangladesh",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "8801700000000",
  currency: "BDT",
};

export const delivery = {
  /** Orders at or above this subtotal ship free. */
  freeThreshold: 2500,
  zones: {
    inside: { label: "Inside Dhaka", eta: "1–2 days", fee: 70 },
    outside: { label: "Outside Dhaka", eta: "3–5 days by courier", fee: 130 },
  },
  returnDays: 7,
} as const;

export type Zone = keyof typeof delivery.zones;

export const paymentOptions = [
  { id: "cod", name: "Cash on delivery", note: "Pay the rider when it arrives" },
  { id: "bkash", name: "bKash", note: "Pay from your bKash account" },
  { id: "nagad", name: "Nagad", note: "Pay from your Nagad account" },
  { id: "card", name: "Debit or credit card", note: "Visa, Mastercard, Amex" },
] as const;

/** Districts offered at checkout. Dhaka district uses the inside-Dhaka rate. */
export const districts: Record<string, string[]> = {
  Dhaka: ["Mirpur", "Dhanmondi", "Uttara", "Gulshan", "Mohammadpur", "Banani", "Badda", "Old Dhaka", "Motijheel", "Other area"],
  Chattogram: ["Agrabad", "Halishahar", "Panchlaish", "Pahartali", "Other area"],
  Gazipur: ["Tongi", "Board Bazar", "Other area"],
  Narayanganj: ["Fatullah", "Siddhirganj", "Other area"],
  Sylhet: ["Zindabazar", "Amberkhana", "Other area"],
  Rajshahi: ["Shaheb Bazar", "Other area"],
  Khulna: ["Sonadanga", "Other area"],
  Barishal: ["Sadar", "Other area"],
  Rangpur: ["Sadar", "Other area"],
  Mymensingh: ["Sadar", "Other area"],
  Cumilla: ["Kandirpar", "Other area"],
  "Other district": ["Sadar", "Other area"],
};

export function zoneFor(district: string): Zone {
  return district === "Dhaka" ? "inside" : "outside";
}
