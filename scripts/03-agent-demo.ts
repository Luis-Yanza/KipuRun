/**
 * Paso 3 — Demo del flujo AGENTE. Esto es lo que grabas para el video.
 *
 * Un script sin cuenta, sin API key y sin tarjeta de credito paga una API y
 * obtiene el resultado. Es el argumento central del pitch: los agentes
 * autonomos no tienen tarjetas bancarias, pero si pueden firmar una tx.
 *
 * Secuencia:
 *   1. POST sin pago            -> 402 Payment Required + cotizacion
 *   2. firma pay_and_settle_call -> tx confirmada en devnet
 *   3. POST con X-PAYMENT        -> 200 + markdown + audio + recibo on-chain
 *
 * Uso:  npx tsx scripts/03-agent-demo.ts
 *       npx tsx scripts/03-agent-demo.ts --url https://arxiv.org/abs/1706.03762
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { AnchorProvider, Program, Wallet, type Idl } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import {
  computeRequestHash,
  encodePaymentHeader,
  explorerAddressUrl,
  explorerTxUrl,
  findReceiptPda,
  findToolPda,
  formatUnits,
  fromHex,
  toHex,
  type PaymentRequired,
} from "../packages/sdk/src/index.js";

const STATE_DIR = path.resolve(process.cwd(), ".kipurun");
const IDL_PATH = path.resolve(process.cwd(), "target/idl/kipurun.json");

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

/** Gateway publico desplegado. Se sobreescribe con --gateway o GATEWAY_URL. */
const DEFAULT_GATEWAY = "https://snwaxvxatwpwtyweespp.supabase.co/functions/v1/run-tool";
const GATEWAY_URL = process.env.GATEWAY_URL ?? arg("gateway", DEFAULT_GATEWAY);

/**
 * Ensayo sin gastar cuota: se detiene tras el 402, sin pagar ni llamar a las
 * APIs. Pensado para practicar la demo del video sin quemar creditos.
 */
const QUOTE_ONLY = process.argv.includes("--quote-only");
const TARGET_URL = arg("url", "https://solana.com/x402");

