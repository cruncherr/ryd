import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_payouts_adjustments_kind" AS ENUM('bonus', 'tax', 'advance', 'deduction');
  CREATE TYPE "public"."enum_payouts_status" AS ENUM('draft', 'paid');
  CREATE TYPE "public"."enum_invoices_kind" AS ENUM('cost', 'sale');
  CREATE TYPE "public"."enum_reports_topic" AS ENUM('safety', 'pay', 'people', 'quality', 'idea', 'other');
  CREATE TYPE "public"."enum_reports_status" AS ENUM('new', 'open', 'closed');
  CREATE TYPE "public"."enum_settings_invoicing_vat" AS ENUM('23', 'zw');
  CREATE TABLE "payouts_adjustments" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_payouts_adjustments_kind" NOT NULL,
  	"amount" numeric NOT NULL,
  	"note" varchar
  );
  
  CREATE TABLE "payouts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"employee_id" integer NOT NULL,
  	"month" varchar NOT NULL,
  	"status" "enum_payouts_status" DEFAULT 'draft' NOT NULL,
  	"base" numeric,
  	"days" numeric,
  	"total" numeric,
  	"paid_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "invoices" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_invoices_kind" DEFAULT 'cost' NOT NULL,
  	"number" varchar NOT NULL,
  	"partner" varchar NOT NULL,
  	"partner_nip" varchar,
  	"issue_date" timestamp(3) with time zone NOT NULL,
  	"due_date" timestamp(3) with time zone,
  	"paid_at" timestamp(3) with time zone,
  	"gross" numeric NOT NULL,
  	"net" numeric,
  	"vat" numeric,
  	"file_id" integer,
  	"note" varchar,
  	"ksef_number" varchar,
  	"order_id" integer,
  	"corrected" boolean DEFAULT false,
  	"period" varchar,
  	"sequence" numeric,
  	"document" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "invoice_files" (
  	"id" serial PRIMARY KEY NOT NULL,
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
  
  CREATE TABLE "reports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"day" varchar NOT NULL,
  	"topic" "enum_reports_topic" NOT NULL,
  	"status" "enum_reports_status" DEFAULT 'new' NOT NULL,
  	"message" varchar NOT NULL,
  	"reply" varchar,
  	"code_hash" varchar NOT NULL
  );
  
  ALTER TABLE "work_days" ADD COLUMN "payout_id" integer;
  ALTER TABLE "employees" ADD COLUMN "bank_account" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "payouts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "invoices_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "invoice_files_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reports_id" integer;
  ALTER TABLE "settings" ADD COLUMN "invoicing_vat" "enum_settings_invoicing_vat";
  ALTER TABLE "settings" ADD COLUMN "invoicing_prefix" varchar DEFAULT 'FV';
  ALTER TABLE "settings" ADD COLUMN "invoicing_exemption" varchar DEFAULT 'art. 113 ust. 1 ustawy o VAT';
  ALTER TABLE "payouts_adjustments" ADD CONSTRAINT "payouts_adjustments_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payouts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payouts" ADD CONSTRAINT "payouts_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_file_id_invoice_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."invoice_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "payouts_adjustments_order_idx" ON "payouts_adjustments" USING btree ("_order");
  CREATE INDEX "payouts_adjustments_parent_id_idx" ON "payouts_adjustments" USING btree ("_parent_id");
  CREATE INDEX "payouts_employee_idx" ON "payouts" USING btree ("employee_id");
  CREATE INDEX "payouts_month_idx" ON "payouts" USING btree ("month");
  CREATE INDEX "payouts_updated_at_idx" ON "payouts" USING btree ("updated_at");
  CREATE INDEX "payouts_created_at_idx" ON "payouts" USING btree ("created_at");
  CREATE UNIQUE INDEX "employee_month_idx" ON "payouts" USING btree ("employee_id","month");
  CREATE INDEX "invoices_kind_idx" ON "invoices" USING btree ("kind");
  CREATE INDEX "invoices_number_idx" ON "invoices" USING btree ("number");
  CREATE INDEX "invoices_file_idx" ON "invoices" USING btree ("file_id");
  CREATE INDEX "invoices_order_idx" ON "invoices" USING btree ("order_id");
  CREATE INDEX "invoices_updated_at_idx" ON "invoices" USING btree ("updated_at");
  CREATE INDEX "invoices_created_at_idx" ON "invoices" USING btree ("created_at");
  CREATE UNIQUE INDEX "period_sequence_idx" ON "invoices" USING btree ("period","sequence");
  CREATE INDEX "invoice_files_updated_at_idx" ON "invoice_files" USING btree ("updated_at");
  CREATE INDEX "invoice_files_created_at_idx" ON "invoice_files" USING btree ("created_at");
  CREATE UNIQUE INDEX "invoice_files_filename_idx" ON "invoice_files" USING btree ("filename");
  CREATE INDEX "reports_status_idx" ON "reports" USING btree ("status");
  CREATE UNIQUE INDEX "reports_code_hash_idx" ON "reports" USING btree ("code_hash");
  ALTER TABLE "work_days" ADD CONSTRAINT "work_days_payout_id_payouts_id_fk" FOREIGN KEY ("payout_id") REFERENCES "public"."payouts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payouts_fk" FOREIGN KEY ("payouts_id") REFERENCES "public"."payouts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_invoices_fk" FOREIGN KEY ("invoices_id") REFERENCES "public"."invoices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_invoice_files_fk" FOREIGN KEY ("invoice_files_id") REFERENCES "public"."invoice_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reports_fk" FOREIGN KEY ("reports_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "work_days_payout_idx" ON "work_days" USING btree ("payout_id");
  CREATE INDEX "payload_locked_documents_rels_payouts_id_idx" ON "payload_locked_documents_rels" USING btree ("payouts_id");
  CREATE INDEX "payload_locked_documents_rels_invoices_id_idx" ON "payload_locked_documents_rels" USING btree ("invoices_id");
  CREATE INDEX "payload_locked_documents_rels_invoice_files_id_idx" ON "payload_locked_documents_rels" USING btree ("invoice_files_id");
  CREATE INDEX "payload_locked_documents_rels_reports_id_idx" ON "payload_locked_documents_rels" USING btree ("reports_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payouts_adjustments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payouts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "invoices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "invoice_files" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reports" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "payouts_adjustments" CASCADE;
  DROP TABLE "payouts" CASCADE;
  DROP TABLE "invoices" CASCADE;
  DROP TABLE "invoice_files" CASCADE;
  DROP TABLE "reports" CASCADE;
  ALTER TABLE "work_days" DROP CONSTRAINT "work_days_payout_id_payouts_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_payouts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_invoices_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_invoice_files_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_reports_fk";
  
  DROP INDEX "work_days_payout_idx";
  DROP INDEX "payload_locked_documents_rels_payouts_id_idx";
  DROP INDEX "payload_locked_documents_rels_invoices_id_idx";
  DROP INDEX "payload_locked_documents_rels_invoice_files_id_idx";
  DROP INDEX "payload_locked_documents_rels_reports_id_idx";
  ALTER TABLE "work_days" DROP COLUMN "payout_id";
  ALTER TABLE "employees" DROP COLUMN "bank_account";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "payouts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "invoices_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "invoice_files_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "reports_id";
  ALTER TABLE "settings" DROP COLUMN "invoicing_vat";
  ALTER TABLE "settings" DROP COLUMN "invoicing_prefix";
  ALTER TABLE "settings" DROP COLUMN "invoicing_exemption";
  DROP TYPE "public"."enum_payouts_adjustments_kind";
  DROP TYPE "public"."enum_payouts_status";
  DROP TYPE "public"."enum_invoices_kind";
  DROP TYPE "public"."enum_reports_topic";
  DROP TYPE "public"."enum_reports_status";
  DROP TYPE "public"."enum_settings_invoicing_vat";`)
}
