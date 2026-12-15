import { singpassRedirectUri } from "@/lib/singpass/config";
import { safeSingpassError } from "@/lib/singpass/errors";
import { NextRequest, NextResponse } from "next/server";
import { startSingpassAuth } from "@/lib/singpass/client";
import { singpassAvailable } from "@/lib/singpass/availability";
import { takeRateLimit, requestIp } from "@/lib/rateLimit";
import { cookies } from "next/headers";
import { buildApplyUrl, parseApplicationContext } from "@/lib/applicationContext";
import { recordIntakeMetric } from "@/lib/intakeMetrics";
import { createRecoveryToken, RECOVERY_BROWSER_COOKIE, RECOVERY_COOKIE, recoveryCookieOptions } from "@/lib/singpass/recovery";

// Plain GET so a link/official button image can point straight here — no client JS needed.
export async function GET(request: NextRequest) {
  const context = parseApplicationContext(request.nextUrl.searchParams);
  const failed = async () => {
    await recordIntakeMetric({ channel: "myinfo", event: "start_failed", placement: context.placement });
    const response = NextResponse.redirect(new URL(buildApplyUrl(context, { singpassError: true }), request.url));
    response.cookies.set(RECOVERY_COOKIE, "", { ...recoveryCookieOptions(), maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  };
  try {
    if (!singpassAvailable(request.nextUrl.host)) return failed();
    // Keep the state cookie on the same host as the registered callback.
    const callbackOrigin = new URL(singpassRedirectUri()).origin;
    if (request.nextUrl.origin !== callbackOrigin) {
      const response = NextResponse.redirect(new URL(request.nextUrl.pathname + request.nextUrl.search, callbackOrigin));
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    if (!await takeRateLimit("singpass-start", await requestIp(), 10, 900)) return failed();
    // Reject supplied invalid/ambiguous fields, but retain other valid context for manual entry.
    if (["loanAmount", "loanType", "placement"].some(key => request.nextUrl.searchParams.has(key)
      && !(key in context))) return failed();
    const { redirectUrl } = await startSingpassAuth(context);
    const binding = (await cookies()).get(RECOVERY_BROWSER_COOKIE)?.value;
    const token = createRecoveryToken(context, binding ?? "");
    const response = NextResponse.redirect(redirectUrl);
    response.cookies.set(RECOVERY_COOKIE, token, recoveryCookieOptions());
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (err) {
    // Return to the manual alternative without exposing upstream details to applicants.
    console.error(`[singpass start] ${safeSingpassError(err)}`);
    return failed();
  }
}
