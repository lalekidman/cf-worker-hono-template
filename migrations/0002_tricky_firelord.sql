DROP INDEX `message_organization_channel_idx`;--> statement-breakpoint
DROP INDEX `message_chat_room_compound_idx`;--> statement-breakpoint
DROP INDEX `message_created_at_idx`;--> statement-breakpoint
DROP INDEX `message_thread_compound_idx`;--> statement-breakpoint
DROP INDEX `message_author_compound_idx`;--> statement-breakpoint
DROP INDEX `message_parent_compound_idx`;--> statement-breakpoint
ALTER TABLE `messages` ADD `created_at` text NOT NULL;--> statement-breakpoint
ALTER TABLE `messages` ADD `created_by` text;--> statement-breakpoint
ALTER TABLE `messages` ADD `updated_at` text;--> statement-breakpoint
ALTER TABLE `messages` ADD `updated_by` text;--> statement-breakpoint
CREATE INDEX `message_organization_channel_idx` ON `messages` (`organization_id`,`channel_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `message_chat_room_compound_idx` ON `messages` (`chat_room_id`,`published`,`deleted`,`created_at`);--> statement-breakpoint
CREATE INDEX `message_created_at_idx` ON `messages` (`created_at`);--> statement-breakpoint
CREATE INDEX `message_thread_compound_idx` ON `messages` (`thread_id`,`published`,`deleted`,`created_at`);--> statement-breakpoint
CREATE INDEX `message_author_compound_idx` ON `messages` (`author_id`,`published`,`deleted`,`created_at`);--> statement-breakpoint
CREATE INDEX `message_parent_compound_idx` ON `messages` (`parent_id`,`published`,`deleted`,`created_at`);--> statement-breakpoint
ALTER TABLE `messages` DROP COLUMN `createdAt`;--> statement-breakpoint
ALTER TABLE `messages` DROP COLUMN `createdBy`;--> statement-breakpoint
ALTER TABLE `messages` DROP COLUMN `updatedAt`;--> statement-breakpoint
ALTER TABLE `messages` DROP COLUMN `updatedBy`;