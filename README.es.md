<p align="center">
  <img src="docs/brand/kipurun-banner-3x1-1500x500.png" alt="KipuRun — Pay-per-execution AI on Solana" width="100%">
</p>

<p align="center">
  <strong>Micropagos por ejecución verificada sobre Solana.</strong><br>
  Paga 0.03 USDC por una ejecución de IA — sin cuenta, sin suscripción, sin tarjeta de crédito.
</p>

<p align="center">
  <a href="https://www.kipurun.me"><b>www.kipurun.me</b></a> ·
  <a href="#pruébalo-en-2-minutos">cómo probarlo</a> ·
  <a href="https://explorer.solana.com/address/ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA?cluster=devnet">programa en Explorer</a> ·
  <a href="https://youtu.be/V42efX-9vpE">video del pitch</a>
</p>

<p align="center">
  <img alt="Solana devnet" src="https://img.shields.io/badge/Solana-devnet-14F195?style=flat-square&labelColor=0e0e10">
  <img alt="Anchor 1.2.2" src="https://img.shields.io/badge/Anchor-1.2.2-FF6B35?style=flat-square&labelColor=0e0e10">
  <img alt="x402" src="https://img.shields.io/badge/HTTP-402-8b5cf6?style=flat-square&labelColor=0e0e10">
  <img alt="tests 4/4" src="https://img.shields.io/badge/tests-4%2F4-10b981?style=flat-square&labelColor=0e0e10">
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-888?style=flat-square&labelColor=0e0e10">
</p>

<p align="center"><a href="README.md">English</a> · <b>Español</b></p>

---

> **Dev3pack Global Hackathon 2026** · Local Build Station: Cuenca, Ecuador
>
> El *kipu* andino registraba cuentas mediante nudos verificables en cuerdas. KipuRun hace lo mismo con recibos on-chain: cada ejecución deja su propio nudo, atado criptográficamente a la petición que lo originó. Los tres nudos del logo son los tres destinos del reparto: **80%** al creador, **17%** al fondo de APIs, **3%** al protocolo.

---

## Índice

