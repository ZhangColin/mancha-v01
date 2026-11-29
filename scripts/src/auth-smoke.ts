import { chromium, type Page } from "playwright";

const baseUrl = process.env.AUTH_SMOKE_BASE_URL;
const fullFlow = process.env.AUTH_SMOKE_FULL === "1";

type SmokeAccount = {
  label: string;
  email: string | undefined;
  password: string | undefined;
  emailCode: string | undefined;
};

function fail(message: string): never {
  throw new Error(message);
}

function requireBaseUrl() {
  if (!baseUrl) {
    fail(
      "AUTH_SMOKE_BASE_URL is required (for example, the running Mancha preview URL).",
    );
  }
  try {
    const parsed = new URL(baseUrl);
    if (!["http:", "https:"].includes(parsed.protocol))
      fail("AUTH_SMOKE_BASE_URL must use http or https.");
    return parsed;
  } catch {
    fail("AUTH_SMOKE_BASE_URL must be a valid URL.");
  }
}

function appPath(appUrl: URL, pathname: string) {
  const prefix = appUrl.pathname.replace(/\/+$/, "");
  return `${appUrl.origin}${prefix}${pathname}`;
}

function apiPath(appUrl: URL, pathname: string) {
  return `${appUrl.origin}${pathname}`;
}

async function visitAuthRoute(page: Page, appUrl: URL, pathname: string) {
  const response = await page.goto(appPath(appUrl, pathname), {
    waitUntil: "domcontentloaded",
  });
  if (!response || response.status() >= 400) {
    fail(
      `Auth route returned HTTP ${response?.status() ?? "no response"}: ${pathname}`,
    );
  }
  await page
    .locator("main")
    .first()
    .waitFor({ state: "visible", timeout: 15_000 });
  const currentPath = new URL(page.url()).pathname.replace(/\/+$/, "") || "/";
  const expectedPath =
    new URL(appPath(appUrl, pathname)).pathname.replace(/\/+$/, "") || "/";
  if (currentPath !== expectedPath) {
    fail(`Auth route redirected unexpectedly: ${pathname}`);
  }
  if (pathname === "/sign-up" || pathname === "/sign-in") {
    await page
      .locator("form")
      .first()
      .waitFor({ state: "visible", timeout: 15_000 });
    if ((await page.locator("input").count()) === 0) {
      fail(`Auth route rendered without interactive fields: ${pathname}`);
    }
  }
}

async function assertUnauthenticatedProgressDenied(appUrl: URL) {
  const apiUrl = apiPath(appUrl, "/api/progress");
  const response = await fetch(apiUrl, { redirect: "manual" });
  if (response.status !== 401) {
    fail(
      `Unauthenticated progress request returned HTTP ${response.status}, expected 401.`,
    );
  }
}

async function assertInvalidIdentityProgressDenied(appUrl: URL) {
  const apiUrl = apiPath(appUrl, "/api/progress");
  const response = await fetch(apiUrl, {
    headers: {
      Authorization: "Bearer invalid-smoke-token",
      "x-clerk-user-id": "smoke-other-account",
    },
    redirect: "manual",
  });
  if (response.status !== 401) {
    fail(
      `Invalid identity progress request returned HTTP ${response.status}, expected 401.`,
    );
  }
}

async function fillFirstVisible(
  page: Page,
  selectors: string[],
  value: string,
) {
  for (const selector of selectors) {
    const input = page.locator(selector).first();
    if (await input.isVisible().catch(() => false)) {
      await input.fill(value);
      return true;
    }
  }
  return false;
}

async function clickContinue(page: Page) {
  const button = page
    .getByRole("button", { name: /continue|继续|下一步|verify|验证|确认/i })
    .first();
  await button.waitFor({ state: "visible", timeout: 10_000 });
  await button.click();
}

async function waitForMissionTactile(page: Page) {
  await page.locator('[data-testid="screen-mission-tactile"]').waitFor({
    state: "visible",
    timeout: 20_000,
  });
}

function requireAccountCredentials(account: SmokeAccount) {
  if (!account.email || !account.password) {
    fail(
      `AUTH_SMOKE_FULL=1 requires ${account.label} credentials: email and password.`,
    );
  }
}

type SignUpState = "password" | "verification" | "existing";

