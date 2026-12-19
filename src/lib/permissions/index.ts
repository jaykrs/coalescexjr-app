import type { Role } from "@prisma/client";

export const PERMISSIONS = [
  "users:manage",
  "roles:manage",
  "settings:manage",
  "cms:manage",
  "courses:manage",
  "courses:author",
  "cohorts:manage",
  "enrollments:manage",
  "sessions:manage",
  "attendance:mark",
  "assignments:manage",
  "grades:write",
  "grades:release",
  "payments:view",
  "payments:manage",
  "refunds:manage",
  "leads:manage",
  "reports:view",
  "reports:export",
  "audit:view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL: Permission[] = [...PERMISSIONS];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  SUPER_ADMIN: ALL,
  ADMIN: ALL.filter((p) => p !== "roles:manage" && p !== "settings:manage"),
  CONTENT_EDITOR: ["cms:manage"],
  INSTRUCTOR: ["courses:author", "sessions:manage", "attendance:mark", "assignments:manage", "grades:write", "grades:release"],
  STUDENT: [],
  PARENT: [],
  SUPPORT: ["leads:manage"],
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export const PORTAL_HOME: Record<Role, string> = {
  SUPER_ADMIN: "/admin",
  ADMIN: "/admin",
  CONTENT_EDITOR: "/admin",
  SUPPORT: "/admin",
  INSTRUCTOR: "/instructor",
  STUDENT: "/student",
  PARENT: "/parent",
};

export const PORTAL_ROLES: Record<"admin" | "instructor" | "student" | "parent", readonly Role[]> = {
  admin: ["SUPER_ADMIN", "ADMIN", "CONTENT_EDITOR", "SUPPORT"],
  instructor: ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"],
  student: ["STUDENT"],
  parent: ["PARENT"],
};
