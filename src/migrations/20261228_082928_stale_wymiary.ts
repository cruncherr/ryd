import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Każdy model ma odtąd jeden, standardowy wymiar: zostaje ten, który był zaznaczony na start (dopłata 0).
  await db.execute(sql`
  ALTER TABLE "products" ADD COLUMN "dimensions_body_depth" numeric;
  ALTER TABLE "products" ADD COLUMN "dimensions_chaise_width" numeric;
  ALTER TABLE "_products_v" ADD COLUMN "version_dimensions_body_depth" numeric;
  ALTER TABLE "_products_v" ADD COLUMN "version_dimensions_chaise_width" numeric;
  ALTER TABLE "orders_items" ADD COLUMN "custom_made" boolean DEFAULT false;
  ALTER TABLE "orders" ADD COLUMN "custom_made_accepted_at" timestamp(3) with time zone;
  ALTER TABLE "settings" ADD COLUMN "seed_version" numeric;

  UPDATE "products" p SET
    "dimensions_width" = COALESCE(p."dimensions_width", s."width"),
    "dimensions_depth" = COALESCE(p."dimensions_depth", s."depth"),
    "dimensions_height" = COALESCE(p."dimensions_height", s."height"),
    "dimensions_sleep_width" = COALESCE(p."dimensions_sleep_width", s."sleep_width"),
    "dimensions_sleep_length" = COALESCE(p."dimensions_sleep_length", s."sleep_length"),
    "dimensions_body_depth" = COALESCE(p."dimensions_body_depth", s."body_depth"),
    "dimensions_chaise_width" = COALESCE(p."dimensions_chaise_width", s."chaise_width")
  FROM (
    SELECT DISTINCT ON ("_parent_id") * FROM "products_sizes" ORDER BY "_parent_id", ("price_delta" = 0) DESC, "_order"
  ) s
  WHERE s."_parent_id" = p."id";

  UPDATE "_products_v" p SET
    "version_dimensions_width" = COALESCE(p."version_dimensions_width", s."width"),
    "version_dimensions_depth" = COALESCE(p."version_dimensions_depth", s."depth"),
    "version_dimensions_height" = COALESCE(p."version_dimensions_height", s."height"),
    "version_dimensions_sleep_width" = COALESCE(p."version_dimensions_sleep_width", s."sleep_width"),
    "version_dimensions_sleep_length" = COALESCE(p."version_dimensions_sleep_length", s."sleep_length"),
    "version_dimensions_body_depth" = COALESCE(p."version_dimensions_body_depth", s."body_depth"),
    "version_dimensions_chaise_width" = COALESCE(p."version_dimensions_chaise_width", s."chaise_width")
  FROM (
    SELECT DISTINCT ON ("_parent_id") * FROM "_products_v_version_sizes" ORDER BY "_parent_id", ("price_delta" = 0) DESC, "_order"
  ) s
  WHERE s."_parent_id" = p."id";

  DROP TABLE "products_sizes" CASCADE;
  DROP TABLE "_products_v_version_sizes" CASCADE;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "products_sizes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"price_delta" numeric DEFAULT 0,
  	"width" numeric,
  	"depth" numeric,
  	"height" numeric,
  	"sleep_width" numeric,
  	"sleep_length" numeric,
  	"body_depth" numeric,
  	"chaise_width" numeric
  );
  
  CREATE TABLE "_products_v_version_sizes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"price_delta" numeric DEFAULT 0,
  	"width" numeric,
  	"depth" numeric,
  	"height" numeric,
  	"sleep_width" numeric,
  	"sleep_length" numeric,
  	"body_depth" numeric,
  	"chaise_width" numeric,
  	"_uuid" varchar
  );
  
  ALTER TABLE "products_sizes" ADD CONSTRAINT "products_sizes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_sizes" ADD CONSTRAINT "_products_v_version_sizes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "products_sizes_order_idx" ON "products_sizes" USING btree ("_order");
  CREATE INDEX "products_sizes_parent_id_idx" ON "products_sizes" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_sizes_order_idx" ON "_products_v_version_sizes" USING btree ("_order");
  CREATE INDEX "_products_v_version_sizes_parent_id_idx" ON "_products_v_version_sizes" USING btree ("_parent_id");
  ALTER TABLE "products" DROP COLUMN "dimensions_body_depth";
  ALTER TABLE "products" DROP COLUMN "dimensions_chaise_width";
  ALTER TABLE "_products_v" DROP COLUMN "version_dimensions_body_depth";
  ALTER TABLE "_products_v" DROP COLUMN "version_dimensions_chaise_width";
  ALTER TABLE "orders_items" DROP COLUMN "custom_made";
  ALTER TABLE "orders" DROP COLUMN "custom_made_accepted_at";
  ALTER TABLE "settings" DROP COLUMN "seed_version";`)
}
