import type { PlaytestLike } from "./playtest-records";

export const PLAYTEST_LEDGER_SCHEMA_VERSION = "mancha-project-playtest-ledger-v1";
export const PLAYTEST_ATTESTATION_VERSION = "human-internal-playtest-v1";
export const PLAYTEST_LEDGER_MAXIMUM = 10;

export type PlaytestLedgerRecord = {
  sessionId: string;
  bundle: PlaytestLike;
  contentHash: string;
  attestationVersion: typeof PLAYTEST_ATTESTATION_VERSION;
  importedAt: string;
};

export type PlaytestLedgerResponse = {
  schemaVersion: typeof PLAYTEST_LEDGER_SCHEMA_VERSION;
  persistence: "project_d1";
  identity: "anonymous_session_without_account";
  maximumRecords: typeof PLAYTEST_LEDGER_MAXIMUM;
  attestationRequired: true;
  records: PlaytestLedgerRecord[];
  importSummary?: {
    accepted: number;
    duplicates: number;
    conflicts: number;
    invalid: number;
    overflow: number;
  };
};
