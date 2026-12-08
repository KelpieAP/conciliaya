import crypto from 'node:crypto';
import { Webhook } from 'standardwebhooks';
import QRCode from 'qrcode';

export interface PeyClientConfig {
  apiKey?: string;
  webhookSecret?: string;
  bankAccountId?: string;
  baseUrl?: string;
}

export interface CreatePushParams {
  amount: number;
  phoneNumber: string;
  concept: string;
  expiration?: number;
  numRef?: string;
  bankAccountId?: string;
  metadata?: Record<string, unknown>;
}

export interface CreatePushResult {
  mode: 'production' | 'sandbox';
  transactionId: string;
  codiId: string;
  expiration: number;
}

export interface CreateQrParams {
  amount: number;
  concept: string;
  expiration?: number;
  numRef?: string;
  bankAccountId?: string;
  metadata?: Record<string, unknown>;
}

export interface CreateQrResult {
  mode: 'production' | 'sandbox';
  id: string;
  qrString: string;
  qrDataUrl: string;
  expiration: number;
}

export interface CreatePaymentLinkParams {
  amount: number;
  successUrl: string;
  backUrl: string;
  hasTip?: boolean;
  isMultiplePayments?: boolean;
  clientReferenceId?: string;
  metadata?: Record<string, unknown>;
}

export interface CreatePaymentLinkResult {
  mode: 'production' | 'sandbox';
  id: string;
  url: string;
  status: string;
  remainingAmount: number;
}

export interface RegisterBankAccountParams {
  alias: string;
  name: string;
  clabe: string;
  entity: 'BUSINESS' | 'PERSON';
  taxId?: string;
}

export interface BankAccountApiResult {
  mode: 'production' | 'sandbox';
  id: string;
  alias: string;
  name: string;
  clabeMasked: string;
  entity: 'BUSINESS' | 'PERSON';
  codiStatus: 'PENDING' | 'PROCESSING' | 'ACTIVE' | 'ERROR';
}

export interface PeyWebhookPayload {
  type:
    | 'codi.pn.payment_received'
    | 'codi.qr.payment_received'
    | 'payment_link.status_updated'
    | 'bank.account.updated'
    | string;
  transactionId?: string;
  codiQrId?: string;
  paymentLinkId?: string;
  bankAccountId?: string;
  id?: string;
  status?: string;
  codiStatus?: string;
  amount?: number;
  remainingAmount?: number;
  clientReferenceId?: string;
  concept?: string;
  datePaid?: number;
  metadata?: Record<string, unknown>;
}

export class PeyClient {
  private readonly apiKey: string;
  private readonly webhookSecret: string;
  private readonly defaultBankAccountId?: string;
  private readonly baseUrl: string;

  constructor(config: PeyClientConfig) {
    this.apiKey = (config.apiKey || '').trim();
    this.webhookSecret = (config.webhookSecret || '').trim();
    this.defaultBankAccountId = config.bankAccountId?.trim() || undefined;
    this.baseUrl = (config.baseUrl || 'https://api.pey.mx').replace(/\/+$/, '');
  }

  public get isProduction(): boolean {
    return this.apiKey.length > 0;
  }

  public get hasWebhookSecret(): boolean {
    return this.webhookSecret.length > 0;
  }

