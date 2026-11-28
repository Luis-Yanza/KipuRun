/**
 * Capa de cliente de KipuRun para el navegador.
 *
 * Decision deliberada: NO se usa @coral-xyz/anchor aqui. La instruccion
 * `pay_and_settle_call` solo lleva un discriminador de 8 bytes y un array de
 * 32 bytes, asi que se codifica a mano. Eso evita arrastrar el coder de borsh
 * de Anchor al bundle y el polyfill de Buffer que exige, que es una de las
 * formas mas comunes de romper una app de Solana en Next.
 */

import {
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  type Connection,
} from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
// Import explicito del paquete `buffer` (ya es dependencia de web3.js), no del
// global de Node: Next no inyecta Buffer en el navegador.
import { Buffer } from "buffer";
import { computeRequestHash, findReceiptPda, findToolPda, fromHex, toHex } from "@sdk";

export * from "@sdk";

/**
 * Discriminador de `pay_and_settle_call`, tomado del IDL generado
 * (target/idl/kipurun.json -> instructions[].discriminator).
 *
 * Si cambias el nombre de la instruccion en Rust, este valor cambia.
 */
export const PAY_AND_SETTLE_DISCRIMINATOR = new Uint8Array([
  245, 138, 54, 199, 211, 179, 99, 237,
]);

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_KIPURUN_PROGRAM_ID ??
    "ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA",
);

export const MINT = new PublicKey(
  process.env.NEXT_PUBLIC_USDC_MINT ?? "HqmwFftFuYYG4qkcuomHF8UoAnG3po6U7ALms4XDsKL5",
);

export const TOOL_ID = process.env.NEXT_PUBLIC_TOOL_ID ?? "research-audio";

export const GATEWAY_URL = process.env.NEXT_PUBLIC_GATEWAY_URL ?? "http://localhost:8000";

export const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";

/** Destinos del reparto, leidos del registro on-chain. */
export interface ToolState {
  price: bigint;
  creatorBps: number;
  apiBps: number;
  treasuryBps: number;
  executions: bigint;
  active: boolean;
  creatorAta: PublicKey;
  apiVaultAta: PublicKey;
  treasuryAta: PublicKey;
  mint: PublicKey;
}

/**
 * Decodifica ToolRegistry por offsets fijos.
 *
 * 8 disc | 32 authority | 32 mint | 32 creator_ata | 32 api_vault_ata
 * | 32 treasury_ata | 8 price | 2 creator_bps | 2 api_bps | 2 treasury_bps
 * | 8 executions | 32 tool_id | 1 active | 1 bump
 */
export function decodeToolRegistry(data: Uint8Array): ToolState {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return {
    mint: new PublicKey(data.subarray(40, 72)),
    creatorAta: new PublicKey(data.subarray(72, 104)),
    apiVaultAta: new PublicKey(data.subarray(104, 136)),
    treasuryAta: new PublicKey(data.subarray(136, 168)),
    price: view.getBigUint64(168, true),
    creatorBps: view.getUint16(176, true),
    apiBps: view.getUint16(178, true),
    treasuryBps: view.getUint16(180, true),
    executions: view.getBigUint64(182, true),
    active: data[182 + 8 + 32] === 1,
  };
}

export async function fetchToolState(connection: Connection): Promise<ToolState> {
  const [toolPda] = findToolPda(PROGRAM_ID, TOOL_ID);
  const info = await connection.getAccountInfo(toolPda, "confirmed");
  if (!info) throw new Error(`La herramienta "${TOOL_ID}" no esta registrada on-chain`);
  return decodeToolRegistry(new Uint8Array(info.data));
}

/** Lee el saldo de un ATA en unidades minimas. Devuelve 0n si no existe. */
export async function readTokenBalance(
  connection: Connection,
  ata: PublicKey,
): Promise<bigint> {
  const info = await connection.getAccountInfo(ata, "confirmed");
  if (!info) return 0n;
  // Layout SPL TokenAccount: 32 mint | 32 owner | 8 amount
  const view = new DataView(info.data.buffer, info.data.byteOffset, info.data.byteLength);
  return view.getBigUint64(64, true);
}

