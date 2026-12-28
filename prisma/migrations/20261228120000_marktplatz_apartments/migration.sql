-- AlterTable
ALTER TABLE "MarketplaceListing" ADD COLUMN     "bedSize" TEXT,
ADD COLUMN     "district" TEXT,
ADD COLUMN     "features" TEXT[],
ADD COLUMN     "floor" TEXT,
ADD COLUMN     "houseNumber" TEXT,
ADD COLUMN     "objectType" TEXT,
ADD COLUMN     "pets" TEXT,
ADD COLUMN     "postalCode" TEXT,
ADD COLUMN     "rentalTypes" TEXT[],
ADD COLUMN     "showAddress" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "smoking" TEXT,
ADD COLUMN     "street" TEXT,
ADD COLUMN     "telegramEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "telegramUsername" TEXT,
ADD COLUMN     "unitType" TEXT,
ADD COLUMN     "whatsappEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "whatsappPhone" TEXT;

-- CreateTable
CREATE TABLE "MarketplaceImage" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "thumbKey" TEXT NOT NULL,
    "originalKey" TEXT,
    "crop" JSONB,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarketplaceImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MarketplaceImage_storageKey_key" ON "MarketplaceImage"("storageKey");

-- CreateIndex
CREATE INDEX "MarketplaceImage_listingId_sortOrder_idx" ON "MarketplaceImage"("listingId", "sortOrder");

-- AddForeignKey
ALTER TABLE "MarketplaceImage" ADD CONSTRAINT "MarketplaceImage_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "MarketplaceListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

