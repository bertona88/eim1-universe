CREATE TABLE `vows` (
	`id` text PRIMARY KEY NOT NULL,
	`sender` text NOT NULL,
	`recipient` text NOT NULL,
	`status` text NOT NULL,
	`place` text NOT NULL,
	`bridge` integer NOT NULL,
	`lasting` integer NOT NULL,
	`expires` integer NOT NULL,
	`wed` integer,
	`receipt` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `vow_sender` ON `vows` (`sender`,`status`,`expires`);--> statement-breakpoint
CREATE INDEX `vow_recipient` ON `vows` (`recipient`,`status`,`expires`);--> statement-breakpoint
CREATE INDEX `vow_expiry` ON `vows` (`expires`);