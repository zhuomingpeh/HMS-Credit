// Exact legacy page mappings, including Search Console predecessors.
// Do not redirect removed articles/tags to unrelated loan pages.
export const LEGACY_ROUTES: Record<string, string> = {
  "/home": "/",
  "/loan-qualification-calculator-hms-credit": "/eligibility",
  "/hms-credit-personal-loan": "/loans/personal-loan",
  "/hms-credit-wedding-loan": "/loans/wedding-loan",
  "/hms-credit-repayment-calculator": "/loan-calculator",
  "/aboutus": "/about",
  "/contactus": "/contact",
  "/hms-credit-faq-singapore": "/faq",
  "/get-in-touch-hms-credit-money-lender-singapore-vcf-download": "/contact",
};
