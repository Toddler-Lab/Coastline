-- Forward-only; retain this account and its postings on rollback.
-- Separate migration so PostgreSQL commits the enum value before it is used.
ALTER TYPE "LedgerAccount" ADD VALUE 'LEGACY_CLEARING';
