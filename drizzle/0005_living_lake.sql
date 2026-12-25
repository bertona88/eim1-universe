CREATE TABLE `islets` (
	`slot` integer PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`design` text NOT NULL,
	`rev` integer NOT NULL,
	`updated` integer NOT NULL,
	`receipt` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `islet_owner` ON `islets` (`owner`);--> statement-breakpoint
CREATE TABLE `memories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`first` text NOT NULL,
	`second` text NOT NULL,
	`at` integer NOT NULL,
	`kind` text NOT NULL,
	`detail` text NOT NULL,
	`author` text NOT NULL,
	`peer` text NOT NULL,
	`place` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `memory_first` ON `memories` (`first`,`at`);--> statement-breakpoint
CREATE INDEX `memory_second` ON `memories` (`second`,`at`);--> statement-breakpoint
CREATE TABLE `pulse` (
	`id` integer PRIMARY KEY NOT NULL,
	`seq` integer NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rites` (
	`id` text PRIMARY KEY NOT NULL,
	`party` text NOT NULL,
	`place` text NOT NULL,
	`expires` integer NOT NULL,
	`receipt` text NOT NULL,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rite_expiry` ON `rites` (`expires`);