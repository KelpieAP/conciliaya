import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Code2,
  ExternalLink,
  FileSpreadsheet,
  Landmark,
  Link2,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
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
import { LiveEngineShowcase } from './components/LiveEngineShowcase';

const GITHUB_REPO_URL = 'https://github.com/KelpieAP/conciliaya';

function fmt(amount: number): string {
  return `$${amount.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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
  const [showAdvancedBank, setShowAdvancedBank] = useState(false);
  const [showAmountEditor, setShowAmountEditor] = useState(false);
  const [changingMethod, setChangingMethod] = useState(false);

  const [loadingCharge, setLoadingCharge] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [syncingApi, setSyncingApi] = useState(false);
  const [apiLogs, setApiLogs] = useState<Array<{ ts: string; endpoint: string; status: number; ms: number }>>([]);

  const logApiCall = (endpoint: string, status: number, ms: number) => {
    const ts = new Date().toLocaleTimeString('es-MX', { hour12: false });
    setApiLogs((prev) => [{ ts, endpoint, status, ms }, ...prev].slice(0, 8));
  };

  const handleExportCsv = () => {
    const header = 'Folio,Cliente,Concepto,Total_MXN,Abonado_MXN,Pendiente_MXN,Estado,Referencia_pey,Comision_MXN';
    const rows = invoices.map((inv) =>
      [
        inv.folio,
        `"${String(inv.clientName || '').replace(/"/g, '""')}"`,
        `"${String(inv.concept || '').replace(/"/g, '""')}"`,
        inv.amountMxn.toFixed(2),
        inv.paidAmountMxn.toFixed(2),
        inv.remainingAmountMxn.toFixed(2),
        inv.status,
        inv.peyReferenceId || '-',
        '0.00',
      ].join(',')
    );
    const csv = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'conciliaya-conciliacion.csv';
    a.click();
    URL.revokeObjectURL(url);
  };
  const [syncBanner, setSyncBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
        if (
          data.updated ||
          data.invoice?.status !== activeInvoice.status ||
          data.invoice?.paidAmountMxn !== activeInvoice.paidAmountMxn
        ) {
          await loadDashboard();
        }
      } catch {
        // ignore
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [activeInvoice, loadDashboard]);

  const handleSelectInvoice = (id: string) => {
    setSelectedId(id);
    setError(null);
    setChangingMethod(false);
    setShowAmountEditor(false);
  };

  const handleGenerateCharge = async () => {
    if (!activeInvoice) return;
    setError(null);
    setLoadingCharge(true);
    const t0 = performance.now();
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
      const peyEndpoint =
        chargeMethod === 'payment_link'
          ? 'POST /payment-link/create'
          : chargeMethod === 'push'
            ? 'POST /codi/pn'
            : 'POST /codi/qr';
      logApiCall(peyEndpoint, res.status, Math.round(performance.now() - t0));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error generando cobro');
      setChangingMethod(false);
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
      setShowAmountEditor(false);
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
      setChangingMethod(false);
      await loadDashboard();
    } finally {
      setLoadingCharge(false);
    }
  };

  const handleSyncPeyLedger = async () => {
    setSyncingApi(true);
    setSyncBanner(null);
    const t0 = performance.now();
    try {
      const res = await fetch('/api/reconcile/sync', { method: 'POST' });
      logApiCall('GET /transaction/api-key', res.status, Math.round(performance.now() - t0));
      const data = await res.json();
      if (res.ok) {
        setSyncBanner(
          `Consultadas ${data.fetchedFromPey} transacciones en pey · ${data.matchedCount} factura(s) conciliadas.`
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
      handleSelectInvoice(data.invoice.id);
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

  const handleResetDemo = async () => {
    setResetting(true);
    setError(null);
    setSyncBanner(null);
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        if (data.stats) setStats(data.stats);
        if (Array.isArray(data.invoices)) setInvoices(data.invoices);
        if (Array.isArray(data.bankAccounts)) setBankAccounts(data.bankAccounts);
        if (Array.isArray(data.ledger)) setLedger(data.ledger);
        setTab('invoices');
        setSelectedId('inv_041');
        setChangingMethod(false);
        setShowAmountEditor(false);
      }
    } catch {
      // ignore
    } finally {
      setResetting(false);
    }
  };

  // Determine current 1-2-3 step for interactive guide
  const currentStep = !activeInvoice
    ? 1
    : activeInvoice.status === 'paid'
      ? 3
      : activeInvoice.peyReferenceId && !changingMethod
        ? 2
        : 1;

  const isWaitingForPayment =
    Boolean(activeInvoice?.peyReferenceId) &&
    activeInvoice?.status !== 'paid' &&
    !changingMethod;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#14211D]">
      {/* Minimal Breathable Header */}
      <header className="sticky top-0 z-30 border-b border-[#E7E5E0] bg-[#FAF9F6]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14211D] text-emerald-300 shadow-2xs">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-[#14211D]">
                  ConciliaYa
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  {peyMode === 'production' ? 'En vivo' : 'Sandbox'}
                </span>
              </div>
              <p className="text-[11px] text-[#57534E]">CoDi® · $0.00 comisión</p>
            </div>
          </div>

          {/* Center 3-Tab Pill */}
          <nav className="inline-flex rounded-2xl border border-[#E7E5E0] bg-[#F2EFE9] p-1">
            <button
              type="button"
              onClick={() => setTab('invoices')}
              className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'invoices'
                  ? 'bg-white text-[#14211D] shadow-xs'
                  : 'text-[#57534E] hover:text-[#14211D]'
              }`}
            >
              Facturas
            </button>
            <button
              type="button"
              onClick={() => setTab('reconcile')}
              className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'reconcile'
                  ? 'bg-white text-[#14211D] shadow-xs'
                  : 'text-[#57534E] hover:text-[#14211D]'
              }`}
            >
              Conciliación
            </button>
            <button
              type="button"
              onClick={() => setTab('accounts')}
              className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === 'accounts'
                  ? 'bg-white text-[#14211D] shadow-xs'
                  : 'text-[#57534E] hover:text-[#14211D]'
              }`}
            >
              Cuentas CLABE
            </button>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E7E5E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#14211D] transition hover:border-[#14211D]/30"
            >
              Exportar CSV
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resetting}
              title="Reiniciar facturas y cobros demo"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E7E5E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#57534E] transition hover:border-[#14211D]/30 hover:text-[#14211D] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
              Reiniciar
            </button>

            <button
              type="button"
              onClick={() => setDemoMode((d) => !d)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                demoMode
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-[#E7E5E0] bg-white text-[#57534E]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#059669]" />
              Demo $0.01: {demoMode ? 'ON' : 'OFF'}
            </button>

            <a
              href="https://youtu.be/1ot1HKwLwSQ"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E5E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#14211D] transition hover:border-[#14211D]/30"
            >
              <span>▶</span>
              Video Demo
            </a>

            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#14211D] px-3.5 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-[#1F332D]"
            >
              <Code2 className="h-3.5 w-3.5" />
              Código
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {/* Compact Hero + Inline Summary Strip */}
        <section className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-[#E7E5E0] bg-white px-3 py-1 text-[11px] font-semibold text-[#57534E]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Hackatón México 2026 · Proyecto participante
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#14211D] sm:text-4xl">
              Cobra facturas y concílialas en 1 clic.
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-[#57534E]">
              Sin revisar estados de cuenta ni pagar comisiones: cobra con <strong>CoDi®</strong> vía{' '}
              <strong>pey</strong> y cada factura se marca pagada sola.
            </p>
          </div>

          {stats && (
            <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-[#E7E5E0] bg-white px-5 py-3 shadow-2xs">
              <div>
                <span className="block text-[11px] text-[#57534E]">Cobrado</span>
                <span className="text-lg font-bold text-[#14211D]">
                  {fmt(stats.totalCollectedMxn)}
                </span>
              </div>
              <div className="h-8 w-px bg-[#E7E5E0]" />
              <div>
                <span className="block text-[11px] text-[#57534E]">Por cobrar</span>
                <span className="text-lg font-bold text-[#14211D]">{fmt(stats.pendingMxn)}</span>
              </div>
              <div className="h-8 w-px bg-[#E7E5E0]" />
              <div>
                <span className="block text-[11px] text-emerald-700">Ahorrado</span>
                <span className="text-lg font-bold text-[#059669]">
                  {fmt(stats.savedCommissionMxn)}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* 5 real pey endpoints + quick guide strip */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7E5E0] bg-white px-4 py-2.5 text-[11px] font-medium text-[#57534E] shadow-2xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-[#14211D]">5 APIs reales de pey:</span>
            <code className="rounded bg-[#F2EFE9] px-1.5 py-0.5 text-[#14211D]">POST /codi/qr</code>
            <code className="rounded bg-[#F2EFE9] px-1.5 py-0.5 text-[#14211D]">POST /codi/pn</code>
            <code className="rounded bg-[#F2EFE9] px-1.5 py-0.5 text-[#14211D]">POST /payment-link/create</code>
            <code className="rounded bg-[#F2EFE9] px-1.5 py-0.5 text-[#14211D]">GET /transaction/api-key</code>
            <code className="rounded bg-[#F2EFE9] px-1.5 py-0.5 text-[#14211D]">POST /bank-account</code>
          </div>
          <span className="font-semibold text-emerald-800">Webhook firmado + conciliación automática</span>
        </div>

        {/* TAB 1: FACTURAS (GUIDED 3-STEP FLOW) */}
        {tab === 'invoices' && (
          <div className="space-y-6">
            {/* Interactive 3-Step Guide */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#E7E5E0] bg-white p-2 shadow-2xs">
              {[
                { n: 1, label: '1. Elige una factura' },
                { n: 2, label: '2. Paga con CoDi®' },
                { n: 3, label: '3. Conciliada sola' },
              ].map((step) => {
                const active = currentStep === step.n;
                const done = currentStep > step.n;
                return (
                  <div
                    key={step.n}
                    className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#14211D] text-white'
                        : done
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'text-[#78716C]'
                    }`}
                  >
                    {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                    <span className="truncate">{step.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-12">
              {/* Left 5 cols: Simple Airy Invoice List */}
              <div className="overflow-hidden rounded-3xl border border-[#E7E5E0] bg-white shadow-2xs lg:col-span-5">
                <div className="flex items-center justify-between border-b border-[#E7E5E0] px-5 py-4">
                  <h2 className="text-sm font-bold text-[#14211D]">Tus facturas</h2>
                  <button
                    type="button"
                    onClick={() => setShowNewModal(true)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#F2EFE9] px-3 py-1 text-xs font-semibold text-[#14211D] hover:bg-[#E7E5E0]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nueva
                  </button>
                </div>

                <div className="divide-y divide-[#F2EFE9]">
                  {invoices.map((inv) => {
                    const selected = inv.id === activeInvoice?.id;
                    return (
                      <button
                        key={inv.id}
                        type="button"
                        onClick={() => handleSelectInvoice(inv.id)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition ${
                          selected ? 'bg-[#F2EFE9]/80' : 'hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-bold text-[#14211D]">
                              {inv.clientName}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#57534E]">
                            {inv.folio} · {inv.dueDate}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <div className="font-mono text-sm font-bold text-[#14211D]">
                            {fmt(inv.remainingAmountMxn)}
                          </div>
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              inv.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : inv.status === 'partial'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-[#F2EFE9] text-[#57534E]'
                            }`}
                          >
                            {inv.status === 'paid'
                              ? 'Conciliada ✓'
                              : inv.status === 'partial'
                                ? 'Abono 50%'
                                : 'Pendiente'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 7 cols: Single-Purpose Action Card */}
              <div className="rounded-3xl border border-[#E7E5E0] bg-white p-7 shadow-2xs lg:col-span-7">
                {activeInvoice && (
                  <>
                    {/* Header of Selected Invoice */}
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F2EFE9] pb-5">
                      <div>
                        <span className="font-mono text-xs font-semibold text-[#57534E]">
                          {activeInvoice.folio} · RFC {activeInvoice.clientRfc}
                        </span>
                        <h2 className="mt-1 text-xl font-bold text-[#14211D]">
                          {activeInvoice.clientName}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#57534E]">{activeInvoice.concept}</p>
                      </div>

                      <div className="text-right">
                        <span className="block text-[11px] text-[#57534E]">
                          {activeInvoice.status === 'paid' ? 'Total liquidado' : 'Saldo pendiente'}
                        </span>
                        <span className="font-mono text-2xl font-extrabold text-[#14211D]">
                          {fmt(
                            activeInvoice.status === 'paid'
                              ? activeInvoice.amountMxn
                              : activeInvoice.remainingAmountMxn
                          )}{' '}
                          <span className="text-xs font-semibold text-[#57534E]">MXN</span>
                        </span>
                        {activeInvoice.status !== 'paid' && !isWaitingForPayment && (
                          <button
                            type="button"
                            onClick={() => setShowAmountEditor((s) => !s)}
                            className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#57534E] hover:text-[#14211D]"
                          >
                            <Pencil className="h-3 w-3" />
                            Editar monto
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Amount Editor (hidden until user clicks Editar monto) */}
                    {showAmountEditor && activeInvoice.status !== 'paid' && (
                      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-3">
                        <input
                          type="number"
                          value={editingAmount}
                          onChange={(e) => setEditingAmount(e.target.value)}
                          placeholder="Nuevo monto MXN"
                          className="flex-1 rounded-xl border border-[#E7E5E0] bg-white px-3 py-2 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleUpdateAmount}
                          className="cursor-pointer rounded-xl bg-[#14211D] px-4 py-2 text-xs font-semibold text-white"
                        >
                          Guardar
                        </button>
                      </div>
                    )}

                    {/* STATE 3: CONCILIATED */}
                    {activeInvoice.status === 'paid' ? (
                      <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-7 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                          <CheckCircle2 className="h-7 w-7" />
                        </div>
                        <h3 className="mt-3 text-lg font-bold text-[#14211D]">
                          ¡Factura conciliada automáticamente!
                        </h3>
                        <p className="mt-1 text-xs text-[#57534E]">
                          Pago recibido vía <strong>pey</strong> ({activeInvoice.paidVia || 'webhook'}) · Comisión pagada:{' '}
                          <strong className="text-emerald-700">$0.00 MXN</strong>
                        </p>
                        <button
                          type="button"
                          onClick={() => setTab('reconcile')}
                          className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#14211D] px-5 py-2.5 text-xs font-bold text-emerald-300 hover:bg-[#1F332D]"
                        >
                          Ver en Conciliación
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : isWaitingForPayment ? (
                      /* STATE 2: WAITING FOR PAYMENT (Replaces form cleanly!) */
                      <div className="mt-6 space-y-5 text-center">
                        <div className="flex items-center justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => setChangingMethod(true)}
                            className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#57534E] hover:text-[#14211D]"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Cambiar método
                          </button>
                          <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-800">
                            {activeInvoice.isDemo
                              ? 'Cobro Demo: $0.01 MXN'
                              : `Total: ${fmt(activeInvoice.remainingAmountMxn)} MXN`}
                          </span>
                        </div>

                        {activeInvoice.qrDataUrl && (
                          <div className="py-2">
                            <div className="inline-block rounded-3xl border-2 border-[#14211D] bg-white p-4 shadow-xs">
                              <img
                                src={activeInvoice.qrDataUrl}
                                alt="QR CoDi ConciliaYa"
                                className="h-52 w-52"
                              />
                            </div>
                            <p className="mt-3 text-sm font-semibold text-[#14211D]">
                              Escanea este QR desde la app de tu banco con CoDi®
                            </p>
                          </div>
                        )}

                        {activeInvoice.activeMethod === 'push' && (
                          <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-6">
                            <Smartphone className="mx-auto h-9 w-9 text-[#059669]" />
                            <p className="mt-3 text-sm font-bold text-[#14211D]">
                              Notificación Push enviada al {activeInvoice.phoneMasked}
                            </p>
                            <p className="mt-1 text-xs text-[#57534E]">
                              Autoriza el cobro en tu celular para conciliar la factura al instante.
                            </p>
                          </div>
                        )}

                        {activeInvoice.paymentLinkUrl && (
                          <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-6">
                            <Link2 className="mx-auto h-9 w-9 text-[#059669]" />
                            <p className="mt-3 text-sm font-bold text-[#14211D]">
                              Link de Pago Multi-Abono listo
                            </p>
                            <a
                              href={activeInvoice.paymentLinkUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#14211D] px-5 py-2.5 text-xs font-bold text-emerald-300 hover:bg-[#1F332D]"
                            >
                              Abrir checkout de pey
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        )}

                        <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#059669]">
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          Esperando confirmación automática vía webhook de pey...
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[#F2EFE9] pt-4">
                          <button
                            type="button"
                            disabled={loadingCharge}
                            onClick={() => handleSimulatePay(false)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E7E5E0] bg-[#FAF9F6] px-4 py-2 text-xs font-semibold text-[#14211D] hover:bg-[#F2EFE9]"
                          >
                            <Zap className="h-3.5 w-3.5 text-amber-500" />
                            Simular pago rápido (100%)
                          </button>
                          {!demoMode && (
                            <button
                              type="button"
                              disabled={loadingCharge}
                              onClick={() => handleSimulatePay(true)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E7E5E0] bg-[#FAF9F6] px-4 py-2 text-xs font-semibold text-[#57534E] hover:bg-[#F2EFE9]"
                            >
                              Simular abono 50%
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      /* STATE 1: CLEAN PAYMENT METHOD PICKER */
                      <div className="mt-6 space-y-5">
                        <div>
                          <label className="block text-xs font-bold text-[#14211D]">
                            ¿Cómo quieres cobrar esta factura?
                          </label>
                          <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setChargeMethod('qr')}
                              className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-3.5 text-xs font-bold transition ${
                                chargeMethod === 'qr'
                                  ? 'border-[#14211D] bg-[#14211D] text-white'
                                  : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#57534E] hover:text-[#14211D]'
                              }`}
                            >
                              <QrCode className="h-5 w-5" />
                              QR CoDi®
                            </button>
                            <button
                              type="button"
                              onClick={() => setChargeMethod('push')}
                              className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-3.5 text-xs font-bold transition ${
                                chargeMethod === 'push'
                                  ? 'border-[#14211D] bg-[#14211D] text-white'
                                  : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#57534E] hover:text-[#14211D]'
                              }`}
                            >
                              <Smartphone className="h-5 w-5" />
                              Push celular
                            </button>
                            <button
                              type="button"
                              onClick={() => setChargeMethod('payment_link')}
                              className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border p-3.5 text-xs font-bold transition ${
                                chargeMethod === 'payment_link'
                                  ? 'border-[#14211D] bg-[#14211D] text-white'
                                  : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#57534E] hover:text-[#14211D]'
                              }`}
                            >
                              <Link2 className="h-5 w-5" />
                              Link abonos
                            </button>
                          </div>
                        </div>

                        {chargeMethod === 'push' && (
                          <div>
                            <label className="block text-xs font-semibold text-[#57534E]">
                              Celular CoDi® del cliente (10 dígitos)
                            </label>
                            <input
                              type="tel"
                              maxLength={10}
                              value={phoneNumber}
                              onChange={(e) =>
                                setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
                              }
                              placeholder="5512345678"
                              className="mt-1.5 w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-4 py-3 font-mono text-sm"
                            />
                          </div>
                        )}

                        {/* Optional Advanced CLABE Routing (collapsed by default!) */}
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowAdvancedBank((v) => !v)}
                            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#57534E] hover:text-[#14211D]"
                          >
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition ${showAdvancedBank ? 'rotate-180' : ''}`}
                            />
                            Enrutar a una cuenta CLABE específica (opcional)
                          </button>
                          {showAdvancedBank && (
                            <select
                              value={selectedBankId}
                              onChange={(e) => setSelectedBankId(e.target.value)}
                              className="mt-2 w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-xs"
                            >
                              {bankAccounts.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.alias} ({b.clabeMasked}) · {b.codiStatus}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        {error && (
                          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
                            {error}
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={loadingCharge}
                          onClick={handleGenerateCharge}
                          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#14211D] px-5 py-4 text-sm font-bold text-emerald-300 shadow-xs transition hover:bg-[#1F332D] disabled:opacity-60"
                        >
                          <Zap className="h-4 w-4" />
                          {loadingCharge
                            ? 'Conectando con pey...'
                            : demoMode
                              ? 'Cobrar $0.01 MXN con CoDi® (Demo real)'
                              : `Cobrar ${fmt(activeInvoice.remainingAmountMxn)} MXN con CoDi®`}
                        </button>

                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(
                            `Hola ${activeInvoice.clientName}, te comparto el cobro CoDi® ($0 comisión) de tu factura ${activeInvoice.folio} por ${fmt(activeInvoice.remainingAmountMxn)} MXN: ${activeInvoice.paymentLinkUrl || window.location.href}`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex w-full items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100"
                        >
                          Cobrar factura por WhatsApp
                        </a>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: RECONCILIATION */}
        {tab === 'reconcile' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#E7E5E0] bg-white p-6 shadow-2xs">
              <div>
                <h2 className="text-lg font-bold text-[#14211D]">
                  Conciliación directa con pey
                </h2>
                <p className="mt-0.5 text-xs text-[#57534E]">
                  Consulta tus cobros reales vía <code className="font-mono">GET /transaction/api-key</code>{' '}
                  y cruza cada factura automáticamente.
                </p>
              </div>
              <button
                type="button"
                disabled={syncingApi}
                onClick={handleSyncPeyLedger}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#14211D] px-5 py-2.5 text-xs font-bold text-emerald-300 hover:bg-[#1F332D] disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${syncingApi ? 'animate-spin' : ''}`} />
                {syncingApi ? 'Sincronizando...' : 'Sincronizar con pey'}
              </button>
            </div>

            {syncBanner && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
                {syncBanner}
              </div>
            )}

            <div className="overflow-hidden rounded-3xl border border-[#E7E5E0] bg-white shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9F6] text-[#57534E]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Transacción pey</th>
                    <th className="px-5 py-3.5 font-semibold">Tipo</th>
                    <th className="px-5 py-3.5 font-semibold">Monto</th>
                    <th className="px-5 py-3.5 font-semibold">Factura conciliada</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EFE9]">
                  {ledger.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FAF9F6]">
                      <td className="px-5 py-3.5 font-mono font-semibold text-[#14211D]">
                        {tx.id}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#57534E]">{tx.payableType}</td>
                      <td className="px-5 py-3.5 font-mono font-bold text-[#059669]">
                        {fmt(tx.amount)} MXN
                      </td>
                      <td className="px-5 py-3.5">
                        {tx.matchedInvoiceFolio ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 font-mono text-[11px] font-bold text-emerald-800">
                            {tx.matchedInvoiceFolio} ✓
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#F2EFE9] px-3 py-1 text-[11px] text-[#57534E]">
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

        {/* TAB 3: CLABE ACCOUNTS */}
        {tab === 'accounts' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-[#E7E5E0] bg-white p-6 shadow-2xs lg:col-span-5">
              <div className="flex items-center gap-2">
                <Landmark className="h-5 w-5 text-[#059669]" />
                <h2 className="text-base font-bold text-[#14211D]">Agregar cuenta CLABE</h2>
              </div>
              <p className="mt-1 text-xs text-[#57534E]">
                Registra cuentas receptoras por sucursal o socio con{' '}
                <code className="font-mono">POST /bank-account</code>.
              </p>

              <div className="mt-4 space-y-3 text-xs">
                <input
                  type="text"
                  value={clabeAlias}
                  onChange={(e) => setClabeAlias(e.target.value)}
                  placeholder="Alias (ej. Sucursal Polanco)"
                  className="w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 py-2.5"
                />
                <input
                  type="text"
                  value={clabeName}
                  onChange={(e) => setClabeName(e.target.value)}
                  placeholder="Razón social o titular"
                  className="w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 py-2.5"
                />
                <div>
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-[#57534E]">CLABE (18 dígitos)</label>
                    <button
                      type="button"
                      onClick={() => setClabeNumber('012180015826225713')}
                      className="cursor-pointer text-[11px] font-bold text-[#059669] hover:underline"
                    >
                      Autollenar CLABE de prueba
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={18}
                    value={clabeNumber}
                    onChange={(e) =>
                      setClabeNumber(e.target.value.replace(/\D/g, '').slice(0, 18))
                    }
                    placeholder="012180015826225713"
                    className="mt-1 w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 py-2.5 font-mono"
                  />
                </div>
                <select
                  value={clabeEntity}
                  onChange={(e) => setClabeEntity(e.target.value as 'BUSINESS' | 'PERSON')}
                  className="w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 py-2.5"
                >
                  <option value="BUSINESS">Persona Moral (BUSINESS)</option>
                  <option value="PERSON">Persona Física (PERSON)</option>
                </select>

                {error && (
                  <div className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={clabeLoading}
                  onClick={handleRegisterClabe}
                  className="w-full cursor-pointer rounded-2xl bg-[#14211D] py-3 font-bold text-emerald-300 hover:bg-[#1F332D] disabled:opacity-60"
                >
                  {clabeLoading ? 'Registrando...' : 'Registrar CLABE en pey'}
                </button>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-7">
              {bankAccounts.map((acct) => (
                <div
                  key={acct.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E7E5E0] bg-white p-5 shadow-2xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#14211D]">{acct.alias}</span>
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
                    <p className="mt-1 text-xs text-[#57534E]">
                      {acct.name} · CLABE <span className="font-mono">{acct.clabeMasked}</span>
                    </p>
                  </div>
                  {acct.id !== 'default_primary' && (
                    <button
                      type="button"
                      onClick={() => handleRefreshClabe(acct.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E7E5E0] px-3.5 py-1.5 text-xs font-semibold text-[#14211D] hover:bg-[#FAF9F6]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Actualizar
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <details className="mt-8 rounded-3xl border border-[#E7E5E0] bg-white/85 px-6 py-4 shadow-2xs">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-[#14211D] select-none">
            <span>API Explorer pey en vivo (5 endpoints reales)</span>
            <span className="rounded-full bg-[#F2EFE9] px-3 py-1 text-[11px] font-bold">
              {apiLogs.length} llamadas recientes
            </span>
          </summary>
          <div className="mt-4 space-y-1.5 font-mono text-[11px]">
            {apiLogs.length === 0 ? (
              <p className="text-[#57534E]">
                Genera un cobro CoDi® o ejecuta "Sincronizar con pey" para ver aquí la latencia y el endpoint real ejecutado.
              </p>
            ) : (
              apiLogs.map((l, i) => (
                <div key={i} className="flex flex-wrap justify-between gap-2 rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3 py-1.5">
                  <span className="font-bold text-[#14211D]">{l.endpoint}</span>
                  <span className={l.status < 400 ? 'text-emerald-700' : 'text-red-700'}>
                    HTTP {l.status} · {l.ms} ms · {l.ts}
                  </span>
                </div>
              ))
            )}
          </div>
        </details>

        <LiveEngineShowcase />
        <ProjectStorySection
          githubRepoUrl={GITHUB_REPO_URL}
          onOpenCodeModal={() => setLegalModal('code')}
        />
      </main>

      <footer className="mt-14 border-t border-[#E7E5E0] bg-white/70 py-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#57534E]">
          <div className="space-y-1">
            <p className="font-medium text-[#14211D]">
              Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
              <strong>Kelpie Alcalá</strong>.
            </p>
            <p className="text-[11px]">
              <strong>ConciliaYa</strong> integra pagos CoDi® y links de pago mediante el API de pey.
              No es un producto oficial de pey ni de Banco de México. Facturas y datos precargados
              son ficticios para demostración.
            </p>
          </div>
          <div className="flex items-center gap-4 font-semibold text-[#14211D]">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14211D]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#E7E5E0] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#14211D]">Nueva factura</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="cursor-pointer rounded-full border border-[#E7E5E0] p-1.5 text-[#57534E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <input
                type="text"
                value={newClient}
                onChange={(e) => setNewClient(e.target.value)}
                placeholder="Cliente o razón social"
                className="w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-4 py-2.5"
              />
              <input
                type="text"
                value={newRfc}
                onChange={(e) => setNewRfc(e.target.value)}
                placeholder="RFC (ej. XAXX010101000)"
                className="w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-4 py-2.5 font-mono uppercase"
              />
              <input
                type="text"
                value={newConcept}
                onChange={(e) => setNewConcept(e.target.value)}
                placeholder="Concepto o servicio"
                className="w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-4 py-2.5"
              />
              <input
                type="number"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="Monto total MXN"
                className="w-full rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] px-4 py-2.5 font-mono"
              />
              <button
                type="button"
                onClick={handleCreateInvoice}
                className="w-full cursor-pointer rounded-2xl bg-[#14211D] py-3 font-bold text-emerald-300 hover:bg-[#1F332D]"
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
