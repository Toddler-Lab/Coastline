/**
 * Optional env-driven team/admin account bootstrapper.
 *
 * Reads SEED_TEAM_ACCOUNTS_JSON — a JSON array of objects:
 * [{ "username": "maruf", "name": "Md. Maruf Rayhan", "email": "maruf@example.com",
 *    "role": "ADMIN", "password": "...", "destinationSlugs": ["coxs-bazar"], "mustChangePassword": true }]
 *
 * Never commit real personal emails or production passwords to git.
 */
import process from 'node:process';
import { PrismaClient, type UserRole } from '../src/index';
import { upsertSeedUser } from './seed-utils';

interface TeamAccountInput {
  username: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  password?: string;
  mustChangePassword?: boolean;
  destinationSlugs?: string[];
}

export async function bootstrapTeamAccounts(prisma: PrismaClient): Promise<number> {
  const raw = process.env.SEED_TEAM_ACCOUNTS_JSON?.trim();
  if (!raw) return 0;

  let accounts: TeamAccountInput[];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error('SEED_TEAM_ACCOUNTS_JSON must be a JSON array');
    }
    accounts = parsed as TeamAccountInput[];
  } catch (err) {
    throw new Error(
      `Invalid SEED_TEAM_ACCOUNTS_JSON: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  let count = 0;
  for (const acc of accounts) {
    const user = await upsertSeedUser(prisma, {
      username: acc.username,
      name: acc.name,
      email: acc.email,
      phone: acc.phone ?? null,
      role: acc.role,
      password: acc.password,
      mustChangePassword: acc.mustChangePassword ?? true,
    });

    if (acc.role === 'DESK' && Array.isArray(acc.destinationSlugs)) {
      for (const slug of acc.destinationSlugs) {
        const dest = await prisma.destination.findUnique({
          where: { slug },
          select: { id: true },
        });
        if (dest) {
          await prisma.deskAssignment.upsert({
            where: { userId_destinationId: { userId: user.id, destinationId: dest.id } },
            update: {},
            create: { userId: user.id, destinationId: dest.id },
          });
        }
      }
    }
    count += 1;
  }
  return count;
}

if (require.main === module) {
  const prisma = new PrismaClient();
  bootstrapTeamAccounts(prisma)
    .then((count) => {
      console.log(`Bootstrapped ${count} team account(s) from SEED_TEAM_ACCOUNTS_JSON.`);
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
