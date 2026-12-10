import { MAX_MONEY } from '../../shared/utils/money.js';
import type { ImportError, ImportRow } from './csv-import.js';

/**
 * Bank invoice adapters (REC-011): Santander PDF, Nubank PDF/OFX/CSV.
 * Pure parsers over already-extracted text/items; PDF extraction and its
 * limits live in pdf-text.ts. Layouts follow anonymized fixtures derived
 * from the structure of real invoices supplied by the account holder.
 *
 * Common contract: rows are purchases/fees (EXPENSE), credits/refunds
 * (INCOME) or invoice payments (kind 'payment', never imported as income —
 * paying an invoice is a transfer, see competencia decision).
 * expectedNetCents is the invoice reconciliation target: the signed net
 * (expenses - credits, payments excluded) must match it or confirmation
 * is blocked by the import service.
 */
export interface BankImportRow extends ImportRow {
  kind: 'transaction' | 'payment';
}

export interface InvoiceSummary {
  totalCents: number;
  previousBalanceCents: number;
  previousPaymentCents: number;
}

export interface BankImportResult {
  rows: BankImportRow[];
  errors: ImportError[];
  expectedNetCents: number | null;
  /** Resumo impresso na fatura, para a tela mostrar a conta aberta. */
  invoice?: InvoiceSummary | null;
}

export const MAX_IMPORT_ROWS_BANK = 1000;

const MONTHS: Record<string, number> = {
  JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6,
  JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12,
};

function brMoneyToCents(raw: string): number | null {
  const cleaned = raw.replace(/[R$\s]/g, '').replace('−', '-');
  if (!/^-?\d{1,3}(\.\d{3})*,\d{2}$/.test(cleaned) && !/^-?\d+,\d{2}$/.test(cleaned)) return null;
  const cents = Math.round(parseFloat(cleaned.replace(/\./g, '').replace(',', '.')) * 100);
  if (!Number.isFinite(cents) || cents === 0 || Math.abs(cents) > MAX_MONEY * 100) return null;
  return cents;
}

function isoDate(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Year for a DD/MM or DD MMM row given the invoice due date. */
function rowYear(month: number, dueYear: number, dueMonth: number): number {
  return month > dueMonth ? dueYear - 1 : dueYear;
}

function isPaymentDescription(description: string): boolean {
  return /pagamento/i.test(description);
}

function toRow(
  line: number,
  date: string,
  description: string,
  signedCents: number,
): BankImportRow {
  // signedCents > 0 = expense (money owed), < 0 = credit/refund/payment.
  const payment = signedCents < 0 && isPaymentDescription(description);
  return {
    line,
    date,
    description: description.slice(0, 255),
    type: signedCents > 0 ? 'EXPENSE' : 'INCOME',
    amount: Math.abs(signedCents) / 100,
    kind: payment ? 'payment' : 'transaction',
  };
}

/** Nubank CSV export: date,title,amount — purchase positive, credit negative. */
export function parseNubankCsv(csv: string): BankImportResult {
  const rows: BankImportRow[] = [];
  const errors: ImportError[] = [];
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0 || lines[0].trim().toLowerCase() !== 'date,title,amount') {
    return { rows, errors: [{ line: 1, message: 'Expected Nubank CSV header date,title,amount' }], expectedNetCents: null };
  }
  if (lines.length - 1 > MAX_IMPORT_ROWS_BANK) {
    return { rows, errors: [{ line: 1, message: `Too many rows (max ${MAX_IMPORT_ROWS_BANK})` }], expectedNetCents: null };
  }
  lines.slice(1).forEach((line, i) => {
    const lineNo = i + 2;
    const match = line.match(/^(\d{4})-(\d{2})-(\d{2}),(.*),"?(-?\s*[\d.]+,\d{2})"?$/);
    if (!match) { errors.push({ line: lineNo, message: 'Invalid Nubank CSV row' }); return; }
    const date = isoDate(+match[1], +match[2], +match[3]);
    const cents = brMoneyToCents(match[5]);
    const description = match[4].replace(/^"|"$/g, '').trim();
    if (!date || cents === null || !description) {
      errors.push({ line: lineNo, message: 'Invalid Nubank CSV row' });
      return;
    }
    rows.push(toRow(lineNo, date, description, cents));
  });
  return { rows, errors, expectedNetCents: null };
}