const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
const bold = (s: string) => `\x1b[1m${s}\x1b[0m`;
const green = (s: string) => `\x1b[32m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;

function loadJson(file: string) {
  const full = path.join(STATE_DIR, file);
  if (!fs.existsSync(full)) {
    throw new Error(`Falta .kipurun/${file} — corre los scripts 01 y 02 primero`);
  }
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

function loadPayer(): Keypair {
  const cliPath = path.join(os.homedir(), ".config", "solana", "id.json");
  const localPath = path.join(STATE_DIR, "payer.json");
  const file = fs.existsSync(cliPath) ? cliPath : localPath;
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
}

async function main() {
  const addresses = loadJson("addresses.json");
  const tool = loadJson("tool.json");
  const payer = loadPayer();
  const idl: Idl = JSON.parse(fs.readFileSync(IDL_PATH, "utf8"));

  const connection = new Connection(addresses.rpcUrl, "confirmed");
  const provider = new AnchorProvider(connection, new Wallet(payer), { commitment: "confirmed" });
  const program = new Program(idl, provider);

  console.log(bold("\n┌─ KipuRun · demo de agente autonomo"));
  console.log(dim(`│  gateway: ${GATEWAY_URL}`));
  console.log(dim(`│  objetivo: ${TARGET_URL}`));
  console.log(dim(`│  wallet del agente: ${payer.publicKey.toBase58()}`));
  console.log(bold("└─\n"));

  // ---------------------------------------------------------- 1. peticion sin pago
  console.log(`${yellow("→")} POST /run-tool  ${dim("(sin cuenta, sin API key, sin tarjeta)")}`);
  const quoteRes = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ toolId: tool.toolId, url: TARGET_URL }),
  });

  if (quoteRes.status !== 402) {
    throw new Error(
      `Se esperaba 402, llego ${quoteRes.status}. Respuesta:\n${await quoteRes.text()}`,
    );
  }

  const quote: PaymentRequired = await quoteRes.json();
  const terms = quote.accepts[0];
  console.log(`${green("←")} ${bold("402 Payment Required")}`);
  console.log(`   precio:      ${formatUnits(BigInt(terms.maxAmountRequired))} USDC`);
  console.log(`   red:         ${terms.network}`);
  console.log(`   requestHash: ${terms.extra.requestHash.slice(0, 16)}...`);
  console.log(`   reparto:     ${terms.extra.split.creatorBps / 100}% / ${terms.extra.split.apiBps / 100}% / ${terms.extra.split.treasuryBps / 100}%\n`);

  // ------------------------------------------------- 2. verificacion y pago on-chain
  const nonce = terms.extra.nonce;
  const localHash = await computeRequestHash(tool.toolId, TARGET_URL, nonce);

  // El agente recalcula el hash: nunca confia en el que le manda el servidor.
  if (toHex(localHash) !== terms.extra.requestHash) {
    throw new Error(
      "El requestHash del gateway no coincide con el calculado localmente.\n" +
        `  gateway: ${terms.extra.requestHash}\n  local:   ${toHex(localHash)}\n` +
        "  Revisa que computeRequestHash sea identico en el SDK y en el gateway.",
    );
  }
  console.log(`${dim("   hash verificado localmente ✓")}`);

  if (QUOTE_ONLY) {
    console.log(
      `\n${yellow("⏸")}  modo ensayo (--quote-only): no se paga ni se llama a las APIs.` +
        `\n   Quita la bandera para ejecutar el ciclo completo.\n`,
    );
    return;
  }

  const programId = new PublicKey(tool.programId);
  const [toolPda] = findToolPda(programId, tool.toolId);
  const [receiptPda] = findReceiptPda(programId, toolPda, localHash);

  console.log(`${yellow("→")} firmando pay_and_settle_call...`);
  const t0 = Date.now();
  const signature = await program.methods
    .payAndSettleCall(Array.from(localHash))
    .accounts({
      payer: payer.publicKey,
      tool: toolPda,
      receipt: receiptPda,
      payerAta: new PublicKey(addresses.atas.payer),
      creatorAta: new PublicKey(addresses.atas.creator),
      apiVaultAta: new PublicKey(addresses.atas.apiVault),
      treasuryAta: new PublicKey(addresses.atas.treasury),
    })
    .rpc();
  const elapsed = Date.now() - t0;

  console.log(`${green("←")} tx confirmada en ${bold(`${elapsed} ms`)}`);
  console.log(`   ${signature}`);
  console.log(`   ${dim(explorerTxUrl(signature))}\n`);

  // ----------------------------------------------- 3. reintento con prueba de pago
  console.log(`${yellow("→")} POST /run-tool  ${dim("con header X-PAYMENT")}`);
  const paidRes = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-PAYMENT": encodePaymentHeader({
        signature,
        requestHash: toHex(localHash),
        nonce,
      }),
    },
    body: JSON.stringify({ toolId: tool.toolId, url: TARGET_URL, nonce }),
  });

  if (!paidRes.ok) {
    throw new Error(`El gateway rechazo el pago (${paidRes.status}):\n${await paidRes.text()}`);
  }

  const result = await paidRes.json();
  console.log(`${green("←")} ${bold("200 OK")}`);
  console.log(`   markdown:  ${result.markdown?.length ?? 0} caracteres`);

  let audioPath: string | null = null;
  if (result.audioBase64) {
    const audio = Buffer.from(result.audioBase64, "base64");
    audioPath = path.join(STATE_DIR, "demo-audio.mp3");
    fs.writeFileSync(audioPath, audio);
    console.log(
      `   audio:     ${(audio.length / 1024).toFixed(0)} KB -> ${path.relative(process.cwd(), audioPath)}`,
    );
  }

  console.log(`   ejecucion: #${result.executionIndex}`);
  console.log(`   recibo:    ${dim(explorerAddressUrl(receiptPda))}`);

  // El terminal no reproduce audio por si solo. Con --play se lanza el
  // reproductor del sistema para que la demo del video termine sonando.
  if (audioPath && process.argv.includes("--play")) {
    console.log(`\n${yellow("♪")} reproduciendo el briefing...`);
    try {
      const { execFileSync } = await import("node:child_process");
      const player = process.platform === "darwin" ? "afplay" : "aplay";
      execFileSync(player, [audioPath], { stdio: "ignore" });
    } catch {
      console.log(`   (no se pudo reproducir: abre ${path.relative(process.cwd(), audioPath)} a mano)`);
    }
  }

  // ----------------------------------------- 4. prueba de anti-replay (opcional)
  if (process.argv.includes("--test-replay")) {
    console.log(`\n${yellow("→")} reintentando el MISMO requestHash (debe fallar)...`);
    try {
      await program.methods
        .payAndSettleCall(Array.from(localHash))
        .accounts({
          payer: payer.publicKey,
          tool: toolPda,
          receipt: receiptPda,
          payerAta: new PublicKey(addresses.atas.payer),
          creatorAta: new PublicKey(addresses.atas.creator),
          apiVaultAta: new PublicKey(addresses.atas.apiVault),
          treasuryAta: new PublicKey(addresses.atas.treasury),
        })
        .rpc();
      console.log("   ✗ PROBLEMA: el replay no fue rechazado");
      process.exitCode = 1;
    } catch {
      console.log(`   ${green("✓")} rechazado: el recibo ya existe (anti-replay)`);
    }
  }

  console.log(bold("\n✓ ciclo completo sin cuenta, sin suscripcion, sin tarjeta.\n"));
}

main().catch((err) => {
  console.error("\n✗ demo fallido:\n", err instanceof Error ? err.message : err);
  process.exit(1);
});
