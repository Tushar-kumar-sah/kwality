import type { Metadata } from "next";
import { KWALITY_SITE_URL } from "@kwality/shared";
import {
  PolicyPageLayout,
  type PolicySection,
} from "@/components/PolicyPageLayout";

export const metadata: Metadata = {
  title: "Terms & Conditions | Kwality Indian Cuisine & Ice Cream",
  description:
    "Terms of service governing online ordering, pickup, local delivery, pricing, promotions, and catering with Kwality Indian Cuisine & Ice Cream.",
  alternates: { canonical: `${KWALITY_SITE_URL}/terms-and-conditions` },
  openGraph: {
    title: "Terms & Conditions | Kwality Indian Cuisine & Ice Cream",
    description:
      "Online ordering terms, delivery rules, allergen notices, and pricing for Kwality Bakersfield.",
    url: `${KWALITY_SITE_URL}/terms-and-conditions`,
  },
};

const SECTIONS: PolicySection[] = [
  {
    title: "Acceptance of Terms",
    paragraphs: [
      "By accessing or placing an order through kwalitybakersfield.com, you agree to these Terms & Conditions. These terms apply to all online pickup, local delivery, table requests, and catering inquiries submitted for our California Avenue and Panama Lane branches in Bakersfield, CA.",
    ],
  },
  {
    title: "Menu Availability, Pricing & Taxes",
    paragraphs: [
      "All prices are listed in US Dollars (USD) and exclude applicable California sales tax (8.25%) and delivery fees shown clearly at checkout. Final item prices, modifiers, taxes, delivery fees, and promo discounts are calculated and validated on our server before Stripe payment.",
    ],
    bullets: [
      "Dishes, portion sizes, and ice cream flavors are subject to daily kitchen and creamery availability.",
      "Promotional codes (such as KWALITY10) apply only to eligible orders meeting minimum subtotals before tax, cannot be combined unless stated, and may be updated or ended without prior notice.",
    ],
  },
  {
    title: "Dietary Preferences & Allergens",
    paragraphs: [
      "Our kitchens prepare dishes containing dairy/milk, tree nuts (including cashews, almonds, and pistachios), wheat/gluten, soy, and traditional Indian spices. While we accommodate Vegetarian and custom spice level requests carefully, a Vegetarian label does not guarantee allergen-free preparation, and cross-contact cannot be completely ruled out.",
    ],
  },
  {
    title: "Pickup, Delivery & Timing",
    paragraphs: [
      "Estimated pickup-ready times (typically 20–25 minutes) and delivery-arrival times (typically 30–40 minutes) are provided in good faith based on kitchen volume and local traffic conditions. Please provide complete delivery details—including apartment/unit number, city, ZIP code, optional gate codes, and a reachable phone number—so our driver can complete delivery promptly.",
    ],
  },
  {
    title: "Order Tracking Privacy & Support",
    paragraphs: [
      "Order tracking requires your order number paired with the phone number used at checkout or a signed confirmation link. For questions, modifications, or order issues, use the 'Send Order Help Request' button on your order confirmation/status page or call your fulfilling branch directly.",
    ],
  },
  {
    title: "Intellectual Property & Acceptable Use",
    paragraphs: [
      "All Kwality brand logos, original photography, menu copy, and website design assets belong to Kwality Indian Cuisine & Ice Cream and may not be reproduced or redistributed for commercial purposes without written consent.",
    ],
  },
];

export default function TermsConditionsPage() {
  return (
    <PolicyPageLayout
      badge="Terms of Service"
      title="Terms & Conditions"
      subtitle="Clear guidelines covering online orders on kwalitybakersfield.com, Bakersfield delivery coverage, pricing, dietary notices, and website usage."
      lastUpdated="December 20, 2026"
      currentPath="/terms-and-conditions"
      sections={SECTIONS}
    />
  );
}