/**
 * Nubank OFX (SGML, credit-card statement). Parsed with bounded regexes,
 * never an XML parser: DOCTYPE/ENTITY payloads are rejected outright
 * (no XXE surface), tags are matched literally.
 */
export function parseNubankOfx(ofx: string): BankImportResult {
  const rows: BankImportRow[] = [];
  const errors: ImportError[] = [];
  if (/<!DOCTYPE|<!ENTITY/i.test(ofx)) {
    return { rows, errors: [{ line: 1, message: 'OFX with DOCTYPE/ENTITY is not accepted' }], expectedNetCents: null };
  }
  const blocks = [...ofx.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/g)];
  if (blocks.length === 0) {
    return { rows, errors: [{ line: 1, message: 'No OFX transactions found' }], expectedNetCents: null };
  }
  if (blocks.length > MAX_IMPORT_ROWS_BANK) {
    return { rows, errors: [{ line: 1, message: `Too many rows (max ${MAX_IMPORT_ROWS_BANK})` }], expectedNetCents: null };
  }
  const field = (block: string, tag: string) =>
    block.match(new RegExp(`<${tag}>([^<\\n]+)`))?.[1]?.trim();
  blocks.forEach((m, i) => {
    const lineNo = i + 1;
    const type = field(m[1], 'TRNTYPE');
    const posted = field(m[1], 'DTPOSTED');
    const amountRaw = field(m[1], 'TRNAMT');
    const memo = field(m[1], 'MEMO') ?? field(m[1], 'NAME') ?? '';
    const dateMatch = posted?.match(/^(\d{4})(\d{2})(\d{2})/);
    const amount = amountRaw !== undefined && /^-?\d+\.\d{2}$/.test(amountRaw)
      ? Math.round(parseFloat(amountRaw) * 100)
      : null;
    if (!dateMatch || amount === null || amount === 0 || !memo || (type !== 'DEBIT' && type !== 'CREDIT')) {
      errors.push({ line: lineNo, message: 'Invalid OFX transaction' });
      return;
    }
    const date = isoDate(+dateMatch[1], +dateMatch[2], +dateMatch[3]);
    if (!date) { errors.push({ line: lineNo, message: 'Invalid OFX date' }); return; }
    // OFX sign: DEBIT negative = expense; flip to the adapter convention.
    rows.push(toRow(lineNo, date, memo, -amount));
  });
  const ledger = ofx.match(/<LEDGERBAL>[\s\S]*?<BALAMT>(-?\d+\.\d{2})/);
  const expectedNetCents = ledger ? -Math.round(parseFloat(ledger[1]) * 100) : null;
  return { rows, errors, expectedNetCents };
}

/**
 * Nubank invoice PDF, from extracted text lines. Transaction rows are
 * "DD MMM [•••• NNNN] description [-]R$ amount"; the summary block gives
 * the reconciliation target (total a pagar adjusted by previous balance
 * and payment received).
 */
