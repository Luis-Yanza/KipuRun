/**
 * KipuRun Gateway — Supabase Edge Function (Deno).
 *
 * Implementa el ciclo HTTP 402:
 *   - sin header X-PAYMENT  -> 402 con la cotizacion y el requestHash
 *   - con header X-PAYMENT  -> verifica el recibo on-chain y ejecuta las APIs
 *
 * EL ORDEN IMPORTA. Nunca se gasta un credito de Firecrawl o ElevenLabs antes
 * de confirmar que el dinero se movio en Solana. Esa secuencia es lo que hace
 * que el sistema sea honesto y no un paywall decorativo.
 *
 * Deploy:
 *   supabase functions deploy run-tool --no-verify-jwt
 * Local:
 *   supabase functions serve run-tool --no-verify-jwt --env-file .env
 */

// Pinneado a la misma version que usa el resto del repo (ver package.json).
import { Connection, PublicKey } from "npm:@solana/web3.js@1.99.0";

// ---------------------------------------------------------------- config

const RPC_URL = Deno.env.get("SOLANA_RPC_URL") ?? "https://api.devnet.solana.com";
const PROGRAM_ID = Deno.env.get("KIPURUN_PROGRAM_ID") ?? "";
const USDC_MINT = Deno.env.get("USDC_MINT") ?? "";
const FIRECRAWL_API_KEY = Deno.env.get("FIRECRAWL_API_KEY") ?? "";
const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY") ?? "";
const ELEVENLABS_VOICE_ID = Deno.env.get("ELEVENLABS_VOICE_ID") ?? "";

/** Catalogo de herramientas. En el MVP vive en memoria, no en base de datos. */
const TOOLS: Record<string, { price: bigint; description: string }> = {
  "research-audio": {
    price: 30_000n, // 0.03 con 6 decimales
    description: "Extraccion web + briefing de audio",
  },
};

const SPLIT = { creatorBps: 8_000, apiBps: 1_700, treasuryBps: 300 };

/**
 * Limite de caracteres enviados a TTS. Protege la cuota de ElevenLabs y el
 * ritmo del demo: ~150 caracteres son unos 17 segundos de audio (medido).
 *
 * ElevenLabs cobra aproximadamente un credito por caracter, asi que este
 * numero es directamente el costo por ejecucion.
 */
const TTS_CHAR_LIMIT = Number(Deno.env.get("TTS_CHAR_LIMIT") ?? "150");

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-payment, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "x-payment-response",
};

// ------------------------------------------------------------- utilidades

/**
 * ⚠️ GEMELA de `computeRequestHash` en packages/sdk/src/index.ts.
 * Si cambias una, cambia la otra. Divergencia = todos los pagos rechazados.
 *
 * Layout: sha256( utf8(toolId) || 0x00 || utf8(url) || 0x00 || utf8(nonce) )
 */
async function computeRequestHash(toolId: string, url: string, nonce: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const parts = [
    enc.encode(toolId),
    new Uint8Array([0]),
    enc.encode(url),
    new Uint8Array([0]),
    enc.encode(nonce),
  ];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    buf.set(p, offset);
    offset += p.length;
  }
  return new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toolIdToBytes(toolId: string): Uint8Array {
  const raw = new TextEncoder().encode(toolId);
  const out = new Uint8Array(32);
  out.set(raw, 0);
  return out;
}

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS, ...extraHeaders },
  });
}

// ---------------------------------------------------- verificacion on-chain

/**
 * Decodifica el AccessReceipt por offsets fijos, sin arrastrar Anchor a Deno.
 *
 * 8 discriminador | 32 tool | 32 payer | 32 request_hash
 * | 8 amount_paid | 8 timestamp | 8 execution_index | 1 bump
 */
function decodeReceipt(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return {
    tool: new PublicKey(data.subarray(8, 40)),
    payer: new PublicKey(data.subarray(40, 72)),
    requestHash: data.subarray(72, 104),
    amountPaid: view.getBigUint64(104, true),
    timestamp: view.getBigInt64(112, true),
    executionIndex: view.getBigUint64(120, true),
  };
}

