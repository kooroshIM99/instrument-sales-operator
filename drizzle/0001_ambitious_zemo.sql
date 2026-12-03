CREATE INDEX `agent_steps_run_idx` ON `agent_run_steps` (`run_id`,`step_index`);--> statement-breakpoint
CREATE INDEX `attachments_inquiry_idx` ON `attachments` (`inquiry_id`);--> statement-breakpoint
CREATE INDEX `messages_inquiry_idx` ON `conversation_messages` (`inquiry_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `inquiries_status_idx` ON `inquiries` (`status`);--> statement-breakpoint
CREATE INDEX `quotes_inquiry_revision_idx` ON `quotes` (`inquiry_id`,`revision`);--> statement-breakpoint
CREATE INDEX `recommendations_inquiry_idx` ON `recommendations` (`inquiry_id`);--> statement-breakpoint
CREATE INDEX `timeline_inquiry_idx` ON `timeline_events` (`inquiry_id`);