  public async createPushNotification(params: CreatePushParams): Promise<CreatePushResult> {
    const cleanPhone = params.phoneNumber.replace(/\D/g, '').slice(-10);
    if (!/^[0-9]{10}$/.test(cleanPhone)) {
      throw new Error('Ingresa un número celular mexicano de 10 dígitos (ej. 5512345678).');
    }

    const expiration = Math.max(360, Math.round(params.expiration ?? 360));
    const concept = sanitizeConcept(params.concept);
    const numRef = sanitizeNumRef(params.numRef);

    if (!this.isProduction) {
      const transactionId = `01SBX${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
      const codiId = `${Date.now()}${Math.floor(1000000 + Math.random() * 8999999)}`.slice(0, 20);
      return { mode: 'sandbox', transactionId, codiId, expiration };
    }

    const body: Record<string, unknown> = {
      amount: Number(params.amount.toFixed(2)),
      phoneNumber: cleanPhone,
      concept,
      expiration,
      numRef,
    };

    const acct = params.bankAccountId || this.defaultBankAccountId;
    if (acct) body.bankAccountId = acct;
    if (params.metadata) body.metadata = params.metadata;

    const data = await this.postJson('/codi/pn', body, 'Error al enviar Push CoDi');
    return {
      mode: 'production',
      transactionId: String(data.transactionId || ''),
      codiId: String(data.codiId || ''),
      expiration,
    };
  }

  public async createQrCharge(params: CreateQrParams): Promise<CreateQrResult> {
    const expiration = Math.max(360, Math.round(params.expiration ?? 600));
    const concept = sanitizeConcept(params.concept);
    const numRef = sanitizeNumRef(params.numRef);

    if (!this.isProduction) {
      const id = `sbx_qr_${crypto.randomBytes(5).toString('hex')}`;
      const qrString = JSON.stringify({
        TYP: 20,
        CRY: 'MXN',
        AMT: Number(params.amount.toFixed(2)),
        CON: concept,
        REF: numRef,
        ID: id,
        MODE: 'CONCILIAYA-LOCAL-TEST',
      });
      const qrDataUrl = await QRCode.toDataURL(qrString, {
        width: 300,
        margin: 2,
        color: { dark: '#1E1B4B', light: '#FFFFFF' },
      });
      return { mode: 'sandbox', id, qrString, qrDataUrl, expiration };
    }

    const body: Record<string, unknown> = {
      amount: Number(params.amount.toFixed(2)),
      concept,
      expiration,
      numRef,
    };

    const acct = params.bankAccountId || this.defaultBankAccountId;
    if (acct) body.bankAccountId = acct;
    if (params.metadata) body.metadata = params.metadata;

    const data = await this.postJson('/codi/qr', body, 'Error al generar QR CoDi');
    const qrString = String(data.qrString || '');
    const qrDataUrl = qrString
      ? await QRCode.toDataURL(qrString, {
          width: 300,
          margin: 2,
          color: { dark: '#1E1B4B', light: '#FFFFFF' },
        })
      : '';

    return {
      mode: 'production',
      id: String(data.id || ''),
      qrString,
      qrDataUrl,
      expiration,
    };
  }

  public async createPaymentLink(params: CreatePaymentLinkParams): Promise<CreatePaymentLinkResult> {
    if (!this.isProduction) {
      const id = `pl_sbx_${crypto.randomBytes(5).toString('hex')}`;
      return {
        mode: 'sandbox',
        id,
        url: `${params.backUrl}?sandbox_link=${id}`,
        status: 'PENDING',
        remainingAmount: Number(params.amount.toFixed(2)),
      };
    }

    const body: Record<string, unknown> = {
      amount: Number(params.amount.toFixed(2)),
      successUrl: params.successUrl,
      backUrl: params.backUrl,
      hasTip: Boolean(params.hasTip),
      isMultiplePayments: Boolean(params.isMultiplePayments ?? true),
    };
    if (params.clientReferenceId) body.clientReferenceId = params.clientReferenceId.slice(0, 255);
    if (params.metadata) body.metadata = params.metadata;

    const data = await this.postJson('/payment-link/create', body, 'Error al crear Link de Pago');
    const id = String(data.id || data.paymentLinkId || '');
    const url = String(data.url || data.paymentLinkUrl || `https://pay.pey.mx/${id}`);
    return {
      mode: 'production',
      id,
      url,
      status: String(data.status || 'PENDING'),
      remainingAmount: Number(data.remainingAmount ?? params.amount),
    };
  }

  public async updatePaymentLink(paymentLinkId: string, amount: number): Promise<void> {
    if (!this.isProduction || !paymentLinkId) return;
    await this.postJson(
      '/payment-link/update',
      { paymentLinkId, amount: Number(amount.toFixed(2)) },
      'Error al actualizar Link de Pago'
    );
  }

  public async getPaymentLink(
    paymentLinkId: string
  ): Promise<{ status: string; remainingAmount?: number; raw?: Record<string, unknown> }> {
    if (!this.isProduction || !paymentLinkId) return { status: 'PENDING' };
    const res = await fetch(`${this.baseUrl}/payment-link/${encodeURIComponent(paymentLinkId)}`, {
      headers: { Authorization: `Bearer ${this.apiKey}`, Accept: 'application/json' },
    });
    if (!res.ok) return { status: 'PENDING' };
    const data = await parseResponseJson(res);
    return {
      status: String(data.status || 'PENDING').toUpperCase(),
      remainingAmount:
        typeof data.remainingAmount === 'number' ? data.remainingAmount : undefined,
      raw: data,
    };
  }

  public async listApiKeyTransactions(): Promise<Record<string, unknown>[]> {
    if (!this.isProduction) return [];
    const res = await fetch(`${this.baseUrl}/transaction/api-key`, {
      headers: { Authorization: `Bearer ${this.apiKey}`, Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      return [];
    }
    if (Array.isArray(parsed)) return parsed as Record<string, unknown>[];
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.items)) return obj.items as Record<string, unknown>[];
      if (Array.isArray(obj.transactions)) return obj.transactions as Record<string, unknown>[];
      if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[];
    }
    return [];
  }

