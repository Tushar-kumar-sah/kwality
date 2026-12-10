import type { Metadata } from "next";
import {
  PolicyPageLayout,
  type PolicySection,
} from "@/components/PolicyPageLayout";

export const metadata: Metadata = {
  title: "Terms & Conditions | Kwality Indian Cuisine & Ice Cream",
  description:
    "Terms of service governing online ordering, pickup, local delivery, pricing, and catering with Kwality Indian Cuisine & Ice Cream.",
};

const SECTIONS: PolicySection[] = [
  {
    title: "Acceptance of Terms",
    paragraphs: [
      "By accessing or placing an order through kwalityindiancuisines.com, you agree to these Terms & Conditions. These terms apply to all online pickup, local delivery, and catering inquiries submitted for our California Avenue and Panama Lane branches in Bakersfield, CA.",
    ],
  },
  {
    title: "Menu Availability & Pricing",
    paragraphs: [
      "All prices are listed in US Dollars (USD) and exclude applicable California sales tax and delivery fees shown at checkout.",
    ],
    bullets: [
      "Dishes, portion sizes (such as 16 oz and 32 oz entrees), and seasonal flavors are subject to daily kitchen and creamery availability.",
      "We reserve the right to update menu prices, descriptions, and promotional offers without prior notice.",
    ],
  },
  {
    title: "Dietary Preferences & Allergens",
    paragraphs: [
      "Our kitchens prepare dishes containing dairy, tree nuts (including cashews, almonds, and pistachios), wheat/gluten, soy, and traditional Indian spices. While we accommodate Vegetarian and custom spice level requests carefully, cross-contact cannot be completely ruled out.",
    ],
  },
  {
    title: "Pickup & Delivery Service",
    paragraphs: [
      "Estimated pickup and delivery times are provided in good faith based on kitchen volume and local traffic conditions. Please ensure accurate delivery addresses, apartment numbers, gate codes, and a reachable phone number so our driver can complete delivery promptly.",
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
      subtitle="Clear guidelines covering online orders, Bakersfield delivery coverage, pricing, dietary notices, and website usage."
      lastUpdated="December 2026"
      currentPath="/terms-and-conditions"
      sections={SECTIONS}
    />
  );
}
