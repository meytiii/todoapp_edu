import { SignJWT } from "jose";
import { PrismaClient } from "@prisma/client";

// Temporary: mints a superuser session so the UI can be checked without the password.
async function main() {
  const prisma = new PrismaClient();
  const user = await prisma.user.findFirstOrThrow({ where: { role: "SUPERUSER" } });
  const token = await new SignJWT({ sub: user.id })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(new TextEncoder().encode(process.env.SESSION_SECRET));
  console.log(token);
  await prisma.$disconnect();
}

main();
