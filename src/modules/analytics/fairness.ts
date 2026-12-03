import type {
  Contribution,
  Member,
  MemberFairness,
  Project,
  ProjectFairness,
  Task,
} from "@/types";

/**
 * Pure contribution-fairness calculation.
 *
 * This function deliberately has no knowledge of the database or of any
 * integration. It works on the normalised domain objects only, which keeps the
 * rule ("every member should verify at least an equal share of the project's
 * effort points") unit-testable and reusable by the intelligence layer.
 */
export function calculateProjectFairness(
  project: Project,
  allMembers: Member[],
  allTasks: Task[],
  allContributions: Contribution[]
): ProjectFairness {
  const projectTasks = allTasks.filter((task) => task.projectId === project.id);

  // Only students are assignable and can submit work, so only students count
  // towards the fair share. Faculty supervisors on the project would otherwise
  // shrink everyone's minimum and appear as members who contributed nothing.
  const projectMembers = allMembers.filter(
    (member) => member.role === "STUDENT" && project.memberIds.includes(member.id)
  );
  const memberCount = projectMembers.length;

  const minimumContributionPercent = memberCount > 0 ? 100 / memberCount : 0;

  const totalEffortPoints = projectTasks.reduce(
    (total, task) => total + Math.max(0, task.effortPoints),
    0
  );

  // A task counts as verified when the member the task is assigned to has at
  // least one *approved* contribution for it. Contributions by other members
  // (or still pending review) do not count towards the assignee's share.
  const approvedTaskIds = new Set(
    allContributions
      .filter((contribution) => {
        const task = projectTasks.find((item) => item.id === contribution.taskId);
        return (
          contribution.projectId === project.id &&
          contribution.reviewStatus === "Approved" &&
          task !== undefined &&
          task.assignedTo === contribution.memberId
        );
      })
      .map((contribution) => contribution.taskId)
  );

  const members: MemberFairness[] = projectMembers.map((member) => {
    const assignedTasks = projectTasks.filter(
      (task) => task.assignedTo === member.id
    );

    const assignedPoints = assignedTasks.reduce(
      (total, task) => total + Math.max(0, task.effortPoints),
      0
    );

    const verifiedPoints = assignedTasks
      .filter((task) => approvedTaskIds.has(task.id))
      .reduce((total, task) => total + Math.max(0, task.effortPoints), 0);

    const assignedPercent =
      totalEffortPoints > 0 ? (assignedPoints / totalEffortPoints) * 100 : 0;

    const contributionPercent =
      totalEffortPoints > 0 ? (verifiedPoints / totalEffortPoints) * 100 : 0;

    return {
      member,
      assignedPoints,
      assignedPercent: Number(assignedPercent.toFixed(1)),
      verifiedPoints,
      contributionPercent: Number(contributionPercent.toFixed(1)),
      meetsMinimum: contributionPercent >= minimumContributionPercent,
    };
  });

  const totalVerifiedPoints = members.reduce(
    (total, member) => total + member.verifiedPoints,
    0
  );

  return {
    totalEffortPoints,
    totalVerifiedPoints,
    minimumContributionPercent,
    members,
    belowMinimum: members.filter((member) => !member.meetsMinimum),
  };
}
