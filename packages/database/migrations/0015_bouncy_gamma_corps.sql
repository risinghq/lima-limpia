CREATE TABLE "citizen_photo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"content_type" text NOT NULL,
	"content" "bytea" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "arrival_alert" (
	"route_assignment_id" text NOT NULL,
	"user_id" text NOT NULL,
	"sent_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "arrival_alert_route_assignment_id_user_id_pk" PRIMARY KEY("route_assignment_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "citizen_photo" ADD CONSTRAINT "citizen_photo_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "arrival_alert" ADD CONSTRAINT "arrival_alert_route_assignment_id_route_assignment_id_fk" FOREIGN KEY ("route_assignment_id") REFERENCES "public"."route_assignment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "arrival_alert" ADD CONSTRAINT "arrival_alert_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "citizen_photo_user_idx" ON "citizen_photo" USING btree ("user_id");