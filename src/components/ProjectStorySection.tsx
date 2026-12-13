import { CheckCircle2, Code2, FileCheck2, Gauge, Landmark, MailCheck, ShieldCheck } from 'lucide-react';

interface ProjectStorySectionProps {
  githubRepoUrl?: string;
  onOpenCodeModal: () => void;
}

export function ProjectStorySection({ githubRepoUrl, onOpenCodeModal }: ProjectStorySectionProps) {
  return (
    <section className="mx-auto mt-14 max-w-5xl">
      <details className="group rounded-3xl border border-[#E7E5E0] bg-white/85 px-6 py-4 shadow-2xs">
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-[#57534E] select-none">
          <span>Historia, arquitectura y próximos pasos de ConciliaYa</span>
          <span className="rounded-full bg-[#F2EFE9] px-3 py-1 text-[11px] font-bold text-[#14211D] group-open:hidden">Ver detalles</span>
          <span className="hidden rounded-full bg-[#F2EFE9] px-3 py-1 text-[11px] font-bold text-[#14211D] group-open:inline">Ocultar</span>
        </summary>
        <div className="mt-6 space-y-6">
      <div className="rounded-3xl border border-[#E7E5E0] bg-white p-7 shadow-2xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14211D] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          ¿Por qué nace ConciliaYa?
        </span>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#14211D]">
          Facturas que se cobran con CoDi® y se concilian solas, sin capturas de pantalla.
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#57534E]">
          Freelancers y PyMEs en México pierden horas cruzando transferencias a mano o pagan hasta
          3.6% en comisiones de tarjeta. Con <strong>ConciliaYa + pey</strong>, cada factura
          genera su cobro CoDi® a $0.00 de comisión y queda marcada como liquidada en automático.
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-4">
            <FileCheck2 className="h-5 w-5 text-[#14211D]" />
            <h3 className="mt-2.5 text-sm font-bold text-[#14211D]">
              Adiós a las capturas de WhatsApp
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
              Cada pago viaja etiquetado con el folio de factura y se concilia vía webhooks firmados
              y <code className="font-mono">GET /transaction/api-key</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-4">
            <ShieldCheck className="h-5 w-5 text-[#059669]" />
            <h3 className="mt-2.5 text-sm font-bold text-[#14211D]">
              $0.00 en comisiones bancarias
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
              En facturas B2B de $3,000 a $15,000 MXN, cobrar por CoDi® en lugar de tarjeta ahorra
              cientos o miles de pesos cada mes.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <CheckCircle2 className="h-5 w-5 text-emerald-700" />
            <h3 className="mt-2.5 text-sm font-bold text-[#14211D]">
              Abonos parciales y múltiples CLABEs
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
              Usa Links de Pago con abonos parciales y da de alta cuentas CLABE programáticamente
              con <code className="font-mono">POST /bank-account</code>.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-[#E7E5E0] bg-white p-7 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
              <Gauge className="h-3.5 w-3.5 text-[#059669]" />
              Próximas actualizaciones
            </span>
            <h3 className="mt-1 text-xl font-bold text-[#14211D]">
              Cierre contable automático para despachos y PyMEs
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Hoy en vivo: QR/Push CoDi® + Links + Conciliación + CLABEs
            </span>
            {githubRepoUrl ? (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#14211D] px-3.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-[#1F332D]"
              >
                <Code2 className="h-3.5 w-3.5" />
                Ver el código
              </a>
            ) : (
              <button
                type="button"
                onClick={onOpenCodeModal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#14211D] px-3.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-[#1F332D]"
              >
                <Code2 className="h-3.5 w-3.5" />
                Ver el código
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#14211D]">
              <FileCheck2 className="h-4 w-4 text-[#059669]" />
              Timbrado CFDI 4.0 automático
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
              Emitir complemento de pago REP ante el SAT al instante en cuanto pey confirma el cobro.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#14211D]">
              <MailCheck className="h-4 w-4 text-[#059669]" />
              Recordatorios por WhatsApp
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
              Envío automático del QR CoDi® y saldo pendiente 3 días antes del vencimiento.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E5E0] bg-[#FAF9F6] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#14211D]">
              <Landmark className="h-4 w-4 text-[#059669]" />
              Exportación CONTPAQi / CSV
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
              Descarga contable agrupada por cuenta CLABE receptora, cliente y método de pago.
            </p>
          </div>
        </div>
      </div>
        </div>
      </details>
    </section>
  );
}
