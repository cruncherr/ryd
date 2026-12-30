import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_work_days_entries_segment" AS ENUM('stolarnia', 'wyklejarnia', 'szycie', 'tapicernia');
  CREATE TYPE "public"."enum_work_days_status" AS ENUM('draft', 'submitted', 'returned', 'approved');
  CREATE TYPE "public"."enum_workshop_cards_parts_segments" AS ENUM('stolarnia', 'wyklejarnia', 'szycie', 'tapicernia');
  CREATE TYPE "public"."enum_workshop_cards_parts_kind" AS ENUM('seat', 'chaise', 'arm', 'back', 'headrest', 'sleeper', 'headboard', 'rail', 'footboard', 'body', 'top', 'base', 'panel', 'cushion', 'mattress', 'assembly', 'other');
  CREATE TYPE "public"."enum_workshop_cards_drawings_segments" AS ENUM('stolarnia', 'wyklejarnia', 'szycie', 'tapicernia');
  CREATE TYPE "public"."enum_employees_segments" AS ENUM('stolarnia', 'wyklejarnia', 'szycie', 'tapicernia');
  CREATE TABLE "work_days_entries" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"part_name" varchar NOT NULL,
  	"product_title" varchar NOT NULL,
  	"segment" "enum_work_days_entries_segment" NOT NULL,
  	"quantity" numeric NOT NULL,
  	"rate" numeric,
  	"note" varchar,
  	"order_number" varchar,
  	"card_id" integer,
  	"part_id" varchar,
  	"shop_order_id" integer,
  	"order_item" varchar
  );
  
  CREATE TABLE "work_days_extras" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"description" varchar NOT NULL,
  	"minutes" numeric,
  	"amount" numeric
  );
  
  CREATE TABLE "work_days" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"employee_id" integer NOT NULL,
  	"date" varchar NOT NULL,
  	"status" "enum_work_days_status" DEFAULT 'draft' NOT NULL,
  	"start" varchar,
  	"end" varchar,
  	"break_minutes" numeric,
  	"worker_note" varchar,
  	"owner_comment" varchar,
  	"total" numeric,
  	"missing" numeric,
  	"minutes" numeric,
  	"submitted_at" timestamp(3) with time zone,
  	"approved_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "workshop_cards_parts_segments" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_workshop_cards_parts_segments",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "workshop_cards_parts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"kind" "enum_workshop_cards_parts_kind" DEFAULT 'other' NOT NULL,
  	"quantity" numeric DEFAULT 1 NOT NULL,
  	"width" numeric,
  	"depth" numeric,
  	"height" numeric,
  	"materials" varchar,
  	"rates_stolarnia" numeric,
  	"rates_wyklejarnia" numeric,
  	"rates_szycie" numeric,
  	"rates_tapicernia" numeric
  );
  
  CREATE TABLE "workshop_cards_drawings_segments" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_workshop_cards_drawings_segments",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "workshop_cards_drawings" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"file_id" integer NOT NULL
  );
  
  CREATE TABLE "workshop_cards" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"product_id" integer NOT NULL,
  	"verified" boolean DEFAULT false,
  	"instructions_stolarnia" varchar,
  	"instructions_wyklejarnia" varchar,
  	"instructions_szycie" varchar,
  	"instructions_tapicernia" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "workshop_files" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"prefix" varchar DEFAULT '',
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "employees_segments" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_employees_segments",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "employees_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "employees" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar,
  	"username" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "production" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"rates_seat_stolarnia" numeric,
  	"rates_seat_wyklejarnia" numeric,
  	"rates_seat_szycie" numeric,
  	"rates_seat_tapicernia" numeric,
  	"rates_chaise_stolarnia" numeric,
  	"rates_chaise_wyklejarnia" numeric,
  	"rates_chaise_szycie" numeric,
  	"rates_chaise_tapicernia" numeric,
  	"rates_arm_stolarnia" numeric,
  	"rates_arm_wyklejarnia" numeric,
  	"rates_arm_szycie" numeric,
  	"rates_arm_tapicernia" numeric,
  	"rates_back_stolarnia" numeric,
  	"rates_back_wyklejarnia" numeric,
  	"rates_back_szycie" numeric,
  	"rates_back_tapicernia" numeric,
  	"rates_headrest_stolarnia" numeric,
  	"rates_headrest_wyklejarnia" numeric,
  	"rates_headrest_szycie" numeric,
  	"rates_headrest_tapicernia" numeric,
  	"rates_sleeper_stolarnia" numeric,
  	"rates_sleeper_wyklejarnia" numeric,
  	"rates_sleeper_szycie" numeric,
  	"rates_sleeper_tapicernia" numeric,
  	"rates_headboard_stolarnia" numeric,
  	"rates_headboard_wyklejarnia" numeric,
  	"rates_headboard_szycie" numeric,
  	"rates_headboard_tapicernia" numeric,
  	"rates_rail_stolarnia" numeric,
  	"rates_rail_wyklejarnia" numeric,
  	"rates_rail_szycie" numeric,
  	"rates_rail_tapicernia" numeric,
  	"rates_footboard_stolarnia" numeric,
  	"rates_footboard_wyklejarnia" numeric,
  	"rates_footboard_szycie" numeric,
  	"rates_footboard_tapicernia" numeric,
  	"rates_body_stolarnia" numeric,
  	"rates_body_wyklejarnia" numeric,
  	"rates_body_szycie" numeric,
  	"rates_body_tapicernia" numeric,
  	"rates_top_stolarnia" numeric,
  	"rates_top_wyklejarnia" numeric,
  	"rates_top_szycie" numeric,
  	"rates_top_tapicernia" numeric,
  	"rates_base_stolarnia" numeric,
  	"rates_base_wyklejarnia" numeric,
  	"rates_base_szycie" numeric,
  	"rates_base_tapicernia" numeric,
  	"rates_panel_stolarnia" numeric,
  	"rates_panel_wyklejarnia" numeric,
  	"rates_panel_szycie" numeric,
  	"rates_panel_tapicernia" numeric,
  	"rates_cushion_stolarnia" numeric,
  	"rates_cushion_wyklejarnia" numeric,
  	"rates_cushion_szycie" numeric,
  	"rates_cushion_tapicernia" numeric,
  	"rates_mattress_stolarnia" numeric,
  	"rates_mattress_wyklejarnia" numeric,
  	"rates_mattress_szycie" numeric,
  	"rates_mattress_tapicernia" numeric,
  	"rates_assembly_stolarnia" numeric,
  	"rates_assembly_wyklejarnia" numeric,
  	"rates_assembly_szycie" numeric,
  	"rates_assembly_tapicernia" numeric,
  	"rules_stolarnia" varchar,
  	"rules_wyklejarnia" varchar,
  	"rules_szycie" varchar,
  	"rules_tapicernia" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "work_days_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "workshop_cards_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "workshop_files_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "employees_id" integer;
  ALTER TABLE "payload_preferences_rels" ADD COLUMN "employees_id" integer;
  ALTER TABLE "work_days_entries" ADD CONSTRAINT "work_days_entries_card_id_workshop_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."workshop_cards"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "work_days_entries" ADD CONSTRAINT "work_days_entries_shop_order_id_orders_id_fk" FOREIGN KEY ("shop_order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "work_days_entries" ADD CONSTRAINT "work_days_entries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."work_days"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "work_days_extras" ADD CONSTRAINT "work_days_extras_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."work_days"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "work_days" ADD CONSTRAINT "work_days_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "workshop_cards_parts_segments" ADD CONSTRAINT "workshop_cards_parts_segments_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."workshop_cards_parts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "workshop_cards_parts" ADD CONSTRAINT "workshop_cards_parts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."workshop_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "workshop_cards_drawings_segments" ADD CONSTRAINT "workshop_cards_drawings_segments_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."workshop_cards_drawings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "workshop_cards_drawings" ADD CONSTRAINT "workshop_cards_drawings_file_id_workshop_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."workshop_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "workshop_cards_drawings" ADD CONSTRAINT "workshop_cards_drawings_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."workshop_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "workshop_cards" ADD CONSTRAINT "workshop_cards_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "employees_segments" ADD CONSTRAINT "employees_segments_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "employees_sessions" ADD CONSTRAINT "employees_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "work_days_entries_order_idx" ON "work_days_entries" USING btree ("_order");
  CREATE INDEX "work_days_entries_parent_id_idx" ON "work_days_entries" USING btree ("_parent_id");
  CREATE INDEX "work_days_entries_card_idx" ON "work_days_entries" USING btree ("card_id");
  CREATE INDEX "work_days_entries_shop_order_idx" ON "work_days_entries" USING btree ("shop_order_id");
  CREATE INDEX "work_days_extras_order_idx" ON "work_days_extras" USING btree ("_order");
  CREATE INDEX "work_days_extras_parent_id_idx" ON "work_days_extras" USING btree ("_parent_id");
  CREATE INDEX "work_days_employee_idx" ON "work_days" USING btree ("employee_id");
  CREATE INDEX "work_days_date_idx" ON "work_days" USING btree ("date");
  CREATE INDEX "work_days_status_idx" ON "work_days" USING btree ("status");
  CREATE INDEX "work_days_updated_at_idx" ON "work_days" USING btree ("updated_at");
  CREATE INDEX "work_days_created_at_idx" ON "work_days" USING btree ("created_at");
  CREATE UNIQUE INDEX "employee_date_idx" ON "work_days" USING btree ("employee_id","date");
  CREATE INDEX "workshop_cards_parts_segments_order_idx" ON "workshop_cards_parts_segments" USING btree ("order");
  CREATE INDEX "workshop_cards_parts_segments_parent_idx" ON "workshop_cards_parts_segments" USING btree ("parent_id");
  CREATE INDEX "workshop_cards_parts_order_idx" ON "workshop_cards_parts" USING btree ("_order");
  CREATE INDEX "workshop_cards_parts_parent_id_idx" ON "workshop_cards_parts" USING btree ("_parent_id");
  CREATE INDEX "workshop_cards_drawings_segments_order_idx" ON "workshop_cards_drawings_segments" USING btree ("order");
  CREATE INDEX "workshop_cards_drawings_segments_parent_idx" ON "workshop_cards_drawings_segments" USING btree ("parent_id");
  CREATE INDEX "workshop_cards_drawings_order_idx" ON "workshop_cards_drawings" USING btree ("_order");
  CREATE INDEX "workshop_cards_drawings_parent_id_idx" ON "workshop_cards_drawings" USING btree ("_parent_id");
  CREATE INDEX "workshop_cards_drawings_file_idx" ON "workshop_cards_drawings" USING btree ("file_id");
  CREATE UNIQUE INDEX "workshop_cards_product_idx" ON "workshop_cards" USING btree ("product_id");
  CREATE INDEX "workshop_cards_updated_at_idx" ON "workshop_cards" USING btree ("updated_at");
  CREATE INDEX "workshop_cards_created_at_idx" ON "workshop_cards" USING btree ("created_at");
  CREATE INDEX "workshop_files_updated_at_idx" ON "workshop_files" USING btree ("updated_at");
  CREATE INDEX "workshop_files_created_at_idx" ON "workshop_files" USING btree ("created_at");
  CREATE UNIQUE INDEX "workshop_files_filename_idx" ON "workshop_files" USING btree ("filename");
  CREATE INDEX "employees_segments_order_idx" ON "employees_segments" USING btree ("order");
  CREATE INDEX "employees_segments_parent_idx" ON "employees_segments" USING btree ("parent_id");
  CREATE INDEX "employees_sessions_order_idx" ON "employees_sessions" USING btree ("_order");
  CREATE INDEX "employees_sessions_parent_id_idx" ON "employees_sessions" USING btree ("_parent_id");
  CREATE INDEX "employees_updated_at_idx" ON "employees" USING btree ("updated_at");
  CREATE INDEX "employees_created_at_idx" ON "employees" USING btree ("created_at");
  CREATE UNIQUE INDEX "employees_username_idx" ON "employees" USING btree ("username");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_work_days_fk" FOREIGN KEY ("work_days_id") REFERENCES "public"."work_days"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_workshop_cards_fk" FOREIGN KEY ("workshop_cards_id") REFERENCES "public"."workshop_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_workshop_files_fk" FOREIGN KEY ("workshop_files_id") REFERENCES "public"."workshop_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_employees_fk" FOREIGN KEY ("employees_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_employees_fk" FOREIGN KEY ("employees_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_work_days_id_idx" ON "payload_locked_documents_rels" USING btree ("work_days_id");
  CREATE INDEX "payload_locked_documents_rels_workshop_cards_id_idx" ON "payload_locked_documents_rels" USING btree ("workshop_cards_id");
  CREATE INDEX "payload_locked_documents_rels_workshop_files_id_idx" ON "payload_locked_documents_rels" USING btree ("workshop_files_id");
  CREATE INDEX "payload_locked_documents_rels_employees_id_idx" ON "payload_locked_documents_rels" USING btree ("employees_id");
  CREATE INDEX "payload_preferences_rels_employees_id_idx" ON "payload_preferences_rels" USING btree ("employees_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "work_days_entries" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "work_days_extras" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "work_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "workshop_cards_parts_segments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "workshop_cards_parts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "workshop_cards_drawings_segments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "workshop_cards_drawings" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "workshop_cards" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "workshop_files" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "employees_segments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "employees_sessions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "employees" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "production" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "work_days_entries" CASCADE;
  DROP TABLE "work_days_extras" CASCADE;
  DROP TABLE "work_days" CASCADE;
  DROP TABLE "workshop_cards_parts_segments" CASCADE;
  DROP TABLE "workshop_cards_parts" CASCADE;
  DROP TABLE "workshop_cards_drawings_segments" CASCADE;
  DROP TABLE "workshop_cards_drawings" CASCADE;
  DROP TABLE "workshop_cards" CASCADE;
  DROP TABLE "workshop_files" CASCADE;
  DROP TABLE "employees_segments" CASCADE;
  DROP TABLE "employees_sessions" CASCADE;
  DROP TABLE "employees" CASCADE;
  DROP TABLE "production" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_work_days_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_workshop_cards_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_workshop_files_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_employees_fk";
  
  ALTER TABLE "payload_preferences_rels" DROP CONSTRAINT "payload_preferences_rels_employees_fk";
  
  DROP INDEX "payload_locked_documents_rels_work_days_id_idx";
  DROP INDEX "payload_locked_documents_rels_workshop_cards_id_idx";
  DROP INDEX "payload_locked_documents_rels_workshop_files_id_idx";
  DROP INDEX "payload_locked_documents_rels_employees_id_idx";
  DROP INDEX "payload_preferences_rels_employees_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "work_days_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "workshop_cards_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "workshop_files_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "employees_id";
  ALTER TABLE "payload_preferences_rels" DROP COLUMN "employees_id";
  DROP TYPE "public"."enum_work_days_entries_segment";
  DROP TYPE "public"."enum_work_days_status";
  DROP TYPE "public"."enum_workshop_cards_parts_segments";
  DROP TYPE "public"."enum_workshop_cards_parts_kind";
  DROP TYPE "public"."enum_workshop_cards_drawings_segments";
  DROP TYPE "public"."enum_employees_segments";`)
}