async function verifyOnChainReceipt(
  connection: Connection,
  programId: PublicKey,
  toolId: string,
  requestHash: Uint8Array,
  minAmount: bigint,
) {
  const [toolPda] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("tool"), toolIdToBytes(toolId)],
    programId,
  );
  const [receiptPda] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("receipt"), toolPda.toBytes(), requestHash],
    programId,
  );

  const info = await connection.getAccountInfo(receiptPda, "confirmed");
  if (!info) return { ok: false as const, reason: "recibo inexistente: el pago no ocurrio", receiptPda };
  if (!info.owner.equals(programId)) {
    return { ok: false as const, reason: "el recibo no pertenece al programa", receiptPda };
  }

  const receipt = decodeReceipt(new Uint8Array(info.data));
  if (!receipt.tool.equals(toolPda)) {
    return { ok: false as const, reason: "el recibo apunta a otra herramienta", receiptPda };
  }
  if (toHex(receipt.requestHash) !== toHex(requestHash)) {
    return { ok: false as const, reason: "el hash del recibo no coincide", receiptPda };
  }
  if (receipt.amountPaid < minAmount) {
    return { ok: false as const, reason: "monto pagado insuficiente", receiptPda };
  }

  return { ok: true as const, receipt, receiptPda, toolPda };
}

// -------------------------------------------------------- APIs de sponsors

async function scrapeWithFirecrawl(url: string): Promise<string> {
  // NOTA: verifica la version del endpoint en firecrawl.dev/docs antes del video.
  const res = await fetch("https://api.firecrawl.dev/v1/scrape", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${FIRECRAWL_API_KEY}`,
    },
    // maxAge 0 fuerza una extraccion fresca: con el cache por defecto, editar
    // el documento de origen no se refleja y la demo narra texto viejo.
    body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true, maxAge: 0 }),
  });

  if (!res.ok) {
    throw new Error(`Firecrawl ${res.status}: ${await res.text()}`);
  }
  const body = await res.json();
  const markdown = body?.data?.markdown ?? body?.markdown;
  if (!markdown) throw new Error("Firecrawl no devolvio markdown");
  return markdown as string;
}

async function synthesizeWithElevenLabs(text: string): Promise<string> {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": ELEVENLABS_API_KEY,
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      }),
    },
  );

  if (!res.ok) {
    throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
  }

  const bytes = new Uint8Array(await res.arrayBuffer());
  // btoa con chunks: evita desbordar la pila con audios grandes.
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

/** Recorta el markdown a un briefing locutable. */
function buildBriefing(markdown: string): string {
  const clean = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // imagenes
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links -> texto
    // Los encabezados se eliminan ANTES de limpiar los '#': al colapsar los
    // saltos de parrafo en ". ", un titulo como "Que resuelve" se convertiria
    // en una frase suelta y el TTS lo narraria en medio de la prosa.
    .replace(/^#{1,6}\s.*$/gm, "")
    .replace(/[#*_>`|]/g, "")
    // Google Docs exporta los encabezados como parrafos sin marcas, asi que
    // el filtro de '#' no los alcanza. Heuristica: una linea de pocas palabras
    // sin puntuacion final es un titulo, no prosa que deba narrarse.
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      if (!t) return true; // los saltos marcan parrafos: se conservan
      return !(t.split(/\s+/).length <= 6 && !/[.!?:;,)]$/.test(t));
    })
    .join("\n")
    .replace(/\n{2,}/g, ". ")
    .replace(/\s+/g, " ")
    // Los saltos de parrafo se vuelven ". ", asi que un parrafo que ya
    // terminaba en punto produce "..", audible como un tropiezo en el TTS.
    .replace(/\.\s*\.+/g, ".")
    // Restituye el espacio tras un punto cuando el documento de origen lo
    // omite ("credito.KipuRun"): el TTS lo leeria como una sola palabra.
    .replace(/([\p{Ll}\p{N}])\.([\p{Lu}])/gu, "$1. $2")
    // Un encabezado eliminado al inicio deja un ". " huerfano al colapsar.
    .replace(/^[\s.]+/, "")
    .trim();

  if (clean.length <= TTS_CHAR_LIMIT) return clean;
  const cut = clean.slice(0, TTS_CHAR_LIMIT);

  // El umbral es relativo al limite. Con un valor fijo (p. ej. 200), cualquier
  // limite por debajo de el nunca cortaba en punto y partia la palabra.
  const lastStop = cut.lastIndexOf(". ");
  return lastStop > TTS_CHAR_LIMIT * 0.4 ? cut.slice(0, lastStop + 1) : cut;
}

