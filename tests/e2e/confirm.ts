import { expect, type APIRequestContext, type Page } from "@playwright/test";

const shim = process.env.LIFEHQ_SUPABASE_URL ?? "http://127.0.0.1:54322";
const service = process.env.LIFEHQ_SERVICE_KEY ?? "lifehq-service-key";

export async function confirmationLink(request: APIRequestContext, email: string) {
  const response = await request.post(`${shim}/test/confirm`, {
    headers: { Authorization: `Bearer ${service}` },
    data: { email },
  });
  expect(response.ok()).toBeTruthy();
  const link = (await response.json()).link as string | null;
  expect(link).toBeTruthy();
  return link as string;
}

export async function confirmEmail(request: APIRequestContext, email: string) {
  const link = await confirmationLink(request, email);
  const opened = await request.get(link);
  expect(opened.ok()).toBeTruthy();
}

export async function confirmEmailPage(page: Page, email: string) {
  const link = await confirmationLink(page.request, email);
  await page.goto(link);
}
