import type { Role } from "@prisma/client";

// Kept out of lib/auth.ts so client components can import labels without pulling
// in server-only session code.
export const ROLE_LABELS: Record<Role, string> = {
  SUPERUSER: "مدیر سیستم",
  DEPARTMENT_HEAD: "رئیس اداره",
  SECTION_HEAD: "کارشناس مسئول",
  SPECIALIST: "کارشناس",
};

export type PickerPerson = {
  id: string;
  fullName: string;
  role: Role;
  sectionName: string | null;
};

export function toPickerPeople(
  users: { id: string; fullName: string; role: Role; section: { name: string } | null }[],
): PickerPerson[] {
  return users.map((user) => ({
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    sectionName: user.section?.name ?? null,
  }));
}
