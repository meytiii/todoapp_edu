import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, PlayCircle, RotateCcw, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { assignableUsers } from "@/lib/rbac";
import { getTaskForUser, isOverdue, TYPE_LABELS } from "@/lib/tasks";
import { formatJalali, formatJalaliDateTime, toFa } from "@/lib/jalali";
import { ROLE_LABELS, toPickerPeople } from "@/lib/roles";
import { workLogLock } from "@/lib/worklog";
import { addWorkLogAction } from "@/actions/worklogs";
import { setTaskStatusAction, updateAssigneesAction } from "@/actions/tasks";
import { ActionForm } from "@/components/action-form";
import { AssigneePicker } from "@/components/assignee-picker";
import { AttachmentList } from "@/components/attachment-list";
import { FileDropzone } from "@/components/file-dropzone";
import { SeenTracker } from "@/components/seen-tracker";
import { StatusStepper } from "@/components/status-stepper";
import { WorkLogItem } from "@/components/work-log-item";
import {
  btn,
  input,
  label,
  OverdueBadge,
  PageHeader,
  PriorityBadge,
  StatusBadge,
} from "@/components/ui";

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser();
  const { id } = await params;
  const result = await getTaskForUser(id, actor);
  if (!result) notFound();

  const { task, caps } = result;
  const overdue = isOverdue(task);
  const myAssignment = task.assignees.find((a) => a.userId === actor.id);
  const allowed = caps.editAssignees ? toPickerPeople(await assignableUsers(actor)) : [];
  const allowedIds = new Set(allowed.map((person) => person.id));
  const currentIds = task.assignees.map((a) => a.userId);
  const lockedIds = currentIds.filter((userId) => !allowedIds.has(userId));
  const pickerPeople = [
    ...allowed,
    ...task.assignees
      .filter((a) => !allowedIds.has(a.userId))
      .map((a) => ({
        id: a.user.id,
        fullName: a.user.fullName,
        role: a.user.role,
        sectionName: a.user.section?.name ?? null,
      })),
  ];

  const contributions = new Map<string, { name: string; count: number; last: Date }>();
  for (const log of task.workLogs) {
    const current = contributions.get(log.author.id);
    contributions.set(log.author.id, {
      name: log.author.fullName,
      count: (current?.count ?? 0) + 1,
      last: current && current.last > log.createdAt ? current.last : log.createdAt,
    });
  }

  return (
    <div>
      {myAssignment && !myAssignment.seenAt ? <SeenTracker taskId={task.id} /> : null}
      <Link href="/tasks" className="mb-4 inline-flex items-center gap-1 text-[0.8125rem] text-text/50 hover:text-text">
        <ArrowRight size={13} aria-hidden />
        بازگشت به کارها
      </Link>

      <div className={`mb-6 rounded-[8px] border border-line bg-surface p-5 ${overdue ? "overdue-alarm" : ""}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[1.375rem] font-bold text-text">{task.title}</h1>
              <span className="inline-flex h-[24px] items-center rounded-full border border-line bg-head px-2.5 text-[0.8125rem] text-text/70">
                {TYPE_LABELS[task.type]}
              </span>
              {overdue ? <OverdueBadge /> : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <PriorityBadge priority={task.priority} />
              <StatusBadge status={task.status} />
            </div>
          </div>
          {caps.editDetails ? (
            <Link href={`/tasks/${task.id}/edit`} className={btn.secondary}>
              ویرایش کار
            </Link>
          ) : null}
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-2 border-t border-line pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-[0.8125rem] text-text/45">مهلت انجام</dt>
            <dd className="text-text">{formatJalali(task.dueDate)}</dd>
          </div>
          <div>
            <dt className="text-[0.8125rem] text-text/45">بخش</dt>
            <dd className="text-text">{task.section?.name ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-[0.8125rem] text-text/45">ایجاد کننده</dt>
            <dd className="text-text">{task.creator.fullName}</dd>
          </div>
          <div>
            <dt className="text-[0.8125rem] text-text/45">تاریخ ایجاد</dt>
            <dd className="text-text">{formatJalaliDateTime(task.createdAt)}</dd>
          </div>
          {task.status === "COMPLETED" ? (
            <>
              <div>
                <dt className="text-[0.8125rem] text-text/45">تکمیل توسط</dt>
                <dd className="text-text">{task.completedBy?.fullName ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-[0.8125rem] text-text/45">تاریخ تکمیل</dt>
                <dd className="text-text">{formatJalaliDateTime(task.completedAt)}</dd>
              </div>
            </>
          ) : null}
        </dl>

        <div className="mt-4 border-t border-line pt-4">
          <StatusStepper status={task.status} />
        </div>

        {caps.complete ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            {task.status !== "IN_PROGRESS" ? (
              <form action={setTaskStatusAction}>
                <input type="hidden" name="id" value={task.id} />
                <input type="hidden" name="status" value="IN_PROGRESS" />
                <button type="submit" className={btn.secondary}>
                  <PlayCircle size={14} aria-hidden />
                  شروع کار
                </button>
              </form>
            ) : null}
            {task.status !== "COMPLETED" ? (
              <form action={setTaskStatusAction}>
                <input type="hidden" name="id" value={task.id} />
                <input type="hidden" name="status" value="COMPLETED" />
                <button type="submit" className={btn.primary}>
                  <CheckCircle2 size={14} aria-hidden />
                  ثبت انجام کار
                </button>
              </form>
            ) : null}
            {task.status !== "TODO" ? (
              <form action={setTaskStatusAction}>
                <input type="hidden" name="id" value={task.id} />
                <input type="hidden" name="status" value="TODO" />
                <button type="submit" className={btn.secondary}>
                  <RotateCcw size={14} aria-hidden />
                  بازگشت به انجام نشده
                </button>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-[8px] border border-line bg-surface p-5">
            <h2 className="mb-2 text-base font-bold text-text">شرح کار</h2>
            <p className="whitespace-pre-wrap text-sm leading-7 text-text">{task.description}</p>
            <AttachmentList attachments={task.attachments} />
          </section>

          {task.type === "GROUP" ? (
            <section className="rounded-[8px] border border-line bg-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-text">گزارش اقدامات و زحمات</h2>
                <span className="text-[0.8125rem] text-text/45">{toFa(task.workLogs.length)} گزارش</span>
              </div>

              {caps.addWorkLog ? (
                <ActionForm action={addWorkLogAction} submitLabel="ثبت گزارش" className="mb-6">
                  <input type="hidden" name="taskId" value={task.id} />
                  <label className={label} htmlFor="body">
                    شرح اقدامات
                  </label>
                  <textarea id="body" name="body" rows={4} className={input} required />
                  <div className="mt-3">
                    <FileDropzone id="worklog-attachments" label="پیوست (اختیاری)" />
                  </div>
                </ActionForm>
              ) : null}

              {task.workLogs.length === 0 ? (
                <p className="rounded-[6px] border border-dashed border-line px-4 py-6 text-center text-[0.8125rem] text-text/45">
                  هنوز گزارشی ثبت نشده است.
                </p>
              ) : (
                <ul className="space-y-3">
                  {task.workLogs.map((log) => {
                    const lock = workLogLock(log.createdAt);
                    return (
                      <WorkLogItem
                        key={log.id}
                        id={log.id}
                        body={log.body}
                        authorName={log.author.fullName}
                        createdAtLabel={formatJalaliDateTime(log.createdAt)}
                        updatedLabel={
                          log.updatedAt.getTime() - log.createdAt.getTime() > 1000
                            ? formatJalaliDateTime(log.updatedAt)
                            : null
                        }
                        remainingMs={lock.remainingMs}
                        canEdit={log.authorId === actor.id && caps.addWorkLog}
                        attachments={log.attachments.map((attachment) => ({
                          id: attachment.id,
                          originalName: attachment.originalName,
                          size: attachment.size,
                        }))}
                      />
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}
        </div>

        <div className="space-y-6">
          <section className="rounded-[8px] border border-line bg-surface p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-text">
              <Users size={15} aria-hidden />
              {task.type === "GROUP" ? "اعضای کار گروهی" : "مسئول کار"}
            </h2>
            <ul className="divide-y divide-line">
              {task.assignees.map((assignee) => (
                <li key={assignee.userId} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <p className="text-sm text-text">{assignee.user.fullName}</p>
                    <p className="text-xs text-text/45">
                      {ROLE_LABELS[assignee.user.role]}
                      {assignee.user.section ? ` · ${assignee.user.section.name}` : ""}
                    </p>
                    {caps.viewSeenAt ? (
                      <p className="mt-0.5 text-[0.6875rem]">
                        {assignee.seenAt ? (
                          <span className="text-text/40">
                            مشاهده: {formatJalaliDateTime(assignee.seenAt)}
                          </span>
                        ) : (
                          <span className="text-gold">مشاهده نشده</span>
                        )}
                      </p>
                    ) : null}
                  </div>
                  {task.type === "GROUP" ? (
                    <span className="text-xs text-text/45">
                      {toFa(contributions.get(assignee.user.id)?.count ?? 0)} گزارش
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>

            {caps.editAssignees ? (
              <details className="mt-4">
                <summary className={`${btn.secondary} w-full cursor-pointer list-none justify-center`}>
                  مدیریت اعضا
                </summary>
                <div className="mt-3">
                  <ActionForm action={updateAssigneesAction} submitLabel="ذخیره اعضا">
                    <input type="hidden" name="id" value={task.id} />
                    <AssigneePicker
                      people={pickerPeople}
                      defaultSelected={currentIds}
                      lockedIds={lockedIds}
                      single={task.type === "SOLO"}
                    />
                  </ActionForm>
                </div>
              </details>
            ) : null}
          </section>

          {task.type === "GROUP" && contributions.size > 0 ? (
            <section className="rounded-[8px] border border-line bg-surface p-5">
              <h2 className="mb-3 text-base font-bold text-text">سهم اعضا</h2>
              <ul className="divide-y divide-line">
                {[...contributions.entries()].map(([userId, value]) => (
                  <li key={userId} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="text-text">{value.name}</span>
                    <span className="text-[0.8125rem] text-text/50">
                      {toFa(value.count)} گزارش · آخرین {formatJalaliDateTime(value.last)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
