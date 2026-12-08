import { CheckCircle2, Code2, FileCheck2, Gauge, Landmark, MailCheck, ShieldCheck } from 'lucide-react';

interface ProjectStorySectionProps {
  githubRepoUrl?: string;
  onOpenCodeModal: () => void;
}

export function ProjectStorySection({ githubRepoUrl, onOpenCodeModal }: ProjectStorySectionProps) {
  return (
    <section className="mx-auto mt-10 max-w-6xl space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-950 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          ¿Por qué nace ConciliaYa?
        </span>
        <h2 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
          Facturas y abonos que se concilian solos, sin pedir capturas de transferencia por WhatsApp.
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          Freelancers, despachos y PyMEs en México pierden horas cada semana revisando estados de
          cuenta para saber qué cliente pagó qué factura, o regalan hasta el 3.6% en comisiones de
          tarjeta. Con <strong>ConciliaYa + CoDi® vía pey</strong>, cada factura genera su QR CoDi®,
          Push o Link multi-abono a $0 comisión y se concilia sola en tiempo real.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <FileCheck2 className="h-5 w-5 text-indigo-700" />
            <h3 className="mt-2.5 text-sm font-bold text-slate-900">
              Cero conciliación manual
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Cada cobro viaja etiquetado con el folio de la factura y se cruza automáticamente vía
              webhooks firmados y <code className="font-mono">GET /transaction/api-key</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <ShieldCheck className="h-5 w-5 text-indigo-700" />
            <h3 className="mt-2.5 text-sm font-bold text-slate-900">
              Cobros B2B a $0.00 comisión CoDi®
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              En facturas de $3,000 a $15,000 MXN, evitar el ~3.6% de pasarelas tradicionales
              representa cientos o miles de pesos ahorrados en cada proyecto.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <CheckCircle2 className="h-5 w-5 text-emerald-700" />
            <h3 className="mt-2.5 text-sm font-bold text-slate-900">
              Abonos parciales y múltiples CLABEs
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Aprovecha <code className="font-mono">/payment-link/create</code> con pagos parciales
              y registra cuentas CLABE programáticamente con <code className="font-mono">/bank-account</code>.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <Gauge className="h-3.5 w-3.5 text-indigo-600" />
              Próximas actualizaciones
            </span>
            <h3 className="mt-1 text-xl font-bold text-slate-900">
              De conciliación en tiempo real a cierre contable automático para despachos
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Hoy en vivo: QR/Push CoDi® + Payment Links + Conciliación API + CLABEs
            </span>
            {githubRepoUrl ? (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-950 px-3.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-indigo-900"
              >
                <Code2 className="h-3.5 w-3.5" />
                Ver el código
              </a>
            ) : (
              <button
                type="button"
                onClick={onOpenCodeModal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-indigo-950 px-3.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-indigo-900"
              >
                <Code2 className="h-3.5 w-3.5" />
                Ver el código
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <FileCheck2 className="h-4 w-4 text-indigo-600" />
              Timbrado CFDI 4.0 automático
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Al conciliarse el pago en pey, generar el complemento de pago REP ante el SAT de forma
              automática sin capturar pólizas.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <MailCheck className="h-4 w-4 text-indigo-600" />
              Recordatorios automáticos de cobro
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Envío programado por correo o WhatsApp con el QR CoDi® y link de abono 3 días antes
              del vencimiento.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Landmark className="h-4 w-4 text-indigo-600" />
              Exportación CONTPAQi / Alegra
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Descarga en CSV y póliza contable agrupada por cuenta CLABE receptora y método de pago.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
