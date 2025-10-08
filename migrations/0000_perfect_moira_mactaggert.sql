CREATE TABLE `chat_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`organization_id` text,
	`channel_id` text,
	`owner_id` text NOT NULL,
	`type` text DEFAULT 'organization-room' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`visibility` text DEFAULT 'public' NOT NULL,
	`settings` text NOT NULL,
	`participant_count` integer DEFAULT 0 NOT NULL,
	`last_activity_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `chat_room_name_idx` ON `chat_rooms` (`name`);--> statement-breakpoint
CREATE INDEX `chat_room_organization_id_idx` ON `chat_rooms` (`organization_id`);--> statement-breakpoint
CREATE INDEX `chat_room_channel_id_idx` ON `chat_rooms` (`channel_id`);--> statement-breakpoint
CREATE INDEX `chat_room_owner_id_idx` ON `chat_rooms` (`owner_id`);--> statement-breakpoint
CREATE INDEX `chat_room_type_idx` ON `chat_rooms` (`type`);--> statement-breakpoint
CREATE INDEX `chat_room_status_idx` ON `chat_rooms` (`status`);--> statement-breakpoint
CREATE INDEX `chat_room_visibility_idx` ON `chat_rooms` (`visibility`);--> statement-breakpoint
CREATE INDEX `chat_room_participant_count_idx` ON `chat_rooms` (`participant_count`);--> statement-breakpoint
CREATE INDEX `chat_room_last_activity_at_idx` ON `chat_rooms` (`last_activity_at`);--> statement-breakpoint
CREATE INDEX `chat_room_organization_status_idx` ON `chat_rooms` (`organization_id`,`status`,`visibility`);--> statement-breakpoint
CREATE INDEX `chat_room_channel_active_idx` ON `chat_rooms` (`channel_id`,`status`,`last_activity_at`);--> statement-breakpoint
CREATE INDEX `chat_room_owner_active_idx` ON `chat_rooms` (`owner_id`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `chat_room_type_status_idx` ON `chat_rooms` (`type`,`status`,`last_activity_at`);--> statement-breakpoint
CREATE INDEX `chat_room_activity_ranking_idx` ON `chat_rooms` (`status`,`visibility`,`last_activity_at`,`participant_count`);--> statement-breakpoint
CREATE TABLE `content_threads` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`title` text NOT NULL,
	`channel_id` text NOT NULL,
	`community_id` text NOT NULL,
	`user_id` text NOT NULL,
	`content_id` text
);
--> statement-breakpoint
CREATE INDEX `content_thread_channel_id_idx` ON `content_threads` (`channel_id`);--> statement-breakpoint
CREATE INDEX `content_thread_community_id_idx` ON `content_threads` (`community_id`);--> statement-breakpoint
CREATE INDEX `content_thread_user_id_idx` ON `content_threads` (`user_id`);--> statement-breakpoint
CREATE INDEX `content_thread_created_at_idx` ON `content_threads` (`created_at`);--> statement-breakpoint
CREATE INDEX `content_thread_compound_idx` ON `content_threads` (`community_id`,`channel_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`content_type` text DEFAULT 'regular' NOT NULL,
	`edited` integer DEFAULT false NOT NULL,
	`parent_id` text,
	`published` integer DEFAULT false NOT NULL,
	`published_at` text,
	`author_id` text NOT NULL,
	`context_type` text NOT NULL,
	`context_id` text NOT NULL,
	`organization_id` text,
	`channel_id` text,
	`chat_room_id` text,
	`thread_id` text,
	`metadata` text,
	`attachments` text DEFAULT '[]' NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
CREATE INDEX `message_context_type_idx` ON `messages` (`context_type`);--> statement-breakpoint
CREATE INDEX `message_context_id_idx` ON `messages` (`context_id`);--> statement-breakpoint
CREATE INDEX `message_context_compound_idx` ON `messages` (`context_type`,`context_id`,`published`,`deleted`,`created_at`);--> statement-breakpoint
CREATE INDEX `message_chat_room_id_idx` ON `messages` (`chat_room_id`);--> statement-breakpoint
CREATE INDEX `message_organization_id_idx` ON `messages` (`organization_id`);--> statement-breakpoint
CREATE INDEX `message_channel_id_idx` ON `messages` (`channel_id`);--> statement-breakpoint
CREATE INDEX `message_organization_channel_idx` ON `messages` (`organization_id`,`channel_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `message_author_id_idx` ON `messages` (`author_id`);--> statement-breakpoint
CREATE INDEX `message_thread_id_idx` ON `messages` (`thread_id`);--> statement-breakpoint
CREATE INDEX `message_parent_id_idx` ON `messages` (`parent_id`);--> statement-breakpoint
CREATE INDEX `message_created_at_idx` ON `messages` (`created_at`);--> statement-breakpoint
CREATE INDEX `message_published_idx` ON `messages` (`published`);--> statement-breakpoint
CREATE INDEX `message_deleted_idx` ON `messages` (`deleted`);--> statement-breakpoint
CREATE INDEX `message_content_type_idx` ON `messages` (`content_type`);--> statement-breakpoint
CREATE INDEX `message_thread_compound_idx` ON `messages` (`thread_id`,`published`,`deleted`,`created_at`);--> statement-breakpoint
CREATE INDEX `message_author_compound_idx` ON `messages` (`author_id`,`published`,`deleted`,`created_at`);--> statement-breakpoint
CREATE INDEX `message_parent_compound_idx` ON `messages` (`parent_id`,`published`,`deleted`,`created_at`);