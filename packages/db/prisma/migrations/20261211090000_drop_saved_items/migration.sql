-- WP-45 (ADR-004): the product has no Saved feature. Drops the table and enum created in
-- 20261117130000_workspaces_and_saved; that migration is applied history and stays unchanged.
-- Saved items are visitor bookmarks only: no booking, payment, ledger or audit row refers to them.
--
-- Rollback: re-create the table, indexes and constraint exactly as in
-- 20261117130000_workspaces_and_saved (the rows are not recoverable).

DROP TABLE "saved_items";
DROP TYPE "SavedItemType";
