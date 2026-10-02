-- Moment date_mode (range | dates) and candidate dates.
--
-- Existing Moment rows become `range` via the column default. Candidate
-- dates are not backfilled: range mode does not store an expanded day list.
--
-- Rollback (run against DIRECT_URL, after the previous app version is
-- serving — the new columns are required by this release):
--
--   ALTER TABLE "MomentCandidateDate" DROP CONSTRAINT IF EXISTS "MomentCandidateDate_momentId_fkey";
--   DROP TABLE IF EXISTS "MomentCandidateDate";
--   ALTER TABLE "Moment" DROP COLUMN IF EXISTS "dateMode";
--   DROP TYPE IF EXISTS "DateMode";
--   DELETE FROM "_prisma_migrations" WHERE migration_name = '20261002150000_moment_date_mode';
--
-- Dates-mode candidate lists are deleted. dateStart/dateEnd remain.
-- Vercel build does not apply migrations; production migrate stays manual.

-- CreateEnum
CREATE TYPE "DateMode" AS ENUM ('range', 'dates');

-- AlterTable
ALTER TABLE "Moment" ADD COLUMN "dateMode" "DateMode" NOT NULL DEFAULT 'range';

-- CreateTable
CREATE TABLE "MomentCandidateDate" (
    "id" TEXT NOT NULL,
    "momentId" TEXT NOT NULL,
    "date" DATE NOT NULL,

    CONSTRAINT "MomentCandidateDate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MomentCandidateDate_momentId_idx" ON "MomentCandidateDate"("momentId");

-- CreateIndex
CREATE UNIQUE INDEX "MomentCandidateDate_momentId_date_key" ON "MomentCandidateDate"("momentId", "date");

-- AddForeignKey
ALTER TABLE "MomentCandidateDate" ADD CONSTRAINT "MomentCandidateDate_momentId_fkey" FOREIGN KEY ("momentId") REFERENCES "Moment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
