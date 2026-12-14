import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const ORGANIZATION = "اداره کل آموزش و پرورش استان همدان";
const SUPERUSER_CODE = "000000";
const DEFAULT_PASSWORD = "123456";

const SECTIONS = [
  "ریاست (رئیس اداره حراست)",
  "حفاظت پرسنلی و دانش آموزی",
  "حفاظت اسناد و آی تی",
  "حفاظت فیزیکی و پدافند غیرعامل",
];

async function main() {
  const legacy = await prisma.department.findUnique({ where: { name: "واحد حراست" } });
  const current = await prisma.department.findUnique({ where: { name: "اداره حراست" } });
  if (legacy && !current) {
    await prisma.department.update({ where: { id: legacy.id }, data: { name: "اداره حراست" } });
  }

  const department = await prisma.department.upsert({
    where: { name: "اداره حراست" },
    update: { subtitle: ORGANIZATION, isActive: true },
    create: { name: "اداره حراست", subtitle: ORGANIZATION },
  });

  for (const name of SECTIONS) {
    await prisma.section.upsert({
      where: { departmentId_name: { departmentId: department.id, name } },
      update: { isActive: true },
      create: { departmentId: department.id, name },
    });
  }

  const existing = await prisma.user.findUnique({ where: { personnelCode: SUPERUSER_CODE } });
  if (existing) {
    // Never overwrite a changed superuser password on re-seed.
    await prisma.user.update({
      where: { id: existing.id },
      data: { role: "SUPERUSER", isActive: true, departmentId: department.id },
    });
    console.log(`Superuser already present: ${SUPERUSER_CODE}`);
  } else {
    await prisma.user.create({
      data: {
        personnelCode: SUPERUSER_CODE,
        fullName: "مدیر سیستم",
        passwordHash: await bcrypt.hash(DEFAULT_PASSWORD, 10),
        role: "SUPERUSER",
        departmentId: department.id,
      },
    });
    console.log(`Superuser created: ${SUPERUSER_CODE} / ${DEFAULT_PASSWORD}`);
  }

  console.log(`Seeded department «${department.name}» with ${SECTIONS.length} sections.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
