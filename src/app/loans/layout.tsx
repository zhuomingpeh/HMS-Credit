import { headers } from "next/headers";
import { FloatingSingpass } from "@/components/FloatingSingpass";
import { singpassAvailable } from "@/lib/singpass/availability";

export default async function LoansLayout({ children }: { children: React.ReactNode }) {
  const available = singpassAvailable((await headers()).get("host") ?? "");
  return <>{children}{available && <FloatingSingpass href="/api/auth/singpass/start?placement=loan-page" waitForHero={false} />}</>;
}
