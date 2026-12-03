import { vi } from "vitest";

/**
 * Test harness for the authorization suite.
 *
 * The suite exercises real Server Actions, real Route Handlers, the real
 * service layer and a real SQLite database. Only the Next.js request plumbing
 * is mocked: the session cookie, redirects, revalidation and `connection()`.
 */
declare global {
  var __AUTHZ_TEST_TOKEN__: string | undefined;
}

vi.mock("server-only", () => ({}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "ah_session" && globalThis.__AUTHZ_TEST_TOKEN__
        ? { name, value: globalThis.__AUTHZ_TEST_TOKEN__ }
        : undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
}));

vi.mock("next/navigation", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    redirect: (url: string) => {
      throw new Error(`NEXT_REDIRECT:${url}`);
    },
    notFound: () => {
      throw new Error("NEXT_NOT_FOUND");
    },
    unstable_rethrow: () => undefined,
  };
});

vi.mock("next/cache", () => ({
  revalidatePath: () => undefined,
  revalidateTag: () => undefined,
}));

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    connection: async () => undefined,
  };
});
