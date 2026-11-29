---
name: Playwright runtime libraries
description: System-library requirement for running bundled Chromium in workspace smoke checks
---

The workspace's Nix runtime does not include every shared library required by Playwright's bundled Chromium. Browser smoke checks therefore need the Chromium graphics, font, display, and audio libraries declared in the workspace Nix package list.

**Why:** Playwright otherwise installs successfully but fails before opening a page with missing shared-library errors, making an otherwise healthy smoke test appear broken.

**How to apply:** When adding or repairing browser automation, keep the required Nix libraries with the project configuration and verify the browser can launch before debugging application assertions.