export function parseNubankPdfLines(lines: string[]): BankImportResult {
  const rows: BankImportRow[] = [];
  const errors: ImportError[] = [];
  const text = lines.join('\n');

  const due = text.match(/FATURA\s+(\d{2})\s+([A-Z]{3})\s+(\d{4})/);
  if (!due || !MONTHS[due[2]]) {
    return { rows, errors: [{ line: 1, message: 'Nubank invoice header not found' }], expectedNetCents: null };
  }
  const dueMonth = MONTHS[due[2]];
  const dueYear = +due[3];

  const summaryText = text.slice(Math.max(0, text.indexOf('RESUMO DA FATURA ATUAL')));
  const summaryValue = (label: RegExp): number | null => {
    const m = summaryText.match(new RegExp(`${label.source}[^\\n]*?R\\$\\s*([\\d.]+,\\d{2})`));
    return m ? brMoneyToCents(m[1]) : null;
  };
  const previous = summaryValue(/Fatura anterior/);
  const paymentReceived = summaryValue(/Pagamento recebido/);
  const totalToPay = summaryValue(/Total a pagar/);
  const expectedNetCents = totalToPay !== null
    ? totalToPay - (previous ?? 0) + (paymentReceived ?? 0)
    : null;

  lines.forEach((raw, i) => {
    const line = raw.trim();
    const m = line.match(/^(\d{2})\s+([A-Z]{3})\s+(?:•+\s+\d{4}\s+)?(.+?)\s+([-−])?\s*R\$\s*([\d.]+,\d{2})$/);
    if (!m || !MONTHS[m[2]]) return;
    const date = isoDate(rowYear(MONTHS[m[2]], dueYear, dueMonth), MONTHS[m[2]], +m[1]);
    const cents = brMoneyToCents(m[5]);
    if (!date || cents === null) {
      errors.push({ line: i + 1, message: 'Invalid Nubank PDF row' });
      return;
    }
    if (rows.length >= MAX_IMPORT_ROWS_BANK) {
      errors.push({ line: i + 1, message: `Too many rows (max ${MAX_IMPORT_ROWS_BANK})` });
      return;
    }
    rows.push(toRow(i + 1, date, m[3].trim(), m[4] ? -cents : cents));
  });
  if (rows.length === 0) errors.push({ line: 1, message: 'No Nubank PDF transactions found' });
  const invoice = totalToPay !== null ? {
    totalCents: totalToPay,
    previousBalanceCents: previous ?? 0,
    previousPaymentCents: paymentReceived ?? 0,
  } : null;
  return { rows, errors, expectedNetCents, invoice };
}

export interface PdfTextItem {
  x: number;
  y: number;
  str: string;
}

/**
 * Santander invoice PDF, from positioned text items. The detail section is
 * two columns; each column row is "[card] DD/MM description [parcela]
 * amount [US$ amount]". Undated IOF/adjustment rows inherit the previous
 * row date in the same column. The summary block (Saldo Anterior, (+)
 * compras, (+) tarifas, (-) pagamento, (-) créditos, (=) total) gives the
 * reconciliation target.
 */
