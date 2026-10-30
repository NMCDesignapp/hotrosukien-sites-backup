CREATE TABLE `AppConfig` (
	`id` text PRIMARY KEY DEFAULT 'default' NOT NULL,
	`passwordHash` text,
	`failedLoginAttempts` integer DEFAULT 0 NOT NULL,
	`lockedUntil` text
);
--> statement-breakpoint
CREATE TABLE `Customer` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`advisor` text DEFAULT '' NOT NULL,
	`investmentFee` real DEFAULT 0 NOT NULL,
	`gift` text DEFAULT '' NOT NULL,
	`giftValue` real DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'Chưa nhận quà' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`mcRead` integer DEFAULT 0 NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updatedAt` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `DrawPrize` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text DEFAULT 'Giải nhất' NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`gift` text DEFAULT '' NOT NULL,
	`order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `EventInfo` (
	`id` text PRIMARY KEY DEFAULT 'default' NOT NULL,
	`name` text DEFAULT 'SỰ KIỆN ĐẦU TƯ 2025' NOT NULL,
	`date` text DEFAULT '20/03/2025' NOT NULL,
	`location` text DEFAULT 'TP. Hồ Chí Minh' NOT NULL,
	`bannerImage` text,
	`bannerImage2` text
);
--> statement-breakpoint
CREATE TABLE `EventSnapshot` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`date` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`savedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`totalCustomers` integer DEFAULT 0 NOT NULL,
	`totalFee` real DEFAULT 0 NOT NULL,
	`totalGiftValue` real DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `EventSnapshotCustomer` (
	`id` text PRIMARY KEY NOT NULL,
	`snapshotId` text NOT NULL,
	`name` text NOT NULL,
	`advisor` text DEFAULT '' NOT NULL,
	`investmentFee` real DEFAULT 0 NOT NULL,
	`gift` text DEFAULT '' NOT NULL,
	`giftValue` real DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'Chưa nhận quà' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	FOREIGN KEY (`snapshotId`) REFERENCES `EventSnapshot`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `GiftTier` (
	`id` text PRIMARY KEY NOT NULL,
	`minFee` real DEFAULT 0 NOT NULL,
	`maxFee` real DEFAULT 10 NOT NULL,
	`giftName` text DEFAULT 'Quà mới' NOT NULL,
	`giftValue` real DEFAULT 500000 NOT NULL,
	`order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `LuckyDrawEvent` (
	`id` text PRIMARY KEY DEFAULT 'default' NOT NULL,
	`name` text DEFAULT 'QUAY SỐ MAY MẮN' NOT NULL,
	`date` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `RemoteCommand` (
	`id` text PRIMARY KEY NOT NULL,
	`command` text NOT NULL,
	`payload` text DEFAULT '{}' NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `customer_highlight_state` (
	`customer_id` text PRIMARY KEY NOT NULL,
	`color` text DEFAULT '' NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `event_mode_config` (
	`id` text PRIMARY KEY NOT NULL,
	`mode` text DEFAULT 'CUSTOMER' NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `event_ops_heartbeat` (
	`id` text PRIMARY KEY NOT NULL,
	`surface` text DEFAULT 'main' NOT NULL,
	`last_seen` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `event_ops_runtime` (
	`id` text PRIMARY KEY NOT NULL,
	`lifecycle` text DEFAULT 'IDLE' NOT NULL,
	`started_at` text,
	`ended_at` text,
	`start_snapshot_json` text DEFAULT '{}' NOT NULL,
	`last_summary_json` text DEFAULT '{}' NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`draw_generation` text DEFAULT 'legacy' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `event_ops_undo` (
	`id` text PRIMARY KEY NOT NULL,
	`action_type` text NOT NULL,
	`description` text NOT NULL,
	`payload_json` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`expires_at` text NOT NULL,
	`undone_at` text,
	`undo_token` text
);
--> statement-breakpoint
CREATE TABLE `event_snapshot_winner` (
	`snapshot_id` text NOT NULL,
	`winner_id` text NOT NULL,
	`customer_name` text NOT NULL,
	`advisor` text DEFAULT '' NOT NULL,
	`prize_name` text NOT NULL,
	`gift` text DEFAULT '' NOT NULL,
	`draw_mode` text DEFAULT 'customer' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	PRIMARY KEY(`snapshot_id`, `winner_id`),
	FOREIGN KEY (`snapshot_id`) REFERENCES `EventSnapshot`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `lucky_draw_winner` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_name` text NOT NULL,
	`advisor` text DEFAULT '' NOT NULL,
	`prize_name` text NOT NULL,
	`gift` text DEFAULT '' NOT NULL,
	`draw_mode` text DEFAULT 'customer' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `recruitment_candidate` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`manager` text DEFAULT '' NOT NULL,
	`attending` integer DEFAULT 1 NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `recruitment_event_config` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text DEFAULT 'SỰ KIỆN TUYỂN DỤNG' NOT NULL,
	`date` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`attendance_title` text DEFAULT 'Tham dự BVLN tháng 8' NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL
);
