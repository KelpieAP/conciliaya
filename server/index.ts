import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { PeyClient } from './peyClient.js';
import {
  addBankAccount,
  applyInvoicePayment,
  createInvoice,
  findInvoiceByReference,
  getInvoiceById,
  getStats,
  listBankAccounts,
  listInvoices,
  listLedger,
  markWebhookProcessed,
  mergeExternalTransactions,
  resetStore,
  updateBankAccountStatus,
} from './store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3009);
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');

const pey = new PeyClient({
  apiKey: process.env.PEY_API_KEY,
  webhookSecret: process.env.PEY_WEBHOOK_SECRET,
  bankAccountId: process.env.PEY_BANK_ACCOUNT_ID,
  baseUrl: process.env.PEY_BASE_URL || 'https://api.pey.mx',
});

const app = express();
app.use(cors());

app.post(
  '/api/webhooks/pey',
  express.raw({ type: 'application/json' }),
  (req, res) => {
    try {
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body || {});

      const { verified, webhookId, payload } = pey.verifyWebhook(rawBody, req.headers);
      if (!verified) {
        res.status(401).json({ ok: false, error: 'Invalid webhook signature' });
        return;
      }

      if (!markWebhookProcessed(webhookId)) {
        res.json({ ok: true, duplicate: true });
        return;
      }

      if (payload.type === 'bank.account.updated' && payload.bankAccountId) {
        const nextStatus = (String(payload.codiStatus || 'ACTIVE').toUpperCase() as
          | 'PENDING'
          | 'PROCESSING'
          | 'ACTIVE'
          | 'ERROR');
        updateBankAccountStatus(payload.bankAccountId, nextStatus);
        res.json({ ok: true, bankAccountId: payload.bankAccountId, codiStatus: nextStatus });
        return;
      }

      const refCandidates = [
        payload.codiQrId,
        payload.paymentLinkId,
        payload.transactionId,
        payload.id,
        payload.clientReferenceId,
        typeof payload.metadata?.invoiceId === 'string' ? payload.metadata.invoiceId : undefined,
      ].filter((v): v is string => Boolean(v));

      let invoice = undefined;
      for (const ref of refCandidates) {
        invoice = getInvoiceById(ref) || findInvoiceByReference(ref);
        if (invoice) break;
      }

      if (invoice) {
        const isPartial =
          payload.type === 'payment_link.status_updated' &&
          String(payload.status || '').toUpperCase() === 'PARTIAL';

        const paidAmount =
          typeof payload.amount === 'number' && payload.amount > 0
            ? payload.amount
            : invoice.remainingAmountMxn;

        applyInvoicePayment(invoice, {
          paidMxn: isPartial ? paidAmount : invoice.remainingAmountMxn,
          method:
            payload.type === 'payment_link.status_updated'
              ? 'payment_link'
              : payload.type === 'codi.pn.payment_received'
                ? 'push'
                : 'qr',
          via: 'webhook',
          referenceId:
            payload.transactionId || payload.codiQrId || payload.paymentLinkId || webhookId,
          remainingOverrideMxn:
            typeof payload.remainingAmount === 'number' ? payload.remainingAmount : undefined,
        });
      }

      res.json({ ok: true, matched: Boolean(invoice), invoiceId: invoice?.id ?? null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Webhook error';
      res.status(400).json({ ok: false, error: message });
    }
  }
);

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'conciliaya',
    peyMode: pey.isProduction ? 'production' : 'sandbox',
    hasWebhookSecret: pey.hasWebhookSecret,
  });
});

app.get('/api/dashboard', (_req, res) => {
  res.json({
    peyMode: pey.isProduction ? 'production' : 'sandbox',
    stats: getStats(),
    invoices: listInvoices(),
    bankAccounts: listBankAccounts(),
    ledger: listLedger(),
  });
});

app.post('/api/reset', (_req, res) => {
  resetStore();
  res.json({
    ok: true,
    peyMode: pey.isProduction ? 'production' : 'sandbox',
    stats: getStats(),
    invoices: listInvoices(),
    bankAccounts: listBankAccounts(),
    ledger: listLedger(),
  });
});

