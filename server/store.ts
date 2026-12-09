import crypto from 'node:crypto';
import type {
  BankAccountRecord,
  ChargeMethod,
  ConciliaStats,
  Invoice,
  PeyLedgerTx,
} from '../shared/types.js';

function createSeedInvoices(): Invoice[] {
  const now = Date.now();
  return [
    {
      id: 'inv_041',
      folio: 'FAC-2026-041',
      clientName: 'Taquería El Farolito S.A.',
      clientRfc: 'TEF190412AB3',
      concept: 'Desarrollo Landing + Menú Digital CoDi®',
      amountMxn: 4500,
      paidAmountMxn: 0,
      remainingAmountMxn: 4500,
      status: 'pending',
      dueDate: 'Hoy',
      createdAt: now - 3 * 3600_000,
      payments: [],
    },
    {
      id: 'inv_042',
      folio: 'FAC-2026-042',
      clientName: 'Clínica Dental Roma Norte',
      clientRfc: 'CDR210809K81',
      concept: 'Iguala Mensual Sistema de Citas',
      amountMxn: 3200,
      paidAmountMxn: 1600,
      remainingAmountMxn: 1600,
      status: 'partial',
      dueDate: 'Vence en 2 días',
      activeMethod: 'payment_link',
      peyMode: 'production',
      paymentLinkId: 'pl_seed_042',
      createdAt: now - 26 * 3600_000,
      payments: [
        {
          id: 'pay_seed_42a',
          amountMxn: 1600,
          method: 'payment_link',
          via: 'webhook',
          referenceId: 'tx_seed_9901',
          paidAt: now - 14 * 3600_000,
        },
      ],
    },
    {
      id: 'inv_043',
      folio: 'FAC-2026-043',
      clientName: 'Estudio Creativo Nopal',
      clientRfc: 'ECN180205P19',
      concept: 'Sesión Fotográfica Catálogo 2026',
      amountMxn: 2800,
      paidAmountMxn: 2800,
      remainingAmountMxn: 0,
      status: 'paid',
      dueDate: 'Liquidada',
      activeMethod: 'qr',
      peyMode: 'production',
      peyReferenceId: 'qr_seed_043',
      paidVia: 'webhook',
      createdAt: now - 48 * 3600_000,
      paidAt: now - 38 * 3600_000,
      payments: [
        {
          id: 'pay_seed_43a',
          amountMxn: 2800,
          method: 'qr',
          via: 'webhook',
          referenceId: 'qr_seed_043',
          paidAt: now - 38 * 3600_000,
        },
      ],
    },
    {
      id: 'inv_044',
      folio: 'FAC-2026-044',
      clientName: 'Panadería Trigo Vivo',
      clientRfc: 'PTV220118M44',
      concept: 'Auditoría Contable e Inventarios',
      amountMxn: 1950,
      paidAmountMxn: 0,
      remainingAmountMxn: 1950,
      status: 'pending',
      dueDate: 'Vence en 5 días',
      createdAt: now - 2 * 3600_000,
      payments: [],
    },
  ];
}

function createSeedBankAccounts(): BankAccountRecord[] {
  const now = Date.now();
  return [
    {
      id: 'default_primary',
      alias: 'Cuenta Principal Despacho (Preconfigurada pey)',
      name: 'Kelpie Alcalá · Facturación',
      clabeMasked: '••••••••••••••5713',
      entity: 'PERSON',
      codiStatus: 'ACTIVE',
      mode: 'production',
      createdAt: now - 72 * 3600_000,
    },
  ];
}

function createSeedLedger(): PeyLedgerTx[] {
  const now = Date.now();
  return [
    {
      id: 'tx_seed_9901',
      amount: 1600,
      status: 'PAID',
      paymentMethod: 'CODI',
      payableType: 'PAYMENT_LINK',
      payableId: 'pl_seed_042',
      createdAt: now - 14 * 3600_000,
      matchedInvoiceFolio: 'FAC-2026-042',
    },
    {
      id: 'tx_seed_9902',
      amount: 2800,
      status: 'PAID',
      paymentMethod: 'CODI',
      payableType: 'API_CODI_QR',
      payableId: 'qr_seed_043',
      createdAt: now - 38 * 3600_000,
      matchedInvoiceFolio: 'FAC-2026-043',
    },
  ];
}

