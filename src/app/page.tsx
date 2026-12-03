import { redirect } from "next/navigation";

/**
 * Entry point. The request proxy redirects based on the session cookie; this
 * static fallback keeps `/` working if the proxy matcher is ever changed.
 */
export default function HomePage() {
  redirect("/dashboard");
}