// ------------------------------------------------------------------ handler

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Usa POST" }, 405);

  if (!PROGRAM_ID || !USDC_MINT) {
    return json(
      { error: "Gateway sin configurar: faltan KIPURUN_PROGRAM_ID o USDC_MINT" },
      500,
    );
  }

  let body: { toolId?: string; url?: string; nonce?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Cuerpo JSON invalido" }, 400);
  }

  const toolId = body.toolId ?? "research-audio";
  const targetUrl = body.url;

  if (!targetUrl) return json({ error: "Falta el campo 'url'" }, 400);
  try {
    const parsed = new URL(targetUrl);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
  } catch {
    return json({ error: "'url' debe ser una URL http(s) valida" }, 400);
  }

  const tool = TOOLS[toolId];
  if (!tool) return json({ error: `Herramienta desconocida: ${toolId}` }, 404);

  const programId = new PublicKey(PROGRAM_ID);
  const [toolPda] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("tool"), toolIdToBytes(toolId)],
    programId,
  );

  const paymentHeader = req.headers.get("x-payment");

  // ------------------------------------------------- caso A: aun no hay pago
  if (!paymentHeader) {
    const nonce = crypto.randomUUID();
    const requestHash = await computeRequestHash(toolId, targetUrl, nonce);

    return json(
      {
        x402Version: 1,
        accepts: [
          {
            scheme: "exact",
            network: "solana-devnet",
            asset: USDC_MINT,
            maxAmountRequired: tool.price.toString(),
            payTo: toolPda.toBase58(),
            resource: "/run-tool",
            description: tool.description,
            extra: {
              programId: PROGRAM_ID,
              instruction: "pay_and_settle_call",
              requestHash: toHex(requestHash),
              nonce,
              toolId,
              split: SPLIT,
            },
          },
        ],
      },
      402,
    );
  }

  // ----------------------------------------------- caso B: llega con X-PAYMENT
  let proof: { signature?: string; requestHash?: string; nonce?: string };
  try {
    proof = JSON.parse(atob(paymentHeader));
  } catch {
    return json({ error: "Header X-PAYMENT malformado (se espera base64 de JSON)" }, 400);
  }

  const nonce = proof.nonce ?? body.nonce;
  if (!nonce || !proof.requestHash) {
    return json({ error: "X-PAYMENT debe incluir 'nonce' y 'requestHash'" }, 400);
  }

  // Se RECALCULA el hash desde el cuerpo recibido. Sin esto, alguien podria
  // pagar por una URL y ejecutar otra distinta.
  const expectedHash = await computeRequestHash(toolId, targetUrl, nonce);
  if (toHex(expectedHash) !== proof.requestHash.toLowerCase()) {
    return json(
      {
        error: "El requestHash no corresponde a esta peticion",
        expected: toHex(expectedHash),
        received: proof.requestHash,
      },
      400,
    );
  }

  const connection = new Connection(RPC_URL, "confirmed");
  const verification = await verifyOnChainReceipt(
    connection,
    programId,
    toolId,
    expectedHash,
    tool.price,
  );

  if (!verification.ok) {
    return json(
      {
        error: "Pago no verificado",
        reason: verification.reason,
        receiptPda: verification.receiptPda.toBase58(),
      },
      402,
    );
  }

  // --------------------------- pago confirmado on-chain: ahora si se ejecuta
  try {
    const markdown = await scrapeWithFirecrawl(targetUrl);
    const briefing = buildBriefing(markdown);
    const audioBase64 = await synthesizeWithElevenLabs(briefing);

    return json({
      markdown,
      briefing,
      audioBase64,
      executionIndex: verification.receipt.executionIndex.toString(),
      amountPaid: verification.receipt.amountPaid.toString(),
      receipt: {
        pda: verification.receiptPda.toBase58(),
        explorerUrl: `https://explorer.solana.com/address/${verification.receiptPda.toBase58()}?cluster=devnet`,
        timestamp: verification.receipt.timestamp.toString(),
      },
      tx: proof.signature
        ? `https://explorer.solana.com/tx/${proof.signature}?cluster=devnet`
        : null,
    });
  } catch (err) {
    // El pago ya ocurrio on-chain. En el MVP se reporta el fallo con el PDA del
    // recibo para que sea reclamable. El reembolso automatico es Fase 2.
    return json(
      {
        error: "Fallo la ejecucion de la herramienta tras el pago",
        detail: err instanceof Error ? err.message : String(err),
        receiptPda: verification.receiptPda.toBase58(),
        refundable: true,
      },
      502,
    );
  }
});
