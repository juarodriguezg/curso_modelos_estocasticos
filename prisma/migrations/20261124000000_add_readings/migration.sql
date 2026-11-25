-- CreateEnum
CREATE TYPE "ReadingStatus" AS ENUM ('SCHEDULED', 'ACTIVE', 'OPEN', 'ASSIGNED', 'CLOSED', 'CANCELLED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "CandidateStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AssignmentOutcome" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('PENDING', 'SENDING', 'SENT', 'ERROR');

-- CreateTable
CREATE TABLE "CourseReading" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "bookName" TEXT NOT NULL,
    "bookUrl" TEXT NOT NULL,
    "passagesUrl" TEXT,
    "guidelinesUrl" TEXT,
    "groupEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reading" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "drawAt" TIMESTAMP(3) NOT NULL,
    "winnerDeadline" TIMESTAMP(3) NOT NULL,
    "eligible1Deadline" TIMESTAMP(3) NOT NULL,
    "eligible2Deadline" TIMESTAMP(3) NOT NULL,
    "deliveryAt" TIMESTAMP(3) NOT NULL,
    "guideSubject" TEXT,
    "guideDocUrl" TEXT,
    "status" "ReadingStatus" NOT NULL DEFAULT 'SCHEDULED',
    "launchedAt" TIMESTAMP(3),
    "openedAt" TIMESTAMP(3),
    "openUntil" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "assignedToId" TEXT,
    "assignedAt" TIMESTAMP(3),
    "outcome" "AssignmentOutcome",
    "outcomeAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReadingCandidate" (
    "id" TEXT NOT NULL,
    "readingId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "status" "CandidateStatus" NOT NULL DEFAULT 'PENDING',
    "notifiedAt" TIMESTAMP(3),
    "respondedAt" TIMESTAMP(3),
    "respondedVia" TEXT,

    CONSTRAINT "ReadingCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReadingEvent" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "readingId" TEXT,
    "type" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReadingParticipant" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "lastParticipationAt" TIMESTAMP(3),
    "lastRecoveryOn" DATE,
    "rejectedCount" INTEGER NOT NULL DEFAULT 0,
    "completedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ReadingParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailOutbox" (
    "id" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "bcc" TEXT,
    "subject" TEXT NOT NULL,
    "html" TEXT NOT NULL,
    "docUrl" TEXT,
    "status" "EmailStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "leaseUntil" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "EmailOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CourseReading_courseId_key" ON "CourseReading"("courseId");

-- CreateIndex
CREATE INDEX "Reading_courseId_status_idx" ON "Reading"("courseId", "status");

-- CreateIndex
CREATE INDEX "Reading_status_drawAt_idx" ON "Reading"("status", "drawAt");

-- CreateIndex
CREATE INDEX "ReadingCandidate_studentId_idx" ON "ReadingCandidate"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "ReadingCandidate_readingId_position_key" ON "ReadingCandidate"("readingId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ReadingCandidate_readingId_studentId_key" ON "ReadingCandidate"("readingId", "studentId");

-- CreateIndex
CREATE INDEX "ReadingEvent_courseId_createdAt_idx" ON "ReadingEvent"("courseId", "createdAt");

-- CreateIndex
CREATE INDEX "ReadingEvent_readingId_idx" ON "ReadingEvent"("readingId");

-- CreateIndex
CREATE UNIQUE INDEX "ReadingParticipant_courseId_userId_key" ON "ReadingParticipant"("courseId", "userId");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "EmailOutbox_status_leaseUntil_idx" ON "EmailOutbox"("status", "leaseUntil");

-- AddForeignKey
ALTER TABLE "CourseReading" ADD CONSTRAINT "CourseReading_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reading" ADD CONSTRAINT "Reading_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reading" ADD CONSTRAINT "Reading_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingCandidate" ADD CONSTRAINT "ReadingCandidate_readingId_fkey" FOREIGN KEY ("readingId") REFERENCES "Reading"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingCandidate" ADD CONSTRAINT "ReadingCandidate_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingEvent" ADD CONSTRAINT "ReadingEvent_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingEvent" ADD CONSTRAINT "ReadingEvent_readingId_fkey" FOREIGN KEY ("readingId") REFERENCES "Reading"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingParticipant" ADD CONSTRAINT "ReadingParticipant_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingParticipant" ADD CONSTRAINT "ReadingParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

