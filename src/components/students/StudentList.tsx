import { Users } from "lucide-react";

import { EmptyState, SubmitButton } from "@/components/shared";
import { Badge, Card } from "@/components/ui";
import { formatDate } from "@/lib/utils/dates";
import { initials } from "@/lib/utils/strings";
import {
  deleteStudentAction,
  updateStudentAction,
} from "@/modules/students/student.actions";
import type { Member, MemberRole } from "@/types";

import { StudentForm } from "./StudentForm";

const ROLE_TONE: Record<MemberRole, "red" | "blue" | "neutral"> = {
  Owner: "red",
  Admin: "blue",
  Member: "neutral",
};

export type StudentListProps = {
  students: Member[];
  currentUserId: string;
};

/** Directory of workspace members with inline edit and removal. */
export function StudentList({ students, currentUserId }: StudentListProps) {
  if (students.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No students yet"
        description="Add the people who will collaborate on projects and submit contributions."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {students.map((student) => (
        <Card key={student.id} className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {initials(student.name)}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {student.name}
                  {student.id === currentUserId ? (
                    <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                      (you)
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {student.email}
                </p>
              </div>
            </div>
            <Badge tone={ROLE_TONE[student.role]}>{student.role}</Badge>
          </div>

          <p className="text-xs text-slate-400">
            Joined {formatDate(student.createdAt)}
          </p>

          <details>
            <summary className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white">
              Edit student
            </summary>
            <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <StudentForm action={updateStudentAction} student={student} />
              {student.id === currentUserId ? (
                <p className="mt-3 text-xs text-slate-400">
                  You cannot delete the account currently signed in.
                </p>
              ) : (
                <form action={deleteStudentAction} className="mt-3">
                  <input type="hidden" name="id" value={student.id} />
                  <SubmitButton variant="danger" className="w-full py-1.5 text-xs">
                    Remove student
                  </SubmitButton>
                </form>
              )}
            </div>
          </details>
        </Card>
      ))}
    </div>
  );
}