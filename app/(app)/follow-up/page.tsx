import { redirectToActiveClientPath } from "@/lib/auth/active-client";

export default async function FollowUpRedirectPage() {
  await redirectToActiveClientPath("/follow-up");
}
