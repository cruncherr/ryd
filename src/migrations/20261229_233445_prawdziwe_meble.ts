import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "products_fillings" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"part" varchar,
  	"material" varchar,
  	"density" numeric
  );
  
  CREATE TABLE "_products_v_version_fillings" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"part" varchar,
  	"material" varchar,
  	"density" numeric,
  	"_uuid" varchar
  );
  
  ALTER TABLE "products" ADD COLUMN "dimensions_arm_width" numeric;
  ALTER TABLE "products" ADD COLUMN "dimensions_arm_height" numeric;
  ALTER TABLE "products" ADD COLUMN "dimensions_leg_height" numeric;
  ALTER TABLE "products" ADD COLUMN "dimensions_approximate" boolean DEFAULT false;
  ALTER TABLE "products" ADD COLUMN "usage" varchar;
  ALTER TABLE "_products_v" ADD COLUMN "version_dimensions_arm_width" numeric;
  ALTER TABLE "_products_v" ADD COLUMN "version_dimensions_arm_height" numeric;
  ALTER TABLE "_products_v" ADD COLUMN "version_dimensions_leg_height" numeric;
  ALTER TABLE "_products_v" ADD COLUMN "version_dimensions_approximate" boolean DEFAULT false;
  ALTER TABLE "_products_v" ADD COLUMN "version_usage" varchar;
  ALTER TABLE "products_fillings" ADD CONSTRAINT "products_fillings_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_fillings" ADD CONSTRAINT "_products_v_version_fillings_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "products_fillings_order_idx" ON "products_fillings" USING btree ("_order");
  CREATE INDEX "products_fillings_parent_id_idx" ON "products_fillings" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_fillings_order_idx" ON "_products_v_version_fillings" USING btree ("_order");
  CREATE INDEX "_products_v_version_fillings_parent_id_idx" ON "_products_v_version_fillings" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "products_fillings" CASCADE;
  DROP TABLE "_products_v_version_fillings" CASCADE;
  ALTER TABLE "products" DROP COLUMN "dimensions_arm_width";
  ALTER TABLE "products" DROP COLUMN "dimensions_arm_height";
  ALTER TABLE "products" DROP COLUMN "dimensions_leg_height";
  ALTER TABLE "products" DROP COLUMN "dimensions_approximate";
  ALTER TABLE "products" DROP COLUMN "usage";
  ALTER TABLE "_products_v" DROP COLUMN "version_dimensions_arm_width";
  ALTER TABLE "_products_v" DROP COLUMN "version_dimensions_arm_height";
  ALTER TABLE "_products_v" DROP COLUMN "version_dimensions_leg_height";
  ALTER TABLE "_products_v" DROP COLUMN "version_dimensions_approximate";
  ALTER TABLE "_products_v" DROP COLUMN "version_usage";`)
}
