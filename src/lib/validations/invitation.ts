import { z } from "zod";
import { INSTITUTION_ROLES } from "@/types/enums";
import { uuidSchema } from "./common";

export const invitableRoleSchema = z.enum(["FACULTY", "STUDENT"]);

export const createInvitationSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  role: invitableRoleSchema,
  // Ignored: invitations always target the actor's institution.
  institutionId: uuidSchema.nullable().optional(),
});

export const revokeInvitationSchema = z.object({ id: uuidSchema });

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16).max(200),
  email: z.string().trim().toLowerCase().email(),
});

/** Roles that may never be granted through public registration or invitation. */
export const PRIVILEGED_ROLES = INSTITUTION_ROLES.filter(
  (role) => role === "OWNER" || role === "ADMIN"
);

export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;
