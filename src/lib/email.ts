import "server-only";
import { escapeHtml } from "@/lib/html";
import { Resend } from "resend";

// Notifications run only after the application has been saved.
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

export type NewLeadEmailParams = {
  name: string;
  phone: string;
  email: string;
  loanAmount: number;
  loanType?: string;
};

export async function sendNewLeadAdminEmail(params: NewLeadEmailParams): Promise<void> {
  const { name, phone, email, loanAmount, loanType } = params;
  const to = process.env.ADMIN_NOTIFICATION_EMAIL ?? "support@hmsmoney.com";
  const amount = loanAmount.toLocaleString("en-SG");
  const subject = `Application submitted: ${name} — S$${amount}`;
  const purposeLine = loanType ? `\nInterested in: ${loanType}` : "";

  if (!resend) {
    console.error("Staff notification not sent: RESEND_API_KEY is not configured");
    throw new Error("Staff notification unavailable");
  }

  const from = process.env.EMAIL_FROM ?? "HMS Credit <noreply@hmsmoney.com>";
  const { error } = await resend.emails.send({
    from,
    to,
    subject,
    text: `A website application was successfully submitted and saved.\n\nName: ${name}\nPhone: ${phone}\nEmail: ${email}\nLoan amount: S$${amount}${purposeLine}\n\nReview in the staff portal: https://hmsmoney.com/staff\n\nThis confirms submission, not loan approval.`,
    html: `<h2>New application received</h2><p>A website application was successfully submitted and saved.</p><p><strong>Name:</strong> ${escapeHtml(name)}<br><strong>Phone:</strong> ${escapeHtml(phone)}<br><strong>Email:</strong> ${escapeHtml(email)}<br><strong>Loan amount:</strong> S$${amount}${loanType ? `<br><strong>Interested in:</strong> ${escapeHtml(loanType)}` : ""}</p><p><a href="https://hmsmoney.com/staff">Review application in the staff portal</a></p><p>This confirms submission, not loan approval.</p>`,
  });

  if (error) {
    throw new Error("Staff notification rejected");
  }
}

export type NewApplicantEmailParams = {
  name: string;
  residentialStatus: string;
  loanAmount?: number;
  loanType?: string;
};

// Fired once a Singpass/MyInfo application completes (apply/review/actions.ts) — distinct
// from sendNewLeadAdminEmail since a verified Applicant carries far more data than a plain Lead;
// staff follow up in the authenticated staff portal.
export async function sendNewApplicantAdminEmail(params: NewApplicantEmailParams): Promise<void> {
  const { name, residentialStatus, loanAmount, loanType } = params;
  const to = process.env.ADMIN_NOTIFICATION_EMAIL ?? "support@hmsmoney.com";
  const amount = loanAmount !== undefined ? loanAmount.toLocaleString("en-SG") : "not specified";
  const subject = `Singpass application submitted: ${name} — S$${amount}`;
  const purposeLine = loanType ? `\nInterested in: ${loanType}` : "";

  if (!resend) {
    console.error("Staff notification not sent: RESEND_API_KEY is not configured");
    throw new Error("Staff notification unavailable");
  }

  const from = process.env.EMAIL_FROM ?? "HMS Credit <noreply@hmsmoney.com>";
  const { error } = await resend.emails.send({
    from,
    to,
    subject,
    text: `A Singpass application was successfully submitted and saved.\n\nName: ${name}\nResidential status: ${residentialStatus}\nLoan amount: S$${amount}${purposeLine}\n\nReview in the staff portal: https://hmsmoney.com/staff\n\nThis confirms submission, not loan approval.`,
    html: `<h2>New Singpass application received</h2><p>A Singpass application was successfully submitted and saved.</p><p><strong>Name:</strong> ${escapeHtml(name)}<br><strong>Residential status:</strong> ${escapeHtml(residentialStatus)}<br><strong>Loan amount:</strong> S$${amount}${loanType ? `<br><strong>Interested in:</strong> ${escapeHtml(loanType)}` : ""}</p><p><a href="https://hmsmoney.com/staff">Review application in the staff portal</a></p><p>This confirms submission, not loan approval.</p>`,
  });

  if (error) {
    throw new Error("Staff notification rejected");
  }
}
