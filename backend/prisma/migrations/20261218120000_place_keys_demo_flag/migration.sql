-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "cityKey" TEXT,
ADD COLUMN     "districtKey" TEXT,
ADD COLUMN     "isDemo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "regionKey" TEXT;

-- CreateIndex
CREATE INDEX "Property_cityKey_idx" ON "Property"("cityKey");

-- CreateIndex
CREATE INDEX "Property_districtKey_idx" ON "Property"("districtKey");

-- CreateIndex
CREATE INDEX "Property_regionKey_idx" ON "Property"("regionKey");

-- Data: listings created by the demo seed are marked as demo data (shown with a label in the interface).
UPDATE "Property" SET "isDemo" = true WHERE "userId" IN (SELECT id FROM "User" WHERE email = 'demo@makaan24.local');
-- Place keys are filled by the seed script (`node dist/seed.js`), which runs on every start.
