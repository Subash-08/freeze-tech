import { existsSync } from "node:fs";
import type { NextRequest } from "next/server";
import { chromium } from "playwright";
import { findDocument, getSessionEmail } from "@/lib/store";

export const runtime = "nodejs";

function browserExecutable() {
  if (process.env.PDF_BROWSER_PATH) return process.env.PDF_BROWSER_PATH;
  const installed = chromium.executablePath();
  if (existsSync(installed)) return installed;
  if (process.platform === "win32") {
    return [
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    ].find((path) => existsSync(path));
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!await getSessionEmail()) return new Response("Sign in to download this invoice.", { status: 401 });
  const { id } = await params;
  const record = await findDocument("invoice", id);
  if (!record) return new Response("Invoice not found.", { status: 404 });

  const origin = new URL(process.env.AUTH_URL || "http://127.0.0.1:3000").origin;
  const invoiceUrl = new URL(`/invoices/${encodeURIComponent(record.id)}`, origin);
  try {
    const browser = await chromium.launch({ executablePath: browserExecutable(), timeout: 15_000 });
    try {
      const context = await browser.newContext({ serviceWorkers: "block" });
      await context.addCookies(request.cookies.getAll().filter(({ name }) =>
        /^(?:__Secure-)?authjs\.session-token(?:\.\d+)?$/.test(name)
      ).map((cookie) => ({ ...cookie, url: origin })));
      await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      const page = await context.newPage();
      const view = await page.goto(invoiceUrl.href, { waitUntil: "load", timeout: 20_000 });
      if (!view?.ok() || page.url() !== invoiceUrl.href) {
        return new Response("The invoice preview could not be loaded.", { status: 502 });
      }
      await page.locator(".invoice-paper").waitFor({ state: "visible", timeout: 15_000 });
      await page.evaluate(() => document.fonts.ready);
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, displayHeaderFooter: false });
      const filename = record.input.number.replace(/[^a-zA-Z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "document";
      return new Response(new Uint8Array(pdf), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="Invoice-${filename}.pdf"`,
          "Cache-Control": "private, no-store",
        },
      });
    } finally {
      await browser.close();
    }
  } catch (error) {
    console.error("Invoice PDF generation failed", error instanceof Error ? error.name : "Unknown error");
    return new Response("Could not create the invoice PDF. Check the PDF browser setup.", { status: 503 });
  }
}