async function waitForSignUpState(
  page: Page,
  expectedStates: readonly SignUpState[],
): Promise<SignUpState> {
  const deadline = Date.now() + 15_000;
  const existingAccountPattern =
    /already|exist|registered|taken|sign[\s-]*in|登录/i;

  while (Date.now() < deadline) {
    if (/\/sign-in(?:\/|$)/.test(new URL(page.url()).pathname)) {
      return "existing";
    }

    const alertTexts = await page
      .locator(
        '[role="alert"]:visible, .cl-alert:visible, [data-testid*="alert" i]:visible, [class*="formFieldError" i]:visible',
      )
      .allTextContents()
      .catch(() => []);
    if (
      expectedStates.includes("existing") &&
      alertTexts.some((text) => existingAccountPattern.test(text))
    ) {
      return "existing";
    }

    if (
      expectedStates.includes("password") &&
      await page
        .locator('input[name="password"], input[type="password"]')
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      return "password";
    }
    if (
      expectedStates.includes("verification") &&
      await page
        .locator(
          'input[autocomplete="one-time-code"], input[name="code"], input[aria-label*="code" i], input[aria-label*="验证码"]',
        )
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      return "verification";
    }

    await page.waitForTimeout(250);
  }

  fail(
    `Sign-up did not reach an expected state: ${expectedStates.join(", ")}.`,
  );
}

async function completeRegistration(
  page: Page,
  appUrl: URL,
  account: SmokeAccount,
) {
  requireAccountCredentials(account);
  await page.goto(appPath(appUrl, "/sign-up"), {
    waitUntil: "domcontentloaded",
  });
  if (
    !(await fillFirstVisible(
      page,
      ['input[name="emailAddress"]', 'input[type="email"]'],
      account.email!,
    ))
  ) {
    fail(`${account.label} registration email field was not found.`);
  }
  await clickContinue(page);

  let signUpState = await waitForSignUpState(page, [
    "existing",
    "password",
  ]);
  if (signUpState === "existing") {
    await signInAccount(page, appUrl, account);
    return "existing" as const;
  }

  if (
    !(await fillFirstVisible(
      page,
      ['input[name="password"]', 'input[type="password"]'],
      account.password!,
    ))
  ) {
    fail(`${account.label} registration password field was not found.`);
  }
  await clickContinue(page);

  const verificationInput = page
    .locator(
      'input[autocomplete="one-time-code"], input[name="code"], input[aria-label*="code" i], input[aria-label*="验证码"]',
    )
    .first();
  signUpState = await waitForSignUpState(page, ["existing", "verification"]);
  if (signUpState === "existing") {
    await signInAccount(page, appUrl, account);
    return "existing" as const;
  }
  if (!account.emailCode) {
    fail(
      `${account.label} needs an email code when registering a new account; set its code environment variable.`,
    );
  }
  await verificationInput.waitFor({ state: "visible", timeout: 15_000 });
  await verificationInput.fill(account.emailCode!);
  await clickContinue(page);
  await waitForMissionTactile(page);
  await page
    .getByText("云端已同步")
    .waitFor({ state: "visible", timeout: 20_000 });
  return "registered" as const;
}

async function signInAccount(page: Page, appUrl: URL, account: SmokeAccount) {
  requireAccountCredentials(account);
  await page.goto(appPath(appUrl, "/sign-in"), {
    waitUntil: "domcontentloaded",
  });
  if (
    !(await fillFirstVisible(
      page,
      [
        'input[name="identifier"]',
        'input[name="emailAddress"]',
        'input[type="email"]',
      ],
      account.email!,
    ))
  ) {
    fail(`${account.label} login identifier field was not found.`);
  }
  await clickContinue(page);
  if (
    !(await fillFirstVisible(
      page,
      ['input[name="password"]', 'input[type="password"]'],
      account.password!,
    ))
  ) {
    fail(`${account.label} login password field was not found.`);
  }
  await clickContinue(page);
  await waitForMissionTactile(page);
  await page
    .getByText("云端进度已恢复。")
    .waitFor({ state: "visible", timeout: 20_000 });
}

async function signOutAccount(page: Page, appUrl: URL) {
  await page.goto(appPath(appUrl, "/sign-out"), {
    waitUntil: "domcontentloaded",
  });
  await page.waitForURL(
    (url) => {
      const path = url.pathname.replace(/\/+$/, "");
      const root = new URL(appUrl).pathname.replace(/\/+$/, "");
      return path === root || path === `${root}/`;
    },
    { timeout: 20_000 },
  );
}

async function readProgress(page: Page, apiUrl: string) {
  return page.evaluate(async (url) => {
    const response = await fetch(url, { credentials: "include" });
    const body = await response.json().catch(() => null);
    return { status: response.status, body };
  }, apiUrl);
}

async function assertProgressContains(
  page: Page,
  apiUrl: string,
  marker: string,
  accountLabel: string,
  forbiddenMarker?: string,
) {
  const result = await readProgress(page, apiUrl);
  if (result.status !== 200) {
    fail(
      `${accountLabel} progress read returned HTTP ${result.status}, expected 200.`,
    );
  }
  const serialized = JSON.stringify(result.body);
  if (!serialized.includes(marker)) {
    fail(
      `${accountLabel} progress did not contain its own marker after refresh.`,
    );
  }
  if (forbiddenMarker && serialized.includes(forbiddenMarker)) {
    fail(`${accountLabel} progress exposed another account's marker.`);
  }
}

