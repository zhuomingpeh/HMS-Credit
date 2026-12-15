import Image from "next/image";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <span className="site-logo">
            <Image src="/logo-mark.png" alt="" width={57} height={32} className="site-logo-mark-img" />
            HMS Credit
          </span>
          <p>
            Licensed moneylender in Singapore. #01-08 Sim Lim Square, 1 Rochor Canal Road, Singapore
            188504.
          </p>
        </div>

        <div className="site-footer-links">
          <div className="site-footer-col">
            <strong>Loans</strong>
            <Link href="/loans/personal-loan">Personal Loan</Link>
            <Link href="/loans/business-loan">Business Loan</Link>
            <Link href="/loans/wedding-loan">Wedding Loan</Link>
            <Link href="/loans/education-loan">Education Loan</Link>
            <Link href="/loans/foreigner-loan">Foreigner Loan</Link>
          </div>
          <div className="site-footer-col">
            <strong>Company</strong>
            <Link href="/about">About Us</Link>
            <Link href="/faq">FAQ</Link>
            <Link href="/eligibility">Eligibility &amp; Documents</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/loan-calculator">Loan Calculator</Link>
          </div>
          <div className="site-footer-col">
            <strong>Legal</strong>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms of Service</Link>
            <a href="https://rom.moneylenders.gov.sg/RomMoneylenders/" target="_blank" rel="noopener noreferrer">
              Ministry of Law Registry
            </a>
          </div>
          <div className="site-footer-col">
            <strong>Contact</strong>
            <a href="tel:+6563339061">+65 6333 9061</a>
            <a href="mailto:support@hmsmoney.com">support@hmsmoney.com</a>
            <span>Mon&ndash;Sat, 11am&ndash;7pm</span>
          </div>
        </div>
      </div>

      <p className="site-footer-disclosure">
        HMS CREDIT PTE. LTD. (UEN 201703408D) is a licensed moneylender regulated by the Registry of Moneylenders,
        Ministry of Law, Singapore. Moneylender&apos;s Licence No. 91/2026. Borrow only what you can afford to repay.
        For a full list of licensed moneylenders, visit the Ministry of Law&apos;s official registry.
      </p>
    </footer>
  );
}