export function parseSantanderPdfPages(pages: PdfTextItem[][]): BankImportResult {
  const rows: BankImportRow[] = [];
  const errors: ImportError[] = [];

  // Due date: first DD/MM/YYYY on page 1.
  let dueMonth = 0;
  let dueYear = 0;
  for (const item of pages[0] ?? []) {
    const m = item.str.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
    if (m) { dueMonth = +m[2]; dueYear = +m[3]; break; }
  }
  if (!dueYear) {
    return { rows, errors: [{ line: 1, message: 'Santander invoice due date not found' }], expectedNetCents: null };
  }

  interface Segment { page: number; y: number; column: number; text: string; amounts: string[] }
  const segments: Segment[] = [];
  pages.forEach((items, pageIdx) => {
    const byRow = new Map<number, PdfTextItem[]>();
    for (const item of items) {
      if (!item.str.trim()) continue;
      const y = Math.round(item.y);
      const key = [...byRow.keys()].find((k) => Math.abs(k - y) <= 2) ?? y;
      if (!byRow.has(key)) byRow.set(key, []);
      byRow.get(key)!.push(item);
    }
    for (const [y, rowItems] of [...byRow.entries()].sort((a, b) => b[0] - a[0])) {
      const columns = [rowItems.filter((i) => i.x < 290), rowItems.filter((i) => i.x >= 300)];
      for (let columnIdx = 0; columnIdx < columns.length; columnIdx++) {
        const column = columns[columnIdx];
        if (column.length === 0) continue;
        column.sort((a, b) => a.x - b.x);
        segments.push({
          page: pageIdx,
          y,
          column: columnIdx,
          text: column.map((i) => i.str.trim()).join(' '),
          amounts: column.filter((i) => /^-?[\d.]+,\d{2}$/.test(i.str.trim())).map((i) => i.str.trim()),
        });
      }
    }
  });

  // Summary reconciliation target from the "(=) Total" and "Saldo Anterior" rows.
  const summaryAmount = (label: RegExp): number | null => {
    const seg = segments.find((s) => label.test(s.text) && s.amounts.length > 0);
    return seg ? brMoneyToCents(seg.amounts[0]) : null;
  };
  const previous = summaryAmount(/Saldo Anterior/i);
  const payment = summaryAmount(/\(-\)\s*Total de pagamentos/i);
  const total = summaryAmount(/\(=\)/);
  // Transaction-row net (payment excluded) reconciles to
  // total - previous balance + payment received.
  const expectedNetCents = total !== null ? total - (previous ?? 0) + (payment ?? 0) : null;

  const lastDateByColumn = new Map<string, string>();
  let lineNo = 0;
  let inDetail = false;
  for (const seg of segments) {
    if (/Detalhamento da Fatura/i.test(seg.text)) inDetail = true;
    if (!inDetail) continue; // cover/summary pages before the detail section
    const dated = seg.text.match(/^(?:\d\s+)?(\d{2})\/(\d{2})\s+(.+)$/);
    const isSummary = /Saldo Anterior|\(\+\)|\(-\)|\(=\)|Resumo da Fatura|Detalhamento/i.test(seg.text);
    if (isSummary) continue;
    if (dated && seg.amounts.length > 0) {
      const month = +dated[2];
      const date = isoDate(rowYear(month, dueYear, dueMonth), month, +dated[1]);
      const cents = brMoneyToCents(seg.amounts[0]);
      // Linha com valor zero (tarifa isenta, credito zerado) nao e
      // lancamento e nao muda a soma: ignora sem bloquear a importacao.
      if (/^-?0+,00$/.test(seg.amounts[0])) continue;
      if (!date || cents === null) {
        errors.push({ line: ++lineNo, message: 'Invalid Santander PDF row' });
        continue;
      }
      // Keep the installment marker: without it the user cannot tell
      // where the charge came from. 01/01 is a single purchase, no marker.
      const parcela = dated[3].match(/\s+(\d{2})\/(\d{2})(\s+-?[\d.]+,\d{2})*$/);
      const base = dated[3].replace(/\s+\d{2}\/\d{2}(\s+-?[\d.]+,\d{2})*$/, '').trim();
      const description = parcela && !(parcela[1] === '01' && parcela[2] === '01')
        ? `${base} (parcela ${parcela[1]}/${parcela[2]})`
        : base;
      lineNo++;
      if (rows.length >= MAX_IMPORT_ROWS_BANK) {
        errors.push({ line: lineNo, message: `Too many rows (max ${MAX_IMPORT_ROWS_BANK})` });
        continue;
      }
      rows.push(toRow(lineNo, date, description, cents));
      lastDateByColumn.set(String(seg.column), date);
    } else if (
      seg.amounts.length > 0 &&
      (/IOF/i.test(seg.text) || /^-?[\d.]+,\d{2}$/.test(seg.text.trim()))
    ) {
      const cents = brMoneyToCents(seg.amounts[seg.amounts.length - 1]);
      const date = lastDateByColumn.get(String(seg.column));
      if (cents === null || !date) continue;
      lineNo++;
      const description = /IOF/i.test(seg.text) ? 'IOF despesa no exterior' : 'Encargo da fatura';
      rows.push(toRow(lineNo, date, description, cents));
    }
  }
  if (rows.length === 0) errors.push({ line: 1, message: 'No Santander PDF transactions found' });
  const invoice = total !== null ? {
    totalCents: total,
    previousBalanceCents: previous ?? 0,
    previousPaymentCents: payment ?? 0,
  } : null;
  return { rows, errors, expectedNetCents, invoice };
}

export const MAX_OPEN_INVOICE_CHARS = 200_000;

const OPEN_INVOICE_HEADINGS = /^(fatura (aberta|atual)|compras|lan[çc]amentos|transa[çc][õo]es|extrato|cart[ãa]o de cr[ée]dito)$/i;

/**
 * Fatura aberta colada pelo usuário: uma compra por linha, copiada do app
 * do banco. Sem total de fatura fechada, expectedNetCents é null e nada
 * exige reconciliação. Valor positivo é compra, negativo é crédito ou
 * estorno, e pagamento de fatura nunca entra como receita. Texto colado
 * é entrada hostil: limites de tamanho, linhas e comprimento de linha,
 * e nenhuma parte do texto é executada ou interpretada como comando.
 */
