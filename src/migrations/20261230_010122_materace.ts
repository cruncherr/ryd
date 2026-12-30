import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "products_sizes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"width" numeric,
  	"length" numeric DEFAULT 200,
  	"price_delta" numeric DEFAULT 0,
  	"available" boolean DEFAULT true
  );
  
  CREATE TABLE "_products_v_version_sizes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"width" numeric,
  	"length" numeric DEFAULT 200,
  	"price_delta" numeric DEFAULT 0,
  	"available" boolean DEFAULT true,
  	"_uuid" varchar
  );
  
  ALTER TABLE "products" ADD COLUMN "resale" boolean DEFAULT false;
  ALTER TABLE "_products_v" ADD COLUMN "version_resale" boolean DEFAULT false;
  ALTER TABLE "categories" ADD COLUMN "meta_title" varchar;
  ALTER TABLE "products_sizes" ADD CONSTRAINT "products_sizes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_sizes" ADD CONSTRAINT "_products_v_version_sizes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "products_sizes_order_idx" ON "products_sizes" USING btree ("_order");
  CREATE INDEX "products_sizes_parent_id_idx" ON "products_sizes" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_sizes_order_idx" ON "_products_v_version_sizes" USING btree ("_order");
  CREATE INDEX "_products_v_version_sizes_parent_id_idx" ON "_products_v_version_sizes" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "products_sizes" CASCADE;
  DROP TABLE "_products_v_version_sizes" CASCADE;
  ALTER TABLE "products" DROP COLUMN "resale";
  ALTER TABLE "_products_v" DROP COLUMN "version_resale";
  ALTER TABLE "categories" DROP COLUMN "meta_title";`)
}
