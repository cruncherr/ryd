import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "mailbox" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"address" varchar,
  	"user" varchar,
  	"host" varchar,
  	"port" numeric,
  	"secret" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "products" ADD COLUMN "dimensions_estimated" boolean DEFAULT false;
  ALTER TABLE "_products_v" ADD COLUMN "version_dimensions_estimated" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "mailbox" CASCADE;
  ALTER TABLE "products" DROP COLUMN "dimensions_estimated";
  ALTER TABLE "_products_v" DROP COLUMN "version_dimensions_estimated";`)
}
