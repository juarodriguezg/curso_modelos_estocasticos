-- CreateEnum
CREATE TYPE "ChapterProcessStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'OPEN', 'ASSIGNED', 'CLOSED');

-- CreateEnum
CREATE TYPE "CandidateStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AssignmentOutcome" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('PENDING', 'SENDING', 'SENT', 'ERROR');

-- CreateTable
CREATE TABLE "Material" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Chapter" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startPage" INTEGER NOT NULL,
    "endPage" INTEGER NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Chapter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseReading" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChapterProcess" (
    "id" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL DEFAULT 1,
    "status" "ChapterProcessStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "openUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChapterProcess_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChapterCandidate" (
    "id" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "status" "CandidateStatus" NOT NULL DEFAULT 'PENDING',
    "turnExpiresAt" TIMESTAMP(3),
    "respondedAt" TIMESTAMP(3),
    "respondedVia" TEXT,

    CONSTRAINT "ChapterCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChapterAssignment" (
    "id" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outcome" "AssignmentOutcome" NOT NULL DEFAULT 'PENDING',
    "outcomeAt" TIMESTAMP(3),

    CONSTRAINT "ChapterAssignment_pkey" PRIMARY KEY ("id")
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
    "status" "EmailStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "leaseUntil" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "EmailOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Chapter_materialId_idx" ON "Chapter"("materialId");

-- CreateIndex
CREATE UNIQUE INDEX "Chapter_materialId_name_key" ON "Chapter"("materialId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "CourseReading_courseId_key" ON "CourseReading"("courseId");

-- CreateIndex
CREATE INDEX "CourseReading_materialId_idx" ON "CourseReading"("materialId");

-- CreateIndex
CREATE INDEX "ChapterProcess_courseId_status_idx" ON "ChapterProcess"("courseId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ChapterProcess_chapterId_courseId_roundNumber_key" ON "ChapterProcess"("chapterId", "courseId", "roundNumber");

-- CreateIndex
CREATE INDEX "ChapterCandidate_studentId_idx" ON "ChapterCandidate"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "ChapterCandidate_processId_position_key" ON "ChapterCandidate"("processId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ChapterCandidate_processId_studentId_key" ON "ChapterCandidate"("processId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "ChapterAssignment_processId_key" ON "ChapterAssignment"("processId");

-- CreateIndex
CREATE INDEX "ChapterAssignment_studentId_idx" ON "ChapterAssignment"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "ReadingParticipant_courseId_userId_key" ON "ReadingParticipant"("courseId", "userId");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "EmailOutbox_status_leaseUntil_idx" ON "EmailOutbox"("status", "leaseUntil");

-- AddForeignKey
ALTER TABLE "Chapter" ADD CONSTRAINT "Chapter_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseReading" ADD CONSTRAINT "CourseReading_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseReading" ADD CONSTRAINT "CourseReading_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChapterProcess" ADD CONSTRAINT "ChapterProcess_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "Chapter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChapterProcess" ADD CONSTRAINT "ChapterProcess_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChapterCandidate" ADD CONSTRAINT "ChapterCandidate_processId_fkey" FOREIGN KEY ("processId") REFERENCES "ChapterProcess"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChapterCandidate" ADD CONSTRAINT "ChapterCandidate_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChapterAssignment" ADD CONSTRAINT "ChapterAssignment_processId_fkey" FOREIGN KEY ("processId") REFERENCES "ChapterProcess"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChapterAssignment" ADD CONSTRAINT "ChapterAssignment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingParticipant" ADD CONSTRAINT "ReadingParticipant_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingParticipant" ADD CONSTRAINT "ReadingParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

