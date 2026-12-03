import "server-only";

export {
  createSession,
  destroySession,
  getCurrentUser,
  getSessionUserId,
  requireApiUser,
  requireUser,
  SESSION_COOKIE,
} from "./session";

export {
  actorCan,
  getAccessibleProjectIds,
  getActor,
  permissionsForRole,
  requireAnalyticsScope,
  requireAssignableStudent,
  requireInstitutionAccess,
  requireInstitutionMember,
  requirePermission,
  requireProjectAccess,
  requireRole,
  requireTaskAccess,
  type AnalyticsScope,
  type ProjectAccess,
  type TaskAccess,
} from "./authorization";

export {
  ALL_INSTITUTION_ROLES,
  ALL_PROJECT_ROLES,
  assignableRoles,
  can,
  canManageInstitutionRole,
  hasPermission,
  isInstitutionManager,
  isProjectManagerRole,
  PERMISSIONS,
  PROJECT_MANAGER_ROLES,
  ROLE_PERMISSIONS,
  type InstitutionRole,
  type Permission,
  type ProjectRole,
} from "./permissions";