app.post('/api/invoices', (req, res) => {
  const { clientName, clientRfc, concept, amountMxn, dueDate } = req.body as {
    clientName?: string;
    clientRfc?: string;
    concept?: string;
    amountMxn?: number;
    dueDate?: string;
  };
  if (!clientName?.trim() || !concept?.trim() || !amountMxn || Number(amountMxn) <= 0) {
    res.status(400).json({ error: 'Cliente, concepto y monto mayor a 0 son obligatorios.' });
    return;
  }
  const invoice = createInvoice({
    clientName,
    clientRfc: clientRfc || 'XAXX010101000',
    concept,
    amountMxn: Number(amountMxn),
    dueDate,
  });
  res.json({ invoice, stats: getStats() });
});

app.post('/api/invoices/:id/charge', async (req, res) => {
  try {
    const invoice = getInvoiceById(req.params.id);
    if (!invoice) {
      res.status(404).json({ error: 'Factura no encontrada.' });
      return;
    }

    const { method, phoneNumber, demoMode, bankAccountId } = req.body as {
      method?: 'qr' | 'push' | 'payment_link';
      phoneNumber?: string;
      demoMode?: boolean;
      bankAccountId?: string;
    };

    const chosen = method === 'push' || method === 'payment_link' ? method : 'qr';
    const isDemo = Boolean(demoMode);
    const chargeAmount = isDemo ? 0.01 : Math.max(0.01, invoice.remainingAmountMxn);
    const concept = `${invoice.folio} ${invoice.concept}`.slice(0, 40);
    const selectedBankId =
      bankAccountId && bankAccountId !== 'default_primary' ? bankAccountId : undefined;

    invoice.isDemo = isDemo;
    invoice.chargedAmountMxn = chargeAmount;
    invoice.activeMethod = chosen;
    invoice.bankAccountId = bankAccountId;

    if (chosen === 'push') {
      const pushRes = await pey.createPushNotification({
        amount: chargeAmount,
        phoneNumber: String(phoneNumber || ''),
        concept,
        numRef: invoice.folio,
        bankAccountId: selectedBankId,
        metadata: { invoiceId: invoice.id, folio: invoice.folio, app: 'conciliaya' },
      });
      const digits = String(phoneNumber || '').replace(/\D/g, '').slice(-10);
      invoice.peyMode = pushRes.mode;
      invoice.peyReferenceId = pushRes.transactionId;
      invoice.phoneMasked = `••••••${digits.slice(-4)}`;
      invoice.qrDataUrl = undefined;
      invoice.paymentLinkUrl = undefined;
    } else if (chosen === 'payment_link') {
      const linkRes = await pey.createPaymentLink({
        amount: chargeAmount,
        successUrl: `${PUBLIC_BASE_URL}/?paid=${encodeURIComponent(invoice.folio)}`,
        backUrl: PUBLIC_BASE_URL,
        hasTip: false,
        isMultiplePayments: true,
        clientReferenceId: invoice.folio,
        metadata: { invoiceId: invoice.id, folio: invoice.folio, app: 'conciliaya' },
      });
      invoice.peyMode = linkRes.mode;
      invoice.paymentLinkId = linkRes.id;
      invoice.paymentLinkUrl = linkRes.url;
      invoice.peyReferenceId = linkRes.id;
      invoice.qrDataUrl = undefined;
    } else {
      const qrRes = await pey.createQrCharge({
        amount: chargeAmount,
        concept,
        numRef: invoice.folio,
        bankAccountId: selectedBankId,
        metadata: { invoiceId: invoice.id, folio: invoice.folio, app: 'conciliaya' },
      });
      invoice.peyMode = qrRes.mode;
      invoice.peyReferenceId = qrRes.id;
      invoice.qrDataUrl = qrRes.qrDataUrl;
      invoice.qrString = qrRes.qrString;
      invoice.paymentLinkUrl = undefined;
    }

    res.json({ invoice, stats: getStats() });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'No se pudo generar el cobro en pey.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/invoices/:id/update-amount', async (req, res) => {
  try {
    const invoice = getInvoiceById(req.params.id);
    if (!invoice) {
      res.status(404).json({ error: 'Factura no encontrada.' });
      return;
    }
    const { newAmountMxn } = req.body as { newAmountMxn?: number };
    const next = Number(newAmountMxn);
    if (!next || next <= invoice.paidAmountMxn) {
      res.status(400).json({ error: 'El nuevo monto debe ser mayor a lo ya pagado.' });
      return;
    }

    invoice.amountMxn = Number(next.toFixed(2));
    invoice.remainingAmountMxn = Number((invoice.amountMxn - invoice.paidAmountMxn).toFixed(2));

    if (invoice.paymentLinkId && !invoice.isDemo) {
      await pey.updatePaymentLink(invoice.paymentLinkId, invoice.remainingAmountMxn);
    }

    res.json({ invoice, stats: getStats() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error actualizando monto' });
  }
});

app.post('/api/invoices/:id/check-status', async (req, res) => {
  const invoice = getInvoiceById(req.params.id);
  if (!invoice) {
    res.status(404).json({ error: 'Factura no encontrada' });
    return;
  }

  let updated = false;
  if (invoice.status !== 'paid' && pey.isProduction && invoice.peyReferenceId) {
    try {
      if (invoice.activeMethod === 'payment_link' && invoice.paymentLinkId) {
        const pl = await pey.getPaymentLink(invoice.paymentLinkId);
        if (pl.status === 'PAID' || pl.status === 'PARTIAL') {
          applyInvoicePayment(invoice, {
            paidMxn: invoice.remainingAmountMxn,
            method: 'payment_link',
            via: 'polling',
            referenceId: invoice.paymentLinkId,
            remainingOverrideMxn: pl.status === 'PAID' ? 0 : pl.remainingAmount,
          });
          updated = true;
        }
      } else {
        const chk =
          invoice.activeMethod === 'push'
            ? await pey.checkPushTransactionStatus(invoice.peyReferenceId)
            : await pey.checkQrTransactionStatus(invoice.peyReferenceId);
        if (chk.paid) {
          applyInvoicePayment(invoice, {
            paidMxn: invoice.remainingAmountMxn,
            method: invoice.activeMethod || 'qr',
            via: 'polling',
            referenceId: chk.transactionId || invoice.peyReferenceId,
          });
          updated = true;
        }
      }
    } catch {
      // ignore transient poll errors
    }
  }

  res.json({ invoice, updated, stats: getStats(), ledger: listLedger() });
});

app.post('/api/invoices/:id/simulate-pay', (req, res) => {
  const invoice = getInvoiceById(req.params.id);
  if (!invoice) {
    res.status(404).json({ error: 'Factura no encontrada' });
    return;
  }
  const { partialHalf } = req.body as { partialHalf?: boolean };
  const amountToApply =
    partialHalf && !invoice.isDemo
      ? Number((invoice.remainingAmountMxn * 0.5).toFixed(2))
      : invoice.remainingAmountMxn;

  applyInvoicePayment(invoice, {
    paidMxn: amountToApply,
    method: invoice.activeMethod || 'qr',
    via: 'simulation',
    referenceId: invoice.peyReferenceId || `sim_${Date.now()}`,
  });

  res.json({ invoice, stats: getStats(), ledger: listLedger() });
});

app.post('/api/reconcile/sync', async (_req, res) => {
  try {
    const rawTxs = await pey.listApiKeyTransactions();
    const matchedCount = mergeExternalTransactions(rawTxs);
    res.json({
      ok: true,
      fetchedFromPey: rawTxs.length,
      matchedCount,
      stats: getStats(),
      invoices: listInvoices(),
      ledger: listLedger(),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error sincronizando' });
  }
});

app.post('/api/bank-accounts', async (req, res) => {
  try {
    const { alias, name, clabe, entity, taxId } = req.body as {
      alias?: string;
      name?: string;
      clabe?: string;
      entity?: 'BUSINESS' | 'PERSON';
      taxId?: string;
    };
    const apiRes = await pey.registerBankAccount({
      alias: alias || 'Cuenta Nueva',
      name: name || 'Titular',
      clabe: String(clabe || ''),
      entity: entity === 'BUSINESS' ? 'BUSINESS' : 'PERSON',
      taxId,
    });
    const saved = addBankAccount({ ...apiRes, createdAt: Date.now() });
    res.json({ bankAccount: saved, bankAccounts: listBankAccounts() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error registrando cuenta' });
  }
});

app.post('/api/bank-accounts/:id/refresh', async (req, res) => {
  try {
    const st = await pey.getBankAccount(req.params.id);
    const updated = updateBankAccountStatus(
      req.params.id,
      st.codiStatus as 'PENDING' | 'PROCESSING' | 'ACTIVE' | 'ERROR'
    );
    res.json({ bankAccount: updated, bankAccounts: listBankAccounts() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error consultando cuenta' });
  }
});

const distDir = path.resolve(__dirname, '../../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(
    `ConciliaYa server listening on http://localhost:${PORT} (pey=${pey.isProduction ? 'production' : 'sandbox'})`
  );
});
