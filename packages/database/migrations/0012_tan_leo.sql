CREATE TABLE "assignment_service_report" (
	"route_assignment_id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"coverage" double precision NOT NULL,
	"missed_path" geometry(MultiLineString,4326),
	"computed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assignment_stop_visit" (
	"route_assignment_id" text NOT NULL,
	"organization_id" text NOT NULL,
	"sequence_order" integer NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"street_name" text,
	"planned_at" timestamp NOT NULL,
	"arrived_at" timestamp,
	CONSTRAINT "assignment_stop_visit_route_assignment_id_sequence_order_pk" PRIMARY KEY("route_assignment_id","sequence_order")
);
--> statement-breakpoint
ALTER TABLE "assignment_service_report" ADD CONSTRAINT "assignment_service_report_assignment_organization_fk" FOREIGN KEY ("route_assignment_id","organization_id") REFERENCES "public"."route_assignment"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_stop_visit" ADD CONSTRAINT "assignment_stop_visit_assignment_organization_fk" FOREIGN KEY ("route_assignment_id","organization_id") REFERENCES "public"."route_assignment"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assignment_service_report_organization_idx" ON "assignment_service_report" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "assignment_stop_visit_organization_idx" ON "assignment_stop_visit" USING btree ("organization_id");