  public async registerBankAccount(
    params: RegisterBankAccountParams
  ): Promise<BankAccountApiResult> {
    const cleanClabe = params.clabe.replace(/\D/g, '');
    if (!/^[0-9]{18}$/.test(cleanClabe)) {
      throw new Error('La CLABE debe tener exactamente 18 dígitos numéricos.');
    }

    const clabeMasked = `••••••••••••••${cleanClabe.slice(-4)}`;
    if (!this.isProduction) {
      return {
        mode: 'sandbox',
        id: `ba_sbx_${crypto.randomBytes(5).toString('hex')}`,
        alias: params.alias.trim() || 'Cuenta Principal',
        name: params.name.trim() || 'Titular Demo',
        clabeMasked,
        entity: params.entity,
        codiStatus: cleanClabe === '012180015826225713' ? 'ACTIVE' : 'PROCESSING',
      };
    }

    const body: Record<string, unknown> = {
      alias: params.alias.trim(),
      name: params.name.trim(),
      clabe: cleanClabe,
      entity: params.entity,
    };
    if (params.taxId?.trim()) body.taxId = params.taxId.trim().toUpperCase();

    const data = await this.postJson('/bank-account', body, 'Error al registrar CLABE en pey');
    return {
      mode: 'production',
      id: String(data.id || ''),
      alias: String(data.alias || params.alias),
      name: String(data.name || params.name),
      clabeMasked,
      entity: params.entity,
      codiStatus: (String(data.codiStatus || 'PENDING').toUpperCase() as
        | 'PENDING'
        | 'PROCESSING'
        | 'ACTIVE'
        | 'ERROR'),
    };
  }

  public async getBankAccount(bankAccountId: string): Promise<{ codiStatus: string }> {
    if (!this.isProduction || !bankAccountId) return { codiStatus: 'ACTIVE' };
    const res = await fetch(`${this.baseUrl}/bank-account/${encodeURIComponent(bankAccountId)}`, {
      headers: { Authorization: `Bearer ${this.apiKey}`, Accept: 'application/json' },
    });
    if (!res.ok) return { codiStatus: 'PENDING' };
    const data = await parseResponseJson(res);
    return { codiStatus: String(data.codiStatus || 'PENDING').toUpperCase() };
  }

