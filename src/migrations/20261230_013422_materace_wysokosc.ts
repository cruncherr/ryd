import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products_sizes" ADD COLUMN "height" numeric;
  ALTER TABLE "_products_v_version_sizes" ADD COLUMN "height" numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products_sizes" DROP COLUMN "height";
  ALTER TABLE "_products_v_version_sizes" DROP COLUMN "height";`)
}