export function parseOpenInvoiceText(text: string, reference = new Date()): BankImportResult {
  const rows: BankImportRow[] = [];
  const errors: ImportError[] = [];
  if (text.length > MAX_OPEN_INVOICE_CHARS) {
    return { rows, errors: [{ line: 1, message: 'Pasted text too large' }], expectedNetCents: null };
  }
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const nonEmpty = lines.filter((l) => l.trim() !== '');
  if (nonEmpty.length === 0) {
    return { rows, errors: [{ line: 1, message: 'No pasted transactions found' }], expectedNetCents: null };
  }
  if (nonEmpty.length > MAX_IMPORT_ROWS_BANK) {
    return { rows, errors: [{ line: 1, message: `Too many rows (max ${MAX_IMPORT_ROWS_BANK})` }], expectedNetCents: null };
  }

  const refYear = reference.getUTCFullYear();
  const refMonth = reference.getUTCMonth() + 1;

  lines.forEach((raw, i) => {
    const lineNo = i + 1;
    const line = raw.trim();
    if (!line || OPEN_INVOICE_HEADINGS.test(line)) return;
    if (line.length > 500) {
      errors.push({ line: lineNo, message: 'Invalid pasted row' });
      return;
    }
    // Valor no fim da linha: [-]R$ 1.234,56, 123,45, 29.90, (20,00).
    const amountMatch = line.match(/([-\u2212])?\s*R?\$?\s*\(?(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}|-?\d+\.\d{2}|-?\d{1,3}(?:\.\d{3})+|-?\d+)\)?\s*$/i);
    if (!amountMatch) {
      errors.push({ line: lineNo, message: 'Invalid pasted row' });
      return;
    }
    const parenthesized = /\(\s*-?[\d.,]+\s*\)\s*$/.test(line);
    const amountRaw = amountMatch[2];
    let cents = brMoneyToCents(amountRaw.includes(',') ? amountRaw : `${amountRaw.replace(/\.(?=\d{3}$)/g, '').replace('.', ',')}${amountRaw.includes('.') ? '' : ',00'}`);
    if (cents === null && /^-?0+([.,]0+)?$/.test(amountMatch[2])) return; // valor zero nao e lancamento
    if (cents === null) {
      errors.push({ line: lineNo, message: 'Invalid pasted row' });
      return;
    }
    if (amountMatch[1] || parenthesized) cents = -Math.abs(cents);

    let rest = line.slice(0, amountMatch.index).replace(/[;|\t]+\s*$/, '').trim();
    let date: string | null = null;
    const iso = rest.match(/^(\d{4})-(\d{2})-(\d{2})[\s;|\t]+(.+)$/);
    const br = rest.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?[\s;|\t]+(.+)$/);
    const named = rest.match(/^(\d{1,2})\s+(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)(?:\s+(?:de\s+)?(\d{4}))?[\s;|\t]+(.+)$/i);
    if (iso) {
      date = isoDate(+iso[1], +iso[2], +iso[3]);
      rest = iso[4];
    } else if (br) {
      const month = +br[2];
      const year = br[3] ? (br[3].length === 2 ? 2000 + +br[3] : +br[3]) : rowYear(month, refYear, refMonth);
      date = isoDate(year, month, +br[1]);
      rest = br[4];
    } else if (named) {
      const month = MONTHS[named[2].toUpperCase()];
      const year = named[3] ? +named[3] : rowYear(month, refYear, refMonth);
      date = isoDate(year, month, +named[1]);
      rest = named[4];
    }
    const description = rest.replace(/^[;|\t\s]+|[;|\t\s]+$/g, '').replace(/\s+/g, ' ').trim();
    if (!date || !description) {
      errors.push({ line: lineNo, message: 'Invalid pasted row' });
      return;
    }
    rows.push(toRow(lineNo, date, description, cents));
  });

  if (rows.length === 0 && errors.length === 0) {
    errors.push({ line: 1, message: 'No pasted transactions found' });
  }
  return { rows, errors, expectedNetCents: null };
}