  public verifyWebhook(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>
  ): { verified: boolean; webhookId: string; payload: PeyWebhookPayload } {
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      if (typeof v === 'string') normalized[k.toLowerCase()] = v;
      else if (Array.isArray(v) && v.length > 0) normalized[k.toLowerCase()] = v[0];
    }

    const webhookId =
      normalized['webhook-id'] ||
      `wh_${crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`;

    if (this.hasWebhookSecret) {
      const wh = new Webhook(this.webhookSecret);
      const verifiedPayload = wh.verify(rawBody, normalized) as PeyWebhookPayload;
      return { verified: true, webhookId, payload: verifiedPayload };
    }

    const parsed = JSON.parse(rawBody) as PeyWebhookPayload;
    return { verified: !this.isProduction, webhookId, payload: parsed };
  }

  public async checkPushTransactionStatus(
    transactionId: string
  ): Promise<{ paid: boolean; transactionId?: string; raw?: Record<string, unknown> }> {
    if (!this.isProduction || !transactionId) return { paid: false };
    const res = await fetch(
      `${this.baseUrl}/transaction/${encodeURIComponent(transactionId)}`,
      { headers: { Authorization: `Bearer ${this.apiKey}`, Accept: 'application/json' } }
    );
    if (!res.ok) return { paid: false };
    const data = await parseResponseJson(res);
    return {
      paid: String(data.status || '').toUpperCase() === 'PAID',
      transactionId: String(data.id || data.transactionId || transactionId),
      raw: data,
    };
  }

  public async checkQrTransactionStatus(
    qrId: string
  ): Promise<{ paid: boolean; transactionId?: string; raw?: unknown }> {
    if (!this.isProduction || !qrId) return { paid: false };
    const res = await fetch(
      `${this.baseUrl}/transaction/codi/qr/${encodeURIComponent(qrId)}`,
      { headers: { Authorization: `Bearer ${this.apiKey}`, Accept: 'application/json' } }
    );
    if (!res.ok) return { paid: false };
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      return { paid: false };
    }

    const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    const list = Array.isArray(parsed)
      ? (parsed as Record<string, unknown>[])
      : obj && Array.isArray(obj.items)
        ? (obj.items as Record<string, unknown>[])
        : obj && Array.isArray(obj.transactions)
          ? (obj.transactions as Record<string, unknown>[])
          : obj
            ? [obj]
            : [];

    const paidTx = list.find((item) => String(item.status || '').toUpperCase() === 'PAID');
    if (!paidTx) return { paid: false, raw: parsed };
    return {
      paid: true,
      transactionId: String(paidTx.id || paidTx.transactionId || qrId),
      raw: paidTx,
    };
  }

  private async postJson(
    path: string,
    body: Record<string, unknown>,
    fallbackError: string
  ): Promise<Record<string, unknown>> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = await parseResponseJson(res);
    if (!res.ok) {
      throw new Error(extractErrorMessage(data, `${fallbackError} (${res.status})`));
    }
    return data;
  }
}

async function parseResponseJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return { raw: text };
  }
}

function extractErrorMessage(data: Record<string, unknown>, fallback: string): string {
  if (typeof data.message === 'string' && data.message) return data.message;
  if (typeof data.error === 'string' && data.error) return data.error;
  if (data.error && typeof data.error === 'object') {
    const nested = (data.error as Record<string, unknown>).message;
    if (typeof nested === 'string' && nested) return nested;
  }
  return fallback;
}

function sanitizeConcept(input: string): string {
  const clean = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s:#.\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (clean || 'ConciliaYa CoDi').slice(0, 40);
}

function sanitizeNumRef(input?: string): string {
  const digits = (input || '').replace(/\D/g, '');
  if (digits.length > 0) return digits.slice(0, 7);
  return String(Math.floor(100000 + Math.random() * 899999));
}
