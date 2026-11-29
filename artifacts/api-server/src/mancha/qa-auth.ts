export const QA_AUTH_COOKIE_NAME = "mancha_qa_session";
export const QA_AUTH_SESSION_MAX_AGE = 8 * 60 * 60;

const encoder = new TextEncoder();

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return new Uint8Array(digest);
}

function bytesToHex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function secureTextEqual(left: string, right: string) {
  const [leftDigest, rightDigest] = await Promise.all([sha256(left), sha256(right)]);
  let mismatch = leftDigest.length ^ rightDigest.length;
  for (let index = 0; index < leftDigest.length; index += 1) {
    mismatch |= leftDigest[index] ^ rightDigest[index];
  }
  return mismatch === 0;
}

export async function qaSessionToken(password: string) {
  return bytesToHex(await sha256(`mancha-qa-session-v1:${password}`));
}

export function readCookie(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return null;
  for (const item of cookieHeader.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0) continue;
    const key = item.slice(0, separator).trim();
    if (key !== name) continue;
    try {
      return decodeURIComponent(item.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export async function isQaCookieAuthorized(cookieHeader: string | null, password: string) {
  if (!password) return false;
  const cookieValue = readCookie(cookieHeader, QA_AUTH_COOKIE_NAME);
  if (!cookieValue) return false;
  return secureTextEqual(cookieValue, await qaSessionToken(password));
}

export function qaSessionCookie(token: string, secure: boolean) {
  return [
    `${QA_AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${QA_AUTH_SESSION_MAX_AGE}`,
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}

export function clearQaSessionCookie(secure: boolean) {
  return [
    `${QA_AUTH_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=0",
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}
