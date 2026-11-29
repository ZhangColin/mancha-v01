DROP INDEX `idx_qa_record_history_puzzle_revision`;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_qa_record_history_puzzle_revision` ON `qa_record_history` (`puzzle_id`,`revision`);