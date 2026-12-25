CREATE TABLE `lanterns` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`author` text NOT NULL,
	`line` text NOT NULL,
	`hue` text NOT NULL,
	`at` integer NOT NULL,
	`reply_by` text,
	`partner` text,
	`answer` text,
	`lit` integer,
	`receipt` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lantern_time` ON `lanterns` (`at`);--> statement-breakpoint
CREATE INDEX `lantern_owner` ON `lanterns` (`owner`,`at`);--> statement-breakpoint
CREATE TABLE `moments` (
	`id` text PRIMARY KEY NOT NULL,
	`actor` text NOT NULL,
	`marker` text,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`text` text NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `moment_time` ON `moments` (`at`);--> statement-breakpoint
CREATE INDEX `moment_actor` ON `moments` (`actor`,`at`);--> statement-breakpoint
CREATE INDEX `moment_kind` ON `moments` (`kind`,`at`);