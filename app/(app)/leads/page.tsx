import { redirectToActiveClientPath } from "@/lib/auth/active-client";

export default async function LeadsRedirectPage() {
  await redirectToActiveClientPath("/leads");
}
