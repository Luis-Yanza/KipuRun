/**
 * Paso 5 — Fondea una wallet de navegador (Phantom, Solflare) para el demo.
 *
 * El mint de mUSDC es propio, asi que la unica forma de acuñar es con la
 * autoridad del mint, que vive en la wallet de la CLI y no puede estar en el
 * navegador. Este script hace de faucet: crea el ATA, acuña mUSDC y manda algo
 * de SOL para las comisiones.
 *
 * Uso:  npm run fund -- --address <tu_pubkey_de_phantom>
 *       npm run fund -- --address <pubkey> --amount 50 --sol 0.2
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { MINT_DECIMALS, explorerAddressUrl, formatUnits } from "../packages/sdk/src/index.js";

const STATE_DIR = path.resolve(process.cwd(), ".kipurun");

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

async function main() {
  const addressArg = arg("address");
  if (!addressArg) {
    console.error(
      "\nFalta la direccion de destino.\n\n" +
        "  npm run fund -- --address <tu_pubkey_de_phantom>\n\n" +
        "La copias desde Phantom: click en el nombre de la cuenta -> copiar direccion.\n",
    );
    process.exit(1);
  }

  let destination: PublicKey;
  try {
    destination = new PublicKey(addressArg);
  } catch {
    console.error(`\n"${addressArg}" no es una direccion de Solana valida.\n`);
    process.exit(1);
  }

  const amount = Number(arg("amount", "50"));
  const solAmount = Number(arg("sol", "0.1"));

  const addresses = JSON.parse(fs.readFileSync(path.join(STATE_DIR, "addresses.json"), "utf8"));
  const keyPath = fs.existsSync(path.join(os.homedir(), ".config/solana/id.json"))
    ? path.join(os.homedir(), ".config/solana/id.json")
    : path.join(STATE_DIR, "payer.json");
  const authority = Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(fs.readFileSync(keyPath, "utf8"))),
  );

  const connection = new Connection(addresses.rpcUrl, "confirmed");
  const mint = new PublicKey(addresses.mint);

  console.log(`\nKipuRun · faucet de demo`);
  console.log(`destino:   ${destination.toBase58()}`);
  console.log(`mint:      ${mint.toBase58()}`);
  console.log(`autoridad: ${authority.publicKey.toBase58()}`);

  const authSol = await connection.getBalance(authority.publicKey);
  if (authSol < (solAmount + 0.02) * LAMPORTS_PER_SOL) {
    console.error(
      `\n✗ La wallet autoridad solo tiene ${(authSol / LAMPORTS_PER_SOL).toFixed(3)} SOL.\n` +
        `  Pide mas en https://faucet.solana.com para ${authority.publicKey.toBase58()}\n`,
    );
    process.exit(1);
  }

  if (solAmount > 0) {
    console.log(`\nenviando ${solAmount} SOL para comisiones...`);
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: authority.publicKey,
        toPubkey: destination,
        lamports: Math.round(solAmount * LAMPORTS_PER_SOL),
      }),
    );
    const sig = await sendAndConfirmTransaction(connection, tx, [authority], {
      commitment: "confirmed",
    });
    console.log(`  ✓ ${sig.slice(0, 24)}…`);
  }

  console.log(`\ncreando/obteniendo el ATA de mUSDC...`);
  const ata = await getOrCreateAssociatedTokenAccount(connection, authority, mint, destination);
  console.log(`  ${ata.address.toBase58()}`);

  const units = BigInt(Math.round(amount * 10 ** MINT_DECIMALS));
  console.log(`\nacuñando ${amount} mUSDC...`);
  await mintTo(connection, authority, mint, ata.address, authority, units);

  const after = await connection.getTokenAccountBalance(ata.address, "confirmed");
  console.log(`  ✓ saldo: ${formatUnits(BigInt(after.value.amount))} mUSDC`);
  console.log(`\n  ${explorerAddressUrl(destination)}`);
  console.log(`\nYa puedes conectar esa wallet en el frontend y ejecutar.\n`);
}

main().catch((err) => {
  console.error("\n✗ faucet fallido:\n", err instanceof Error ? err.message : err);
  process.exit(1);
});
