import type { Metadata } from "next";
import { KWALITY_SITE_URL } from "@kwality/shared";
import {
  PolicyPageLayout,
  type PolicySection,
} from "@/components/PolicyPageLayout";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy | Kwality Indian Cuisine & Ice Cream",
  description:
    "Order cancellation windows, self-service help requests, refund eligibility, missing item resolutions, and catering deposit terms for Kwality Indian Cuisine & Ice Cream.",
  alternates: { canonical: `${KWALITY_SITE_URL}/refund-policy` },
  openGraph: {
    title: "Refund & Cancellation Policy | Kwality Indian Cuisine & Ice Cream",
    description:
      "How to request an order cancellation, replacement, or Stripe card refund from Kwality Bakersfield.",
    url: `${KWALITY_SITE_URL}/refund-policy`,
  },
};

const SECTIONS: PolicySection[] = [
  {
    title: "Order Cancellations & Self-Service Help",
    paragraphs: [
      "Because all curries, tandoori platters, dosas, and fresh breads are prepared to order, timing matters when requesting an order change or cancellation.",
    ],
    bullets: [
      "Self-Service Help Button: On your order confirmation or Order Tracker page (/order#track), click 'Send Order Help Request' to alert our team immediately with your order number.",
      "Urgent Phone Call: For immediate cancellation requests, call your chosen branch directly (+1 661-447-4088 for California Ave or +1 661-501-1317 for Panama Ln).",
      "Before Kitchen Preparation: Orders canceled before cooking starts are eligible for a full refund back to the original payment method.",
      "After Preparation Starts: Once the kitchen begins preparing your food or the order is dispatched for delivery, cancellations cannot be refunded.",
    ],
  },
  {
    title: "Wrong, Missing, or Damaged Items",
    paragraphs: [
      "Your dining satisfaction matters to us. If an item from your pickup or direct website delivery is missing, incorrect, or compromised in transit, submit a help request on /order#track or call the fulfilling branch within 2 hours of order receipt with your order number.",
    ],
    bullets: [
      "We will gladly prepare a prompt replacement, issue store credit, or process a partial/full refund via Stripe for the affected item.",
      "For third-party orders placed on external delivery apps, refunds and adjustments are handled directly within those platforms per their policies.",
    ],
  },
  {
    title: "Catering Orders & Events",
    paragraphs: [
      "Large catering trays and custom event orders require advance ingredient sourcing and dedicated kitchen prep.",
    ],
    bullets: [
      "Rescheduling or cancellations made at least 48 hours prior to the event receive a full deposit refund or free date credit.",
      "Cancellations within 24–48 hours may be subject to a 25% preparation fee; same-day catering cancellations are non-refundable.",
    ],
  },
  {
    title: "Refund Processing Time",
    paragraphs: [
      "Approved card refunds are initiated via Stripe and typically appear on your bank or card statement within 3 to 5 business days, depending on your card issuer.",
    ],
  },
];

export default function RefundPolicyPage() {
  return (
    <PolicyPageLayout
      badge="Guest Satisfaction"
      title="Refund / Cancellation Policy"
      subtitle="Transparent policy on order cancellations, self-service help requests, replacements, catering notice windows, and card refund timelines."
      lastUpdated="December 20, 2026"
      currentPath="/refund-policy"
      sections={SECTIONS}
    />
  );
}
