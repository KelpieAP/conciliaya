import { useState } from 'react';
import { Activity, ArrowRight, ShieldCheck, Sparkles, Zap } from 'lucide-react';

export function LiveEngineShowcase() {
  const [volume, setVolume] = useState<number>(45);
  const [ticket, setTicket] = useState<number>(8500);

  const monthlyGross = volume * ticket;
  const monthlySavings = Math.round(monthlyGross * 0.0406);
  const annualSavings = monthlySavings * 12;

  return (
    <section id="motor-codi" className="mt-10">
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-[#0B1220] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-white px-3 py-1 text-[11px] font-bold text-[#059669]">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Red CoDi® Banxico / SPEI 24/7
            </span>
            <span className="rounded-md border border-[#E2E8F0] bg-white px-3 py-1 text-[11px] font-semibold text-slate-600">
              Facturación &amp; Tesorería B2B
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3.5 w-3.5 text-[#059669]" /> Liquidación &lt; 3 seg
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" /> HMAC-SHA256
            </span>
          </div>
        </div>

        <div className="mt-6">
          <p className="mb-3 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#059669]">
            <Activity className="h-3.5 w-3.5" />
            Motor CoDi® B2B
          </p>
          <div className="grid items-center gap-3 md:grid-cols-7">
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
              <div className="font-mono text-[10px] font-bold uppercase text-[#059669]">1. Factura</div>
              <div className="mt-1 text-xs font-bold">CFDI / Abono</div>
              <div className="mt-0.5 text-[11px] text-slate-500">QR, Push o Link</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" /></div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
              <div className="font-mono text-[10px] font-bold uppercase text-[#059669]">2. API pey</div>
              <div className="mt-1 text-xs font-bold">Orden exacta</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Idempotencia</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" style={{ animationDelay: '0.7s' }} /></div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
              <div className="font-mono text-[10px] font-bold uppercase text-[#059669]">3. Banxico</div>
              <div className="mt-1 text-xs font-bold">SPEI $0.00</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Sin contracargos</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" style={{ animationDelay: '1.4s' }} /></div>
            </div>
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3.5">
              <div className="font-mono text-[10px] font-bold uppercase text-[#059669]">4. ERP</div>
              <div className="mt-1 text-xs font-bold">Conciliado ✓</div>
              <div className="mt-0.5 text-[11px] text-emerald-800">Póliza al instante</div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-5 rounded-lg border border-[#E2E8F0] bg-white p-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#059669]">
              <Sparkles className="h-3.5 w-3.5" />
              Simulador de ahorro vs tarjeta corporativa / pasarela (4.06% IVA incl.)
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Facturas al mes</span>
                  <strong className="font-mono text-[#0B1220]">{volume}</strong>
                </span>
                <input
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="mt-2 w-full cursor-pointer accent-[#059669]"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Factura promedio</span>
                  <strong className="font-mono text-[#0B1220]">${ticket.toLocaleString('es-MX')}</strong>
                </span>
                <input
                  type="range"
                  min={1500}
                  max={25000}
                  step={500}
                  value={ticket}
                  onChange={(e) => setTicket(Number(e.target.value))}
                  className="mt-2 w-full cursor-pointer accent-[#059669]"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 lg:col-span-5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">Ahorro mensual</span>
              <span className="font-mono text-2xl font-extrabold text-[#059669]">
                ${monthlySavings.toLocaleString('es-MX')} MXN
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2 text-xs">
              <span className="text-slate-600">Ahorro anual proyectado</span>
              <span className="inline-flex items-center gap-1 font-mono font-bold text-[#0B1220]">
                <ArrowRight className="h-3 w-3 text-[#059669]" />
                ${annualSavings.toLocaleString('es-MX')} MXN/año
              </span>
            </div>
            <div className="mt-3 space-y-1.5 text-[10px] text-slate-600">
              <div className="flex items-center gap-2">
                <span className="w-20">CoDi® pey</span>
                <div className="h-2 flex-1 rounded-full bg-emerald-100">
                  <div className="h-2 w-2 rounded-full bg-emerald-600" />
                </div>
                <span className="font-mono font-bold text-[#059669]">$0.00</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-20">Pasarela 4.06%</span>
                <div className="h-2 flex-1 rounded-full bg-rose-100">
                  <div className="h-2 w-full rounded-full bg-rose-500/80" />
                </div>
                <span className="font-mono font-bold text-rose-600">-${monthlySavings.toLocaleString('es-MX')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
