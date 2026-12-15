# ConciliaYa

[![CI](https://github.com/KelpieAP/conciliaya/actions/workflows/ci.yml/badge.svg)](https://github.com/KelpieAP/conciliaya/actions/workflows/ci.yml)

Portal B2B de **facturación CFDI y conciliación automática** con **CoDi® QR**, **CoDi® Push**, **Links de Pago multi-abono**, **consulta de transacciones** y **registro programático de cuentas CLABE** vía **pey** a **$0.00 de comisión**.

- **Demo en vivo:** https://conciliaya.onrender.com
- **Video Demo (YouTube):** https://youtu.be/ibOkPhcIChI

<!-- HACKATON-CRITERIA-START -->
## Guía rápida para el Jurado (5 Criterios Oficiales · Hackatón México 2026)

> Cada fila enlaza al segundo exacto del video demo (`0:57`) y al archivo de código en este repositorio:

| Criterio Oficial (Peso) | Segundo en Video | Qué demuestra | Evidencia en Código |
| :--- | :---: | :--- | :--- |
| **1. Uso de CoDi® y API de `pey` (30%)** | [`0:09` Generación QR](https://youtu.be/ibOkPhcIChI?t=9) · [`0:20` Escaneo real](https://youtu.be/ibOkPhcIChI?t=20) | Generación de QR CoDi® real en producción + escaneo en app bancaria | [server/peyClient.ts](server/peyClient.ts) |
| **2. Impacto y relevancia (25%)** | [`0:00` Problema](https://youtu.be/ibOkPhcIChI?t=0) · [`0:28` Ahorro 4.06%](https://youtu.be/ibOkPhcIChI?t=28) | PyMEs y despachos B2B eliminan capturas de pantalla y concilian facturas en segundos | [README.md](README.md) |
| **3. Experiencia y diseño (15%)** | [`0:09` Flujo UX](https://youtu.be/ibOkPhcIChI?t=9) | Panel financiero claro con cobro exacto/parcial, ocultamiento de QR al pagar y pestaña Conciliación | [src/App.tsx](src/App.tsx) |
| **4. Ejecución técnica (15%)** | [`0:28` Webhook e Idempotencia](https://youtu.be/ibOkPhcIChI?t=28) | Integración multi-endpoint pey (QR, Push, Payment Links, CLABE) + webhook HMAC + pruebas automatizadas | [server/index.ts](server/index.ts) · [server/store.ts](server/store.ts) · [Pruebas automatizadas](server/__tests__/api.test.mjs) |
| **5. Originalidad (15%)** | [`0:00` Propuesta](https://youtu.be/ibOkPhcIChI?t=0) · [`0:39` Ventajas](https://youtu.be/ibOkPhcIChI?t=39) | Conciliación automática de facturas B2B con registro de cuentas CLABE y bloqueo de dobles cobros | [src/App.tsx](src/App.tsx) |

## Ventajas clave frente a otras propuestas

- **Demo web en 1 clic (sin descargas ni APKs):** funciona directo en cualquier navegador móvil o de escritorio sin instalar apps.
- **Código 100% abierto y auditable:** frontend + backend completos en GitHub con pruebas automatizadas (`node --test`).
- **Uso multi-endpoint real de `pey`:** `POST /codi/qr` + `POST /codi/pn` + `POST /payment-links` + `CLABE` + Standard Webhooks HMAC-SHA256.
- **Cobros reales a `$0.01 MXN`:** modo jurado activo en producción para validar con cualquier app bancaria de México.
<!-- HACKATON-CRITERIA-END -->

<!-- HACKATON-COMPARISON-START -->
## Comparativa directa vs. alternativas actuales en México

| Dimensión | **ConciliaYa (CoDi® + pey multi-endpoint)** | Transferencia SPEI + captura por WhatsApp | Pasarela con tarjeta B2B (`~3.5%–4.06%`) |
| :--- | :--- | :--- | :--- |
| **Comisión por factura** | **`$0.00 MXN` (0%)** | `$0.00` (horas-hombre conciliando) | `~3.5% – 4.06%` por factura |
| **Conciliación contable** | **Automática en tiempo real** vía webhook HMAC | Manual leyendo PDFs y capturas de pantalla | Diferida 24–72 horas |
| **Métodos `pey` integrados** | **4 canales:** `QR`, `Push`, `Payment Links`, `CLABE` | Solo CLABE manual | Solo tarjeta |
| **Prevención de dobles cobros** | **Oculta el QR automáticamente** al liquidarse | Riesgo de pago duplicado | Riesgo de contracargo |

## Evidencia técnica verificada en producción

- **Cobro real a `$0.01 MXN`:** validado en entorno productivo de `pey` con escaneo en app bancaria y conciliación automática del folio.
- **Seguridad e idempotencia:** verificación `standardwebhooks` HMAC-SHA256, idempotencia anti-duplicados y bloqueo de QR tras liquidación.
- **Calidad comprobable:** pruebas unitarias automatizadas (`node --test server/__tests__/api.test.mjs`) y demo web en vivo con `0` errores de consola.
<!-- HACKATON-COMPARISON-END -->


> **Por qué nace:** Freelancers, despachos y PyMEs pierden horas conciliando transferencias a mano con capturas de pantalla o pierden hasta 4.06% en comisiones de terminal. ConciliaYa vincula cada factura con cobros reales en `api.pey.mx` y la marca liquidada o parcialmente abonada al instante, separando claramente **Pendiente por cobrar** vs. **Cobrado**.

## Para el Jurado (Verificación en 30 segundos)

1. Entra a **[conciliaya.onrender.com](https://conciliaya.onrender.com)** y selecciona cualquier factura pendiente (`FAC-2026-041`).
2. Elige **Código QR CoDi®** (en **Modo Jurado \$0.01 MXN** activo por defecto) para generar un cobro real en `api.pey.mx`, y usa **Simular confirmación** o paga desde tu app bancaria.
3. Abre **Ver / Imprimir factura** (verifica que una factura liquidada oculta el QR para evitar doble cobro), revisa la pestaña **Conciliación** y exporta tu póliza en **CSV** desde **Menú**.

## Flujo de arquitectura

```mermaid
sequenceDiagram
    participant C as Cliente
    participant F as ConciliaYa (Facturación + Backend)
    participant P as pey API (QR / Push / Payment Link / Bank Account / Transactions)

    F->>P: POST /codi/qr, /codi/pn o /payment-link/create (isMultiplePayments: true)
    P-->>F: QR CoDi®, Push o Checkout Link
    C->>P: Paga saldo total o abono ($0 comisión CoDi®)
    P->>F: Webhook firmado HMAC-SHA256 (codi.* / payment_link.status_updated)
    F->>P: GET /transaction/api-key (Conciliación directa)
    F-->>F: Cruza folio y marca factura Conciliada ✓
```

## Capacidades del API de `pey` integradas

| Endpoint `pey` | Uso en ConciliaYa | Beneficio |
|---|---|---|
| `POST /codi/qr` | QR CoDi® por monto exacto o parcial | Cobro sin pasarela ni comisiones |
| `POST /codi/pn` | Notificación Push al celular del cliente | Pago biométrico en 1 toque |
| `POST /payment-link/create` | Links de pago multi-abono (`PARTIAL → PAID`) | Abonos parciales sin perder el saldo |
| `GET /transaction/api-key` | Póliza y libro de conciliación | Cruce automático por folio |
| `POST /bank-account` | Registro programático de cuentas CLABE | Enrutamiento directo a sucursales |

## Seguridad y Cumplimiento

- **Cero custodia de fondos:** Liquidación directa cuenta-a-cuenta vía **Banxico CoDi® / SPEI** usando `pey`.
- **Verificación criptográfica:** Webhooks firmados (`standardwebhooks` / HMAC-SHA256) e idempotencia anti-duplicados.
- **Privacidad (LFPDPPP):** Sin captura de tarjetas ni contraseñas bancarias.

## Stack y Pruebas

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons.
- **Backend:** Node.js, Express 5, `qrcode`, `standardwebhooks`, integración completa con `https://api.pey.mx`.
- **Pruebas:** `node --test server/__tests__/api.test.mjs` + `npm run build`.
