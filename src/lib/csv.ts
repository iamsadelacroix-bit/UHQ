import Papa from "papaparse";
import { applyCategoryRules, importHash } from "./money";
import type { CategoryRule, Transaction } from "./types";

export interface CsvMapping {
  date: string;
  description: string;
  amount?: string;
  debit?: string;
  credit?: string;
  account?: string;
}

export interface ParsedRow {
  date: string;
  description: string;
  amount: number;
  account: string;
}

function normalizeDate(value: string): string | null {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const mdy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (mdy) {
    const year = mdy[3].length === 2 ? `20${mdy[3]}` : mdy[3];
    return `${year}-${mdy[1].padStart(2, "0")}-${mdy[2].padStart(2, "0")}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return null;
}

function parseAmount(value: string): number | null {
  const cleaned = value.replace(/[$,\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (!cleaned) return null;
  const amount = Number(cleaned);
  return Number.isFinite(amount) ? amount : null;
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const result = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
  const headers = result.meta.fields ?? [];
  return { headers, rows: result.data };
}

export function guessMapping(headers: string[]): CsvMapping {
  const find = (...names: string[]) =>
    headers.find((header) => names.some((name) => header.toLowerCase().includes(name))) ?? "";
  return {
    date: find("date", "posted"),
    description: find("description", "memo", "name", "payee"),
    amount: find("amount"),
    debit: find("debit", "withdrawal"),
    credit: find("credit", "deposit"),
    account: find("account"),
  };
}

export function mapRows(rows: Record<string, string>[], mapping: CsvMapping): { parsed: ParsedRow[]; errors: string[] } {
  const parsed: ParsedRow[] = [];
  const errors: string[] = [];
  rows.forEach((row, index) => {
    const date = normalizeDate(row[mapping.date] ?? "");
    const description = (row[mapping.description] ?? "").trim();
    let amount: number | null = null;
    if (mapping.amount && row[mapping.amount]) amount = parseAmount(row[mapping.amount]);
    else {
      const debit = mapping.debit ? parseAmount(row[mapping.debit] ?? "") : null;
      const credit = mapping.credit ? parseAmount(row[mapping.credit] ?? "") : null;
      if (debit) amount = -Math.abs(debit);
      else if (credit) amount = Math.abs(credit);
    }
    if (!date || !description || amount == null) {
      errors.push(`Row ${index + 2} could not be read.`);
      return;
    }
    parsed.push({
      date,
      description,
      amount,
      account: mapping.account ? row[mapping.account] ?? "" : "",
    });
  });
  return { parsed, errors };
}

export function dedupeImport(
  rows: ParsedRow[],
  existing: Transaction[],
  rules: CategoryRule[],
  accountId: string | null,
): { added: Omit<Transaction, "id" | "updated_at">[]; skipped: number } {
  const seen = new Set(existing.map((tx) => tx.import_hash));
  const added: Omit<Transaction, "id" | "updated_at">[] = [];
  let skipped = 0;
  for (const row of rows) {
    const hash = importHash(row.account || accountId || "account", row.date, row.amount, row.description);
    if (seen.has(hash)) {
      skipped += 1;
      continue;
    }
    seen.add(hash);
    added.push({
      account_id: accountId,
      date: row.date,
      description: row.description,
      amount: row.amount,
      category: row.amount > 0 ? "Income" : applyCategoryRules(row.description, rules),
      pending: false,
      source: "csv",
      import_hash: hash,
      plaid_transaction_id: null,
    });
  }
  return { added, skipped };
}
