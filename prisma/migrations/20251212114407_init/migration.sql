-- CreateTable
CREATE TABLE "affiliates" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "commissionRate" REAL NOT NULL DEFAULT 20.0,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "clicks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "affiliateId" TEXT NOT NULL,
    "clickId" TEXT NOT NULL,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "utmTerm" TEXT,
    "utmContent" TEXT,
    "deviceFingerprint" TEXT,
    "userAgent" TEXT,
    "screenResolution" TEXT,
    "language" TEXT,
    "platform" TEXT,
    "ipAddress" TEXT,
    "country" TEXT,
    "region" TEXT,
    "city" TEXT,
    "referrerUrl" TEXT,
    "landingUrl" TEXT,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "clicks_affiliateId_fkey" FOREIGN KEY ("affiliateId") REFERENCES "affiliates" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "conversions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "affiliateId" TEXT NOT NULL,
    "clickId" TEXT,
    "type" TEXT NOT NULL,
    "planName" TEXT,
    "planPrice" REAL,
    "revenue" REAL NOT NULL DEFAULT 0.0,
    "commission" REAL NOT NULL DEFAULT 0.0,
    "userId" TEXT,
    "metadata" JSONB,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "conversions_affiliateId_fkey" FOREIGN KEY ("affiliateId") REFERENCES "affiliates" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "conversions_clickId_fkey" FOREIGN KEY ("clickId") REFERENCES "clicks" ("clickId") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token" TEXT NOT NULL,
    "affiliateId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "affiliates_email_key" ON "affiliates"("email");

-- CreateIndex
CREATE UNIQUE INDEX "clicks_clickId_key" ON "clicks"("clickId");

-- CreateIndex
CREATE INDEX "clicks_affiliateId_idx" ON "clicks"("affiliateId");

-- CreateIndex
CREATE INDEX "clicks_clickId_idx" ON "clicks"("clickId");

-- CreateIndex
CREATE INDEX "clicks_timestamp_idx" ON "clicks"("timestamp");

-- CreateIndex
CREATE INDEX "conversions_affiliateId_idx" ON "conversions"("affiliateId");

-- CreateIndex
CREATE INDEX "conversions_clickId_idx" ON "conversions"("clickId");

-- CreateIndex
CREATE INDEX "conversions_type_idx" ON "conversions"("type");

-- CreateIndex
CREATE INDEX "conversions_timestamp_idx" ON "conversions"("timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_token_idx" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_affiliateId_idx" ON "sessions"("affiliateId");
