import { redirectToActiveClientPath } from "@/lib/auth/active-client";

export default async function AdvertisingRedirectPage() {
  await redirectToActiveClientPath("/advertising");
}
