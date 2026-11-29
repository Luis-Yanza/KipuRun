<p align="center">
  <img src="docs/brand/kipurun-banner-3x1-1500x500.png" alt="KipuRun — Pay-per-execution AI on Solana" width="100%">
</p>

<p align="center">
  <strong>Verified pay-per-execution micropayments on Solana.</strong><br>
  Pay 0.03 USDC for a single AI execution — no account, no subscription, no credit card.
</p>

<p align="center">
  <a href="https://www.kipurun.me"><b>www.kipurun.me</b></a> ·
  <a href="#try-it-in-2-minutes">try it</a> ·
  <a href="https://explorer.solana.com/address/ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA?cluster=devnet">program on Explorer</a> ·
  <a href="https://youtu.be/V42efX-9vpE">pitch video</a>
</p>

<p align="center">
  <img alt="Solana devnet" src="https://img.shields.io/badge/Solana-devnet-14F195?style=flat-square&labelColor=0e0e10">
  <img alt="Anchor 1.2.2" src="https://img.shields.io/badge/Anchor-1.2.2-FF6B35?style=flat-square&labelColor=0e0e10">
  <img alt="x402" src="https://img.shields.io/badge/HTTP-402-8b5cf6?style=flat-square&labelColor=0e0e10">
  <img alt="tests 4/4" src="https://img.shields.io/badge/tests-4%2F4-10b981?style=flat-square&labelColor=0e0e10">
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-888?style=flat-square&labelColor=0e0e10">
</p>

<p align="center"><b>English</b> · <a href="README.es.md">Español</a></p>

---

> **Dev3pack Global Hackathon 2026** · Local Build Station: Cuenca, Ecuador
>
> The Andean *quipu* recorded accounts as verifiable knots on cords. KipuRun does the same with on-chain receipts: every execution leaves its own knot, cryptographically tied to the request that produced it. The three knots in the logo are the three destinations of the split: **80%** creator, **17%** API fund, **3%** protocol.

---

## Table of contents

