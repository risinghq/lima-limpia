ALTER TABLE "truck_current_location" ADD COLUMN "recorded_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "truck_current_location" SET "recorded_at" = "updated_at";
