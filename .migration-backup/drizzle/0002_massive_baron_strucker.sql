CREATE TABLE `playtest_records` (
	`session_id` text PRIMARY KEY NOT NULL,
	`bundle_json` text NOT NULL,
	`content_hash` text NOT NULL,
	`attestation_version` text NOT NULL,
	`imported_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_playtest_records_imported_at` ON `playtest_records` (`imported_at`);