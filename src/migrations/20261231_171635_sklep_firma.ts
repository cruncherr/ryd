import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_categories_delivery_size" AS ENUM('small', 'medium', 'large');
  CREATE TYPE "public"."enum_absences_kind" AS ENUM('leave', 'other');
  CREATE TYPE "public"."enum_proposals_status" AS ENUM('open', 'accepted', 'rejected', 'done');
  CREATE TYPE "public"."enum_audit_log_kind" AS ENUM('login', 'change', 'security');
  CREATE TYPE "public"."enum_production_stages_segment" AS ENUM('stolarnia', 'wyklejarnia', 'szycie', 'tapicernia');
  CREATE TABLE "campaigns" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"starts_at" timestamp(3) with time zone NOT NULL,
  	"ends_at" timestamp(3) with time zone NOT NULL,
  	"percent" numeric,
  	"min_price" numeric,
  	"announcement" varchar,
  	"home_title" varchar,
  	"home_text" varchar,
  	"active" boolean DEFAULT true,
  	"key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "campaigns_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"categories_id" integer
  );
  
  CREATE TABLE "articles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"lead" varchar NOT NULL,
  	"content" jsonb NOT NULL,
  	"image_id" integer,
  	"category_id" integer,
  	"publish_at" timestamp(3) with time zone NOT NULL,
  	"active" boolean DEFAULT true,
  	"key" varchar,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "articles_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"products_id" integer
  );
  
  CREATE TABLE "absences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"employee_id" integer NOT NULL,
  	"from" timestamp(3) with time zone NOT NULL,
  	"to" timestamp(3) with time zone NOT NULL,
  	"kind" "enum_absences_kind" DEFAULT 'leave' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "plan_steps" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order_id" integer NOT NULL,
  	"stage" varchar NOT NULL,
  	"employee_id" integer,
  	"done_on" varchar,
  	"done_by" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "proposals_sources" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "proposals" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"summary" varchar NOT NULL,
  	"one_off" numeric,
  	"monthly" numeric,
  	"cost_note" varchar,
  	"benefits" varchar NOT NULL,
  	"calculation" varchar,
  	"risk" varchar,
  	"steps" varchar,
  	"priority" numeric DEFAULT 100,
  	"status" "enum_proposals_status" DEFAULT 'open' NOT NULL,
  	"decided_at" timestamp(3) with time zone,
  	"note" varchar,
  	"key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "audit_log" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"who" varchar NOT NULL,
  	"what" varchar NOT NULL,
  	"kind" "enum_audit_log_kind" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "production_stages" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"segment" "enum_production_stages_segment",
  	"days" numeric DEFAULT 1 NOT NULL,
  	"wait_after" numeric DEFAULT 0,
  	"together" boolean DEFAULT false
  );
  
  CREATE TABLE "production_days_off" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"day" timestamp(3) with time zone NOT NULL,
  	"name" varchar
  );
  
  CREATE TABLE "production_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"employees_id" integer
  );
  
  ALTER TABLE "products" ADD COLUMN "campaign_id" integer;
  ALTER TABLE "_products_v" ADD COLUMN "version_campaign_id" integer;
  ALTER TABLE "categories" ADD COLUMN "delivery_size" "enum_categories_delivery_size" DEFAULT 'large';
  ALTER TABLE "shipping_methods" ADD COLUMN "price_medium" numeric;
  ALTER TABLE "shipping_methods" ADD COLUMN "price_small" numeric;
  ALTER TABLE "orders" ADD COLUMN "confirmed_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "two_factor" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "totp_secret" varchar;
  ALTER TABLE "users" ADD COLUMN "totp_last_step" numeric;
  ALTER TABLE "users" ADD COLUMN "recovery_codes" jsonb;
  ALTER TABLE "users" ADD COLUMN "code_fails" numeric DEFAULT 0;
  ALTER TABLE "users" ADD COLUMN "code_locked_until" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "campaigns_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "articles_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "absences_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "plan_steps_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "proposals_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "audit_log_id" integer;
  ALTER TABLE "campaigns_rels" ADD CONSTRAINT "campaigns_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "campaigns_rels" ADD CONSTRAINT "campaigns_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles" ADD CONSTRAINT "articles_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "articles" ADD CONSTRAINT "articles_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "articles_rels" ADD CONSTRAINT "articles_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles_rels" ADD CONSTRAINT "articles_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "absences" ADD CONSTRAINT "absences_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "plan_steps" ADD CONSTRAINT "plan_steps_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "plan_steps" ADD CONSTRAINT "plan_steps_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "proposals_sources" ADD CONSTRAINT "proposals_sources_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."proposals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "production_stages" ADD CONSTRAINT "production_stages_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."production"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "production_days_off" ADD CONSTRAINT "production_days_off_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."production"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "production_rels" ADD CONSTRAINT "production_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."production"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "production_rels" ADD CONSTRAINT "production_rels_employees_fk" FOREIGN KEY ("employees_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "campaigns_starts_at_idx" ON "campaigns" USING btree ("starts_at");
  CREATE INDEX "campaigns_ends_at_idx" ON "campaigns" USING btree ("ends_at");
  CREATE UNIQUE INDEX "campaigns_key_idx" ON "campaigns" USING btree ("key");
  CREATE INDEX "campaigns_updated_at_idx" ON "campaigns" USING btree ("updated_at");
  CREATE INDEX "campaigns_created_at_idx" ON "campaigns" USING btree ("created_at");
  CREATE INDEX "campaigns_rels_order_idx" ON "campaigns_rels" USING btree ("order");
  CREATE INDEX "campaigns_rels_parent_idx" ON "campaigns_rels" USING btree ("parent_id");
  CREATE INDEX "campaigns_rels_path_idx" ON "campaigns_rels" USING btree ("path");
  CREATE INDEX "campaigns_rels_categories_id_idx" ON "campaigns_rels" USING btree ("categories_id");
  CREATE UNIQUE INDEX "articles_slug_idx" ON "articles" USING btree ("slug");
  CREATE INDEX "articles_image_idx" ON "articles" USING btree ("image_id");
  CREATE INDEX "articles_category_idx" ON "articles" USING btree ("category_id");
  CREATE INDEX "articles_publish_at_idx" ON "articles" USING btree ("publish_at");
  CREATE UNIQUE INDEX "articles_key_idx" ON "articles" USING btree ("key");
  CREATE INDEX "articles_updated_at_idx" ON "articles" USING btree ("updated_at");
  CREATE INDEX "articles_created_at_idx" ON "articles" USING btree ("created_at");
  CREATE INDEX "articles_rels_order_idx" ON "articles_rels" USING btree ("order");
  CREATE INDEX "articles_rels_parent_idx" ON "articles_rels" USING btree ("parent_id");
  CREATE INDEX "articles_rels_path_idx" ON "articles_rels" USING btree ("path");
  CREATE INDEX "articles_rels_products_id_idx" ON "articles_rels" USING btree ("products_id");
  CREATE INDEX "absences_employee_idx" ON "absences" USING btree ("employee_id");
  CREATE INDEX "absences_updated_at_idx" ON "absences" USING btree ("updated_at");
  CREATE INDEX "absences_created_at_idx" ON "absences" USING btree ("created_at");
  CREATE INDEX "plan_steps_order_idx" ON "plan_steps" USING btree ("order_id");
  CREATE INDEX "plan_steps_employee_idx" ON "plan_steps" USING btree ("employee_id");
  CREATE INDEX "plan_steps_updated_at_idx" ON "plan_steps" USING btree ("updated_at");
  CREATE INDEX "plan_steps_created_at_idx" ON "plan_steps" USING btree ("created_at");
  CREATE UNIQUE INDEX "order_stage_idx" ON "plan_steps" USING btree ("order_id","stage");
  CREATE INDEX "proposals_sources_order_idx" ON "proposals_sources" USING btree ("_order");
  CREATE INDEX "proposals_sources_parent_id_idx" ON "proposals_sources" USING btree ("_parent_id");
  CREATE INDEX "proposals_status_idx" ON "proposals" USING btree ("status");
  CREATE UNIQUE INDEX "proposals_key_idx" ON "proposals" USING btree ("key");
  CREATE INDEX "proposals_updated_at_idx" ON "proposals" USING btree ("updated_at");
  CREATE INDEX "proposals_created_at_idx" ON "proposals" USING btree ("created_at");
  CREATE INDEX "audit_log_kind_idx" ON "audit_log" USING btree ("kind");
  CREATE INDEX "audit_log_updated_at_idx" ON "audit_log" USING btree ("updated_at");
  CREATE INDEX "audit_log_created_at_idx" ON "audit_log" USING btree ("created_at");
  CREATE INDEX "production_stages_order_idx" ON "production_stages" USING btree ("_order");
  CREATE INDEX "production_stages_parent_id_idx" ON "production_stages" USING btree ("_parent_id");
  CREATE INDEX "production_days_off_order_idx" ON "production_days_off" USING btree ("_order");
  CREATE INDEX "production_days_off_parent_id_idx" ON "production_days_off" USING btree ("_parent_id");
  CREATE INDEX "production_rels_order_idx" ON "production_rels" USING btree ("order");
  CREATE INDEX "production_rels_parent_idx" ON "production_rels" USING btree ("parent_id");
  CREATE INDEX "production_rels_path_idx" ON "production_rels" USING btree ("path");
  CREATE INDEX "production_rels_employees_id_idx" ON "production_rels" USING btree ("employees_id");
  ALTER TABLE "products" ADD CONSTRAINT "products_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_version_campaign_id_campaigns_id_fk" FOREIGN KEY ("version_campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_campaigns_fk" FOREIGN KEY ("campaigns_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_absences_fk" FOREIGN KEY ("absences_id") REFERENCES "public"."absences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_plan_steps_fk" FOREIGN KEY ("plan_steps_id") REFERENCES "public"."plan_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_proposals_fk" FOREIGN KEY ("proposals_id") REFERENCES "public"."proposals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_audit_log_fk" FOREIGN KEY ("audit_log_id") REFERENCES "public"."audit_log"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "products_campaign_idx" ON "products" USING btree ("campaign_id");
  CREATE INDEX "_products_v_version_version_campaign_idx" ON "_products_v" USING btree ("version_campaign_id");
  CREATE INDEX "payload_locked_documents_rels_campaigns_id_idx" ON "payload_locked_documents_rels" USING btree ("campaigns_id");
  CREATE INDEX "payload_locked_documents_rels_articles_id_idx" ON "payload_locked_documents_rels" USING btree ("articles_id");
  CREATE INDEX "payload_locked_documents_rels_absences_id_idx" ON "payload_locked_documents_rels" USING btree ("absences_id");
  CREATE INDEX "payload_locked_documents_rels_plan_steps_id_idx" ON "payload_locked_documents_rels" USING btree ("plan_steps_id");
  CREATE INDEX "payload_locked_documents_rels_proposals_id_idx" ON "payload_locked_documents_rels" USING btree ("proposals_id");
  CREATE INDEX "payload_locked_documents_rels_audit_log_id_idx" ON "payload_locked_documents_rels" USING btree ("audit_log_id");
  ALTER TABLE "shipping_methods" DROP COLUMN "free_from";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "campaigns" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "campaigns_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "articles" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "articles_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "absences" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "plan_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "proposals_sources" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "proposals" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "audit_log" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "production_stages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "production_days_off" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "production_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "campaigns" CASCADE;
  DROP TABLE "campaigns_rels" CASCADE;
  DROP TABLE "articles" CASCADE;
  DROP TABLE "articles_rels" CASCADE;
  DROP TABLE "absences" CASCADE;
  DROP TABLE "plan_steps" CASCADE;
  DROP TABLE "proposals_sources" CASCADE;
  DROP TABLE "proposals" CASCADE;
  DROP TABLE "audit_log" CASCADE;
  DROP TABLE "production_stages" CASCADE;
  DROP TABLE "production_days_off" CASCADE;
  DROP TABLE "production_rels" CASCADE;
  ALTER TABLE "products" DROP CONSTRAINT "products_campaign_id_campaigns_id_fk";
  
  ALTER TABLE "_products_v" DROP CONSTRAINT "_products_v_version_campaign_id_campaigns_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_campaigns_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_articles_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_absences_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_plan_steps_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_proposals_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_audit_log_fk";
  
  DROP INDEX "products_campaign_idx";
  DROP INDEX "_products_v_version_version_campaign_idx";
  DROP INDEX "payload_locked_documents_rels_campaigns_id_idx";
  DROP INDEX "payload_locked_documents_rels_articles_id_idx";
  DROP INDEX "payload_locked_documents_rels_absences_id_idx";
  DROP INDEX "payload_locked_documents_rels_plan_steps_id_idx";
  DROP INDEX "payload_locked_documents_rels_proposals_id_idx";
  DROP INDEX "payload_locked_documents_rels_audit_log_id_idx";
  ALTER TABLE "shipping_methods" ADD COLUMN "free_from" numeric;
  ALTER TABLE "products" DROP COLUMN "campaign_id";
  ALTER TABLE "_products_v" DROP COLUMN "version_campaign_id";
  ALTER TABLE "categories" DROP COLUMN "delivery_size";
  ALTER TABLE "shipping_methods" DROP COLUMN "price_medium";
  ALTER TABLE "shipping_methods" DROP COLUMN "price_small";
  ALTER TABLE "orders" DROP COLUMN "confirmed_at";
  ALTER TABLE "users" DROP COLUMN "two_factor";
  ALTER TABLE "users" DROP COLUMN "totp_secret";
  ALTER TABLE "users" DROP COLUMN "totp_last_step";
  ALTER TABLE "users" DROP COLUMN "recovery_codes";
  ALTER TABLE "users" DROP COLUMN "code_fails";
  ALTER TABLE "users" DROP COLUMN "code_locked_until";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "campaigns_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "articles_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "absences_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "plan_steps_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "proposals_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "audit_log_id";
  DROP TYPE "public"."enum_categories_delivery_size";
  DROP TYPE "public"."enum_absences_kind";
  DROP TYPE "public"."enum_proposals_status";
  DROP TYPE "public"."enum_audit_log_kind";
  DROP TYPE "public"."enum_production_stages_segment";`)
}
