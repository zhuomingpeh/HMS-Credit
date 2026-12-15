import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";

const description = "Understand loan eligibility assessment at HMS Credit, the documents to prepare and how income and existing commitments affect the review.";

export const metadata: Metadata = {
  title: "Loan Eligibility and Documents",
  description,
  alternates: { canonical: "/eligibility" },
  openGraph: {
    title: "Loan Eligibility and Documents | HMS Credit",
    description,
    url: "https://hmsmoney.com/eligibility",
    images: ["/photos/storefront-entrance.jpg"],
  },
};

export default function EligibilityPage() {
  return (
    <main id="main-content" className="page legal-page">
      <Breadcrumbs items={[{ name: "Loan eligibility", href: "/eligibility" }]} />
      <h1>Loan eligibility and assessment</h1>
      <p className="subtitle">What is reviewed, which documents to prepare and what to check before deciding to borrow.</p>

      <h2>Eligibility is assessed individually</h2>
      <p>
        This guide applies across personal, business, wedding, education and foreigner loan enquiries.
        Meeting the starting requirements on a loan page does not establish eligibility or guarantee
        approval. Submitting an enquiry, providing documents or using a calculator is not a loan offer.
      </p>
      <p>
        Assessment considers your identity, age, residency status, income and existing financial
        commitments. The purpose and amount requested should be considered alongside what you can
        repay. Any offer, including its amount and terms, depends on the individual assessment and
        applicable lending requirements.
      </p>

      <h2>Prepare information for the assessment</h2>
      <p>
        The documents needed depend on your circumstances. The following is a preparation checklist,
        not a fixed list that guarantees acceptance. Staff will confirm what is needed for your review.
      </p>
      <ul className="bullet-list">
        <li>Identification: your NRIC, or passport and relevant pass details, as applicable.</li>
        <li>Income records: recent payslips, CPF contribution history or a Notice of Assessment, as relevant to your income source.</li>
        <li>Address and employment information: proof of residence and employment details where required.</li>
        <li>Existing commitments: current loan repayments and regular household or business expenses.</li>
        <li>Purpose and timing: the expense, amount requested and any payment dates you need to discuss.</li>
      </ul>

      <h2>Business and other supporting documents</h2>
      <p>
        Business owners should prepare registration details, evidence of business income and existing
        commitments. Include the timing of customer receipts and supplier payments when explaining
        cash flow. For education or wedding expenses, course fee schedules or vendor payment details
        can help explain the amount and timing. Staff will confirm which supporting records are needed.
      </p>

      <h2>Residency and work pass information</h2>
      <p>
        For foreign applicants, Work Permit, S Pass and Employment Pass details may form part of
        identity, residency and employment verification. Pass type and validity are considered
        alongside income, employment and financial commitments. Naming these pass types does not
        mean their holders automatically qualify or that a loan will be offered.
      </p>

      <h2>Review repayment capacity and any offered terms</h2>
      <p>
        Compare the proposed repayment with income remaining after essential expenses and existing
        commitments, including periods when income may vary. The <Link href="/loan-calculator">repayment calculator</Link>{" "}
        provides illustrations only; it does not determine eligibility, borrowing limits or approval.
      </p>
      <p>
        Verification and completion take place at our office. Before signing any agreement, review
        the actual interest, fees, payment dates and total amount payable, and ask for an explanation
        of anything unclear. An enquiry does not commit you to borrowing.
      </p>
      <p>
        For document questions, <Link href="/contact">contact HMS Credit</Link>. You can also read
        the <Link href="/faq">borrowing FAQ</Link> or compare the requirements on our <Link href="/loans">loan pages</Link>.
      </p>
    </main>
  );
}
