/**
 * SDK compartido de KipuRun.
 *
 * Lo usan por igual el frontend (navegador), los scripts de Node y los tests.
 * Cero dependencias de runtime fuera de @solana/web3.js: el hash se calcula con
 * Web Crypto, disponible en Node 18+, Deno y navegadores.
 *
 * REGLA CRITICA: la funcion `computeRequestHash` debe producir EXACTAMENTE el
 * mismo byte array que su gemela en el gateway
 * (apps/gateway/supabase/functions/run-tool/index.ts). Si divergen, el gateway
 * rechazara todos los pagos con 400. Si cambias una, cambia la otra.
 */

import { PublicKey, type Connection } from "@solana/web3.js";

/** Semillas de los PDA. Deben coincidir con las del programa en Rust. */
export const TOOL_SEED = "tool";
export const RECEIPT_SEED = "receipt";

/** Denominador de basis points. */
export const BPS_DENOM = 10_000;

/** Reparto por defecto: 80% creador / 17% fondo de API / 3% protocolo. */
export const DEFAULT_SPLIT = {
  creatorBps: 8_000,
  apiBps: 1_700,
  treasuryBps: 300,
} as const;

/** Decimales del mint de pago (USDC usa 6). */
export const MINT_DECIMALS = 6;

/**
 * Convierte un identificador legible ("research-audio") en los 32 bytes que
 * usa el programa como semilla. Se rellena con ceros a la derecha.
 *
 * Se eligio padding de UTF-8 en vez de un hash para que el tool_id siga siendo
 * legible al inspeccionar la cuenta en el Explorer.
 */
export function toolIdToBytes(toolId: string): Uint8Array {
  const raw = new TextEncoder().encode(toolId);
  if (raw.length > 32) {
    throw new Error(`toolId "${toolId}" excede 32 bytes (${raw.length})`);
  }
  const out = new Uint8Array(32);
  out.set(raw, 0);
  return out;
}

/** Inversa de `toolIdToBytes`, para mostrar datos leidos de la cadena. */
export function bytesToToolId(bytes: Uint8Array | number[]): string {
  const arr = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
  const end = arr.indexOf(0);
  return new TextDecoder().decode(end === -1 ? arr : arr.subarray(0, end));
}

/**
 * Hash canonico de una peticion.
 *
 * Layout: sha256( utf8(toolId) || 0x00 || utf8(url) || 0x00 || utf8(nonce) )
 *
 * El separador 0x00 evita ambiguedad por concatenacion: sin el, ("ab","c") y
 * ("a","bc") producirian el mismo hash.
 */
export async function computeRequestHash(
  toolId: string,
  url: string,
  nonce: string,
): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const parts = [enc.encode(toolId), new Uint8Array([0]), enc.encode(url), new Uint8Array([0]), enc.encode(nonce)];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    buf.set(p, offset);
    offset += p.length;
  }
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return new Uint8Array(digest);
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function fromHex(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (clean.length !== 64) {
    throw new Error(`requestHash debe tener 64 caracteres hex, recibido ${clean.length}`);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Deriva el PDA del registro de una herramienta.
 *
 * Se usan Uint8Array y no Buffer a proposito: este modulo corre tambien en el
 * navegador, donde Buffer no existe sin polyfill (footgun clasico de Next).
 */
export function findToolPda(programId: PublicKey, toolId: string): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode(TOOL_SEED), toolIdToBytes(toolId)],
    programId,
  );
}

/** Deriva el PDA del recibo de una ejecucion concreta. */
export function findReceiptPda(
  programId: PublicKey,
  toolPda: PublicKey,
  requestHash: Uint8Array,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode(RECEIPT_SEED), toolPda.toBytes(), requestHash],
    programId,
  );
}

/**
 * Calcula el reparto exacto tal como lo hace el programa, incluyendo el
 * remanente de la division entera que va a tesoreria.
 *
 * Util para mostrar el desglose en la UI antes de firmar.
 */
export function computeSplit(
  price: bigint,
  creatorBps: number,
  apiBps: number,
): { creator: bigint; api: bigint; treasury: bigint } {
  const creator = (price * BigInt(creatorBps)) / BigInt(BPS_DENOM);
  const api = (price * BigInt(apiBps)) / BigInt(BPS_DENOM);
  const treasury = price - creator - api;
  return { creator, api, treasury };
}

/** Formatea unidades minimas a decimal legible ("30000" -> "0.030000"). */
export function formatUnits(amount: bigint | number, decimals = MINT_DECIMALS): string {
  const v = BigInt(amount);
  const base = BigInt(10) ** BigInt(decimals);
  const whole = v / base;
  const frac = (v % base).toString().padStart(decimals, "0");
  return `${whole}.${frac}`;
}

