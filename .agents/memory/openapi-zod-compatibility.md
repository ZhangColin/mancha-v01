---
name: OpenAPI and Zod compatibility
description: Compatibility constraint between the workspace's Orval output and its Zod runtime.
---

For this workspace, OpenAPI `integer` fields currently cause Orval to emit `z.int()`, and `format: email` causes it to emit `z.email()`; neither is available in the pinned Zod 3 runtime. Use `number` for integer-like fields and plain `string` for email-shaped fields until the generator and runtime are upgraded together.

**Why:** The API codegen step can appear successful while the required library typecheck fails on generated Zod code.

**How to apply:** When adding numeric or email-shaped fields to `lib/api-spec/openapi.yaml`, prefer compatible primitive schemas unless the workspace has explicitly moved to a Zod version and Orval configuration that support the generated validators. Keep stricter email validation at the API boundary.