import { createHash } from 'node:crypto';
import { MAX_MONEY } from '../../shared/utils/money.js';

/**
 * CSV import parsing + deduplication fingerprint (REC-011/012).
 * Pure module: no I/O. Spec rules enforced here: preview before confirm,
 * invalid rows reported by line (never silently dropped or invented),
 * reimport idempotent via a stable fingerprint per household+account.
 */
export interface ImportRow {
  line: number;
  date: string; // YYYY-MM-DD
  description: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number; // always positive; sign in the file decides the type
}

export interface ImportError {
  line: number;
  message: string;
}

export const MAX_IMPORT_ROWS = 1000;

const HEADER_ALIASES: Record<string, 'date' | 'description' | 'amount'> = {
  data: 'date', date: 'date',
  descricao: 'description', description: 'description', historico: 'description',
  valor: 'amount', amount: 'amount', value: 'amount',
};

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else current += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delimiter) { cells.push(current); current = ''; }
    else current += ch;
  }
  cells.push(current);
  return cells.map((c) => c.trim());
}

function parseDate(raw: string): string | null {
  let y: number, m: number, d: number;
  const br = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (br) { d = +br[1]; m = +br[2]; y = +br[3]; }
  else if (iso) { y = +iso[1]; m = +iso[2]; d = +iso[3]; }
  else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseAmount(raw: string): number | null {
  // Accept 1.234,56 / -25,90 / 25.90 / R$ 10,00
  const cleaned = raw.replace(/R\$\s*/i, '').trim();
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;
  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value === 0 || Math.abs(value) > MAX_MONEY) return null;
  return value;
}

export function parseImportCsv(csv: string): { rows: ImportRow[]; errors: ImportError[] } {
  const rows: ImportRow[] = [];
  const errors: ImportError[] = [];
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) return { rows, errors: [{ line: 1, message: 'Empty file' }] };

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const header = splitCsvLine(lines[0], delimiter).map(
    (h) => HEADER_ALIASES[h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')],
  );
  const idx = { date: header.indexOf('date'), description: header.indexOf('description'), amount: header.indexOf('amount') };
  if (idx.date < 0 || idx.description < 0 || idx.amount < 0) {
    return { rows, errors: [{ line: 1, message: 'Header must contain date/description/amount (data/descricao/valor)' }] };
  }
  if (lines.length - 1 > MAX_IMPORT_ROWS) {
    return { rows, errors: [{ line: 1, message: `Too many rows (max ${MAX_IMPORT_ROWS})` }] };
  }

  lines.slice(1).forEach((line, i) => {
    const lineNo = i + 2;
    const cells = splitCsvLine(line, delimiter);
    const date = parseDate(cells[idx.date] ?? '');
    const description = (cells[idx.description] ?? '').slice(0, 255);
    const signed = parseAmount(cells[idx.amount] ?? '');
    if (!date) { errors.push({ line: lineNo, message: 'Invalid date' }); return; }
    if (!description) { errors.push({ line: lineNo, message: 'Missing description' }); return; }
    if (signed === null) { errors.push({ line: lineNo, message: 'Invalid amount' }); return; }
    rows.push({
      line: lineNo,
      date,
      description,
      type: signed < 0 ? 'EXPENSE' : 'INCOME',
      amount: Math.abs(signed),
    });
  });
  return { rows, errors };
}

/** Stable dedup key: same file reimported into same account = same key. */
export function importFingerprint(
  householdId: string,
  accountId: string,
  row: Pick<ImportRow, 'date' | 'description' | 'type' | 'amount'>,
): string {
  // Normaliza para a fatura aberta colada casar com a fatura fechada:
  // caixa, acentos, pontuacao e o marcador "(parcela 04/10)" viram a
  // mesma forma de "04/10" copiado do app do banco.
  const normalized = row.description
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(?\bparcela\b\s*/g, '')
    .replace(/[^a-z0-9/]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  const cents = Math.round(row.amount * 100);
  return createHash('sha256')
    .update(`${householdId}|${accountId}|${row.date}|${row.type}|${cents}|${normalized}`)
    .digest('hex');
}

/** Chave de possivel duplicada: mesma data, tipo e valor na mesma conta. */
export function importCandidateKey(date: string, type: string, amount: number): string {
  return `${date}|${type}|${Math.round(amount * 100)}`;
}
