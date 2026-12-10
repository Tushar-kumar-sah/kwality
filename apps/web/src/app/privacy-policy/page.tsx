import type { Metadata } from "next";
import {
  PolicyPageLayout,
  type PolicySection,
} from "@/components/PolicyPageLayout";

export const metadata: Metadata = {
  title: "Privacy Policy | Kwality Indian Cuisine & Ice Cream",
  description:
    "How Kwality Indian Cuisine & Ice Cream collects, protects, and uses your information when ordering online or visiting our Bakersfield locations.",
};

const SECTIONS: PolicySection[] = [
  {
    title: "Information We Collect",
    paragraphs: [
      "When you place an online order, request catering, or contact Kwality Indian Cuisine & Ice Cream, we collect only the information needed to prepare, fulfill, and support your request.",
    ],
    bullets: [
      "Contact details such as your full name, phone number, and email address.",
      "Delivery address and branch preference (California Avenue or Panama Lane).",
      "Order selections, spice preferences, add-ons, and special kitchen notes.",
      "Payment status and transaction references processed securely through our payment provider; we never store full card numbers on our servers.",
    ],
  },
  {
    title: "How We Use Your Information",
    paragraphs: [
      "We use your details solely to deliver authentic food and attentive guest service.",
    ],
    bullets: [
      "Prepare your pickup, delivery, dine-in, or catering order accurately.",
      "Provide order confirmation, preparation updates, and delivery coordination.",
      "Respond to customer inquiries, feedback, or support requests.",
      "Prevent fraudulent transactions and maintain website security and performance.",
    ],
  },
  {
    title: "Cookies & Local Storage",
    paragraphs: [
      "Our website uses essential browser storage and cookies to remember your active shopping cart items, chosen Bakersfield branch location, and favorite dishes between visits.",
    ],
  },
  {
    title: "Sharing & Third-Party Partners",
    paragraphs: [
      "We never sell or rent your personal information. Limited information is shared only with trusted service providers strictly necessary to complete your order (such as payment processors or third-party delivery platforms when you choose them directly).",
    ],
  },
  {
    title: "Your Rights & Contact",
    paragraphs: [
      "California residents and all Kwality guests may request access to, correction of, or deletion of personal contact details collected through direct website orders by emailing info@kwalityindiancuisines.com or calling either Bakersfield branch.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <PolicyPageLayout
      badge="Privacy Commitment"
      title="Privacy Policy"
      subtitle="Learn how Kwality Indian Cuisine & Ice Cream handles and protects your personal details across online orders, catering requests, and guest inquiries."
      lastUpdated="December 2026"
      currentPath="/privacy-policy"
      sections={SECTIONS}
    />
  );
}
