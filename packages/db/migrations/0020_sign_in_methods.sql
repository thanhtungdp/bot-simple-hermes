ALTER TABLE "users" ALTER COLUMN "email_verified" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "sign_ins" ADD COLUMN "method" text;--> statement-breakpoint
UPDATE "users" SET "email_verified" = true WHERE NOT "email_verified";
