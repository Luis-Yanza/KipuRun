/**
 * Paso 4 — Ejecuta un pago real contra la herramienta registrada, sin gateway.
 *
 * Sirve para dos cosas:
 *   - probar el contrato aislado, cuando el gateway aun no esta levantado
 *   - generar el link de Solana Explorer que se muestra en el pitch
 *
 * Imprime los saldos de las tres wallets destino antes y despues, que es
 * exactamente lo que el jurado necesita ver.
 *
 * Uso:  npx tsx scripts/04-pay-once.ts
 *       npx tsx scripts/04-pay-once.ts --url https://arxiv.org/abs/1706.03762
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { AnchorProvider, Program, Wallet, type Idl } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { getAccount } from "@solana/spl-token";
import {
  computeRequestHash,
  explorerAddressUrl,
  explorerTxUrl,
  findReceiptPda,
  findToolPda,
  formatUnits,
  toHex,
} from "../packages/sdk/src/index.js";

const STATE_DIR = path.resolve(process.cwd(), ".kipurun");

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const TARGET_URL = arg("url", "https://solana.com/x402");

function loadJson(file: string) {
  const full = path.join(STATE_DIR, file);
  if (!fs.existsSync(full)) throw new Error(`Falta .kipurun/${file} — corre los scripts 01 y 02`);
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

async function main() {
  const addresses = loadJson("addresses.json");
  const tool = loadJson("tool.json");
  const idl: Idl = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), "target/idl/kipurun.json"), "utf8"),
  );

  const keyPath = fs.existsSync(path.join(os.homedir(), ".config/solana/id.json"))
    ? path.join(os.homedir(), ".config/solana/id.json")
    : path.join(STATE_DIR, "payer.json");
  const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, "utf8"))));

  const connection = new Connection(addresses.rpcUrl, "confirmed");
  const provider = new AnchorProvider(connection, new Wallet(payer), { commitment: "confirmed" });
  const program = new Program(idl, provider);
  const programId = new PublicKey(tool.programId);

  // nonce unico para que cada corrida genere un recibo distinto
  const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const requestHash = await computeRequestHash(tool.toolId, TARGET_URL, nonce);

  const [toolPda] = findToolPda(programId, tool.toolId);
  const [receiptPda] = findReceiptPda(programId, toolPda, requestHash);

  const read = async () => ({
    payer: (await getAccount(connection, new PublicKey(addresses.atas.payer))).amount,
    creator: (await getAccount(connection, new PublicKey(addresses.atas.creator))).amount,
    api: (await getAccount(connection, new PublicKey(addresses.atas.apiVault))).amount,
    treasury: (await getAccount(connection, new PublicKey(addresses.atas.treasury))).amount,
  });

  console.log(`\nKipuRun · pago directo`);
  console.log(`herramienta: ${tool.toolId} (${formatUnits(BigInt(tool.price))} mUSDC)`);
  console.log(`url:         ${TARGET_URL}`);
  console.log(`nonce:       ${nonce}`);
  console.log(`requestHash: ${toHex(requestHash)}`);

  const before = await read();
  console.log(`\nsaldos antes:`);
  console.log(`  pagador    ${formatUnits(before.payer)}`);
  console.log(`  creador    ${formatUnits(before.creator)}`);
  console.log(`  fondo api  ${formatUnits(before.api)}`);
  console.log(`  protocolo  ${formatUnits(before.treasury)}`);

  console.log(`\nenviando pay_and_settle_call...`);
  const t0 = Date.now();
  const sig = await program.methods
    .payAndSettleCall(Array.from(requestHash))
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

  const after = await read();
  console.log(`\n✓ confirmada en ${elapsed} ms`);
  console.log(`\nsaldos despues (delta):`);
  console.log(`  pagador    ${formatUnits(after.payer)}   (-${formatUnits(before.payer - after.payer)})`);
  console.log(`  creador    ${formatUnits(after.creator)}   (+${formatUnits(after.creator - before.creator)})`);
  console.log(`  fondo api  ${formatUnits(after.api)}   (+${formatUnits(after.api - before.api)})`);
  console.log(`  protocolo  ${formatUnits(after.treasury)}   (+${formatUnits(after.treasury - before.treasury)})`);

  const moved =
    after.creator - before.creator + (after.api - before.api) + (after.treasury - before.treasury);
  console.log(`\nsuma repartida: ${formatUnits(moved)} (precio: ${formatUnits(BigInt(tool.price))})`);
  console.log(moved === BigInt(tool.price) ? "  ✓ exacto, sin polvo perdido" : "  ✗ descuadre!");

  console.log(`\ntx:     ${explorerTxUrl(sig)}`);
  console.log(`recibo: ${explorerAddressUrl(receiptPda)}\n`);
}

main().catch((err) => {
  console.error("\n✗ pago fallido:\n", err instanceof Error ? err.message : err);
  process.exit(1);
});