/**
 * Construye la transaccion de pago.
 *
 * El orden de las cuentas es el del IDL y debe respetarse exactamente.
 */
export function buildPayInstruction(params: {
  payer: PublicKey;
  requestHash: Uint8Array;
  tool: ToolState;
}): TransactionInstruction {
  const { payer, requestHash, tool } = params;

  const [toolPda] = findToolPda(PROGRAM_ID, TOOL_ID);
  const [receiptPda] = findReceiptPda(PROGRAM_ID, toolPda, requestHash);
  const payerAta = getAssociatedTokenAddressSync(tool.mint, payer);

  const data = new Uint8Array(8 + 32);
  data.set(PAY_AND_SETTLE_DISCRIMINATOR, 0);
  data.set(requestHash, 8);

  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: toolPda, isSigner: false, isWritable: true },
      { pubkey: receiptPda, isSigner: false, isWritable: true },
      { pubkey: payerAta, isSigner: false, isWritable: true },
      { pubkey: tool.creatorAta, isSigner: false, isWritable: true },
      { pubkey: tool.apiVaultAta, isSigner: false, isWritable: true },
      { pubkey: tool.treasuryAta, isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(data),
  });
}

// ------------------------------------------------------------- ciclo 402

export interface Quote {
  price: bigint;
  nonce: string;
  requestHash: Uint8Array;
  description: string;
  split: { creatorBps: number; apiBps: number; treasuryBps: number };
}

/** Paso 1: pide la cotizacion. El gateway responde 402. */
export async function requestQuote(url: string): Promise<Quote> {
  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ toolId: TOOL_ID, url }),
  });

  if (res.status !== 402) {
    throw new Error(`Se esperaba 402, llego ${res.status}: ${await res.text()}`);
  }

  const body = await res.json();
  const terms = body.accepts?.[0];
  if (!terms) throw new Error("El gateway no devolvio terminos de pago");

  const requestHash = fromHex(terms.extra.requestHash);

  // Nunca se confia en el hash del servidor: se recalcula localmente.
  const local = await computeRequestHash(TOOL_ID, url, terms.extra.nonce);
  if (toHex(local) !== toHex(requestHash)) {
    throw new Error(
      "El requestHash del gateway no coincide con el calculado localmente. " +
        "Revisa que computeRequestHash sea identico en el SDK y en el gateway.",
    );
  }

  return {
    price: BigInt(terms.maxAmountRequired),
    nonce: terms.extra.nonce,
    requestHash,
    description: terms.description,
    split: terms.extra.split,
  };
}

export interface ToolResult {
  markdown: string;
  briefing?: string;
  audioBase64?: string;
  executionIndex: string;
  /** Monto liquidado, en unidades minimas del mint. */
  amountPaid?: string;
  receipt: {
    pda: string;
    explorerUrl: string;
    /** unix timestamp grabado on-chain, como string */
    timestamp?: string;
  };
  tx?: string | null;
}

/** Paso 3: reintenta con la prueba de pago. */
export async function redeem(params: {
  url: string;
  nonce: string;
  requestHash: Uint8Array;
  signature: string;
}): Promise<ToolResult> {
  const proof = btoa(
    JSON.stringify({
      signature: params.signature,
      requestHash: toHex(params.requestHash),
      nonce: params.nonce,
    }),
  );

  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-PAYMENT": proof },
    body: JSON.stringify({ toolId: TOOL_ID, url: params.url, nonce: params.nonce }),
  });

  const body = await res.json();
  if (!res.ok) {
    throw new Error(body.detail ?? body.reason ?? body.error ?? `HTTP ${res.status}`);
  }
  return body as ToolResult;
}

export { Transaction };
