import type { Metadata } from "next";
import { KWALITY_SITE_URL, KWALITY_SUPPORT_EMAIL } from "@kwality/shared";
import {
  PolicyPageLayout,
  type PolicySection,
} from "@/components/PolicyPageLayout";

export const metadata: Metadata = {
  title: "Privacy Policy | Kwality Indian Cuisine & Ice Cream",
  description:
    "How Kwality Indian Cuisine & Ice Cream collects, uses, retains, and protects personal information across online ordering, catering, and our Bakersfield locations.",
  alternates: { canonical: `${KWALITY_SITE_URL}/privacy-policy` },
  openGraph: {
    title: "Privacy Policy | Kwality Indian Cuisine & Ice Cream",
    description:
      "Data practices, service providers, retention periods, and California privacy rights for Kwality Bakersfield.",
    url: `${KWALITY_SITE_URL}/privacy-policy`,
  },
};

const SECTIONS: PolicySection[] = [
  {
    title: "Information We Collect",
    paragraphs: [
      "When you place an online order on kwalitybakersfield.com, submit a catering or table request, contact us, or use our mobile apps, we collect the information needed to fulfill and support your request.",
    ],
    bullets: [
      "Identifiers & Contact Details: your name, phone number, and email address.",
      "Location & Delivery Details: street address, apartment/unit, city, ZIP code, optional delivery instructions (such as gate codes), and geocoded delivery-zone coordinates.",
      "Order & Inquiry Data: menu selections, spice/flavor choices, dietary notes, catering event dates, guest counts, and messages you send us.",
      "Payment References: Stripe payment status and session/intent IDs. Full card numbers are entered directly on Stripe and never touch or are stored on our servers.",
      "Device Push Tokens (mobile apps only): notification tokens used solely to deliver order status and dispatch alerts.",
    ],
  },
  {
    title: "How We Use Your Information",
    paragraphs: [
      "We use personal information strictly to operate our restaurant ordering, customer support, and local delivery services.",
    ],
    bullets: [
      "Validate prices, taxes, delivery radius, and promotional codes, and prepare your order accurately.",
      "Coordinate pickup readiness, local delivery drop-off, order confirmations, and support/refund inquiries.",
      "Respond to catering, contact, and dine-in table requests.",
      "Protect against fraud, abuse, and unauthorized access to order status records.",
    ],
  },
  {
    title: "Third-Party Service Providers",
    paragraphs: [
      "We do not sell or rent your personal information. We share only the minimum data needed with the following providers who help run our website and apps:",
    ],
    bullets: [
      "Stripe — payment processing (cards, Apple Pay, Google Pay where supported), receipts, and refunds.",
      "Supabase (PostgreSQL & Realtime) — order storage, menu catalog database, and real-time order-status updates (excluding exact driver GPS on public channels).",
      "Google Maps Platform — address autocomplete and distance/delivery-zone verification.",
      "Firebase Cloud Messaging — push notifications for order status updates in our mobile apps.",
      "Automated 'Ask Kwality' Assistant — processes typed chat questions in real time to provide menu, hours, and ordering links (avoid entering sensitive personal data in chat).",
    ],
  },
  {
    title: "Cookies & Local Browser Storage",
    paragraphs: [
      "Our website uses essential browser local storage (under kwality_cart_v1) to remember your active shopping cart, selected Bakersfield branch, pickup/delivery preference, and favorite dishes in your own browser.",
    ],
  },
  {
    title: "Data Retention & Children's Privacy",
    paragraphs: [
      "Order records and payment references are retained as needed for accounting, tax compliance, refund handling, and customer support (typically up to 7 years for financial records). Catering and contact inquiries are retained only as long as necessary to respond and coordinate events. Our services are not directed to children under 13, and we do not knowingly collect personal information from children.",
    ],
  },
  {
    title: "California Privacy Rights & Contact",
    paragraphs: [
      `Under the California Consumer Privacy Act (CCPA/CPRA), California residents may request to know/access, correct, or delete personal information we have collected (subject to legal record-keeping exceptions). To submit a request, email ${KWALITY_SUPPORT_EMAIL} or call either Bakersfield branch. We will verify your identity (for example, matching your email or phone number used on an order) and respond within 45 calendar days.`,
      "Note: This policy summarizes current website operations and should be reviewed periodically by legal counsel for regulatory updates.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <PolicyPageLayout
      badge="Privacy Commitment"
      title="Privacy Policy"
      subtitle="Learn how Kwality Indian Cuisine & Ice Cream handles, protects, and retains your personal details across kwalitybakersfield.com and our Bakersfield locations."
      lastUpdated="December 20, 2026"
      currentPath="/privacy-policy"
      sections={SECTIONS}
    />
  );
}
