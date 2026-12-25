ALTER TABLE "users" ALTER COLUMN "reading" SET DEFAULT '{"size":17,"font":"system","bold":false,"clear":false}'::jsonb;--> statement-breakpoint
-- Be Vietnam Pro từng là mặc định, nên ai đang để nó thì chuyển sang mặc định mới.
UPDATE "users" SET "reading" = jsonb_set("reading", '{font}', '"system"') WHERE "reading"->>'font' = 'be';
