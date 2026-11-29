import {
  clearQaSessionCookie,
  qaSessionCookie,
  qaSessionToken,
  secureTextEqual,
} from "../../qa-auth";
import {
  isQaRequestAuthorized,
  qaWorkbenchPassword,
} from "../../qa-auth-server";

const noStoreHeaders = { "cache-control": "no-store" };

function isSecureRequest(request: Request) {
  return new URL(request.url).protocol === "https:";
}

export async function GET(request: Request) {
  return Response.json(
    { authorized: await isQaRequestAuthorized(request) },
    { headers: noStoreHeaders },
  );
}

export async function POST(request: Request) {
  const configuredPassword = qaWorkbenchPassword();
  if (!configuredPassword) {
    return Response.json(
      { error: "qa_password_not_configured" },
      { status: 503, headers: noStoreHeaders },
    );
  }
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
    return Response.json(
      { error: "json_required" },
      { status: 415, headers: noStoreHeaders },
    );
  }
  const rawBody = await request.text();
  if (rawBody.length > 1_024) {
    return Response.json(
      { error: "payload_too_large" },
      { status: 413, headers: noStoreHeaders },
    );
  }
  let password = "";
  try {
    const body = JSON.parse(rawBody) as { password?: unknown };
    password = typeof body.password === "string" ? body.password : "";
  } catch {
    return Response.json(
      { error: "invalid_json" },
      { status: 400, headers: noStoreHeaders },
    );
  }
  if (!(await secureTextEqual(password, configuredPassword))) {
    return Response.json(
      { error: "invalid_password" },
      { status: 401, headers: noStoreHeaders },
    );
  }
  const token = await qaSessionToken(configuredPassword);
  return Response.json(
    { authorized: true },
    {
      headers: {
        ...noStoreHeaders,
        "set-cookie": qaSessionCookie(token, isSecureRequest(request)),
      },
    },
  );
}

export async function DELETE(request: Request) {
  return Response.json(
    { authorized: false },
    {
      headers: {
        ...noStoreHeaders,
        "set-cookie": clearQaSessionCookie(isSecureRequest(request)),
      },
    },
  );
}
