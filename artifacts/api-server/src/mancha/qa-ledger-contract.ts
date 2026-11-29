import type { QaRecordDraft } from "./qa-records";
import type { QaReviewStatus } from "./qa-logic";

export const QA_LEDGER_SCHEMA_VERSION = "mancha-project-qa-ledger-v1";

export const QA_PUZZLE_IDS = [
  "MC-XHC-S01-E01-SH001-R01",
  "MC-XHC-S01-E01-SH001-R02",
  "MC-XHC-S01-E01-SH001-R03",
  "MC-XHC-S01-E01-SH003-R01",
  "MC-XHC-S01-E01-SH003-R02",
  "MC-XHC-S01-E01-SH003-R03",
  "MC-XHC-S01-E01-SH005-R01",
  "MC-XHC-S01-E01-SH005-R02",
  "MC-XHC-S01-E01-SH005-R03",
] as const;

const QA_PUZZLE_ID_SET = new Set<string>(QA_PUZZLE_IDS);

export function isQaPuzzleId(value: unknown): value is typeof QA_PUZZLE_IDS[number] {
  return typeof value === "string" && QA_PUZZLE_ID_SET.has(value);
}

export type QaLedgerRecord = {
  puzzleId: string;
  draft: QaRecordDraft;
  reviewStatus: QaReviewStatus;
  revision: number;
  historyCount: number;
  updatedAt: string;
};

export type QaLedgerResponse = {
  schemaVersion: typeof QA_LEDGER_SCHEMA_VERSION;
  persistence: "project_d1";
  productionStateWriteAllowed: false;
  records: QaLedgerRecord[];
};
