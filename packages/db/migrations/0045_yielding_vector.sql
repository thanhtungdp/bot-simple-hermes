ALTER TABLE "topics" ADD COLUMN "task" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Thread mở bằng bản 0.52 và 0.53 còn nằm lẫn với topic. Từ lúc hai bản đó phát hành, topic riêng với bot mang biểu tượng
-- mặc định gần như chắc chắn là thread. Đoán nhầm thì người dùng chuyển lại được.
UPDATE "topics" SET "task" = true FROM "conversations" c
WHERE c."id" = "topics"."conversation_id" AND c."agent_id" IS NOT NULL AND NOT "topics"."general"
  AND "topics"."icon" = '💬' AND "topics"."created_at" >= '2026-12-28T06:50:00Z';
