CREATE TABLE `acceptance_run_records` (
	`run_id` text PRIMARY KEY NOT NULL,
	`run_type` text NOT NULL,
	`target_id` text NOT NULL,
	`tester_id` text NOT NULL,
	`device_label` text NOT NULL,
	`viewport_width` integer NOT NULL,
	`checks_json` text NOT NULL,
	`notes` text NOT NULL,
	`outcome` text NOT NULL,
	`content_hash` text NOT NULL,
	`attestation_version` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_acceptance_run_records_created_at` ON `acceptance_run_records` (`created_at`);