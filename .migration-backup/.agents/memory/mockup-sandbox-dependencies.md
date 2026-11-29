---
name: Mockup sandbox dependencies
description: Environment note for starting newly created mockup sandbox artifacts
---

Newly created mockup sandbox artifacts can have a complete package.json but no installed local dependencies. Start-up then fails with unresolved imports from the sandbox Vite config rather than from the mockup component itself.

**Why:** The artifact service can create and configure the sandbox before its dependency install has completed, so the first workflow restart may race or fail on missing template packages.

**How to apply:** If the sandbox workflow reports missing template dependencies, verify the sandbox package manifest, install its dependencies in the sandbox directory, restart the exact managed workflow once, and then validate a preview route before creating live iframe URLs.