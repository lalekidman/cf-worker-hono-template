CREATE TABLE `emails` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`to` text NOT NULL,
	`cc` text,
	`bcc` text,
	`subject` text NOT NULL,
	`html_body` text,
	`text_body` text,
	`stream` text NOT NULL,
	`status` text NOT NULL,
	`message_id` text,
	`ses_request_id` text,
	`organization_id` text,
	`user_id` text,
	`sent_at` integer,
	`delivered_at` integer,
	`error_message` text,
	`metadata` text
);
--> statement-breakpoint
CREATE INDEX `idx_emails_message_id` ON `emails` (`message_id`);--> statement-breakpoint
CREATE INDEX `idx_emails_status` ON `emails` (`status`);--> statement-breakpoint
CREATE INDEX `idx_emails_stream` ON `emails` (`stream`);--> statement-breakpoint
CREATE INDEX `idx_emails_organization_id` ON `emails` (`organization_id`);--> statement-breakpoint
CREATE INDEX `idx_emails_user_id` ON `emails` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_emails_sent_at` ON `emails` (`sent_at`);