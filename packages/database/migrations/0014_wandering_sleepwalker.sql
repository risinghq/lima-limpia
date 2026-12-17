CREATE TYPE "public"."route_proposal_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "route_proposal" (
	"id" text PRIMARY KEY NOT NULL,
	"route_id" text NOT NULL,
	"organization_id" text NOT NULL,
	"waypoint_ids" text[] NOT NULL,
	"arrival_offsets_minutes" integer[] NOT NULL,
	"current_path" geometry(LineString,4326) NOT NULL,
	"proposed_path" geometry(LineString,4326) NOT NULL,
	"current_distance_m" double precision NOT NULL,
	"current_duration_s" double precision NOT NULL,
	"proposed_distance_m" double precision NOT NULL,
	"proposed_duration_s" double precision NOT NULL,
	"status" "route_proposal_status" DEFAULT 'pending' NOT NULL,
	"created_by" text NOT NULL,
	"decided_by" text,
	"decided_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "route_proposal" ADD CONSTRAINT "route_proposal_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_proposal" ADD CONSTRAINT "route_proposal_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_proposal" ADD CONSTRAINT "route_proposal_route_organization_fk" FOREIGN KEY ("route_id","organization_id") REFERENCES "public"."route"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "route_proposal_organization_idx" ON "route_proposal" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "route_proposal_route_status_idx" ON "route_proposal" USING btree ("route_id","status");