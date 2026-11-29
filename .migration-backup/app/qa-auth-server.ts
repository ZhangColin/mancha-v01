import { env } from "cloudflare:workers";
import { isQaCookieAuthorized } from "./qa-auth";

export function qaWorkbenchPassword() {
  return typeof env.QA_WORKBENCH_PASSWORD === "string"
    ? env.QA_WORKBENCH_PASSWORD
    : "";
}

export async function isQaRequestAuthorized(request: Request) {
  return isQaCookieAuthorized(
    request.headers.get("cookie"),
    qaWorkbenchPassword(),
  );
}

export async function rejectUnauthorizedQaRequest(request: Request) {
  if (await isQaRequestAuthorized(request)) return null;
  return Response.json(
    { error: "qa_auth_required" },
    {
      status: 401,
      headers: { "cache-control": "no-store" },
    },
  );
}
