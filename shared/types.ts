export type InvoiceStatus = 'pending' | 'partial' | 'paid';
export type ChargeMethod = 'qr' | 'push' | 'payment_link';

export interface InvoicePayment {
  id: string;
  amountMxn: number;
  method: ChargeMethod;
  via: 'webhook' | 'polling' | 'sync' | 'simulation';
  referenceId: string;
  paidAt: number;
}

export interface Invoice {
  id: string;
  folio: string;
  clientName: string;
  clientRfc: string;
  concept: string;
  amountMxn: number;
  paidAmountMxn: number;
  remainingAmountMxn: number;
  status: InvoiceStatus;
  dueDate: string;
  activeMethod?: ChargeMethod;
  peyMode?: 'production' | 'sandbox';
  peyReferenceId?: string;
  qrDataUrl?: string;
  qrString?: string;
  paymentLinkId?: string;
  paymentLinkUrl?: string;
  phoneMasked?: string;
  chargedAmountMxn?: number;
  isDemo?: boolean;
  paidVia?: 'webhook' | 'polling' | 'sync' | 'simulation';
  bankAccountId?: string;
  createdAt: number;
  paidAt?: number;
  payments: InvoicePayment[];
}

export interface PeyLedgerTx {
  id: string;
  amount: number;
  status: string;
  paymentMethod: string;
  payableType: string;
  payableId: string;
  createdAt: number;
  matchedInvoiceFolio?: string;
}

export interface BankAccountRecord {
  id: string;
  alias: string;
  name: string;
  clabeMasked: string;
  entity: 'BUSINESS' | 'PERSON';
  codiStatus: 'PENDING' | 'PROCESSING' | 'ACTIVE' | 'ERROR';
  mode: 'production' | 'sandbox';
  createdAt: number;
}

export interface ConciliaStats {
  totalBilledMxn: number;
  totalCollectedMxn: number;
  pendingMxn: number;
  reconciledCount: number;
  totalInvoices: number;
  savedCommissionMxn: number;
}
