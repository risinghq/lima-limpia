CREATE EXTENSION IF NOT EXISTS postgis;--> statement-breakpoint
CREATE TABLE "municipality_boundary" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"area" geometry(MultiPolygon,4326) NOT NULL,
	"source" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "route" ADD COLUMN "path" geometry(LineString,4326);--> statement-breakpoint
UPDATE "route" r SET "path" = ST_MakeLine(points.geoms)
FROM (
	SELECT r2.id, array_agg(p.geom ORDER BY p.ord) AS geoms
	FROM "route" r2
	CROSS JOIN LATERAL (
		SELECT 0 AS ord, ST_SetSRID(ST_MakePoint(r2.start_lng, r2.start_lat), 4326) AS geom
		UNION ALL
		SELECT rw.sequence_order, ST_SetSRID(ST_MakePoint(rw.lng, rw.lat), 4326)
		FROM "route_waypoint" rw WHERE rw.route_id = r2.id
		UNION ALL
		-- A route with no waypoints still needs two points to make a line.
		SELECT 2147483647, ST_SetSRID(ST_MakePoint(r2.start_lng, r2.start_lat), 4326)
		WHERE NOT EXISTS (SELECT 1 FROM "route_waypoint" rw WHERE rw.route_id = r2.id)
	) p
	GROUP BY r2.id
) points
WHERE points.id = r.id;--> statement-breakpoint
ALTER TABLE "route" ALTER COLUMN "path" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "municipality_boundary" ADD CONSTRAINT "municipality_boundary_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "municipality_boundary_area_idx" ON "municipality_boundary" USING gist ("area");