async function assertProgressDoesNotContain(
  page: Page,
  apiUrl: string,
  forbiddenMarker: string,
  accountLabel: string,
) {
  const result = await readProgress(page, apiUrl);
  if (result.status !== 200) {
    fail(
      `${accountLabel} progress read returned HTTP ${result.status}, expected 200.`,
    );
  }
  if (JSON.stringify(result.body).includes(forbiddenMarker)) {
    fail(`${accountLabel} progress exposed another account's marker.`);
  }
}

async function saveProgress(
  page: Page,
  apiUrl: string,
  marker: string,
  accountLabel: string,
) {
  const result = await page.evaluate(
    async ({ url, sessionId }) => {
      const response = await fetch(url, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          progress: {
            sessionId,
            currentLevel: 1,
            currentRound: 0,
            completed: [0],
          },
          events: [],
          clientUpdatedAt: new Date().toISOString(),
        }),
      });
      const body = await response.json().catch(() => null);
      return { status: response.status, body };
    },
    { url: apiUrl, sessionId: marker },
  );
  if (result.status !== 200) {
    fail(
      `${accountLabel} authenticated progress write returned HTTP ${result.status}, expected 200.`,
    );
  }
}

async function refreshAndAssertProgress(
  page: Page,
  marker: string,
  accountLabel: string,
  apiUrl: string,
  forbiddenMarker?: string,
) {
  await page.reload({ waitUntil: "domcontentloaded" });
  await page
    .getByText("云端进度已恢复。")
    .waitFor({ state: "visible", timeout: 20_000 });
  await page
    .getByText("SHOT-02")
    .waitFor({ state: "visible", timeout: 20_000 });
  await assertProgressContains(
    page,
    apiUrl,
    marker,
    accountLabel,
    forbiddenMarker,
  );
}

async function runFullAuthFlow(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  appUrl: URL,
) {
  const accountA: SmokeAccount = {
    label: "AUTH_SMOKE_EMAIL",
    email: process.env.AUTH_SMOKE_EMAIL,
    password: process.env.AUTH_SMOKE_PASSWORD,
    emailCode: process.env.AUTH_SMOKE_EMAIL_CODE,
  };
  const accountB: SmokeAccount = {
    label: "AUTH_SMOKE_EMAIL_2",
    email: process.env.AUTH_SMOKE_EMAIL_2,
    password: process.env.AUTH_SMOKE_PASSWORD_2,
    emailCode: process.env.AUTH_SMOKE_EMAIL_CODE_2,
  };
  requireAccountCredentials(accountA);
  requireAccountCredentials(accountB);

  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  const apiUrl = apiPath(appUrl, "/api/progress");
  const markerA = `smoke-${Date.now()}-account-a`;
  const markerB = `smoke-${Date.now()}-account-b`;

  try {
    await completeRegistration(pageA, appUrl, accountA);
    await saveProgress(pageA, apiUrl, markerA, accountA.label);
    await refreshAndAssertProgress(pageA, markerA, accountA.label, apiUrl);
    await signOutAccount(pageA, appUrl);

    await completeRegistration(pageB, appUrl, accountB);
    await assertProgressDoesNotContain(pageB, apiUrl, markerA, accountB.label);
    await saveProgress(pageB, apiUrl, markerB, accountB.label);
    await refreshAndAssertProgress(
      pageB,
      markerB,
      accountB.label,
      apiUrl,
      markerA,
    );

    await signInAccount(pageA, appUrl, accountA);
    await refreshAndAssertProgress(
      pageA,
      markerA,
      accountA.label,
      apiUrl,
      markerB,
    );
    await signOutAccount(pageA, appUrl);

    await refreshAndAssertProgress(
      pageB,
      markerB,
      accountB.label,
      apiUrl,
      markerA,
    );
    await signOutAccount(pageB, appUrl);
  } finally {
    await Promise.all([contextA.close(), contextB.close()]);
  }
}

async function main() {
  const appUrl = requireBaseUrl();
  await assertUnauthenticatedProgressDenied(appUrl);
  await assertInvalidIdentityProgressDenied(appUrl);

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    page.on("console", () => {});
    page.on("pageerror", () => {});

    for (const pathname of [
      "/sign-up",
      "/sign-in",
      "/sign-up/verify-email-address",
      "/sign-out",
    ]) {
      await visitAuthRoute(page, appUrl, pathname);
    }

    if (fullFlow) {
      await runFullAuthFlow(browser, appUrl);
    }
  } finally {
    await browser.close();
  }

  console.log(
    fullFlow
      ? "Auth smoke passed: routes, two-account progress isolation, restore, invalid identity rejection, and sign-out."
      : "Auth smoke passed: routes, unauthenticated progress protection, and invalid identity rejection.",
  );
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Auth smoke failed.";
  console.error(message);
  process.exitCode = 1;
});
