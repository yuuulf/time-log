DROP INDEX `projects_name_idx`;--> statement-breakpoint
CREATE UNIQUE INDEX `projects_client_name_idx` ON `projects` ((CASE WHEN "client_id" IS NULL THEN 0 ELSE "client_id" END),`name`);