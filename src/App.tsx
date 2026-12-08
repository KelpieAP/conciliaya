import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  DollarSign,
  ExternalLink,
  FileSpreadsheet,
  HelpCircle,
  Landmark,
  Link2,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type {
  BankAccountRecord,
  ChargeMethod,
  ConciliaStats,
  Invoice,
  PeyLedgerTx,
} from '../shared/types';
import { LegalModal } from './components/LegalModals';
import { ProjectStorySection } from './components/ProjectStorySection';

const GITHUB_REPO_URL = 'https://github.com/KelpieAP/conciliaya';

function fmt(amount: number): string {
  return `$${amount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`;
}

export default function App() {
  const [tab, setTab] = useState<'invoices' | 'reconcile' | 'accounts'>('invoices');
  const [demoMode, setDemoMode] = useState(true);
  const [peyMode, setPeyMode] = useState<'production' | 'sandbox'>('sandbox');
  const [stats, setStats] = useState<ConciliaStats | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccountRecord[]>([]);
  const [ledger, setLedger] = useState<PeyLedgerTx[]>([]);

  const [selectedId, setSelectedId] = useState<string>('inv_041');
  const [chargeMethod, setChargeMethod] = useState<ChargeMethod>('qr');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedBankId, setSelectedBankId] = useState('default_primary');
  const [loadingCharge, setLoadingCharge] = useState(false);
  const [syncingApi, setSyncingApi] = useState(false);
  const [syncBanner, setSyncBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Edit amount inline
  const [editingAmount, setEditingAmount] = useState('');

  // New invoice modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newClient, setNewClient] = useState('');
  const [newRfc, setNewRfc] = useState('');
  const [newConcept, setNewConcept] = useState('');
  const [newAmount, setNewAmount] = useState('1500');

  // Register CLABE form
  const [clabeAlias, setClabeAlias] = useState('Sucursal Condesa');
  const [clabeName, setClabeName] = useState('Despacho Digital MX');
  const [clabeNumber, setClabeNumber] = useState('');
  const [clabeEntity, setClabeEntity] = useState<'BUSINESS' | 'PERSON'>('BUSINESS');
  const [clabeLoading, setClabeLoading] = useState(false);

  const [legalModal, setLegalModal] = useState<'privacy' | 'howto' | 'code' | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard');
      const data = await res.json();
      if (data.peyMode) setPeyMode(data.peyMode);
      if (data.stats) setStats(data.stats);
      if (Array.isArray(data.invoices)) setInvoices(data.invoices);
      if (Array.isArray(data.bankAccounts)) setBankAccounts(data.bankAccounts);
      if (Array.isArray(data.ledger)) setLedger(data.ledger);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeInvoice = invoices.find((i) => i.id === selectedId) || invoices[0] || null;

  // Auto-poll active invoice while waiting for payment
  useEffect(() => {
    if (!activeInvoice || activeInvoice.status === 'paid' || !activeInvoice.peyReferenceId) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/invoices/${activeInvoice.id}/check-status`, {
          method: 'POST',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.updated) {
          loadDashboard();
        }
      } catch {
        // ignore
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [activeInvoice, loadDashboard]);

  const handleGenerateCharge = async () => {
    if (!activeInvoice) return;
    setError(null);
    setLoadingCharge(true);
    try {
      const res = await fetch(`/api/invoices/${activeInvoice.id}/charge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: chargeMethod,
          phoneNumber: chargeMethod === 'push' ? phoneNumber : undefined,
          demoMode,
          bankAccountId: selectedBankId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error generando cobro');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setLoadingCharge(false);
    }
  };

  const handleUpdateAmount = async () => {
    if (!activeInvoice) return;
    const val = Number(editingAmount);
    if (!val || val <= 0) return;
    setError(null);
    try {
      const res = await fetch(`/api/invoices/${activeInvoice.id}/update-amount`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newAmountMxn: val }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo actualizar');
      setEditingAmount('');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error actualizando monto');
    }
  };

  const handleSimulatePay = async (partialHalf = false) => {
    if (!activeInvoice) return;
    setLoadingCharge(true);
    try {
      await fetch(`/api/invoices/${activeInvoice.id}/simulate-pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partialHalf }),
      });
      await loadDashboard();
    } finally {
      setLoadingCharge(false);
    }
  };

  const handleSyncPeyLedger = async () => {
    setSyncingApi(true);
    setSyncBanner(null);
    try {
      const res = await fetch('/api/reconcile/sync', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setSyncBanner(
          `Consultadas ${data.fetchedFromPey} transacciones reales en GET /transaction/api-key · ${data.matchedCount} factura(s) conciliadas automáticamente.`
        );
        await loadDashboard();
      }
    } finally {
      setSyncingApi(false);
    }
  };

  const handleCreateInvoice = async () => {
    if (!newClient.trim() || !newConcept.trim() || Number(newAmount) <= 0) return;
    const res = await fetch('/api/invoices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientName: newClient,
        clientRfc: newRfc || 'XAXX010101000',
        concept: newConcept,
        amountMxn: Number(newAmount),
      }),
    });
    const data = await res.json();
    if (res.ok && data.invoice) {
      setShowNewModal(false);
      setNewClient('');
      setNewRfc('');
      setNewConcept('');
      setSelectedId(data.invoice.id);
      await loadDashboard();
    }
  };

  const handleRegisterClabe = async () => {
    setError(null);
    setClabeLoading(true);
    try {
      const res = await fetch('/api/bank-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alias: clabeAlias,
          name: clabeName,
          clabe: clabeNumber,
          entity: clabeEntity,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error registrando CLABE');
      setClabeNumber('');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error registrando CLABE');
    } finally {
      setClabeLoading(false);
    }
  };

  const handleRefreshClabe = async (id: string) => {
    await fetch(`/api/bank-accounts/${id}/refresh`, { method: 'POST' });
    await loadDashboard();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-950 text-emerald-400 shadow-xs">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">
                  ConciliaYa
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  CoDi® · $0 comisión
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Facturas + Payment Links + Conciliación API ({peyMode})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDemoMode((d) => !d)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                demoMode
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Demo $0.01 MXN: {demoMode ? 'ON' : 'OFF'}
            </button>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTab('invoices')}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  tab === 'invoices' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Facturas y Cobro
              </button>
              <button
                type="button"
                onClick={() => setTab('reconcile')}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  tab === 'reconcile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Conciliación API
              </button>
              <button
                type="button"
                onClick={() => setTab('accounts')}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  tab === 'accounts' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Cuentas CLABE
              </button>
            </div>

            <button
              type="button"
              onClick={() => setLegalModal('howto')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <HelpCircle className="h-3.5 w-3.5 text-indigo-600" />
              Cómo funciona
            </button>

            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-indigo-950 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-indigo-900"
            >
              <Code2 className="h-3.5 w-3.5" />
              Ver el código
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* Hero */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3.5 py-1 text-[11px] font-bold tracking-wide text-slate-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Hackatón México 2026 · Proyecto participante
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Facturas que se concilian solas con CoDi®.
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Cobra con <strong>QR CoDi®</strong>, <strong>CoDi® Push</strong> o{' '}
              <strong>Links Multi-Abono</strong> y concilia automático desde{' '}
              <code className="font-mono text-xs">api.pey.mx</code>.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-indigo-950 px-4 py-2.5 text-xs font-bold text-emerald-300 shadow-xs hover:bg-indigo-900"
          >
            <Plus className="h-4 w-4" />
            Nueva factura
          </button>
        </div>

        {/* KPI Bar */}
        {stats && (
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Receipt className="h-4 w-4 text-indigo-600" />
                Total facturado
              </div>
              <div className="mt-1 text-xl font-extrabold text-slate-900">
                {fmt(stats.totalBilledMxn)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <DollarSign className="h-4 w-4 text-emerald-600" />
                Cobrado y conciliado
              </div>
              <div className="mt-1 text-xl font-extrabold text-emerald-700">
                {fmt(stats.totalCollectedMxn)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                Facturas liquidadas
              </div>
              <div className="mt-1 text-xl font-extrabold text-slate-900">
                {stats.reconciledCount} / {stats.totalInvoices}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Comisiones ahorradas
              </div>
              <div className="mt-1 text-xl font-extrabold text-emerald-700">
                {fmt(stats.savedCommissionMxn)}
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: INVOICES & MULTI-METHOD COLLECTION */}
        {tab === 'invoices' && (
          <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* Left: Invoice list */}
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-sm font-bold text-slate-900">Cuentas por cobrar</h2>
                <span className="text-xs text-slate-500">
                  Selecciona una factura para cobrar o conciliar →
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {invoices.map((inv) => {
                  const selected = inv.id === activeInvoice?.id;
                  return (
                    <div
                      key={inv.id}
                      onClick={() => {
                        setSelectedId(inv.id);
                        setError(null);
                      }}
                      className={`cursor-pointer px-5 py-4 transition ${
                        selected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-950">
                            {inv.folio}
                          </span>
                          {inv.status === 'paid' ? (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              Conciliada ✓
                            </span>
                          ) : inv.status === 'partial' ? (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                              Abono parcial
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                              Pendiente
                            </span>
                          )}
                        </div>
                        <div className="text-right font-mono text-sm font-bold text-slate-900">
                          {fmt(inv.remainingAmountMxn)}
                          {inv.status === 'partial' && (
                            <span className="ml-1.5 text-[11px] font-normal text-slate-500">
                              de {fmt(inv.amountMxn)}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{inv.clientName}</p>
                      <p className="text-xs text-slate-500">
                        {inv.concept} · RFC {inv.clientRfc} · {inv.dueDate}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Collection Panel */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
              {activeInvoice && (
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-indigo-700">
                        {activeInvoice.folio}
                      </span>
                      <span className="text-xs text-slate-500">{activeInvoice.dueDate}</span>
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      {activeInvoice.clientName}
                    </h2>
                    <p className="text-xs text-slate-500">{activeInvoice.concept}</p>

                    <div className="mt-3 flex items-baseline justify-between rounded-2xl bg-slate-50 p-3">
                      <div>
                        <span className="text-[11px] text-slate-500">Saldo pendiente</span>
                        <p className="text-xl font-extrabold text-slate-900">
                          {fmt(activeInvoice.remainingAmountMxn)}
                        </p>
                      </div>
                      {demoMode && activeInvoice.status !== 'paid' && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                          Cobro Demo: $0.01 MXN
                        </span>
                      )}
                    </div>
                  </div>

                  {activeInvoice.status === 'paid' ? (
                    <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
                      <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                      <h3 className="text-base font-bold text-emerald-950">
                        Factura 100% conciliada vía pey
                      </h3>
                      <p className="text-xs text-emerald-800">
                        Liquidada con método <strong>{activeInvoice.activeMethod || 'qr'}</strong> (
                        {activeInvoice.paidVia || 'webhook'}). Comisión pagada: <strong>$0.00</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => setTab('reconcile')}
                        className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                      >
                        Ver en libro de Conciliación API
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Method Selector */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700">
                          Elige cómo cobrar esta factura con pey
                        </label>
                        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setChargeMethod('qr')}
                            className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-bold ${
                              chargeMethod === 'qr'
                                ? 'border-indigo-950 bg-indigo-950 text-emerald-300'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <QrCode className="h-4 w-4" />
                            QR CoDi®
                          </button>
                          <button
                            type="button"
                            onClick={() => setChargeMethod('push')}
                            className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-bold ${
                              chargeMethod === 'push'
                                ? 'border-indigo-950 bg-indigo-950 text-emerald-300'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <Smartphone className="h-4 w-4" />
                            CoDi® Push
                          </button>
                          <button
                            type="button"
                            onClick={() => setChargeMethod('payment_link')}
                            className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-bold ${
                              chargeMethod === 'payment_link'
                                ? 'border-indigo-950 bg-indigo-950 text-emerald-300'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <Link2 className="h-4 w-4" />
                            Link Abonos
                          </button>
                        </div>
                      </div>

                      {chargeMethod === 'push' && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Celular del cliente con CoDi® (10 dígitos)
                          </label>
                          <input
                            type="tel"
                            maxLength={10}
                            value={phoneNumber}
                            onChange={(e) =>
                              setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
                            }
                            placeholder="5512345678"
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                          />
                        </div>
                      )}

                      {bankAccounts.length > 0 && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Cuenta receptora (`bankAccountId`)
                          </label>
                          <select
                            value={selectedBankId}
                            onChange={(e) => setSelectedBankId(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                          >
                            {bankAccounts.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.alias} ({b.clabeMasked}) · {b.codiStatus}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {error && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                          {error}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={loadingCharge}
                        onClick={handleGenerateCharge}
                        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-xs font-bold text-white hover:bg-indigo-800 disabled:opacity-60"
                      >
                        <Zap className="h-4 w-4" />
                        {loadingCharge
                          ? 'Generando en api.pey.mx...'
                          : `Generar cobro (${demoMode ? '$0.01 MXN Demo' : fmt(activeInvoice.remainingAmountMxn)})`}
                      </button>

                      {/* Update invoice / payment-link amount */}
                      <div className="flex gap-2 border-t border-slate-100 pt-3">
                        <input
                          type="number"
                          value={editingAmount}
                          onChange={(e) => setEditingAmount(e.target.value)}
                          placeholder="Nuevo total (ej. 5000)"
                          className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleUpdateAmount}
                          className="cursor-pointer rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Ajustar monto
                        </button>
                      </div>

                      {/* Active pending payment box */}
                      {activeInvoice.peyReferenceId && (
                        <div className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 text-center">
                          {activeInvoice.qrDataUrl && (
                            <>
                              <p className="text-xs font-bold text-slate-800">
                                Escanea desde tu app bancaria con CoDi®
                              </p>
                              <img
                                src={activeInvoice.qrDataUrl}
                                alt="QR CoDi ConciliaYa"
                                className="mx-auto h-44 w-44 rounded-xl border-2 border-indigo-950 bg-white p-1.5"
                              />
                            </>
                          )}
                          {activeInvoice.activeMethod === 'push' && (
                            <p className="text-xs font-semibold text-indigo-900">
                              Push CoDi® enviado al {activeInvoice.phoneMasked} · esperando aprobación...
                            </p>
                          )}
                          {activeInvoice.paymentLinkUrl && (
                            <div className="space-y-2">
                              <p className="text-xs font-bold text-indigo-950">
                                Link de Pago Multi-Abono generado
                              </p>
                              <a
                                href={activeInvoice.paymentLinkUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-indigo-700 shadow-xs hover:underline"
                              >
                                Abrir checkout pey
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          )}

                          <div className="flex flex-wrap justify-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleSimulatePay(false)}
                              className="cursor-pointer rounded-xl border border-emerald-600 bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              Simular liquidación 100%
                            </button>
                            {!demoMode && (
                              <button
                                type="button"
                                onClick={() => handleSimulatePay(true)}
                                className="cursor-pointer rounded-xl border border-amber-500 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                              >
                                Simular abono 50%
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: AUTOMATIC RECONCILIATION VIA GET /transaction/api-key */}
        {tab === 'reconcile' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Conciliación en vivo desde `GET /transaction/api-key`
                </h2>
                <p className="text-xs text-slate-500">
                  Consulta directamente los movimientos de tu llave en `api.pey.mx` y concilia
                  automáticamente las facturas pendientes cuyo `payableId` o metadata coincida.
                </p>
              </div>
              <button
                type="button"
                disabled={syncingApi}
                onClick={handleSyncPeyLedger}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-950 px-4 py-2.5 text-xs font-bold text-emerald-300 hover:bg-indigo-900 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${syncingApi ? 'animate-spin' : ''}`} />
                {syncingApi ? 'Consultando pey...' : 'Sincronizar con pey ahora'}
              </button>
            </div>

            {syncBanner && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
                {syncBanner}
              </div>
            )}

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Transacción pey</th>
                    <th className="px-4 py-3 font-semibold">Tipo</th>
                    <th className="px-4 py-3 font-semibold">Método</th>
                    <th className="px-4 py-3 font-semibold">Monto</th>
                    <th className="px-4 py-3 font-semibold">Factura conciliada</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledger.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">{tx.id}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">{tx.payableType}</td>
                      <td className="px-4 py-3 uppercase text-slate-700">{tx.paymentMethod}</td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-700">
                        {fmt(tx.amount)}
                      </td>
                      <td className="px-4 py-3">
                        {tx.matchedInvoiceFolio ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono font-bold text-emerald-800">
                            {tx.matchedInvoiceFolio} ✓
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-500">
                            Sin asignar
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: PROGRAMMATIC BANK ACCOUNTS (/bank-account) */}
        {tab === 'accounts' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
              <div className="flex items-center gap-2">
                <Landmark className="h-5 w-5 text-indigo-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Registrar CLABE vía `POST /bank-account`
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Da de alta cuentas CLABE receptoras programáticamente para enrutar cobros por
                sucursal o socio.
              </p>

              <div className="mt-4 space-y-3 text-xs">
                <input
                  type="text"
                  value={clabeAlias}
                  onChange={(e) => setClabeAlias(e.target.value)}
                  placeholder="Alias (ej. Sucursal Polanco)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
                <input
                  type="text"
                  value={clabeName}
                  onChange={(e) => setClabeName(e.target.value)}
                  placeholder="Razón social o nombre titular"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
                <div>
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700">CLABE 18 dígitos</label>
                    <button
                      type="button"
                      onClick={() => setClabeNumber('012180015826225713')}
                      className="cursor-pointer text-[11px] font-bold text-indigo-700 hover:underline"
                    >
                      Usar CLABE de prueba oficial pey
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={18}
                    value={clabeNumber}
                    onChange={(e) => setClabeNumber(e.target.value.replace(/\D/g, '').slice(0, 18))}
                    placeholder="012180015826225713"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <select
                  value={clabeEntity}
                  onChange={(e) => setClabeEntity(e.target.value as 'BUSINESS' | 'PERSON')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="BUSINESS">Persona Moral (BUSINESS)</option>
                  <option value="PERSON">Persona Física (PERSON)</option>
                </select>

                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={clabeLoading}
                  onClick={handleRegisterClabe}
                  className="w-full cursor-pointer rounded-xl bg-indigo-950 py-2.5 font-bold text-emerald-300 hover:bg-indigo-900 disabled:opacity-60"
                >
                  {clabeLoading ? 'Registrando en pey...' : 'Registrar cuenta CLABE'}
                </button>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-7">
              {bankAccounts.map((acct) => (
                <div
                  key={acct.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{acct.alias}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          acct.codiStatus === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        CoDi {acct.codiStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {acct.name} · CLABE <span className="font-mono">{acct.clabeMasked}</span> ·{' '}
                      {acct.entity}
                    </p>
                  </div>
                  {acct.id !== 'default_primary' && (
                    <button
                      type="button"
                      onClick={() => handleRefreshClabe(acct.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Actualizar estatus
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <ProjectStorySection
          githubRepoUrl={GITHUB_REPO_URL}
          onOpenCodeModal={() => setLegalModal('code')}
        />
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white/80 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="font-medium text-slate-800">
              Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
              <strong>Kelpie Alcalá</strong> con asistencia de <strong>Antigravity</strong>.
            </p>
            <p className="text-[11px]">
              <strong>ConciliaYa</strong> integra pagos CoDi® y links de pago mediante el API de pey.
              No es un producto oficial de pey ni de Banco de México. Facturas y datos precargados
              son ficticios para demostración.
            </p>
          </div>
          <div className="flex items-center gap-4 font-semibold text-slate-900">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="cursor-pointer hover:underline"
            >
              Aviso de Privacidad
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('howto')}
              className="cursor-pointer hover:underline"
            >
              Cómo funciona
            </button>
          </div>
        </div>
      </footer>

      {/* New Invoice Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Nueva factura por cobrar</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="cursor-pointer rounded-full border border-slate-200 p-1.5 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <input
                type="text"
                value={newClient}
                onChange={(e) => setNewClient(e.target.value)}
                placeholder="Nombre o razón social del cliente"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5"
              />
              <input
                type="text"
                value={newRfc}
                onChange={(e) => setNewRfc(e.target.value)}
                placeholder="RFC (ej. XAXX010101000)"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono uppercase"
              />
              <input
                type="text"
                value={newConcept}
                onChange={(e) => setNewConcept(e.target.value)}
                placeholder="Concepto o servicio"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5"
              />
              <input
                type="number"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="Monto total MXN"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono"
              />
              <button
                type="button"
                onClick={handleCreateInvoice}
                className="w-full cursor-pointer rounded-xl bg-indigo-950 py-3 font-bold text-emerald-300 hover:bg-indigo-900"
              >
                Crear factura y cobrar
              </button>
            </div>
          </div>
        </div>
      )}

      {legalModal && (
        <LegalModal
          mode={legalModal}
          githubRepoUrl={GITHUB_REPO_URL}
          onClose={() => setLegalModal(null)}
        />
      )}
    </div>
  );
}
