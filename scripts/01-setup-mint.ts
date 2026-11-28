/**
 * Paso 1 — Crea el entorno de pago en devnet.
 *
 *   - Un mint de 6 decimales (mUSDC) cuyo faucet controlas tu
 *   - Las 4 wallets del demo: payer, creator, api-vault, treasury
 *   - Sus ATAs
 *   - 100 mUSDC en el payer para no quedarte sin fondos a las 3am
 *
 * Todo se guarda en `.kipurun/addresses.json`, que leen los demas scripts,
 * los tests y el frontend.
 *
 * Uso:  npx tsx scripts/01-setup-mint.ts
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  clusterApiUrl,
} from "@solana/web3.js";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { MINT_DECIMALS, formatUnits } from "../packages/sdk/src/index.js";

const RPC_URL = process.env.SOLANA_RPC_URL ?? clusterApiUrl("devnet");
const STATE_DIR = path.resolve(process.cwd(), ".kipurun");
const ADDRESSES_FILE = path.join(STATE_DIR, "addresses.json");
const FAUCET_AMOUNT = 100; // mUSDC para el payer

/** Carga la wallet principal de la CLI de Solana, o la crea si no existe. */
function loadPayer(): Keypair {
  const cliPath = path.join(os.homedir(), ".config", "solana", "id.json");
  if (fs.existsSync(cliPath)) {
    const secret = JSON.parse(fs.readFileSync(cliPath, "utf8"));
    return Keypair.fromSecretKey(Uint8Array.from(secret));
  }
  console.log("! No existe ~/.config/solana/id.json — generando wallet local en .kipurun/");
  return loadOrCreateKeypair("payer");
}

/** Carga un keypair de `.kipurun/<name>.json`, creandolo si hace falta. */
function loadOrCreateKeypair(name: string): Keypair {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const file = path.join(STATE_DIR, `${name}.json`);
  if (fs.existsSync(file)) {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
  }
  const kp = Keypair.generate();
  fs.writeFileSync(file, JSON.stringify(Array.from(kp.secretKey)));
  console.log(`  + keypair nuevo: ${name} -> ${kp.publicKey.toBase58()}`);
  return kp;
}

/** Pide airdrop solo si el saldo esta por debajo del minimo. */
async function ensureSol(connection: Connection, pubkey: PublicKey, minSol = 1) {
  const balance = await connection.getBalance(pubkey);
  if (balance >= minSol * LAMPORTS_PER_SOL) {
    console.log(`  saldo SOL ok: ${(balance / LAMPORTS_PER_SOL).toFixed(3)}`);
    return;
  }
  console.log("  pidiendo airdrop de 2 SOL...");
  try {
    const sig = await connection.requestAirdrop(pubkey, 2 * LAMPORTS_PER_SOL);
    await connection.confirmTransaction(sig, "confirmed");
    console.log("  airdrop confirmado");
  } catch (err) {
    console.error(
      "  ! airdrop fallo (rate limit tipico de devnet).\n" +
        `    Pide SOL manualmente en https://faucet.solana.com para ${pubkey.toBase58()}\n` +
        "    y vuelve a correr este script.",
    );
    throw err;
  }
}

async function main() {
  console.log(`\nKipuRun · setup de mint y wallets\nRPC: ${RPC_URL}\n`);
  const connection = new Connection(RPC_URL, "confirmed");

  const payer = loadPayer();
  console.log(`payer:    ${payer.publicKey.toBase58()}`);
  await ensureSol(connection, payer.publicKey);

  const creator = loadOrCreateKeypair("creator");
  const apiVault = loadOrCreateKeypair("api-vault");
  const treasury = loadOrCreateKeypair("treasury");

  console.log("\ncreando mint de 6 decimales...");
  const mint = await createMint(
    connection,
    payer,
    payer.publicKey, // mint authority: tu controlas el faucet
    null, // sin freeze authority
    MINT_DECIMALS,
  );
  console.log(`mint:     ${mint.toBase58()}`);

  console.log("\ncreando cuentas de token asociadas...");
  const atas: Record<string, PublicKey> = {};
  for (const [label, owner] of [
    ["payer", payer.publicKey],
    ["creator", creator.publicKey],
    ["apiVault", apiVault.publicKey],
    ["treasury", treasury.publicKey],
  ] as const) {
    const ata = await getOrCreateAssociatedTokenAccount(connection, payer, mint, owner);
    atas[label] = ata.address;
    console.log(`  ${label.padEnd(9)} ${ata.address.toBase58()}`);
  }

  const faucetUnits = BigInt(FAUCET_AMOUNT) * BigInt(10) ** BigInt(MINT_DECIMALS);
  console.log(`\nacuñando ${FAUCET_AMOUNT} mUSDC al payer...`);
  await mintTo(connection, payer, mint, atas.payer, payer, faucetUnits);
  console.log(`  saldo payer: ${formatUnits(faucetUnits)} mUSDC`);

  const addresses = {
    cluster: "devnet",
    rpcUrl: RPC_URL,
    mint: mint.toBase58(),
    decimals: MINT_DECIMALS,
    wallets: {
      payer: payer.publicKey.toBase58(),
      creator: creator.publicKey.toBase58(),
      apiVault: apiVault.publicKey.toBase58(),
      treasury: treasury.publicKey.toBase58(),
    },
    atas: Object.fromEntries(Object.entries(atas).map(([k, v]) => [k, v.toBase58()])),
    createdAt: new Date().toISOString(),
  };

  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(ADDRESSES_FILE, JSON.stringify(addresses, null, 2));

  console.log(`\n✓ guardado en ${path.relative(process.cwd(), ADDRESSES_FILE)}`);
  console.log("\nPega esto en tus .env:");
  console.log(`  USDC_MINT=${mint.toBase58()}`);
  console.log(`  NEXT_PUBLIC_USDC_MINT=${mint.toBase58()}`);
  console.log("\nSiguiente paso:  npx tsx scripts/02-init-tool.ts\n");
}

main().catch((err) => {
  console.error("\n✗ setup fallido:\n", err);
  process.exit(1);
});
