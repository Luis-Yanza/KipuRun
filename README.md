# KipuRun

**Micropagos por ejecución verificada sobre Solana.** Paga 0.03 USDC por una ejecución de IA — sin cuenta, sin suscripción, sin tarjeta.

### → Demo en vivo: **[kipurun.vercel.app](https://kipurun.vercel.app)**  ·  devnet

> Dev3pack Global Hackathon 2026 · Cuenca, Ecuador
> El *kipu* andino registraba cuentas mediante nudos verificables. KipuRun hace lo mismo con recibos on-chain: cada ejecución deja su propio nudo, atado criptográficamente a la petición que lo originó.

---

## El problema

Un estudiante en Cuenca necesita extraer datos de un paper y convertirlo en audio para estudiar. Hoy sus opciones son:

| Opción | Costo real |
| :--- | :--- |
| Firecrawl + ElevenLabs por suscripción | **19 + 22 USD/mes** para una tarea de 10 minutos |
| Cobrar 0.10 USD por una herramienta propia vía Stripe | **Técnicamente imposible** — Stripe rechaza cargos < 0.50 USD, y no opera en Ecuador |
| Cobrar vía PayPal Ecuador | **56–65% de comisión** + 10 USD mínimo por retiro bancario |

Y un agente autónomo de IA no tiene tarjeta de crédito, ni cuenta de usuario, ni forma de aceptar términos de servicio.

**La zona entre 0.01 y 0.49 USD es un vacío absoluto de mercado en los rieles tradicionales.** En Solana, la comisión mediana del Q3 2026 fue de 0.0005 USD — un 1.0% sobre un cobro de 0.05 USD.

## La solución

Una pasarela de micro-herramientas de IA de pago por ejecución, con dos caras:

- **Humano:** pega una URL, un clic, 0.03 USDC, recibe Markdown + audio.
- **Agente:** `POST /run-tool` → `402 Payment Required` → firma → resultado. Sin credenciales.

El reparto de cada pago se liquida **atómicamente en una sola transacción** entre el creador del flujo (80%), el fondo de reposición de créditos de API (17%) y el protocolo (3%).

---

## Arquitectura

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

### La decisión de diseño que importa

El `AccessReceipt` es un PDA sembrado con `[b"receipt", tool_pubkey, request_hash]`, donde:

```
request_hash = sha256( tool_id || 0x00 || url || 0x00 || nonce )
```

Esto resuelve tres problemas de una sola vez:

1. **Anti-replay sin código extra.** Si alguien reintenta la misma petición, la creación del PDA falla porque la cuenta ya existe. No puedes pagar una vez y ejecutar mil veces.
2. **Verificación O(1).** El gateway no escanea firmas ni historial: deriva el PDA y hace un único `getAccountInfo`.
3. **Prueba auditable.** El recibo ata el pago a la petición exacta. Pagar por una URL barata y ejecutar otra es imposible — el gateway recalcula el hash desde el cuerpo recibido y lo compara.

### Por qué esto no es un transfer SPL disfrazado

- Las tres wallets destino quedan **grabadas en el registry** y se validan con la constraint `address` en el momento del pago. Un cliente malicioso no puede redirigir el reparto.
- El remanente de la división entera va a tesorería, de modo que **la suma de las tres partes es exactamente el precio**. Sin polvo perdido. Hay un test que lo verifica.
- Atomicidad real: si una de las tres transferencias falla, se revierte todo. No existe un estado donde el creador cobró pero el fondo de API no.

---

## Estructura del repo

```
KipuRun/
├── programs/kipurun/src/lib.rs    ← el programa Anchor (corazón técnico)
├── packages/sdk/src/index.ts      ← PDAs, request hash, verificación (compartido)
├── scripts/
│   ├── 01-setup-mint.ts           ← mint de 6 decimales + 4 wallets + faucet
│   ├── 02-init-tool.ts            ← registra la herramienta on-chain
│   ├── 03-agent-demo.ts           ← demo del ciclo 402 (para el video)
│   ├── 04-pay-once.ts             ← pago directo sin gateway (debug + links)
│   └── 05-fund-wallet.ts          ← faucet de mUSDC para wallets de navegador
├── tests/kipurun.ts               ← split exacto · anti-replay · split inválido
├── apps/gateway/                  ← Edge Function con HTTP 402 (corre con Deno)
└── apps/web/                      ← Next.js 16: pantalla única + wallet adapter
    └── src/lib/kipurun.ts         ← construye la instrucción a mano, sin Anchor
```

**Dos decisiones del frontend que importan:**