/** Inversa: "0.03" -> 30000n */
export function parseUnits(value: string, decimals = MINT_DECIMALS): bigint {
  const [whole, frac = ""] = value.split(".");
  const paddedFrac = frac.padEnd(decimals, "0").slice(0, decimals);
  return BigInt(whole || "0") * BigInt(10) ** BigInt(decimals) + BigInt(paddedFrac || "0");
}

/**
 * Decodifica un AccessReceipt leyendo offsets fijos.
 *
 * Se decodifica a mano en vez de con el IDL de Anchor para que el gateway
 * (Deno) pueda verificar recibos sin arrastrar @coral-xyz/anchor.
 *
 * Layout: 8 discriminador | 32 tool | 32 payer | 32 request_hash
 *         | 8 amount_paid | 8 timestamp | 8 execution_index | 1 bump
 */
export const RECEIPT_SIZE = 8 + 32 + 32 + 32 + 8 + 8 + 8 + 1;

export interface DecodedReceipt {
  tool: PublicKey;
  payer: PublicKey;
  requestHash: Uint8Array;
  amountPaid: bigint;
  timestamp: bigint;
  executionIndex: bigint;
  bump: number;
}

export function decodeReceipt(data: Uint8Array): DecodedReceipt {
  if (data.length < RECEIPT_SIZE) {
    throw new Error(`cuenta de recibo demasiado corta: ${data.length} < ${RECEIPT_SIZE}`);
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return {
    tool: new PublicKey(data.subarray(8, 40)),
    payer: new PublicKey(data.subarray(40, 72)),
    requestHash: data.subarray(72, 104),
    amountPaid: view.getBigUint64(104, true),
    timestamp: view.getBigInt64(112, true),
    executionIndex: view.getBigUint64(120, true),
    bump: data[128],
  };
}

/**
 * Verifica que exista un recibo valido para una peticion.
 *
 * Esta es la comprobacion que hace el gateway ANTES de gastar un solo credito
 * de Firecrawl o ElevenLabs. Un solo getAccountInfo, sin escanear firmas.
 */
export async function verifyReceipt(
  connection: Connection,
  programId: PublicKey,
  toolId: string,
  requestHash: Uint8Array,
  minAmount: bigint,
): Promise<{ ok: boolean; reason?: string; receipt?: DecodedReceipt; pda: PublicKey }> {
  const [toolPda] = findToolPda(programId, toolId);
  const [receiptPda] = findReceiptPda(programId, toolPda, requestHash);

  const info = await connection.getAccountInfo(receiptPda, "confirmed");
  if (!info) {
    return { ok: false, reason: "recibo inexistente: el pago no ocurrio", pda: receiptPda };
  }
  if (!info.owner.equals(programId)) {
    return { ok: false, reason: "la cuenta del recibo no pertenece al programa", pda: receiptPda };
  }

  const receipt = decodeReceipt(new Uint8Array(info.data));

  if (!receipt.tool.equals(toolPda)) {
    return { ok: false, reason: "el recibo apunta a otra herramienta", receipt, pda: receiptPda };
  }
  if (toHex(receipt.requestHash) !== toHex(requestHash)) {
    return { ok: false, reason: "el hash del recibo no coincide", receipt, pda: receiptPda };
  }
  if (receipt.amountPaid < minAmount) {
    return { ok: false, reason: "monto pagado insuficiente", receipt, pda: receiptPda };
  }

  return { ok: true, receipt, pda: receiptPda };
}

export function explorerAddressUrl(address: PublicKey | string, cluster = "devnet"): string {
  return `https://explorer.solana.com/address/${address.toString()}?cluster=${cluster}`;
}

export function explorerTxUrl(signature: string, cluster = "devnet"): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=${cluster}`;
}

/** Shape del cuerpo de la respuesta 402, siguiendo la forma de x402. */
export interface PaymentRequired {
  x402Version: number;
  accepts: Array<{
    scheme: string;
    network: string;
    asset: string;
    maxAmountRequired: string;
    payTo: string;
    resource: string;
    description: string;
    extra: {
      programId: string;
      instruction: string;
      requestHash: string;
      nonce: string;
      toolId: string;
      split: { creatorBps: number; apiBps: number; treasuryBps: number };
    };
  }>;
}

/** Contenido del header `X-PAYMENT` (se envia en base64). */
export interface PaymentProof {
  signature: string;
  requestHash: string;
  nonce: string;
}

export function encodePaymentHeader(proof: PaymentProof): string {
  return btoa(JSON.stringify(proof));
}

export function decodePaymentHeader(header: string): PaymentProof {
  return JSON.parse(atob(header));
}
