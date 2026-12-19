CREATE TABLE "district_street_length" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"km" double precision NOT NULL,
	"source" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "district_street_length" ADD CONSTRAINT "district_street_length_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;