1. **No usa `@coral-xyz/anchor` en el navegador.** La instrucción `pay_and_settle_call` es un discriminador de 8 bytes más 32 bytes de hash, así que se codifica a mano. Eso evita arrastrar el coder de borsh al bundle y el polyfill global de `Buffer` que exige — una de las formas más comunes de romper una app de Solana en Next.
2. **No hay polling de saldos.** El RPC público de devnet responde `429` con facilidad; los saldos se leen al montar, después de cada pago, y con un botón de refresco manual.

---

## Cómo correrlo

### 1. Dependencias

```bash
npm install
```

Necesitas además: Rust, Solana CLI y Anchor. Si `anchor build` falla en tu máquina, el programa compila igual en [Solana Playground](https://beta.solpg.io) — pega `programs/kipurun/src/lib.rs`, despliega, y guarda el IDL descargado en `target/idl/kipurun.json`.

Versiones con las que está construido y verificado:

| | |
| :--- | :--- |
| `anchor-cli` / `anchor-lang` / `anchor-spl` | 1.2.2 |
| `@coral-xyz/anchor` (cliente TS) | 0.31.1 — el npm va versionado aparte del crate |
| Solana CLI (Agave) | 4.1.2 — Anchor fija la release activa; el deploy se hizo con 4.4.1 y ambas funcionan |
| Rust (host) | 1.100.1 |
| platform-tools SBF | v1.57 |

> **Si cambias la versión del CLI**, alinea `anchor-lang` y `anchor-spl` en `programs/kipurun/Cargo.toml`. Un mismatch es la causa más común de errores de build incomprensibles.

<details>
<summary><strong>macOS 12 (Monterey) en Intel: el linker de Solana no arranca</strong></summary>

El `rust-lld` que trae platform-tools fue compilado contra una libc++ de macOS 13+ y busca el símbolo `std::__1::__libcpp_verbose_abort`, ausente en Monterey. El build falla con `rust-lld failed: signal: 6 (SIGABRT)`.

Solución aplicada en este repo (no requiere sudo ni Homebrew):

1. Compilar un dylib que reexporte la libc++ del sistema y añada el símbolo faltante.
2. Repuntar los 28 binarios de platform-tools que dependen de libc++ con `install_name_tool -change`.

El shim vive en `~/.local/lib/libcxx-monterey-shim.dylib` y los originales quedan como `*.orig` dentro de `~/.cache/solana/v1.57/platform-tools/`. Si borras ese caché, hay que repetir el paso 2.

Nota aparte: la CLI de Solana también se enlaza contra `libusb` (wallets hardware), que normalmente viene de Homebrew. Sin brew, se compila desde fuente a `~/.local` y se expone con `DYLD_FALLBACK_LIBRARY_PATH`.
</details>

### 2. Programa

```bash
anchor keys list                      # copia el Program ID
# pégalo en declare_id!() y en Anchor.toml
anchor build
anchor deploy --provider.cluster devnet
anchor test
```

### 3. Entorno de pago en devnet

```bash
npm run setup       # crea mint, 4 wallets, ATAs y acuña 100 mUSDC
npm run init-tool   # registra "research-audio" a 0.03
```

Ambos imprimen al final las variables que debes pegar en tus `.env`. El estado queda en `.kipurun/` (gitignored — **contiene claves privadas de devnet**).

### 4. Gateway

En local se corre con **Deno** directamente, sin Docker (`supabase functions serve` exige Docker; `deno run` no, y el código es Deno-nativo igual):

```bash
cp apps/gateway/.env.example apps/gateway/.env   # y rellena las keys
npm run gateway:dev                              # escucha en :8000, con --watch
```

Verifica que responde 402:

```bash
curl -i -X POST http://localhost:8000 \
  -H "Content-Type: application/json" \
  -d '{"toolId":"research-audio","url":"https://example.com"}'
```

Para producción (requiere un proyecto de Supabase):

```bash
npm run gateway:link       # vincula el proyecto
npm run gateway:secrets    # sube las vars de apps/gateway/.env
npm run gateway:deploy
```

`--no-verify-jwt` es necesario para que un agente pueda llamar sin cuenta de Supabase, que es justamente el punto del producto.

### 5. Demo del flujo agente

```bash
npm run demo
npm run demo:replay    # incluye la prueba de anti-replay
```

### 6. Frontend (flujo humano)

```bash
npm run fund -- --address <tu_pubkey_de_phantom>   # faucet: mUSDC + SOL
npm run web:dev                                     # http://localhost:3000
```

El mint de pago es propio, así que la autoridad de acuñación vive en la wallet de la CLI y no puede estar en el navegador: `npm run fund` hace de faucet para la wallet con la que vayas a demostrar. Necesita el gateway corriendo en paralelo (`npm run gateway:dev`).

---

## Despliegue actual

| | |
| :--- | :--- |
| Cluster | devnet |
| **Program ID** | [`ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA`](https://explorer.solana.com/address/ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA?cluster=devnet) |
| **Tool PDA** (`research-audio`, 0.03) | [`J67biJEQQYQiikrbbzZofG9DuSp3vja6tWfFFh9UdnHv`](https://explorer.solana.com/address/J67biJEQQYQiikrbbzZofG9DuSp3vja6tWfFFh9UdnHv?cluster=devnet) |
| Mint de pago (mUSDC, 6 dec) | `HqmwFftFuYYG4qkcuomHF8UoAnG3po6U7ALms4XDsKL5` |
| **Demo en vivo** | **https://kipurun.vercel.app** |
| **Gateway (HTTP 402)** | `https://snwaxvxatwpwtyweespp.supabase.co/functions/v1/run-tool` |

**Ciclo completo verificado end-to-end** con Firecrawl y ElevenLabs reales:

```
→ POST /run-tool            (sin cuenta, sin API key, sin tarjeta)
← 402 Payment Required      0.030000 USDC · solana-devnet
→ firma pay_and_settle_call
← confirmada en 1959 ms
→ POST /run-tool con X-PAYMENT
← 200 OK                    markdown 4657 caracteres · audio 919 KB · ejecución #6
```

**Ejecución real liquidada on-chain** — reparto atómico de 0.03 mUSDC en una sola transacción, confirmada en 999 ms:

| Destino | Delta |
| :--- | ---: |
| Creador del flujo (80%) | +0.024000 |
| Fondo de créditos API (17%) | +0.005100 |
| Tesorería del protocolo (3%) | +0.000900 |
| **Suma** | **0.030000** — exacto, sin polvo perdido |

- Transacción: [`MQNqBHSJ9oSuf4t...`](https://explorer.solana.com/tx/MQNqBHSJ9oSuf4t34Nyao18SepfBAzgTqydFsZWQ9c6gS1Kmi9hxJwyfTW45vaB76Vq6wWdZzPfh6XQ5qTP8Fnb?cluster=devnet)
- Recibo (`AccessReceipt` PDA): [`8D6T7MSNqcsHmru...`](https://explorer.solana.com/address/8D6T7MSNqcsHmruSuwmKguyJ6yNMWFKxhqH9MCb3E9oj?cluster=devnet)

Reproducible con `npm run pay`.

### Gateway: ciclo 402 verificado

Corriendo en local contra el programa en devnet, el gateway pasa los cuatro casos:

| Caso | Resultado |
| :--- | :--- |
| Petición sin `X-PAYMENT` | `402` + cotización (precio, mint, Tool PDA, `requestHash`, nonce, reparto) |
| `X-PAYMENT` con hash válido pero sin pago on-chain | `402` — *"recibo inexistente: el pago no ocurrió"* |
| Pago por una URL, ejecución de otra | `400` — hash recalculado no coincide (ataque de sustitución bloqueado) |
| Pago real + reintento | verificación on-chain **pasa**, se ejecutan las APIs |

El flujo completo de agente (`npm run demo`) encadena los tres pasos sin cuenta, sin API key y sin tarjeta: 402 → firma en 1.6 s → resultado.

### Tests

```
kipurun
  ✔ registra la herramienta con el precio y el reparto correctos
  ✔ reparte el pago de forma exacta, sin polvo perdido
  ✔ rechaza reutilizar el mismo requestHash (anti-replay)
  ✔ rechaza un reparto que no suma 10000 bps
4 passing
```

Corridos contra el programa desplegado en devnet, no contra un validador local.

---

## Nota técnica para el jurado

Solana confirma de forma optimista en **~350 ms** (duración del slot en 2026). La **finalidad determinista completa** toma actualmente ~12.8 segundos; la actualización Alpenglow apunta a 150 ms. KipuRun opera sobre confirmación optimista, que es lo apropiado para micropagos de este ticket: el costo de un reorg sobre 0.03 USDC es inferior al costo de esperar la finalidad.

## Roadmap post-hackathon

- **Escrow con reembolso automático** si el proveedor externo devuelve 5xx (hoy el fallo se reporta con el PDA del recibo como reclamable).
- **Marketplace multi-creador** — cualquiera publica un endpoint, fija su precio y cobra global sin LLC en EE. UU.
- **Servidor MCP** para que agentes lo descubran y paguen sin integración manual.
- **Reputación on-chain** derivada del contador verificable de ejecuciones.

## Licencia

MIT
