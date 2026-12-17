CREATE TABLE "metropolitan_district" (
	"district_organization_id" text PRIMARY KEY NOT NULL,
	"metropolitan_organization_id" text NOT NULL,
	"linked_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "metropolitan_district_not_self" CHECK ("metropolitan_district"."district_organization_id" <> "metropolitan_district"."metropolitan_organization_id")
);
--> statement-breakpoint
ALTER TABLE "metropolitan_district" ADD CONSTRAINT "metropolitan_district_district_organization_id_organization_id_fk" FOREIGN KEY ("district_organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metropolitan_district" ADD CONSTRAINT "metropolitan_district_metropolitan_organization_id_organization_id_fk" FOREIGN KEY ("metropolitan_organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "metropolitan_district_metropolitan_idx" ON "metropolitan_district" USING btree ("metropolitan_organization_id");