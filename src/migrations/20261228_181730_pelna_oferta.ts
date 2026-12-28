import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_categories_rooms" AS ENUM('salon', 'sypialnia', 'jadalnia', 'przedpokoj');
  CREATE TYPE "public"."enum_discount_codes_kind" AS ENUM('percent', 'amount');
  CREATE TYPE "public"."enum_homepage_rooms_items_room" AS ENUM('salon', 'sypialnia', 'jadalnia', 'przedpokoj');
  CREATE TABLE "categories_rooms" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_categories_rooms",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "discount_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"kind" "enum_discount_codes_kind" DEFAULT 'percent' NOT NULL,
  	"value" numeric NOT NULL,
  	"min_subtotal" numeric DEFAULT 0,
  	"max_uses" numeric,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"include_sale" boolean DEFAULT false,
  	"note" varchar,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "homepage_rooms_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"room" "enum_homepage_rooms_items_room" NOT NULL,
  	"image_id" integer NOT NULL
  );
  
  ALTER TABLE "products_rels" ADD COLUMN "products_id" integer;
  ALTER TABLE "_products_v_rels" ADD COLUMN "products_id" integer;
  ALTER TABLE "categories" ADD COLUMN "image_id" integer;
  ALTER TABLE "orders_items" ADD COLUMN "discount" numeric DEFAULT 0;
  ALTER TABLE "orders" ADD COLUMN "discount_total" numeric DEFAULT 0;
  ALTER TABLE "orders" ADD COLUMN "discount_label" varchar;
  ALTER TABLE "orders" ADD COLUMN "discount_code" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "discount_codes_id" integer;
  ALTER TABLE "homepage" ADD COLUMN "rooms_eyebrow" varchar;
  ALTER TABLE "homepage" ADD COLUMN "rooms_title" varchar;
  ALTER TABLE "homepage" ADD COLUMN "rooms_text" varchar;
  ALTER TABLE "settings" ADD COLUMN "discounts_extra_item_enabled" boolean DEFAULT false;
  ALTER TABLE "settings" ADD COLUMN "discounts_extra_item_percent" numeric DEFAULT 10;
  ALTER TABLE "categories_rooms" ADD CONSTRAINT "categories_rooms_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "homepage_rooms_items" ADD CONSTRAINT "homepage_rooms_items_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "homepage_rooms_items" ADD CONSTRAINT "homepage_rooms_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."homepage"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "categories_rooms_order_idx" ON "categories_rooms" USING btree ("order");
  CREATE INDEX "categories_rooms_parent_idx" ON "categories_rooms" USING btree ("parent_id");
  CREATE UNIQUE INDEX "discount_codes_code_idx" ON "discount_codes" USING btree ("code");
  CREATE INDEX "discount_codes_updated_at_idx" ON "discount_codes" USING btree ("updated_at");
  CREATE INDEX "discount_codes_created_at_idx" ON "discount_codes" USING btree ("created_at");
  CREATE INDEX "homepage_rooms_items_order_idx" ON "homepage_rooms_items" USING btree ("_order");
  CREATE INDEX "homepage_rooms_items_parent_id_idx" ON "homepage_rooms_items" USING btree ("_parent_id");
  CREATE INDEX "homepage_rooms_items_image_idx" ON "homepage_rooms_items" USING btree ("image_id");
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories" ADD CONSTRAINT "categories_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_discount_codes_fk" FOREIGN KEY ("discount_codes_id") REFERENCES "public"."discount_codes"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "products_rels_products_id_idx" ON "products_rels" USING btree ("products_id");
  CREATE INDEX "_products_v_rels_products_id_idx" ON "_products_v_rels" USING btree ("products_id");
  CREATE INDEX "categories_image_idx" ON "categories" USING btree ("image_id");
  CREATE INDEX "orders_discount_code_idx" ON "orders" USING btree ("discount_code");
  CREATE INDEX "payload_locked_documents_rels_discount_codes_id_idx" ON "payload_locked_documents_rels" USING btree ("discount_codes_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "categories_rooms" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "discount_codes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "homepage_rooms_items" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "categories_rooms" CASCADE;
  DROP TABLE "discount_codes" CASCADE;
  DROP TABLE "homepage_rooms_items" CASCADE;
  ALTER TABLE "products_rels" DROP CONSTRAINT "products_rels_products_fk";
  
  ALTER TABLE "_products_v_rels" DROP CONSTRAINT "_products_v_rels_products_fk";
  
  ALTER TABLE "categories" DROP CONSTRAINT "categories_image_id_media_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_discount_codes_fk";
  
  DROP INDEX "products_rels_products_id_idx";
  DROP INDEX "_products_v_rels_products_id_idx";
  DROP INDEX "categories_image_idx";
  DROP INDEX "orders_discount_code_idx";
  DROP INDEX "payload_locked_documents_rels_discount_codes_id_idx";
  ALTER TABLE "products_rels" DROP COLUMN "products_id";
  ALTER TABLE "_products_v_rels" DROP COLUMN "products_id";
  ALTER TABLE "categories" DROP COLUMN "image_id";
  ALTER TABLE "orders_items" DROP COLUMN "discount";
  ALTER TABLE "orders" DROP COLUMN "discount_total";
  ALTER TABLE "orders" DROP COLUMN "discount_label";
  ALTER TABLE "orders" DROP COLUMN "discount_code";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "discount_codes_id";
  ALTER TABLE "homepage" DROP COLUMN "rooms_eyebrow";
  ALTER TABLE "homepage" DROP COLUMN "rooms_title";
  ALTER TABLE "homepage" DROP COLUMN "rooms_text";
  ALTER TABLE "settings" DROP COLUMN "discounts_extra_item_enabled";
  ALTER TABLE "settings" DROP COLUMN "discounts_extra_item_percent";
  DROP TYPE "public"."enum_categories_rooms";
  DROP TYPE "public"."enum_discount_codes_kind";
  DROP TYPE "public"."enum_homepage_rooms_items_room";`)
}
