import "server-only";

export {
  createInstitution,
  getInstitution,
  listInstitutions,
  transferOwnership,
  updateInstitution,
} from "./institution.service";
export {
  transferOwnershipAction,
  updateInstitutionAction,
} from "./institution.actions";
