import path from 'node:path';

/**
 * Seeded demo accounts (packages/db/prisma/seed*.ts). The password is the synthetic one every
 * seeded account shares; it protects nothing outside a local or CI database.
 */
export const SEED_PASSWORD = 'Coastline123!';

export const ACCOUNTS = {
  admin: { username: 'admin', id: '00000000-0000-4000-8000-000000000001' },
  nusrat: { username: 'nusrat', id: '00000000-0000-4000-8000-000000000003' },
  tanvir: { username: 'tanvir', id: '00000000-0000-4000-8000-000000000004' },
  /** Desk staff assigned to Cox's Bazar (username from packages/db/data/users-roles.json). */
  rana: { username: 'rana.desk', id: '00000000-0000-4000-8000-000000000007' },
  /** Cox's Bazar photographers; each owns one photographer provider. */
  rafi: { username: 'rafi', id: '00000000-0000-4000-8000-000000000008' },
  nila: { username: 'nila', id: '00000000-0000-4000-8000-000000000009' },
} as const;

/**
 * `newTourist` is registered afresh by auth.setup.ts on every run, for journeys that per-account
 * limits would otherwise tie to earlier runs (a tourist may file five complaints an hour).
 */
export type Persona = keyof typeof ACCOUNTS | 'newTourist';

/** Signed-in browser state per persona, written by auth.setup.ts (gitignored). */
export function authFile(persona: Persona): string {
  return path.join(__dirname, '..', '.auth', `${persona}.json`);
}
