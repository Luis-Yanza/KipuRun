/**
 * Paso 2 — Registra la micro-herramienta on-chain.
 *
 * Crea el ToolRegistry PDA con precio 0.03 mUSDC y el reparto 80/17/3.
 * Tras correrlo, la cuenta es inspeccionable en Solana Explorer: eso es lo
 * primero que vas a mostrar en el video.
 *
 * Uso:  npx tsx scripts/02-init-tool.ts
 *       npx tsx scripts/02-init-tool.ts --price 0.05 --tool-id resumen-paper
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { AnchorProvider, Program, Wallet, type Idl } from "@coral-xyz/anchor";
// @coral-xyz/anchor es CJS: el named export BN no es resoluble desde ESM.
import BN from "bn.js";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import {
  DEFAULT_SPLIT,
  computeSplit,
  explorerAddressUrl,
  findToolPda,
  formatUnits,
  parseUnits,
  toolIdToBytes,
} from "../packages/sdk/src/index.js";

const STATE_DIR = path.resolve(process.cwd(), ".kipurun");
const IDL_PATH = path.resolve(process.cwd(), "target/idl/kipurun.json");

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const TOOL_ID = arg("tool-id", "research-audio");
const PRICE = arg("price", "0.03");

function loadAddresses() {
  const file = path.join(STATE_DIR, "addresses.json");
  if (!fs.existsSync(file)) {
    throw new Error("Falta .kipurun/addresses.json — corre primero scripts/01-setup-mint.ts");
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function loadPayer(): Keypair {
  const cliPath = path.join(os.homedir(), ".config", "solana", "id.json");
  const localPath = path.join(STATE_DIR, "payer.json");
  const file = fs.existsSync(cliPath) ? cliPath : localPath;
  if (!fs.existsSync(file)) throw new Error("No se encontro ninguna wallet de pago");
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
}

function loadIdl(): Idl {
  if (!fs.existsSync(IDL_PATH)) {
    throw new Error(
      `Falta el IDL en ${IDL_PATH}.\n` +
        "Corre `anchor build`, o si usaste Solana Playground descarga el IDL\n" +
        "y guardalo en esa ruta.",
    );
  }
  return JSON.parse(fs.readFileSync(IDL_PATH, "utf8"));
}

async function main() {
  const addresses = loadAddresses();
  const payer = loadPayer();
  const idl = loadIdl();

  const connection = new Connection(addresses.rpcUrl, "confirmed");
  const provider = new AnchorProvider(connection, new Wallet(payer), {
    commitment: "confirmed",
  });
  const program = new Program(idl, provider);
  const programId = program.programId;

  const price = parseUnits(PRICE);
  const [toolPda] = findToolPda(programId, TOOL_ID);

  console.log(`\nKipuRun · registro de herramienta`);
  console.log(`programa:  ${programId.toBase58()}`);
  console.log(`tool-id:   ${TOOL_ID}`);
  console.log(`precio:    ${formatUnits(price)} mUSDC (${price} unidades)`);
  console.log(`tool PDA:  ${toolPda.toBase58()}`);

  const split = computeSplit(price, DEFAULT_SPLIT.creatorBps, DEFAULT_SPLIT.apiBps);
  console.log(
    `reparto:   creador ${formatUnits(split.creator)} | ` +
      `api ${formatUnits(split.api)} | protocolo ${formatUnits(split.treasury)}`,
  );

  const existing = await connection.getAccountInfo(toolPda);
  if (existing) {
    console.log("\n! La herramienta ya esta registrada. Nada que hacer.");
    console.log(`  ${explorerAddressUrl(toolPda)}\n`);
    return;
  }

  console.log("\nenviando initialize_tool...");
  const sig = await program.methods
    .initializeTool(
      Array.from(toolIdToBytes(TOOL_ID)),
      // El coder de borsh de Anchor requiere BN, no el bigint nativo.
      new BN(price.toString()),
      DEFAULT_SPLIT.creatorBps,
      DEFAULT_SPLIT.apiBps,
      DEFAULT_SPLIT.treasuryBps,
    )
    .accounts({
      authority: payer.publicKey,
      tool: toolPda,
      mint: new PublicKey(addresses.mint),
      creatorAta: new PublicKey(addresses.atas.creator),
      apiVaultAta: new PublicKey(addresses.atas.apiVault),
      treasuryAta: new PublicKey(addresses.atas.treasury),
    })
    .rpc();

  console.log(`✓ tx: ${sig}`);
  console.log(`  ${explorerAddressUrl(toolPda)}`);

  fs.writeFileSync(
    path.join(STATE_DIR, "tool.json"),
    JSON.stringify(
      {
        toolId: TOOL_ID,
        programId: programId.toBase58(),
        toolPda: toolPda.toBase58(),
        price: price.toString(),
        split: DEFAULT_SPLIT,
        signature: sig,
      },
      null,
      2,
    ),
  );

  console.log("\nPega esto en tus .env:");
  console.log(`  KIPURUN_PROGRAM_ID=${programId.toBase58()}`);
  console.log(`  NEXT_PUBLIC_KIPURUN_PROGRAM_ID=${programId.toBase58()}`);
  console.log(`  NEXT_PUBLIC_TOOL_ID=${TOOL_ID}\n`);
}

main().catch((err) => {
  console.error("\n✗ registro fallido:\n", err);
  process.exit(1);
});
