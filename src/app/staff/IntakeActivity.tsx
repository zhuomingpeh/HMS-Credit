import "./module.css";
import { intakeActivity } from "@/lib/intakeMetrics";
import { prisma } from "@/lib/prisma";

export default async function IntakeActivity() {
  const { rows } = await intakeActivity();
  const total = (event: string, channel?: string) => rows.filter(row => row.event === event && (!channel || row.channel === channel)).reduce((n, row) => n + row.count, 0);
  const manual = { sourceEnvironment: { in: ["production", "legacy"] } };
  const myinfo = { sourceEnvironment: "production" };
  const [manualNew, myinfoNew, manualRetry, myinfoRetry] = await Promise.all([
    prisma.lead.count({ where: { ...manual, status: "NEW", firstContactAttemptAt: null, firstContactAt: null } }),
    prisma.applicant.count({ where: { ...myinfo, status: { in: ["NEW", "REVIEWED"] }, firstContactAttemptAt: null, firstContactAt: null } }),
    prisma.lead.count({ where: { ...manual, status: { not: "CLOSED" }, firstContactAttemptAt: { not: null }, firstContactAt: null } }),
    prisma.applicant.count({ where: { ...myinfo, status: { not: "CLOSED" }, firstContactAttemptAt: { not: null }, firstContactAt: null } }),
  ]);
  const submitted = total("submitted_new") + total("submitted_repeat");
  const failed = total("start_failed") + total("callback_failed") + total("save_failed");
  return <section className="staff-inbox staff-intake" aria-labelledby="intake-activity-heading">
    <div className="staff-inbox-heading"><h2 id="intake-activity-heading">Submission activity</h2><span>Past 30 Singapore calendar days</span></div>
    <div className="staff-summary">
      <div><span>Successful submissions</span><strong>{submitted}</strong><small>{total("submitted_new", "manual")} manual · {total("submitted_new", "myinfo")} new Myinfo · {total("submitted_repeat", "myinfo")} repeat Myinfo</small></div>
      <div><span>Awaiting first contact attempt</span><strong>{manualNew + myinfoNew}</strong><small>Open records · all dates</small></div>
      <div><span>Contact attempted</span><strong>{manualRetry + myinfoRetry}</strong><small>No successful contact recorded · all dates</small></div>
    </div>
    <p className="staff-list-note">Activity recording began with the December 2026 reporting update; earlier submissions are not reconstructed. Counts include production events only. Manual enquiries may include repeat senders, and Myinfo counts distinguish new and repeat records. These are not unique-person or visitor conversion rates. Follow-up counts depend on staff updates.</p>
    <details><summary>Submission sources and service errors</summary>
      <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th scope="col">Originating page</th><th scope="col">Successful submissions</th></tr></thead><tbody>
        {[["home", "Homepage"], ["calculator", "Calculator"], ["application", "Application / unspecified"], ["loan-page", "Loan pages"]].map(([value, label]) => <tr key={value}><td>{label}</td><td>{rows.filter(row => row.placement === value && row.event.startsWith("submitted_")).reduce((n, row) => n + row.count, 0)}</td></tr>)}
      </tbody></table></div>
      <p className="staff-list-note">{failed} application error events · {total("notification_failed")} notification failures. Errors are events, not unique affected applicants; a failed notification does not mean the application was lost. Page categories describe the application entry route, not Google or advertising attribution.</p>
    </details>
  </section>;
}
