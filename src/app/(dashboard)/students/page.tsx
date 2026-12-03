import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import {
  ExpandableForm,
  LoadingPanel,
  PageHeader,
  SubmitButton,
} from "@/components/shared";
import { InvitationForm, StudentForm, StudentList } from "@/components/students";
import { Badge, Card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { formatDate } from "@/lib/utils/dates";
import { revokeInvitationAction } from "@/modules/invitations/invitation.actions";
import { listInvitations } from "@/modules/invitations";
import { createStudentAction } from "@/modules/students";
import { listStudents } from "@/modules/students";

export const metadata: Metadata = { title: "Students" };

export default function StudentsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="People"
        description="Manage institution roles and project access. Visibility is scoped to your permissions."
      />

      <Suspense fallback={<LoadingPanel rows={4} />}>
        <StudentsContent />
      </Suspense>
    </div>
  );
}

async function StudentsContent() {
  await connection();
  const user = await requireUser();

  const canCreate = hasPermission(user.role, "student:create");
  const canUpdate = hasPermission(user.role, "student:update");
  const canDelete = hasPermission(user.role, "student:delete");
  const canInvite = hasPermission(user.role, "invitation:create");

  const [students, invitations] = await Promise.all([
    listStudents(),
    canInvite ? listInvitations() : Promise.resolve([]),
  ]);

  return (
    <>
      {canCreate ? (
        <ExpandableForm
          title="Add a user"
          description="Create a student or faculty account. Administrators can only be created by the owner."
          triggerLabel="Add user"
        >
          <StudentForm action={createStudentAction} actorRole={user.role} />
        </ExpandableForm>
      ) : null}

      {canInvite ? (
        <Card className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Invitations
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Invitations grant a single-use, expiring faculty or student role in
              this institution. The raw token is shown once.
            </p>
          </div>

          <InvitationForm />

          {invitations.length > 0 ? (
            <ul className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              {invitations.map((invitation) => {
                const expired =
                  !invitation.usedAt && new Date(invitation.expiresAt) < new Date();
                return (
                  <li
                    key={invitation.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800 dark:text-white">
                        {invitation.email}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {invitation.role} · expires {formatDate(invitation.expiresAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {invitation.usedAt ? (
                        <Badge tone="green">Used</Badge>
                      ) : expired ? (
                        <Badge tone="red">Expired</Badge>
                      ) : (
                        <Badge tone="amber">Pending</Badge>
                      )}
                      {!invitation.usedAt ? (
                        <form action={revokeInvitationAction}>
                          <input type="hidden" name="id" value={invitation.id} />
                          <SubmitButton
                            variant="ghost"
                            className="px-2 py-1 text-xs text-red-600"
                          >
                            Revoke
                          </SubmitButton>
                        </form>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </Card>
      ) : null}

      <StudentList
        students={students}
        currentUserId={user.id}
        actorRole={user.role}
        canUpdate={canUpdate}
        canDelete={canDelete}
      />
    </>
  );
}
