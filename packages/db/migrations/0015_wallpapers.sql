ALTER TABLE "members" ADD COLUMN "wallpaper" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "wallpaper" text DEFAULT 'auto' NOT NULL;