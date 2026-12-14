-- CreateEnum
CREATE TYPE "Category" AS ENUM ('COMIDA', 'FRUTA', 'BEBIDA', 'REFRESCO', 'DULCE', 'BOTANA', 'PAPELERIA');

-- CreateEnum
CREATE TYPE "SummaryStatus" AS ENUM ('OPEN', 'CHARGED', 'PAID');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CODI', 'CASH');

-- CreateEnum
CREATE TYPE "ChargeKind" AS ENUM ('PUSH', 'QR');

-- CreateEnum
CREATE TYPE "ChargeOrigin" AS ENUM ('CLOSE', 'STORE', 'TUTOR');

-- CreateEnum
CREATE TYPE "ChargeStatus" AS ENUM ('PENDING', 'PAID', 'EXPIRED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "Store" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "schoolName" TEXT,
    "beneficiaryName" TEXT,
    "peyBankAccountId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Store_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tutor" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3),
    "consentVersion" TEXT,
    "isJury" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tutor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Child" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "grade" INTEGER NOT NULL,
    "group" TEXT NOT NULL DEFAULT 'A',
    "dailyLimit" DECIMAL(10,2) NOT NULL,
    "blockedCategories" "Category"[] DEFAULT ARRAY[]::"Category"[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Child_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "emoji" TEXT NOT NULL DEFAULT '🍽️',
    "category" "Category" NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "juryOnly" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "childId" TEXT NOT NULL,
    "summaryId" TEXT NOT NULL,
    "total" DECIMAL(10,2) NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT,
    "name" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "category" "Category" NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "qty" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailySummary" (
    "id" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "tutorId" TEXT NOT NULL,
    "dayKey" TEXT NOT NULL,
    "total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" "SummaryStatus" NOT NULL DEFAULT 'OPEN',
    "closedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "method" "PaymentMethod",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailySummary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Charge" (
    "id" TEXT NOT NULL,
    "summaryId" TEXT NOT NULL,
    "kind" "ChargeKind" NOT NULL,
    "origin" "ChargeOrigin" NOT NULL DEFAULT 'CLOSE',
    "amount" DECIMAL(10,2) NOT NULL,
    "concept" TEXT NOT NULL,
    "numRef" TEXT NOT NULL,
    "peyTransactionId" TEXT,
    "peyCodiId" TEXT,
    "peyQrId" TEXT,
    "qrString" TEXT,
    "expiresAt" TIMESTAMP(3),
    "status" "ChargeStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "duplicate" BOOLEAN NOT NULL DEFAULT false,
    "refundedAt" TIMESTAMP(3),
    "rawWebhook" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Charge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookEvent" (
    "id" TEXT NOT NULL,
    "peyEventId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tutor_accessToken_key" ON "Tutor"("accessToken");

-- CreateIndex
CREATE INDEX "Tutor_storeId_idx" ON "Tutor"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "Tutor_storeId_phone_key" ON "Tutor"("storeId", "phone");

-- CreateIndex
CREATE INDEX "Child_storeId_grade_idx" ON "Child"("storeId", "grade");

-- CreateIndex
CREATE INDEX "Child_tutorId_idx" ON "Child"("tutorId");

-- CreateIndex
CREATE INDEX "Product_storeId_active_idx" ON "Product"("storeId", "active");

-- CreateIndex
CREATE INDEX "Order_childId_createdAt_idx" ON "Order"("childId", "createdAt");

-- CreateIndex
CREATE INDEX "Order_summaryId_idx" ON "Order"("summaryId");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE INDEX "DailySummary_storeId_dayKey_idx" ON "DailySummary"("storeId", "dayKey");

-- CreateIndex
CREATE INDEX "DailySummary_tutorId_status_idx" ON "DailySummary"("tutorId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "DailySummary_tutorId_dayKey_key" ON "DailySummary"("tutorId", "dayKey");

-- CreateIndex
CREATE UNIQUE INDEX "Charge_peyTransactionId_key" ON "Charge"("peyTransactionId");

-- CreateIndex
CREATE UNIQUE INDEX "Charge_peyQrId_key" ON "Charge"("peyQrId");

-- CreateIndex
CREATE INDEX "Charge_summaryId_idx" ON "Charge"("summaryId");

-- CreateIndex
CREATE INDEX "Charge_status_expiresAt_idx" ON "Charge"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "WebhookEvent_peyEventId_key" ON "WebhookEvent"("peyEventId");

-- AddForeignKey
ALTER TABLE "Tutor" ADD CONSTRAINT "Tutor_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Child" ADD CONSTRAINT "Child_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Child" ADD CONSTRAINT "Child_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "Tutor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_childId_fkey" FOREIGN KEY ("childId") REFERENCES "Child"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_summaryId_fkey" FOREIGN KEY ("summaryId") REFERENCES "DailySummary"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailySummary" ADD CONSTRAINT "DailySummary_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailySummary" ADD CONSTRAINT "DailySummary_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "Tutor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Charge" ADD CONSTRAINT "Charge_summaryId_fkey" FOREIGN KEY ("summaryId") REFERENCES "DailySummary"("id") ON DELETE CASCADE ON UPDATE CASCADE;

