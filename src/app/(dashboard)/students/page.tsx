import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { ExpandableForm, LoadingPanel, PageHeader } from "@/components/shared";
import { StudentForm, StudentList } from "@/components/students";
import { requireUser } from "@/lib/auth";
import {
  createStudentAction,
  listStudents,
} from "@/modules/students";

export const metadata: Metadata = { title: "Students" };

export default function StudentsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        description="Manage the people in your workspace and their roles."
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
  const students = await listStudents(user.institutionId);

  return (
    <>
      <ExpandableForm
        title="Add a student"
        description="They can be assigned tasks and submit contributions immediately."
        triggerLabel="Add student"
      >
        <StudentForm action={createStudentAction} />
      </ExpandableForm>

      <StudentList students={students} currentUserId={user.id} />
    </>
  );
}