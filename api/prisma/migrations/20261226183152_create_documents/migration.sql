-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('DRAFT', 'PENDING_RECEIPT', 'RECEIVED');

-- CreateEnum
CREATE TYPE "DocumentMovementType" AS ENUM (
    'CREATED',
    'SENT',
    'RECEIVED',
    'FORWARDED',
    'RETURNED'
);

-- CreateTable
CREATE TABLE
    "documents" (
        "id" SERIAL NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT,
        "storagePath" TEXT NOT NULL,
        "fileName" TEXT NOT NULL,
        "mimeType" TEXT NOT NULL,
        "sizeBytes" INTEGER NOT NULL,
        "status" "DocumentStatus" NOT NULL DEFAULT 'DRAFT',
        "createdById" INTEGER NOT NULL,
        "originSectorId" INTEGER NOT NULL,
        "currentSectorId" INTEGER NOT NULL,
        "version" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "document_movements" (
        "id" SERIAL NOT NULL,
        "documentId" INTEGER NOT NULL,
        "actorId" INTEGER NOT NULL,
        "fromSectorId" INTEGER,
        "toSectorId" INTEGER NOT NULL,
        "type" "DocumentMovementType" NOT NULL,
        "notes" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "document_movements_pkey" PRIMARY KEY ("id")
    );

-- CreateIndex
CREATE UNIQUE INDEX "documents_storagePath_key" ON "documents" ("storagePath");

-- CreateIndex
CREATE INDEX "documents_createdById_idx" ON "documents" ("createdById");

-- CreateIndex
CREATE INDEX "documents_originSectorId_idx" ON "documents" ("originSectorId");

-- CreateIndex
CREATE INDEX "documents_currentSectorId_status_idx" ON "documents" ("currentSectorId", "status");

-- CreateIndex
CREATE INDEX "document_movements_documentId_createdAt_id_idx" ON "document_movements" ("documentId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "document_movements_actorId_idx" ON "document_movements" ("actorId");

-- CreateIndex
CREATE INDEX "document_movements_fromSectorId_idx" ON "document_movements" ("fromSectorId");

-- CreateIndex
CREATE INDEX "document_movements_toSectorId_idx" ON "document_movements" ("toSectorId");

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_originSectorId_fkey" FOREIGN KEY ("originSectorId") REFERENCES "sectors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_currentSectorId_fkey" FOREIGN KEY ("currentSectorId") REFERENCES "sectors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_movements" ADD CONSTRAINT "document_movements_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "documents" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_movements" ADD CONSTRAINT "document_movements_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_movements" ADD CONSTRAINT "document_movements_fromSectorId_fkey" FOREIGN KEY ("fromSectorId") REFERENCES "sectors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_movements" ADD CONSTRAINT "document_movements_toSectorId_fkey" FOREIGN KEY ("toSectorId") REFERENCES "sectors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Enable Row Level Security
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "document_movements" ENABLE ROW LEVEL SECURITY;