const invoices: Invoice[] = createSeedInvoices();
const bankAccounts: BankAccountRecord[] = createSeedBankAccounts();
const ledger: PeyLedgerTx[] = createSeedLedger();

const processedWebhooks = new Set<string>();

export function resetStore(): void {
  invoices.splice(0, invoices.length, ...createSeedInvoices());
  bankAccounts.splice(0, bankAccounts.length, ...createSeedBankAccounts());
  ledger.splice(0, ledger.length, ...createSeedLedger());
  processedWebhooks.clear();
}

export function listInvoices(): Invoice[] {
  return [...invoices].sort((a, b) => b.createdAt - a.createdAt);
}

export function getInvoiceById(id: string): Invoice | undefined {
  return invoices.find((inv) => inv.id === id || inv.folio === id);
}

export function findInvoiceByReference(refId: string): Invoice | undefined {
  if (!refId) return undefined;
  return invoices.find(
    (inv) =>
      inv.peyReferenceId === refId ||
      inv.paymentLinkId === refId ||
      inv.id === refId ||
      inv.folio === refId
  );
}

export function createInvoice(input: {
  clientName: string;
  clientRfc: string;
  concept: string;
  amountMxn: number;
  dueDate?: string;
}): Invoice {
  const num = 45 + invoices.length - 4;
  const inv: Invoice = {
    id: `inv_${crypto.randomBytes(4).toString('hex')}`,
    folio: `FAC-2026-0${num}`,
    clientName: input.clientName.trim(),
    clientRfc: (input.clientRfc || 'XAXX010101000').trim().toUpperCase(),
    concept: input.concept.trim(),
    amountMxn: Number(input.amountMxn.toFixed(2)),
    paidAmountMxn: 0,
    remainingAmountMxn: Number(input.amountMxn.toFixed(2)),
    status: 'pending',
    dueDate: input.dueDate?.trim() || 'Por cobrar',
    createdAt: Date.now(),
    payments: [],
  };
  invoices.unshift(inv);
  return inv;
}

export function applyInvoicePayment(
  inv: Invoice,
  opts: {
    paidMxn: number;
    method: ChargeMethod;
    via: 'webhook' | 'polling' | 'sync' | 'simulation';
    referenceId: string;
    remainingOverrideMxn?: number;
  }
): Invoice {
  const ts = Date.now();
  // In Demo $0.01 mode, a confirmed centavo liquidates the demo target balance cleanly
  const effectivePaid = inv.isDemo ? inv.remainingAmountMxn : Math.min(inv.remainingAmountMxn, opts.paidMxn);

  inv.paidAmountMxn = Number((inv.paidAmountMxn + effectivePaid).toFixed(2));
  if (typeof opts.remainingOverrideMxn === 'number' && !inv.isDemo) {
    inv.remainingAmountMxn = Math.max(0, Number(opts.remainingOverrideMxn.toFixed(2)));
  } else {
    inv.remainingAmountMxn = Math.max(
      0,
      Number((inv.amountMxn - inv.paidAmountMxn).toFixed(2))
    );
  }

  inv.status = inv.remainingAmountMxn <= 0 ? 'paid' : 'partial';
  inv.paidVia = opts.via;
  if (inv.status === 'paid') {
    inv.paidAt = ts;
    inv.dueDate = 'Liquidada';
  }

  inv.payments.unshift({
    id: `pay_${crypto.randomBytes(4).toString('hex')}`,
    amountMxn: effectivePaid,
    method: opts.method,
    via: opts.via,
    referenceId: opts.referenceId,
    paidAt: ts,
  });

  if (!ledger.some((tx) => tx.id === opts.referenceId)) {
    ledger.unshift({
      id: opts.referenceId,
      amount: inv.isDemo ? 0.01 : effectivePaid,
      status: 'PAID',
      paymentMethod: opts.method === 'payment_link' ? 'PAYMENT_LINK' : 'CODI',
      payableType:
        opts.method === 'qr'
          ? 'API_CODI_QR'
          : opts.method === 'push'
            ? 'API_CODI_PN'
            : 'PAYMENT_LINK',
      payableId: opts.referenceId,
      createdAt: ts,
      matchedInvoiceFolio: inv.folio,
    });
  }

  return inv;
}

