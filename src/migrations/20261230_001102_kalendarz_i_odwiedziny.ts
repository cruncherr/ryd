import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "visits" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"day" varchar NOT NULL,
  	"path" varchar NOT NULL,
  	"source" varchar NOT NULL,
  	"views" numeric DEFAULT 0 NOT NULL,
  	"visits" numeric DEFAULT 0 NOT NULL
  );
  
  ALTER TABLE "orders" ADD COLUMN "due_date" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "visits_id" integer;
  ALTER TABLE "production" ADD COLUMN "calendar_key" varchar;
  ALTER TABLE "production" ADD COLUMN "report_key" varchar;
  CREATE INDEX "visits_day_idx" ON "visits" USING btree ("day");
  CREATE UNIQUE INDEX "day_path_source_idx" ON "visits" USING btree ("day","path","source");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_visits_fk" FOREIGN KEY ("visits_id") REFERENCES "public"."visits"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "orders_due_date_idx" ON "orders" USING btree ("due_date");
  CREATE INDEX "payload_locked_documents_rels_visits_id_idx" ON "payload_locked_documents_rels" USING btree ("visits_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "visits" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "visits" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_visits_fk";
  
  DROP INDEX "orders_due_date_idx";
  DROP INDEX "payload_locked_documents_rels_visits_id_idx";
  ALTER TABLE "orders" DROP COLUMN "due_date";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "visits_id";
  ALTER TABLE "production" DROP COLUMN "calendar_key";
  ALTER TABLE "production" DROP COLUMN "report_key";`)
}
