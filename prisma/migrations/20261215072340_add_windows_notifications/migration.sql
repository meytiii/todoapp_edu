-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "desktopDeliveredAt" DATETIME;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN "dueSoonNotifiedAt" DATETIME;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "personnelCode" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "departmentId" TEXT,
    "sectionId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notifyTokenVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "User_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_User" ("createdAt", "departmentId", "fullName", "id", "isActive", "passwordHash", "personnelCode", "role", "sectionId", "updatedAt") SELECT "createdAt", "departmentId", "fullName", "id", "isActive", "passwordHash", "personnelCode", "role", "sectionId", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_personnelCode_key" ON "User"("personnelCode");
CREATE INDEX "User_departmentId_role_idx" ON "User"("departmentId", "role");
CREATE INDEX "User_sectionId_role_idx" ON "User"("sectionId", "role");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Notification_userId_desktopDeliveredAt_createdAt_idx" ON "Notification"("userId", "desktopDeliveredAt", "createdAt");
