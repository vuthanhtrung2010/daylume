CREATE TABLE IF NOT EXISTS `shared_countdowns` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`event_filter` text DEFAULT 'all' NOT NULL,
	`selected_keys` text,
	`hide_holidays` integer DEFAULT 0 NOT NULL,
	`days` integer DEFAULT 90 NOT NULL,
	`default_mode` text DEFAULT 'focus' NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE UNIQUE INDEX IF NOT EXISTS `shared_countdowns_slug_idx` ON `shared_countdowns` (`slug`);
CREATE INDEX IF NOT EXISTS `shared_countdowns_user_id_idx` ON `shared_countdowns` (`user_id`);
