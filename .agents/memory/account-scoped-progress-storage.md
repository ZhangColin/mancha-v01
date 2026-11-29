---
name: Account-scoped progress storage
description: Isolation rule for browser and cloud game progress after local authentication.
---

Authenticated game progress and event logs must use a storage key containing the authenticated account ID. Unscoped anonymous-era data may be preserved as a backup, but must never be automatically hydrated into a newly authenticated account.

**Why:** A shared browser key can make a newly registered account inherit another player's local state before cloud synchronization, and that state can then be copied into the new account's cloud row.

**How to apply:** When changing the auth or progress lifecycle, scope local hydration, writes, migration backups, and account-switch guards to the current user. Treat the server's user ID as the authoritative cloud boundary and test two accounts in the same browser/session.