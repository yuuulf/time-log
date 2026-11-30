CREATE TABLE `clients` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`archived_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `clients_name_idx` ON `clients` (`name`);--> statement-breakpoint
ALTER TABLE `projects` ADD `client_id` integer REFERENCES clients(id) ON DELETE restrict;--> statement-breakpoint
CREATE INDEX `projects_client_id_idx` ON `projects` (`client_id`);--> statement-breakpoint
-- 既存のクライアント名（前後の空白を除いて空でないもの）ごとにクライアントを作る。最初にその名前を使ったプロジェクトの順に作る
INSERT INTO `clients` (`name`, `note`, `created_at`, `updated_at`) SELECT trim(`client_name`), '', min(`created_at`), min(`created_at`) FROM `projects` WHERE trim(`client_name`) <> '' GROUP BY trim(`client_name`) ORDER BY min(`id`);--> statement-breakpoint
-- そのクライアント名だったプロジェクトを、作ったクライアントに紐づける
UPDATE `projects` SET `client_id` = (SELECT `id` FROM `clients` WHERE `clients`.`name` = trim(`projects`.`client_name`)) WHERE trim(`client_name`) <> '';
