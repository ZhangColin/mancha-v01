CREATE TABLE `qa_record_history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`puzzle_id` text NOT NULL,
	`revision` integer NOT NULL,
	`draft_json` text NOT NULL,
	`review_status` text NOT NULL,
	`saved_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_qa_record_history_puzzle_revision` ON `qa_record_history` (`puzzle_id`,`revision`);--> statement-breakpoint
CREATE TABLE `qa_records` (
	`puzzle_id` text PRIMARY KEY NOT NULL,
	`draft_json` text NOT NULL,
	`review_status` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL
);
