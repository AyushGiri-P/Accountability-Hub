import type { Member, Project } from "./domain";

export type MemberFairness = {
  member: Member;
  assignedPoints: number;
  assignedPercent: number;
  verifiedPoints: number;
  contributionPercent: number;
  meetsMinimum: boolean;
};

export type ProjectFairness = {
  totalEffortPoints: number;
  totalVerifiedPoints: number;
  minimumContributionPercent: number;
  members: MemberFairness[];
  belowMinimum: MemberFairness[];
};

export type FairnessReport = {
  project: Project;
  fairness: ProjectFairness;
};

export type Commitment = {
  id: string;
  title: string;
  detail: string;
  done: boolean;
};

export type WeeklyProgressPoint = {
  day: string;
  progress: number;
};

export type DashboardTotals = {
  projects: number;
  tasks: number;
  members: number;
  contributions: number;
  pendingReviews: number;
};

export type DashboardAnalytics = {
  tasksCompleted: number;
  tasksCompletedToday: number;
  activeGoals: number;
  goalsInProgress: number;
  activeProjects: number;
  projectsWithUpcomingDeadline: number;
  streakDays: number;
  commitments: Commitment[];
  commitmentsCompleted: number;
  commitmentsTotal: number;
  weeklyProgress: WeeklyProgressPoint[];
  totals: DashboardTotals;
};
