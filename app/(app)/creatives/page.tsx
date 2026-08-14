import { redirectToActiveClientPath } from "@/lib/auth/active-client";

export default async function CreativesRedirectPage() {
  await redirectToActiveClientPath("/creatives");
}
