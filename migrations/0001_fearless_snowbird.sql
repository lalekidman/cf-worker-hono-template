PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`createdAt` text NOT NULL,
	`createdBy` text,
	`updatedAt` text,
	`updatedBy` text,
	`version` integer DEFAULT 0 NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`content_type` text DEFAULT 'regular' NOT NULL,
	`edited` integer DEFAULT false NOT NULL,
	`parent_id` text,
	`author_id` text NOT NULL,
	`location` text NOT NULL,
	`organization_id` text,
	`channel_id` text,
	`chat_room_id` text,
	`thread_id` text,
	`metadata` text,
	`attachments` text NOT NULL,
	`published` integer DEFAULT false NOT NULL,
	`published_at` text,
	`deleted` integer DEFAULT false NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
INSERT INTO `__new_messages`("id", "createdAt", "createdBy", "updatedAt", "updatedBy", "version", "content", "content_type", "edited", "parent_id", "author_id", "location", "organization_id", "channel_id", "chat_room_id", "thread_id", "metadata", "attachments", "published", "published_at", "deleted", "deleted_at") SELECT "id", "createdAt", "createdBy", "updatedAt", "updatedBy", "version", "content", "content_type", "edited", "parent_id", "author_id", "location", "organization_id", "channel_id", "chat_room_id", "thread_id", "metadata", "attachments", "published", "published_at", "deleted", "deleted_at" FROM `messages`;--> statement-breakpoint
DROP TABLE `messages`;--> statement-breakpoint
ALTER TABLE `__new_messages` RENAME TO `messages`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `message_location_idx` ON `messages` (`location`);--> statement-breakpoint
CREATE INDEX `message_chat_room_id_idx` ON `messages` (`chat_room_id`);--> statement-breakpoint
CREATE INDEX `message_organization_id_idx` ON `messages` (`organization_id`);--> statement-breakpoint
CREATE INDEX `message_channel_id_idx` ON `messages` (`channel_id`);--> statement-breakpoint
CREATE INDEX `message_organization_channel_idx` ON `messages` (`organization_id`,`channel_id`,`createdAt`);--> statement-breakpoint
CREATE INDEX `message_chat_room_compound_idx` ON `messages` (`chat_room_id`,`published`,`deleted`,`createdAt`);--> statement-breakpoint
CREATE INDEX `message_author_id_idx` ON `messages` (`author_id`);--> statement-breakpoint
CREATE INDEX `message_thread_id_idx` ON `messages` (`thread_id`);--> statement-breakpoint
CREATE INDEX `message_parent_id_idx` ON `messages` (`parent_id`);--> statement-breakpoint
CREATE INDEX `message_created_at_idx` ON `messages` (`createdAt`);--> statement-breakpoint
CREATE INDEX `message_published_idx` ON `messages` (`published`);--> statement-breakpoint
CREATE INDEX `message_deleted_idx` ON `messages` (`deleted`);--> statement-breakpoint
CREATE INDEX `message_content_type_idx` ON `messages` (`content_type`);--> statement-breakpoint
CREATE INDEX `message_thread_compound_idx` ON `messages` (`thread_id`,`published`,`deleted`,`createdAt`);--> statement-breakpoint
CREATE INDEX `message_author_compound_idx` ON `messages` (`author_id`,`published`,`deleted`,`createdAt`);--> statement-breakpoint
CREATE INDEX `message_parent_compound_idx` ON `messages` (`parent_id`,`published`,`deleted`,`createdAt`);