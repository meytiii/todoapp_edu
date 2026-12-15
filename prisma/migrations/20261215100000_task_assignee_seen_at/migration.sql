-- First time a group-task member opened the task, for the "who has seen it" report.
ALTER TABLE "TaskAssignee" ADD COLUMN "seenAt" DATETIME;
