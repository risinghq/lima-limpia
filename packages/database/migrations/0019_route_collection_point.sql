CREATE TABLE "route_collection_point" (
	"id" text PRIMARY KEY NOT NULL,
	"route_id" text NOT NULL,
	"organization_id" text NOT NULL,
	"sequence_order" integer NOT NULL,
	"name" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"arrival_offset_minutes" integer NOT NULL,
	"window_minutes" integer DEFAULT 15 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "route_collection_point" ADD CONSTRAINT "route_collection_point_route_organization_fk" FOREIGN KEY ("route_id","organization_id") REFERENCES "public"."route"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "route_collection_point_sequence_uidx" ON "route_collection_point" USING btree ("route_id","sequence_order");