export function listLedger(): PeyLedgerTx[] {
  return [...ledger].sort((a, b) => b.createdAt - a.createdAt);
}

export function mergeExternalTransactions(rawTxs: Record<string, unknown>[]): number {
  let matchedCount = 0;
  for (const raw of rawTxs) {
    const id = String(raw.id || raw.transactionId || '');
    const status = String(raw.status || '').toUpperCase();
    const payableId = String(raw.payableId || '');
    const payableType = String(raw.payableType || '');
    const amount = Number(raw.amount ?? 0);
    const meta = (raw.metadata as Record<string, unknown> | undefined) || {};
    const metaInvoiceId = typeof meta.invoiceId === 'string' ? meta.invoiceId : '';

    let matchedInv =
      (metaInvoiceId ? getInvoiceById(metaInvoiceId) : undefined) ||
      (payableId ? findInvoiceByReference(payableId) : undefined);

    if (matchedInv && status === 'PAID' && matchedInv.status !== 'paid') {
      applyInvoicePayment(matchedInv, {
        paidMxn: amount > 0 ? amount : matchedInv.remainingAmountMxn,
        method: matchedInv.activeMethod || 'qr',
        via: 'sync',
        referenceId: id || payableId,
      });
      matchedCount += 1;
    }

    if (id && !ledger.some((t) => t.id === id)) {
      ledger.unshift({
        id,
        amount,
        status: status || 'PAID',
        paymentMethod: String(raw.paymentMethod || 'CODI'),
        payableType: payableType || 'API_CODI_QR',
        payableId: payableId || id,
        createdAt: Number(raw.createdAt || Date.now()),
        matchedInvoiceFolio: matchedInv?.folio,
      });
    }
  }
  return matchedCount;
}

export function listBankAccounts(): BankAccountRecord[] {
  return [...bankAccounts].sort((a, b) => b.createdAt - a.createdAt);
}

export function addBankAccount(acct: BankAccountRecord): BankAccountRecord {
  bankAccounts.unshift(acct);
  return acct;
}

export function updateBankAccountStatus(
  id: string,
  codiStatus: BankAccountRecord['codiStatus']
): BankAccountRecord | undefined {
  const found = bankAccounts.find((b) => b.id === id);
  if (found) found.codiStatus = codiStatus;
  return found;
}

export function markWebhookProcessed(webhookId: string): boolean {
  if (processedWebhooks.has(webhookId)) return false;
  processedWebhooks.add(webhookId);
  return true;
}

export function getStats(): ConciliaStats {
  const totalBilledMxn = Number(invoices.reduce((a, b) => a + b.amountMxn, 0).toFixed(2));
  const totalCollectedMxn = Number(invoices.reduce((a, b) => a + b.paidAmountMxn, 0).toFixed(2));
  const pendingMxn = Number(invoices.reduce((a, b) => a + b.remainingAmountMxn, 0).toFixed(2));
  const reconciledCount = invoices.filter((i) => i.status === 'paid').length;
  // Standard card processing commission ~3.6% + $3 MXN per transaction saved via CoDi
  const totalPayments = invoices.reduce((acc, inv) => acc + inv.payments.length, 0);
  const savedCommissionMxn = Number((totalCollectedMxn * 0.036 + totalPayments * 3).toFixed(2));

  return {
    totalBilledMxn,
    totalCollectedMxn,
    pendingMxn,
    reconciledCount,
    totalInvoices: invoices.length,
    savedCommissionMxn,
  };
}
