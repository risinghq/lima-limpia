CREATE TABLE "route_delay" (
	"route_assignment_id" text PRIMARY KEY NOT NULL,
	"opened_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	"peak_minutes_behind" double precision NOT NULL
);
--> statement-breakpoint
ALTER TABLE "route_delay" ADD CONSTRAINT "route_delay_route_assignment_id_route_assignment_id_fk" FOREIGN KEY ("route_assignment_id") REFERENCES "public"."route_assignment"("id") ON DELETE cascade ON UPDATE no action;