1. [The problem](#the-problem)
2. [Why now](#why-now)
3. [The solution](#the-solution)
4. [How it works](#how-it-works)
5. [Why this is not a disguised transfer](#why-this-is-not-a-disguised-transfer)
6. [Try it in 2 minutes](#try-it-in-2-minutes)
7. [On-chain evidence](#on-chain-evidence)
8. [Sponsor integrations](#sponsor-integrations)
9. [Market and business model](#market-and-business-model)
10. [What is built and what is not](#what-is-built-and-what-is-not)
11. [Running it locally](#running-it-locally)
12. [Repo structure](#repo-structure)
13. [Technical note for judges](#technical-note-for-judges)
14. [Future applications](#future-applications)
15. [Roadmap](#roadmap)
16. [Team](#team)

---

## The problem

### There is a structural gap below two dollars

Traditional payment rails are not broken by neglect: their cost structure makes them mathematically unviable at small tickets. Relative cost diverges toward infinity as the price approaches zero.

| Rail | On a **$0.10** charge | On a **$0.50** charge |
| :--- | :--- | :--- |
| **Stripe** (US, domestic) | **Rejected** — $0.50 technical minimum | keeps $0.33 (**65.4%** international) |
| **PayPal Ecuador** (micropayment rate) | keeps **56.5%** | keeps ~19% |
| **PayPal Ecuador** (bank withdrawal) | — | **$10.00 minimum** per withdrawal |
| **Solana** (Q3 2026 median) | $0.0005 (**0.5%**) | $0.0005 (**0.1%**) |

Sources: [Stripe Pricing](https://stripe.com/en-us/pricing) · [Stripe Currencies](https://docs.stripe.com/currencies) · [PayPal Ecuador](https://www.paypal.com/ec/business/paypal-business-fees) · [Blockworks Q3 2026](https://app.blockworks.com/report/solana-token-holder-report-q3-2026)

**The range between $0.01 and $0.49 is a market void.** It is not expensive — it does not exist.

### Builders in LatAm cannot charge

[Stripe does not operate](https://stripe.com/global) with local accounts in **Ecuador, Peru, Colombia or Argentina**. In South America it supports only Brazil and Mexico. A developer in Quito who wants to monetize a tool has two options: incorporate abroad, or lose 56–65% to PayPal plus $10 on every withdrawal.

Collecting 20 micropayments of $0.50 — $10 gross — leaves **$0 net** after the minimum withdrawal fee.

### Consumers overpay

In Latin America the average user keeps **3.5 subscriptions** and spends **$444 a year**; **80%** think there are too many subscription services ([Bango LATAM, N=6,400](https://bango.com/wp-content/uploads/2024/09/Bango_Global_Trends_Report.pdf)). In the US, **62%** say they cannot afford all the subscriptions they need ([Bango 2025, N=5,000](https://bango.com/wp-content/uploads/2025/03/Bango_Subscriptions_Assemble.pdf)).

A student who needs to extract a paper's text and listen to it must subscribe to [Firecrawl](https://www.firecrawl.dev/pricing) (**$19/month**) and [ElevenLabs](https://elevenlabs.io/pricing/api) (**$22/month**): **$41 a month for a ten-minute task**. And any prepaid credits they buy **expire on cancellation**.

### And AI agents have no credit card

An autonomous agent has no credit card, cannot create a user account and cannot accept terms of service. The subscription-plus-API-key model assumes a human with a banking identity behind it. For a machine that needs to call an API once, **there is no rail**.

### What this project deliberately did NOT do

Prior research evaluated four niches and explicitly discarded local P2P commerce. In Ecuador, [Deuna](https://origen-portal.pichincha.com/deuna) exceeds **6 million users** and **620,000 merchants** charging **$0.00** between individuals. The same holds for Pix, Yape and Nequi.

To pay for lunch in Cuenca, blockchain adds nothing. **KipuRun only attacks where traditional rails genuinely fail:** global, programmable payments under $0.50, and machine-to-machine.

---

## Why now

Three conditions converged in 2026, and none existed two years ago:

1. **The network is cheap enough.** Solana's real median fee during Q3 2026 averaged **$0.0005** and never exceeded $0.0007 on any day. On a $0.05 charge that is 1.0% friction.
2. **The standard exists and has traction.** [x402](https://solana.com/x402) over `HTTP 402 Payment Required` has **66 million transactions** and **265,000 buyers and sellers** on Solana.
3. **The target market is exploding.** The global AI API market is estimated between **$57.85B** ([MarketsandMarkets](https://www.prnewswire.com/news-releases/ai-api-market-worth-166-70-billion-by-2031--report-by-marketsandmarkets-302950337.html)) and **$82.6B** ([Grand View Research](https://www.grandviewresearch.com/industry-analysis/ai-api-market-report)) in 2026, projected to $166.7B by 2031 and $575.7B by 2033.

There is also a historical lesson that shapes the design: **Blendle** reached 1 million users but only ~150,000 ever paid, and shut down its micropayment model. **Coil** closed in 2023. Micropayment for *reading* fails because the user cannot judge quality before paying.

That is why KipuRun **does not charge for content, it charges for execution**: you pay for a deterministic result that did not exist before your request.

---

## The solution

A pay-per-execution gateway for AI micro-tools, with **two faces over the same contract**:

| | Human flow | Agent flow |
| :--- | :--- | :--- |
| **Interface** | Web + wallet, one click | `POST /run-tool` |
| **Authentication** | wallet signature | none |
| **Requirements** | no account | no account, no API key, no card |
| **Result** | Markdown + audio on screen | JSON + base64 MP3 |

Every 0.03 USDC payment settles **atomically in a single transaction**:

| Destination | Share | Amount |
| :--- | ---: | ---: |
| Tool creator | 80% | 0.024000 |
| API credit refill fund | 17% | 0.005100 |
| Protocol treasury | 3% | 0.000900 |
| **Total** | **100%** | **0.030000** |

No intermediary holding funds, no minimum withdrawal threshold, no 15-day wait. The creator is paid in the same block.

---

## How it works

```
Human (web + wallet)  ─┐
                       ├─→  GATEWAY (Supabase Edge Function)
Agent (CLI / MCP)     ─┘         │
                                 │  1. no X-PAYMENT  → 402 + quote
                                 │  2. with X-PAYMENT → verify receipt on-chain
                                 │  3. only then     → call the APIs
                                 ▼
                  ┌──────────────────────────────┐
                  │  Anchor program (devnet)     │
                  │  ToolRegistry  · price+split │
                  │  AccessReceipt · anti-replay │
                  │  atomic 80/17/3 USDC split   │
                  └──────────────────────────────┘
                                 │
                  Firecrawl (scrape) + ElevenLabs (TTS)
```

### The 402 cycle, step by step

```
→ POST /run-tool                      no credentials
← 402 Payment Required                price, network, requestHash, nonce, split
→ pay_and_settle_call(requestHash)    signed on-chain
← confirmed                           ~2 s
→ POST /run-tool + X-PAYMENT          proof of payment
← 200 OK                              markdown + audio + receipt
```

### The design decision that holds it all together

The `AccessReceipt` is a PDA seeded with `[b"receipt", tool_pubkey, request_hash]`, where:

```
request_hash = sha256( tool_id || 0x00 || url || 0x00 || nonce )
```

One decision solves three problems:

1. **Replay protection with no extra code.** If someone retries the same request, `init` fails because the account already exists. You cannot pay once and execute a thousand times.
2. **O(1) verification.** The gateway scans no signatures and no history: it derives the PDA and makes a single `getAccountInfo`.
3. **Auditable and bound proof.** The gateway **recomputes** the hash from the received body and compares. Paying for a cheap URL and executing a different one is impossible.

### Order of operations matters

The gateway **never** spends a Firecrawl or ElevenLabs credit before confirming the money moved on-chain:

```
decode X-PAYMENT → recompute hash → compare → derive PDA
→ getAccountInfo → validate amount → ONLY THEN call the APIs
```

---

## Why this is not a disguised transfer

The most common mistake in Solana hackathons is presenting an SPL transfer wrapped in a program. Three properties rule that out here:

**1. Destinations are recorded on-chain.** The three wallets are fixed in the `ToolRegistry` when the tool is registered, and validated with an `address` constraint at payment time. A malicious client cannot redirect the split to its own wallets.

```rust
#[account(mut, address = tool.creator_ata @ KipuError::InvalidDestination)]
pub creator_ata: Account<'info, TokenAccount>,
```

**2. The split is exact, with no dust lost.** The integer-division remainder goes to treasury, so the three parts sum to *exactly* the price. A test verifies this as an invariant.

```rust
let treasury_amount = price.checked_sub(creator_amount)?.checked_sub(api_amount)?;
```

**3. Real atomicity.** If any of the three transfers fails, the whole transaction reverts. There is no intermediate state where the creator was paid but the API fund was not.

---

## Try it in 2 minutes

### Option A — nothing to install (agent flow)

An agent requests the resource with no credentials and the server replies with a price:

```bash
curl -i -X POST https://snwaxvxatwpwtyweespp.supabase.co/functions/v1/run-tool \
  -H "Content-Type: application/json" \
  -d '{"toolId":"research-audio","url":"https://solana.com/x402"}'
```

It returns `402 Payment Required` with the quote, the network, the `requestHash` and the split. **No account, no API key, no card.** This is the path no traditional rail can serve.

### Option B — from the browser (human flow)

**1. Set up the wallet.** Install [Phantom](https://phantom.app) and switch it to **devnet**:
> Phantom → ⚙ Settings → *Developer Settings* → **Testnet Mode** → **Devnet**
>
> If you leave it on mainnet, signing fails with a simulation error that tells you nothing useful.

**2. Get test funds.** The mint is our own, so the mint authority cannot live in the browser. Clone the repo and run the faucet with your Phantom address:

```bash
git clone https://github.com/Luis-Yanza/KipuRun.git && cd KipuRun && npm install
npm run fund -- --address <YOUR_PHANTOM_PUBKEY>
```

You will receive **50 mUSDC** and **0.1 SOL** for fees.

**3. Open [www.kipurun.me](https://www.kipurun.me)** and connect the wallet.

**4. Paste a document.** You can use this one, already published and verified:

```
https://docs.google.com/document/d/1bXZzJBeSe-6JAV0WX6QwjbNHCxEnIltyDJ9kiVmlbfs/edit?usp=sharing
```

**5. Click "Extraer + briefing de audio — 0.030000 USDC"** and sign once.

### What you should see

| | |
| :--- | :--- |
| The three split balances | rise live: +0.024 / +0.0051 / +0.0009 |
| The quipu cord | gains a knot, read from the on-chain counter |
| The three phases | payment → signature → verification, in green |
| The result | extracted Markdown and an audio player |
| The receipt | a ticket with the request hash and its Explorer link |

---

> **About the test document:** it must be a **Google Doc** or a public HTML page. A file uploaded to Drive (`drive.google.com/file/d/…`) **does not work**: Firecrawl cannot process the dynamic viewer or the binary download, and returns a 500. To use your own, create it as a Google Doc and share it with "anyone with the link".

---

## On-chain evidence

| | |
| :--- | :--- |
| Cluster | devnet |
| **Program ID** | [`ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA`](https://explorer.solana.com/address/ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA?cluster=devnet) |
| **Tool PDA** (`research-audio`, 0.03) | [`J67biJEQQYQiikrbbzZofG9DuSp3vja6tWfFFh9UdnHv`](https://explorer.solana.com/address/J67biJEQQYQiikrbbzZofG9DuSp3vja6tWfFFh9UdnHv?cluster=devnet) |
| Payment mint (mUSDC, 6 dec) | `HqmwFftFuYYG4qkcuomHF8UoAnG3po6U7ALms4XDsKL5` |
| **Live demo** | https://www.kipurun.me *(also at [kipurun.vercel.app](https://kipurun.vercel.app))* |
| **Gateway (HTTP 402)** | `https://snwaxvxatwpwtyweespp.supabase.co/functions/v1/run-tool` |

### A real execution, settled in 999 ms

| Destination | Delta |
| :--- | ---: |
| Tool creator (80%) | +0.024000 |
| API credit fund (17%) | +0.005100 |
| Protocol treasury (3%) | +0.000900 |
| **Sum** | **0.030000** — exact |

- Transaction: [`MQNqBHSJ9oSuf4t…`](https://explorer.solana.com/tx/MQNqBHSJ9oSuf4t34Nyao18SepfBAzgTqydFsZWQ9c6gS1Kmi9hxJwyfTW45vaB76Vq6wWdZzPfh6XQ5qTP8Fnb?cluster=devnet)
- Receipt (`AccessReceipt` PDA): [`8D6T7MSNqcsHmru…`](https://explorer.solana.com/address/8D6T7MSNqcsHmruSuwmKguyJ6yNMWFKxhqH9MCb3E9oj?cluster=devnet)

Reproducible with `npm run pay`.

### Full end-to-end cycle, with real APIs

```
→ POST /run-tool            no account, no API key, no card
← 402 Payment Required      0.030000 USDC · solana-devnet
→ sign pay_and_settle_call
← confirmed in 1959 ms
→ POST /run-tool with X-PAYMENT
← 200 OK                    markdown 4657 chars · audio 919 KB · execution #6
```

### The gateway blocks all four cases

| Case | Result |
| :--- | :--- |
| Request without `X-PAYMENT` | `402` + quote |
| Valid hash but **no on-chain payment** | `402` — *"receipt does not exist: payment never happened"* |
| **Paid for one URL, executing another** | `400` — recomputed hash does not match |
| Real payment + retry | verification **passes**, APIs run |

### Tests

```
kipurun
  ✔ registers the tool with the correct price and split
  ✔ splits the payment exactly, with no dust lost
  ✔ rejects reusing the same requestHash (anti-replay)
  ✔ rejects a split that does not sum to 10000 bps
4 passing
```

Run **against the program deployed on devnet**, not against a local validator.

---

## Sponsor integrations

| Sponsor | Use | Not decorative because… |
| :--- | :--- | :--- |
| **Solana** | Anchor program, atomic settlement, deterministic PDAs | It is the only layer where a $0.03 ticket is viable |
| **x402** | `HTTP 402` standard implemented in the gateway | It is what lets an agent pay without an account |
| **Firecrawl** | Web content extraction | It is the API whose subscription cost justifies pay-per-call |
| **ElevenLabs** | Voice synthesis of the briefing | Same: $22/month vs. $0.03 per execution |
| **Supabase** | Edge Function as the gateway (Deno, serverless) | Verifies the on-chain receipt before spending credits |

**17% of every payment** goes precisely to the fund that refills Firecrawl and ElevenLabs credits: the economics account for the sponsors' real cost instead of assuming it is free.

### Tracks this applies to

| Track | Evidence |
| :--- | :--- |
| **Best App Overall on Solana** | Anchor program with real economic logic, deployed and verified on devnet, with a public demo working end to end |
| **Best DeFi App on Solana** | USDC moved and split on-chain in one atomic transaction, serving the payment range traditional rails cannot |
| **Best Agentic App on Solana** | An agent pays an API with no account, no API key and no card, via `HTTP 402` + on-chain signature — see [`scripts/03-agent-demo.ts`](scripts/03-agent-demo.ts) |
| **Best Solana app using Firecrawl** | Real content extraction, executed **only after** verifying the on-chain payment |
| **Best Solana app built with ElevenLabs** | Voice synthesis of the briefing, with 17% of the split going to refill its credits |
| **Best Solana app using Supabase** | Edge Function (Deno) as the `402` gateway, verifying the receipt on-chain before spending API credits |

**Does not apply**, stated explicitly: *Best Seeker Mobile App* (no native mobile app, no Solana Mobile Stack integration), *Best Solana app powered by Pollar* (not used), *Best Solana game using Byte* (not a game).

---

## Market and business model

| Level | Annual value | Basis |
| :--- | :--- | :--- |
| **TAM** | $57.85B – $82.6B | Global AI API market, 2026 (two independent sources) |
| **SAM** | $578M – $1,652M | *Estimate:* 1–2% of TAM in disaggregated consumption (independent devs, students without international cards, agents over HTTP 402) |
| **SOM** (12–18 months) | ~$108,000 GMV | *Estimate:* 3,000 monthly active users × 60 calls/month × $0.05 |

**Protocol revenue:** 3% of every execution. At the projected SOM, $5,400–$10,800 per year in net fees.

> Rows marked *estimate* are derived calculations with explicit assumptions, not primary data. The TAM does come from published reports.

**Missing data, to be collected in the field:** no INEC or BCE statistic isolates monthly spending on AI tools by Ecuadorian university students. It is being gathered as primary data through interviews at the Cuenca station.

---

## What is built and what is not

Transparency about the real scope, verified end to end:

### Works today

- Anchor program deployed on devnet with atomic split and anti-replay receipt
- Public HTTP 402 gateway, verifying payment on-chain before executing
- Frontend with wallet-adapter, live split and on-chain receipt
- Complete agent flow via CLI
- Real Firecrawl and ElevenLabs integration
- 4/4 tests passing against devnet

### Not built (said plainly)

- **Escrow with automatic refund.** If the external provider fails after payment, the gateway returns `502` with the receipt PDA marked `refundable`, but the refund is not automatic.
- **Multi-creator marketplace.** One tool is registered today. The contract supports N, but there is no publishing interface.
- **Mainnet.** Everything runs on devnet with our own 6-decimal mint.
- **Audio language selection.** It narrates in the language of the source text.

---

## Running it locally

### 1. Dependencies

```bash
npm install
```

You also need Rust, Solana CLI and Anchor. If `anchor build` fails, the program compiles just as well in [Solana Playground](https://beta.solpg.io): paste `programs/kipurun/src/lib.rs`, deploy, and save the IDL to `target/idl/kipurun.json`.

Verified versions:

| | |
| :--- | :--- |
| `anchor-cli` / `anchor-lang` / `anchor-spl` | 1.2.2 |
| `@coral-xyz/anchor` (TS client) | 0.31.1 — the npm package is versioned separately from the crate |
| Solana CLI (Agave) | 4.1.2 |
| Rust (host) | 1.100.1 |
| SBF platform-tools | v1.57 |

> **If you change the CLI version**, align `anchor-lang` and `anchor-spl` in `programs/kipurun/Cargo.toml`. A mismatch is the most common cause of incomprehensible build errors.

<details>
<summary><strong>macOS 12 (Monterey) on Intel: the Solana linker will not start</strong></summary>

The `rust-lld` shipped with platform-tools was compiled against a macOS 13+ libc++ and looks for `std::__1::__libcpp_verbose_abort`, absent on Monterey. The build fails with `rust-lld failed: signal: 6 (SIGABRT)`.

Applied fix (no sudo, no Homebrew):

1. Build a dylib that re-exports the system libc++ and adds the missing symbol.
2. Repoint the 28 platform-tools binaries with `install_name_tool -change`.

The shim lives at `~/.local/lib/libcxx-monterey-shim.dylib`; originals are kept as `*.orig` in `~/.cache/solana/v1.57/platform-tools/`. If you clear that cache, repeat step 2.

The Solana CLI also links against `libusb` (hardware wallets), normally provided by Homebrew. Without brew, it is built from source into `~/.local` and exposed with `DYLD_FALLBACK_LIBRARY_PATH`.
</details>

### 2. Program

```bash
anchor keys list     # copy the Program ID into declare_id!() and Anchor.toml
anchor build
anchor deploy --provider.cluster devnet
anchor test
```

### 3. Devnet payment environment

```bash
npm run setup       # 6-decimal mint, 4 wallets, ATAs, 100 mUSDC
npm run init-tool   # registers "research-audio" at 0.03
```

Both print the variables for your `.env` files. State is written to `.kipurun/` (gitignored — **it contains devnet private keys**).

### 4. Gateway

Locally it runs on **Deno**, with no Docker (`supabase functions serve` requires Docker; `deno run` does not, and the code is Deno-native anyway):

```bash
cp apps/gateway/.env.example apps/gateway/.env   # fill in the keys
npm run gateway:dev                              # :8000, with --watch
```

For production:

```bash
npm run gateway:secrets    # upload the vars as Supabase secrets
npm run gateway:deploy
```

`--no-verify-jwt` is required so an agent can call without a Supabase account — which is exactly the point of the product.

### 5. Agent flow

```bash
npm run demo           # full cycle
npm run demo:ensayo    # stops at the 402, spends no credits
npm run demo:replay    # includes the anti-replay check
```

### 6. Frontend

```bash
npm run fund -- --address <your_phantom_pubkey>   # faucet: mUSDC + SOL
npm run web:dev                                    # http://localhost:3000
```

The mint is our own, so the mint authority lives in the CLI wallet and cannot be in the browser: `npm run fund` acts as the faucet for the demo wallet.

---

## Repo structure

```
KipuRun/
├── programs/kipurun/src/lib.rs    ← the Anchor program (technical core)
├── packages/sdk/src/index.ts      ← PDAs, request hash, verification (shared)
├── scripts/
│   ├── 01-setup-mint.ts           ← mint + 4 wallets + faucet
│   ├── 02-init-tool.ts            ← registers the tool on-chain
│   ├── 03-agent-demo.ts           ← full 402 cycle (used in the video)
│   ├── 04-pay-once.ts             ← direct payment, no gateway (debug + links)
│   └── 05-fund-wallet.ts          ← faucet for browser wallets
├── tests/kipurun.ts               ← exact split · anti-replay · invalid split
├── apps/gateway/                  ← Edge Function with HTTP 402 (Deno)
└── apps/web/                      ← Next.js 16 + wallet-adapter
    └── src/lib/kipurun.ts         ← builds the instruction by hand, no Anchor
```

### Non-obvious technical decisions

1. **The frontend does not use `@coral-xyz/anchor`.** The `pay_and_settle_call` instruction is an 8-byte discriminator plus 32 bytes of hash, so it is encoded by hand. That avoids pulling the borsh coder into the bundle along with the global `Buffer` polyfill it requires — one of the most common ways to break a Solana app on Next.
2. **The shared SDK does not use `Buffer`.** It uses `Uint8Array` and Web Crypto, so the same file runs in Node, Deno and the browser with no polyfills.
3. **`computeRequestHash` is duplicated on purpose** in the SDK and the gateway, because the gateway runs on Deno and shares no bundle. Both copies carry a warning: if they diverge, every payment is rejected.
4. **No balance polling.** The public devnet RPC returns `429` easily; balances are read on mount, after each payment, and on manual refresh.

---

## Technical note for judges

Solana confirms **optimistically in ~350 ms** (2026 slot time). **Full deterministic finality** currently takes ~12.8 seconds; the **Alpenglow** upgrade targets 150 ms and entered public testing in September 2026.

KipuRun operates on optimistic confirmation, which is appropriate for this ticket size: the cost of a reorg on 0.03 USDC is lower than the cost of waiting for finality. This is stated explicitly so the two concepts are not conflated.

---

## Future applications

The demo narrates a paper, but that is the *sample use case*, not the product. What KipuRun builds is a **rail for verifiable pay-per-execution**. Anything sold today by subscription that could be sold by usage fits here.

### Where this applies directly

**Machine-to-machine economy.** This is the application no alternative covers. An agent that needs to OCR a document once, a research agent buying database access per query, a swarm of agents splitting tasks and paying each other. They have no card; they do have a wallet.

**Data and compute per query.** Clean datasets, scraping APIs, inference endpoints, scientific simulations. All sold today in monthly bundles that the occasional user subsidizes. The `ToolRegistry` already supports N tools at different prices: only the publishing interface is missing.

**Monetization for excluded builders.** The 80/17/3 split generalizes to any tool creator. A developer in Quito, La Paz or Lima publishes an endpoint, sets a price and gets paid globally without incorporating a US LLC or losing 65% to fees. This is the real growth vector on the supply side.

**Educational access in emerging markets.** Universities where the average student has no international card. Paying $0.03 per execution is viable where $20/month is not. The **1,700+ university** network Dev3pack reaches is a natural beachhead.

**Archives and knowledge per access.** Newspaper archives, academic databases, public records. Micropayment failed for news (the Blendle lesson) because readers cannot judge quality before paying; it works when the resource delivers **deterministic utility**: a structured datum, a processed document, a resolved query.

### Business opportunities

| Opportunity | Why it fits |
| :--- | :--- |
| **The Bridge Accelerator** (Dec 2026) | Natural post-hackathon continuity with a product working on devnet |
| **Partnership with sponsors** | Firecrawl and ElevenLabs gain a distribution channel to users who cannot afford a subscription today |
| **Solana ecosystem grants** | x402 is a declared ecosystem priority; this is a working implementation with demonstrable traction |
| **Andean universities** | Low-cost acquisition channel with cultural and geographic fit |
| **MCP server** | Passive distribution: agents discover and pay for tools with no manual integration |

### The ceiling of this idea

If API consumption disaggregates — and x402's traction suggests it is heading that way — the pay-per-execution rail stops being a niche and becomes infrastructure. KipuRun aims to be that rail for those currently locked out: builders in emerging markets and agents with no banking identity.

---

## Roadmap

| Phase | What |
| :--- | :--- |
| **Immediate** | Escrow with automatic refund on external provider `5xx` |
| **Short** | Multi-creator marketplace: anyone publishes an endpoint, sets a price and gets paid globally without a US LLC |
| **Short** | MCP server so agents discover and pay for tools with no manual integration |
| **Medium** | On-chain reputation derived from the verifiable execution counter |
| **Medium** | Tiered pricing (short / medium / long) as separate tools in the registry |

---

## Team

**KipuRun Team**
**Luis Yanza** — student at Universidad de Cuenca, Ecuador.

Built at the official Dev3pack Hackathon station in Cuenca.

The founder-market fit is not rhetorical. It is both sides of the problem, lived firsthand: being unable to open a global payment gateway to charge from Ecuador, and being unable to afford $41 a month in AI subscriptions to research and build from the Andean region. KipuRun is the tool its own author needed.

---

## License

MIT