1. [El problema](#el-problema)
2. [Por qué ahora](#por-qué-ahora)
3. [La solución](#la-solución)
4. [Cómo funciona](#cómo-funciona)
5. [Por qué esto no es un transfer disfrazado](#por-qué-esto-no-es-un-transfer-disfrazado)
6. [Pruébalo en 2 minutos](#pruébalo-en-2-minutos)
7. [Evidencia on-chain](#evidencia-on-chain)
8. [Integración con los sponsors](#integración-con-los-sponsors)
9. [Mercado y modelo de negocio](#mercado-y-modelo-de-negocio)
10. [Qué está construido y qué no](#qué-está-construido-y-qué-no)
11. [Cómo correrlo](#cómo-correrlo)
12. [Estructura del repo](#estructura-del-repo)
13. [Nota técnica para el jurado](#nota-técnica-para-el-jurado)
14. [Aplicaciones futuras](#aplicaciones-futuras)
15. [Roadmap](#roadmap)
16. [Equipo](#equipo)

---

## El problema

### Hay una fractura estructural bajo los 2 dólares

Las pasarelas tradicionales no están rotas por descuido: su estructura de costos las vuelve matemáticamente inviables en tickets pequeños. El costo relativo diverge hacia el infinito conforme el precio tiende a cero.

| Riel | Cobro de **0.10 USD** | Cobro de **0.50 USD** |
| :--- | :--- | :--- |
| **Stripe** (EE. UU., doméstico) | **Rechazado** — mínimo técnico de 0.50 USD | retiene 0.33 USD (**65.4%** internacional) |
| **PayPal Ecuador** (tarifa micropagos) | retiene **56.5%** | retiene ~19% |
| **PayPal Ecuador** (retiro al banco) | — | **10.00 USD mínimo** por retiro |
| **Solana** (mediana Q3 2026) | 0.0005 USD (**0.5%**) | 0.0005 USD (**0.1%**) |

Fuentes: [Stripe Pricing](https://stripe.com/en-us/pricing) · [Stripe Currencies](https://docs.stripe.com/currencies) · [PayPal Ecuador](https://www.paypal.com/ec/business/paypal-business-fees) · [Blockworks Q3 2026](https://app.blockworks.com/report/solana-token-holder-report-q3-2026)

**La zona entre 0.01 y 0.49 USD es un vacío absoluto de mercado.** No es que sea caro: es que no existe.

### Quien construye desde LatAm no puede cobrar

[Stripe no opera](https://stripe.com/global) con cuentas locales en **Ecuador, Perú, Colombia ni Argentina**. En Sudamérica solo soporta Brasil y México. Una desarrolladora en Quito que quiera monetizar una herramienta tiene dos caminos: constituir una LLC en el extranjero, o perder el 56–65% con PayPal más 10 USD por cada retiro.

Recaudar 20 micropagos de 0.50 USD —10 USD brutos— deja **0 USD netos** tras el retiro mínimo.

### Quien consume paga de más

En América Latina el usuario promedio mantiene **3.5 suscripciones** y gasta **444 USD al año**; el **80%** considera que hay demasiados servicios de suscripción ([Bango LATAM, N=6,400](https://bango.com/wp-content/uploads/2024/09/Bango_Global_Trends_Report.pdf)). En EE. UU., el **62%** declara que no puede pagar todas las suscripciones que necesita ([Bango 2025, N=5,000](https://bango.com/wp-content/uploads/2025/03/Bango_Subscriptions_Assemble.pdf)).

Un estudiante que necesita extraer el texto de un paper y escucharlo como audio hoy debe contratar [Firecrawl](https://www.firecrawl.dev/pricing) (**19 USD/mes**) y [ElevenLabs](https://elevenlabs.io/pricing/api) (**22 USD/mes**): **41 USD mensuales para una tarea de diez minutos**. Y los créditos prepagados que compre **caducan si cancela**.

### Y los agentes de IA no tienen tarjeta

Un agente autónomo no posee tarjeta de crédito, no puede crear una cuenta de usuario ni aceptar términos de servicio. El modelo de suscripción con clave API asume un humano con identidad bancaria detrás. Para una máquina que necesita llamar una API una vez, **no hay riel**.

### Lo que este proyecto decidió NO hacer

La investigación previa evaluó cuatro nichos y descartó explícitamente el comercio local P2P. En Ecuador, [Deuna](https://origen-portal.pichincha.com/deuna) supera los **6 millones de usuarios** y **620,000 comercios** cobrando **0.00 USD** entre personas. Fenómenos idénticos con Pix, Yape y Nequi.

Para pagar un almuerzo en Cuenca, blockchain no aporta nada. **KipuRun solo ataca donde los rieles tradicionales fallan de verdad:** pagos globales, programables, por debajo de 0.50 USD, y máquina-a-máquina.

---

## Por qué ahora

Tres condiciones convergen en 2026, y ninguna existía hace dos años:

1. **La red es suficientemente barata.** La comisión mediana real en Solana durante Q3 2026 promedió **0.0005 USD** y no superó 0.0007 USD ningún día. Sobre un cobro de 0.05 USD eso es 1.0% de fricción.
2. **El estándar existe y tiene tracción.** [x402](https://solana.com/x402) sobre `HTTP 402 Payment Required` acumula **66 millones de transacciones** y **265,000 compradores y vendedores** en Solana.
3. **El mercado objetivo está explotando.** El mercado global de APIs de IA se estima entre **57,850** ([MarketsandMarkets](https://www.prnewswire.com/news-releases/ai-api-market-worth-166-70-billion-by-2031--report-by-marketsandmarkets-302950337.html)) y **82,600 millones USD** ([Grand View Research](https://www.grandviewresearch.com/industry-analysis/ai-api-market-report)) en 2026, con proyecciones de 166.7B para 2031 y 575.7B para 2033.

También hay una lección histórica que condiciona el diseño: **Blendle** registró 1 millón de usuarios pero solo ~150,000 llegaron a pagar alguna vez, y cerró su modelo de micropagos. **Coil** cerró en 2023. El micropago por *leer* fracasa porque el usuario no conoce la calidad antes de pagar.

Por eso KipuRun **no cobra por contenido, cobra por ejecución**: pagas por un resultado determinista que no existía antes de tu petición.

---

## La solución

Una pasarela de micro-herramientas de IA con pago por ejecución, con **dos caras sobre el mismo contrato**:

| | Flujo humano | Flujo agente |
| :--- | :--- | :--- |
| **Interfaz** | Web + wallet, 1 clic | `POST /run-tool` |
| **Autenticación** | firma de wallet | ninguna |
| **Requisitos** | ninguna cuenta | sin cuenta, sin API key, sin tarjeta |
| **Resultado** | Markdown + audio en pantalla | JSON + MP3 en base64 |

Cada pago de 0.03 USDC se liquida **atómicamente en una sola transacción**:

| Destino | Porcentaje | Monto |
| :--- | ---: | ---: |
| Creador del flujo | 80% | 0.024000 |
| Fondo de reposición de créditos API | 17% | 0.005100 |
| Tesorería del protocolo | 3% | 0.000900 |
| **Total** | **100%** | **0.030000** |

Sin intermediario que retenga fondos, sin umbral mínimo de retiro, sin esperar 15 días. El creador cobra en el mismo bloque.

---

## Cómo funciona

```
Humano (web + wallet)  ─┐
                        ├─→  GATEWAY (Supabase Edge Function)
Agente (CLI / MCP)     ─┘         │
                                  │  1. sin X-PAYMENT  → 402 + cotización
                                  │  2. con X-PAYMENT  → verifica recibo on-chain
                                  │  3. solo entonces  → ejecuta las APIs
                                  ▼
                   ┌──────────────────────────────┐
                   │  Programa Anchor (devnet)    │
                   │  ToolRegistry  · precio+split│
                   │  AccessReceipt · anti-replay │
                   │  split atómico 80/17/3 USDC  │
                   └──────────────────────────────┘
                                  │
                   Firecrawl (scrape) + ElevenLabs (TTS)
```

### El ciclo 402, paso a paso

```
→ POST /run-tool                      sin credenciales
← 402 Payment Required                precio, red, requestHash, nonce, reparto
→ pay_and_settle_call(requestHash)    firma on-chain
← confirmada                          ~2 s
→ POST /run-tool + X-PAYMENT          prueba de pago
← 200 OK                              markdown + audio + recibo
```

### La decisión de diseño que lo sostiene todo

El `AccessReceipt` es un PDA sembrado con `[b"receipt", tool_pubkey, request_hash]`, donde:

```
request_hash = sha256( tool_id || 0x00 || url || 0x00 || nonce )
```

Una sola decisión resuelve tres problemas:

1. **Anti-replay sin código extra.** Si alguien reintenta la misma petición, `init` falla porque la cuenta ya existe. No puedes pagar una vez y ejecutar mil veces.
2. **Verificación O(1).** El gateway no escanea firmas ni historial: deriva el PDA y hace un único `getAccountInfo`.
3. **Prueba auditable y atada.** El gateway **recalcula** el hash desde el cuerpo recibido y lo compara. Pagar por una URL barata y ejecutar otra distinta es imposible.

### El orden de operaciones importa

El gateway **nunca** gasta un crédito de Firecrawl o ElevenLabs antes de confirmar que el dinero se movió on-chain:

```
decodificar X-PAYMENT → recalcular hash → comparar → derivar PDA
→ getAccountInfo → validar monto → SOLO ENTONCES ejecutar las APIs
```

---

## Por qué esto no es un transfer disfrazado

El error más común en hackathons de Solana es presentar una transferencia SPL envuelta en un programa. Tres propiedades lo descartan aquí:

**1. Los destinos están grabados on-chain.** Las tres wallets se fijan en el `ToolRegistry` al registrar la herramienta y se validan con la constraint `address` en el momento del pago. Un cliente malicioso no puede redirigir el reparto hacia wallets propias.

```rust
#[account(mut, address = tool.creator_ata @ KipuError::InvalidDestination)]
pub creator_ata: Account<'info, TokenAccount>,
```

**2. El reparto es exacto, sin polvo perdido.** El remanente de la división entera va a tesorería, de modo que la suma de las tres partes es *exactamente* el precio. Hay un test que lo verifica como invariante.

```rust
let treasury_amount = price.checked_sub(creator_amount)?.checked_sub(api_amount)?;
```

**3. Atomicidad real.** Si una de las tres transferencias falla, la transacción completa se revierte. No existe un estado intermedio donde el creador cobró pero el fondo de API no.

---

## Pruébalo en 2 minutos

### Opción A — sin instalar nada (flujo agente)

Un agente pide el recurso sin credenciales y el servidor responde con el precio:

```bash
curl -i -X POST https://snwaxvxatwpwtyweespp.supabase.co/functions/v1/run-tool \
  -H "Content-Type: application/json" \
  -d '{"toolId":"research-audio","url":"https://solana.com/x402"}'
```

Devuelve `402 Payment Required` con la cotización, la red, el `requestHash` y el reparto. **Sin cuenta, sin API key, sin tarjeta.** Es el camino que ningún riel tradicional puede servir.

### Opción B — desde el navegador (flujo humano)

**1. Prepara la wallet.** Instala [Phantom](https://phantom.app) y ponla en **devnet**:
> Phantom → ⚙ Settings → *Developer Settings* → **Testnet Mode** → **Devnet**
>
> Si la dejas en mainnet, la firma falla con un error de simulación que no dice nada útil.

**2. Consigue fondos de prueba.** El mint es propio, así que la autoridad de acuñación no puede vivir en el navegador. Clona el repo y ejecuta el faucet con tu dirección de Phantom:

```bash
git clone https://github.com/Luis-Yanza/KipuRun.git && cd KipuRun && npm install
npm run fund -- --address <TU_PUBKEY_DE_PHANTOM>
```

Recibirás **50 mUSDC** y **0.1 SOL** para comisiones.

**3. Abre [www.kipurun.me](https://www.kipurun.me)** y conecta la wallet.

**4. Pega un documento.** Puedes usar este, que ya está publicado y verificado:

```
https://docs.google.com/document/d/1bXZzJBeSe-6JAV0WX6QwjbNHCxEnIltyDJ9kiVmlbfs/edit?usp=sharing
```

**5. Pulsa «Extraer + briefing de audio — 0.030000 USDC»** y firma una vez.

### Qué deberías ver

| | |
| :--- | :--- |
| Los tres saldos del reparto | suben en vivo: +0.024 / +0.0051 / +0.0009 |
| La cuerda del kipu | gana un nudo, leído del contador on-chain |
| Las tres fases | pago → firma → verificación, en verde |
| El resultado | el Markdown extraído y un reproductor de audio |
| El recibo | un ticket con el hash de la petición y su enlace al Explorer |

---

> **Sobre el documento de prueba:** tiene que ser un **Google Doc** o una página HTML pública. Un archivo subido a Drive (`drive.google.com/file/d/…`) **no funciona**: Firecrawl no puede procesar el visor dinámico ni la descarga binaria, y devuelve error 500. Si quieres usar uno propio, créalo como documento de Google y compártelo con «cualquiera con el enlace».

---

## Evidencia on-chain

| | |
| :--- | :--- |
| Cluster | devnet |
| **Program ID** | [`ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA`](https://explorer.solana.com/address/ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA?cluster=devnet) |
| **Tool PDA** (`research-audio`, 0.03) | [`J67biJEQQYQiikrbbzZofG9DuSp3vja6tWfFFh9UdnHv`](https://explorer.solana.com/address/J67biJEQQYQiikrbbzZofG9DuSp3vja6tWfFFh9UdnHv?cluster=devnet) |
| Mint de pago (mUSDC, 6 dec) | `HqmwFftFuYYG4qkcuomHF8UoAnG3po6U7ALms4XDsKL5` |
| **Demo en vivo** | https://www.kipurun.me *(también en [kipurun.vercel.app](https://kipurun.vercel.app))* |
| **Gateway (HTTP 402)** | `https://snwaxvxatwpwtyweespp.supabase.co/functions/v1/run-tool` |

### Una ejecución real, liquidada en 999 ms

| Destino | Delta |
| :--- | ---: |
| Creador del flujo (80%) | +0.024000 |
| Fondo de créditos API (17%) | +0.005100 |
| Tesorería del protocolo (3%) | +0.000900 |
| **Suma** | **0.030000** — exacto |

- Transacción: [`MQNqBHSJ9oSuf4t…`](https://explorer.solana.com/tx/MQNqBHSJ9oSuf4t34Nyao18SepfBAzgTqydFsZWQ9c6gS1Kmi9hxJwyfTW45vaB76Vq6wWdZzPfh6XQ5qTP8Fnb?cluster=devnet)
- Recibo (`AccessReceipt` PDA): [`8D6T7MSNqcsHmru…`](https://explorer.solana.com/address/8D6T7MSNqcsHmruSuwmKguyJ6yNMWFKxhqH9MCb3E9oj?cluster=devnet)

Reproducible con `npm run pay`.

### Ciclo completo end-to-end, con APIs reales

```
→ POST /run-tool            sin cuenta, sin API key, sin tarjeta
← 402 Payment Required      0.030000 USDC · solana-devnet
→ firma pay_and_settle_call
← confirmada en 1959 ms
→ POST /run-tool con X-PAYMENT
← 200 OK                    markdown 4657 caracteres · audio 919 KB · ejecución #6
```

### El gateway bloquea los cuatro casos

| Caso | Resultado |
| :--- | :--- |
| Petición sin `X-PAYMENT` | `402` + cotización |
| Hash válido pero **sin pago on-chain** | `402` — *"recibo inexistente: el pago no ocurrió"* |
| **Pago por una URL, ejecución de otra** | `400` — hash recalculado no coincide |
| Pago real + reintento | verificación **pasa**, se ejecutan las APIs |

### Tests

```
kipurun
  ✔ registra la herramienta con el precio y el reparto correctos
  ✔ reparte el pago de forma exacta, sin polvo perdido
  ✔ rechaza reutilizar el mismo requestHash (anti-replay)
  ✔ rechaza un reparto que no suma 10000 bps
4 passing
```

Corridos **contra el programa desplegado en devnet**, no contra un validador local.

---

## Integración con los sponsors

| Sponsor | Uso | No decorativo porque… |
| :--- | :--- | :--- |
| **Solana** | Programa Anchor, liquidación atómica, PDAs deterministas | Es la única capa donde el ticket de 0.03 USD es viable |
| **x402** | Estándar `HTTP 402` implementado en el gateway | Es lo que permite al agente pagar sin cuenta |
| **Firecrawl** | Extracción del contenido web | Es la API cuyo costo por suscripción justifica el pay-per-call |
| **ElevenLabs** | Síntesis de voz del briefing | Idem: 22 USD/mes vs. 0.03 por ejecución |
| **Supabase** | Edge Function como gateway (Deno, sin servidor) | Verifica el recibo on-chain antes de gastar créditos |

El **17% del reparto** va precisamente al fondo que repone los créditos de Firecrawl y ElevenLabs: el modelo económico contempla el costo real de los sponsors, no los asume gratis.

### Tracks a los que aplica

| Track | Evidencia |
| :--- | :--- |
| **Best App Overall on Solana** | Programa Anchor con lógica económica real, desplegado y verificado en devnet, con demo pública funcionando end-to-end |
| **Best Agentic App on Solana** | Un agente paga una API sin cuenta, sin API key y sin tarjeta, vía `HTTP 402` + firma on-chain. Es el caso de uso que ningún riel tradicional puede servir — ver [`scripts/03-agent-demo.ts`](scripts/03-agent-demo.ts) |
| **Best Solana app using Firecrawl** | Extracción real del contenido, ejecutada **solo después** de verificar el pago on-chain |
| **Best Solana app built with ElevenLabs** | Síntesis de voz del briefing, con el 17% del reparto destinado a reponer sus créditos |
| **Best Solana app using Supabase** | Edge Function (Deno) como gateway `402`, verificando el recibo on-chain antes de gastar créditos de API |

**No aplica**, y se dice explícitamente: *Best Seeker Mobile App* (no hay app móvil nativa ni integración con Solana Mobile Stack), *Best Solana app powered by Pollar* (no se usa), *Best Solana game using Byte* (no es un juego).

*Best DeFi App on Solana* es un caso límite: KipuRun es infraestructura de pagos programables, no un primitivo DeFi — no hay préstamos, swaps ni rendimiento.

---

## Mercado y modelo de negocio

| Nivel | Valor anual | Base |
| :--- | :--- | :--- |
| **TAM** | 57,850 – 82,600 M USD | Mercado global de APIs de IA, 2026 (dos fuentes independientes) |
| **SAM** | 578 – 1,652 M USD | *Estimación:* 1–2% del TAM en consumo desagregado (devs independientes, estudiantes sin tarjeta internacional, agentes vía HTTP 402) |
| **SOM** (12–18 meses) | ~108,000 USD GMV | *Estimación:* 3,000 usuarios activos × 60 llamadas/mes × 0.05 USD |

**Ingreso del protocolo:** 3% de cada ejecución. En el SOM proyectado, entre 5,400 y 10,800 USD anuales en comisiones netas.

> Las filas marcadas como *estimación* son cálculos derivados con supuestos explícitos, no datos primarios. El TAM sí proviene de reportes publicados.

**Dato que falta y se levantará en campo:** no existe estadística del INEC ni del BCE que aísle el gasto mensual en herramientas de IA de estudiantes universitarios ecuatorianos. Se recoge como dato primario mediante entrevistas en la estación de Cuenca.

---

## Qué está construido y qué no

Transparencia sobre el alcance real, verificado end-to-end:

### Funciona hoy

- Programa Anchor desplegado en devnet con reparto atómico y recibo anti-replay
- Gateway HTTP 402 público, verificando el pago on-chain antes de ejecutar
- Frontend con wallet-adapter, reparto en vivo y recibo on-chain
- Flujo de agente completo por CLI
- Integración real con Firecrawl y ElevenLabs
- 4/4 tests pasando contra devnet

### No está construido (y se dice sin adornos)

- **Escrow con reembolso automático.** Si el proveedor externo falla tras el pago, el gateway responde `502` con el PDA del recibo marcado como `refundable`, pero el reembolso no es automático.
- **Marketplace multi-creador.** Hoy hay una herramienta registrada. El contrato soporta N, pero no hay interfaz para publicar.
- **Mainnet.** Todo corre en devnet con un mint propio de 6 decimales.
- **Selección de idioma del audio.** Se narra en el idioma del texto de origen.

---

## Cómo correrlo

### 1. Dependencias

```bash
npm install
```

Necesitas además Rust, Solana CLI y Anchor. Si `anchor build` falla, el programa compila igual en [Solana Playground](https://beta.solpg.io): pega `programs/kipurun/src/lib.rs`, despliega, y guarda el IDL en `target/idl/kipurun.json`.

Versiones verificadas:

| | |
| :--- | :--- |
| `anchor-cli` / `anchor-lang` / `anchor-spl` | 1.2.2 |
| `@coral-xyz/anchor` (cliente TS) | 0.31.1 — el npm va versionado aparte del crate |
| Solana CLI (Agave) | 4.1.2 |
| Rust (host) | 1.100.1 |
| platform-tools SBF | v1.57 |

> **Si cambias la versión del CLI**, alinea `anchor-lang` y `anchor-spl` en `programs/kipurun/Cargo.toml`. Un mismatch es la causa más común de errores de build incomprensibles.

<details>
<summary><strong>macOS 12 (Monterey) en Intel: el linker de Solana no arranca</strong></summary>

El `rust-lld` de platform-tools fue compilado contra una libc++ de macOS 13+ y busca el símbolo `std::__1::__libcpp_verbose_abort`, ausente en Monterey. El build falla con `rust-lld failed: signal: 6 (SIGABRT)`.

Solución aplicada (sin sudo ni Homebrew):

1. Compilar un dylib que reexporte la libc++ del sistema y añada el símbolo faltante.
2. Repuntar los 28 binarios de platform-tools con `install_name_tool -change`.

El shim vive en `~/.local/lib/libcxx-monterey-shim.dylib`; los originales quedan como `*.orig` en `~/.cache/solana/v1.57/platform-tools/`. Si borras ese caché, repite el paso 2.

La CLI de Solana también se enlaza contra `libusb` (wallets hardware), que normalmente viene de Homebrew. Sin brew, se compila desde fuente a `~/.local` y se expone con `DYLD_FALLBACK_LIBRARY_PATH`.
</details>

### 2. Programa

```bash
anchor keys list     # copia el Program ID a declare_id!() y Anchor.toml
anchor build
anchor deploy --provider.cluster devnet
anchor test
```

### 3. Entorno de pago en devnet

```bash
npm run setup       # mint de 6 decimales, 4 wallets, ATAs, 100 mUSDC
npm run init-tool   # registra "research-audio" a 0.03
```

Ambos imprimen las variables para tus `.env`. El estado queda en `.kipurun/` (gitignored — **contiene claves privadas de devnet**).

### 4. Gateway

En local corre con **Deno**, sin Docker (`supabase functions serve` exige Docker; `deno run` no, y el código es Deno-nativo igual):

```bash
cp apps/gateway/.env.example apps/gateway/.env   # rellena las keys
npm run gateway:dev                              # :8000, con --watch
```

Para producción:

```bash
npm run gateway:secrets    # sube las vars como secrets de Supabase
npm run gateway:deploy
```

`--no-verify-jwt` es necesario para que un agente llame sin cuenta de Supabase — que es justamente el punto del producto.

### 5. Flujo de agente

```bash
npm run demo
npm run demo:replay    # incluye la prueba de anti-replay
```

### 6. Frontend

```bash
npm run fund -- --address <tu_pubkey_de_phantom>   # faucet: mUSDC + SOL
npm run web:dev                                     # http://localhost:3000
```

El mint es propio, así que la autoridad de acuñación vive en la wallet de la CLI y no puede estar en el navegador: `npm run fund` hace de faucet para la wallet del demo.

---

## Estructura del repo

```
KipuRun/
├── programs/kipurun/src/lib.rs    ← el programa Anchor (corazón técnico)
├── packages/sdk/src/index.ts      ← PDAs, request hash, verificación (compartido)
├── scripts/
│   ├── 01-setup-mint.ts           ← mint + 4 wallets + faucet
│   ├── 02-init-tool.ts            ← registra la herramienta on-chain
│   ├── 03-agent-demo.ts           ← ciclo 402 completo (para el video)
│   ├── 04-pay-once.ts             ← pago directo sin gateway (debug + links)
│   └── 05-fund-wallet.ts          ← faucet para wallets de navegador
├── tests/kipurun.ts               ← split exacto · anti-replay · split inválido
├── apps/gateway/                  ← Edge Function con HTTP 402 (Deno)
└── apps/web/                      ← Next.js 16 + wallet-adapter
    └── src/lib/kipurun.ts         ← construye la instrucción a mano, sin Anchor
```

### Decisiones técnicas que no son obvias

1. **El frontend no usa `@coral-xyz/anchor`.** La instrucción `pay_and_settle_call` es un discriminador de 8 bytes más 32 de hash, así que se codifica a mano. Eso evita arrastrar el coder de borsh al bundle y el polyfill global de `Buffer` que exige — una de las formas más comunes de romper una app de Solana en Next.
2. **El SDK compartido no usa `Buffer`.** Usa `Uint8Array` y Web Crypto, de modo que el mismo archivo corre en Node, Deno y navegador sin polyfills.
3. **`computeRequestHash` está duplicado a propósito** en el SDK y en el gateway, porque el gateway corre en Deno y no comparte bundle. Ambas copias llevan una advertencia: si divergen, todos los pagos se rechazan.
4. **No hay polling de saldos.** El RPC público de devnet responde `429` con facilidad; los saldos se leen al montar, tras cada pago y con refresco manual.

---

## Nota técnica para el jurado

Solana confirma de forma **optimista en ~350 ms** (duración del slot en 2026). La **finalidad determinista completa** toma actualmente ~12.8 segundos; la actualización **Alpenglow** apunta a 150 ms y entró en pruebas públicas en septiembre de 2026.

KipuRun opera sobre confirmación optimista, que es lo apropiado para este ticket: el costo de un reorg sobre 0.03 USDC es inferior al costo de esperar la finalidad. Se señala explícitamente para no confundir ambos conceptos.

---

## Aplicaciones futuras

La demo narra un paper, pero eso es el *caso de uso de muestra*, no el producto. Lo que KipuRun construye es un **riel de cobro por ejecución verificable**. Cualquier cosa que hoy se venda por suscripción pudiendo venderse por uso cabe aquí.

### Donde esto aplica directamente

**Economía máquina-a-máquina.** Es la aplicación que ninguna alternativa cubre. Un agente que necesita hacer OCR de un documento una sola vez, un agente de investigación comprando acceso a una base de datos por consulta, un enjambre de agentes repartiéndose tareas y pagándose entre sí. No tienen tarjeta; sí tienen wallet.

**Datos y cómputo por consulta.** Datasets limpios, APIs de scraping, endpoints de inferencia, simulaciones científicas. Hoy todos se venden en paquetes mensuales que el usuario esporádico subsidia. El `ToolRegistry` ya soporta N herramientas con precios distintos: falta solo la interfaz para publicarlas.

**Monetización para builders excluidos.** El reparto 80/17/3 generaliza a cualquier creador de herramientas. Una desarrolladora en Quito, La Paz o Lima publica un endpoint, fija su precio y cobra globalmente sin constituir una LLC en EE. UU. ni perder el 65% en comisiones. Este es el vector de crecimiento real del lado de la oferta.

**Acceso educativo en mercados emergentes.** Universidades donde el estudiante promedio no tiene tarjeta internacional. Pagar 0.03 USD por una ejecución es viable donde 20 USD/mes no lo es. La red de **1,700+ universidades** alcanzada por Dev3pack es una cabeza de playa natural.

**Archivos y conocimiento por acceso.** Hemerotecas, bases de datos académicas, registros públicos. El micropago falló en noticias (lección de Blendle) porque el lector no conoce la calidad antes de pagar; funciona cuando el recurso entrega **utilidad determinista**: un dato estructurado, un documento procesado, una consulta resuelta.

### Oportunidades de negocio

| Oportunidad | Por qué encaja |
| :--- | :--- |
| **The Bridge Accelerator** (dic. 2026) | Continuidad natural post-hackathon con producto funcionando en devnet |
| **Alianza con los sponsors** | Firecrawl y ElevenLabs ganan un canal de distribución hacia usuarios que hoy no pueden pagarles una suscripción |
| **Grants del ecosistema Solana** | x402 es prioridad declarada del ecosistema; esta es una implementación funcional con tracción demostrable |
| **Universidades andinas** | Canal de adquisición de bajo costo con encaje cultural y geográfico |
| **Servidor MCP** | Distribución pasiva: los agentes descubren y pagan herramientas sin integración manual |

### El techo de esta idea

Si el consumo de APIs se desagrega —y la tracción de x402 sugiere que va en esa dirección— el riel de cobro por ejecución deja de ser un nicho y pasa a ser infraestructura. KipuRun apunta a ser ese riel para quienes hoy están fuera: builders de mercados emergentes y agentes sin identidad bancaria.

---

## Roadmap

| Fase | Qué |
| :--- | :--- |
| **Inmediato** | Escrow con reembolso automático ante `5xx` del proveedor externo |
| **Corto** | Marketplace multi-creador: cualquiera publica un endpoint, fija precio y cobra global sin LLC en EE. UU. |
| **Corto** | Servidor MCP para que los agentes descubran y paguen herramientas sin integración manual |
| **Medio** | Reputación on-chain derivada del contador verificable de ejecuciones |
| **Medio** | Precios por tramo (corto / medio / largo) como herramientas separadas en el registry |

---

## Equipo

**Equipo KipuRun**
**Luis Yanza** — estudiante de la Universidad de Cuenca, Ecuador.

Construido desde la estación oficial del Dev3pack Hackathon en Cuenca.

El encaje fundador-mercado no es retórico. Son las dos caras del problema, vividas en primera persona: no poder abrir una pasarela global para cobrar desde Ecuador, y no poder costear 41 USD al mes en suscripciones de IA para investigar y construir desde la región andina. KipuRun es la herramienta que su propio autor necesitaba.

---

## Licencia

MIT
