---
name: Clerk production build guard
description: The deployment boundary for Replit-managed Clerk keys in static Vite builds
---

Published static builds must receive a Clerk production publishable key. Development
previews intentionally use the development instance, but a production build must fail
when its key is missing or still starts with the development `pk_test_` prefix.

**Why:** Replit-managed Clerk keeps development and production instances separate and
swaps the production values during publishing. A static bundle cannot recover from a
wrong build-time value after it has been published, so silently accepting a development
key produces public usage-limit warnings and unreliable account expectations.

**How to apply:** Keep the client wiring environment-driven and keep the production
check in the Vite build configuration. Do not copy, print, or manually rotate the
managed secret values; republish after configuration changes so the production
injection takes effect.