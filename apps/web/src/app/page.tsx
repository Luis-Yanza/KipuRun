"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Transaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import {
  GATEWAY_URL,
  PROGRAM_ID,
  TOOL_ID,
  buildPayInstruction,
  computeSplit,
  explorerAddressUrl,
  explorerTxUrl,
  fetchToolState,
  findToolPda,
  formatUnits,
  readTokenBalance,
  redeem,
  requestQuote,
  toHex,
  type ToolResult,
  type ToolState,
} from "@/lib/kipurun";

// El boton de wallet lee estado del navegador: sin ssr:false hay mismatch de hidratacion.
const WalletMultiButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false, loading: () => <div className="h-12 w-44 rounded-lg bg-neutral-800" /> },
);

type Step = "idle" | "quoting" | "paying" | "executing" | "done";

interface Balances {
  payer: bigint;
  creator: bigint;
  api: bigint;
  treasury: bigint;
}

const DEFAULT_URL = "https://solana.com/x402";

/** Cuanto dura el resaltado tras liquidar un pago. */
const FLASH_MS = 3000;

/**
 * Anima un valor numerico hasta su destino con easing.
 *
 * El objetivo es que el reparto se VEA moverse: un numero que salta de golpe
 * no se percibe en un video de 15 segundos, uno que cuenta hacia arriba si.
 */
function useCountUp(target: number, durationMs = 1100): number {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;

    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(from + (target - from) * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      fromRef.current = target;
    };
  }, [target, durationMs]);

  return value;
}

/** Unidades minimas -> numero decimal, para animar. */
function toDecimal(units: bigint | undefined): number {
  return units === undefined ? 0 : Number(units) / 10 ** 6;
}

export default function Home() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();

  const [url, setUrl] = useState(DEFAULT_URL);
  const [tool, setTool] = useState<ToolState | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ToolResult | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [requestHash, setRequestHash] = useState<string | null>(null);

  const toolPda = useMemo(() => findToolPda(PROGRAM_ID, TOOL_ID)[0], []);

  const refresh = useCallback(async () => {
    try {
      // Se relee SIEMPRE del registro on-chain: cachear el estado dejaba el
      // contador de ejecuciones congelado en el valor del montaje.
      const state = await fetchToolState(connection);
      setTool(state);
      const payerAta = publicKey ? getAssociatedTokenAddressSync(state.mint, publicKey) : null;
      const [creator, api, treasury, payer] = await Promise.all([
        readTokenBalance(connection, state.creatorAta),
        readTokenBalance(connection, state.apiVaultAta),
        readTokenBalance(connection, state.treasuryAta),
        payerAta ? readTokenBalance(connection, payerAta) : Promise.resolve(0n),
      ]);
      setBalances({ creator, api, treasury, payer });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [connection, publicKey]);

  useEffect(() => {
    void refresh();
    // Sin polling automatico: el RPC publico de devnet responde 429 con facilidad.
  }, [refresh]);

  const run = useCallback(async () => {
    if (!publicKey || !tool) return;
    setError(null);
    setResult(null);
    setSignature(null);
    setElapsedMs(null);

    try {
      setStep("quoting");
      const quote = await requestQuote(url);
      setRequestHash(toHex(quote.requestHash));

      setStep("paying");
      const ix = buildPayInstruction({ payer: publicKey, requestHash: quote.requestHash, tool });
      const tx = new Transaction().add(ix);
      const sig = await sendTransaction(tx, connection);

      // El cronometro arranca DESPUES de la firma: si incluye el tiempo que
      // tarda la persona en aprobar en Phantom, el numero no mide la red.
      const confirmStart = Date.now();
      await connection.confirmTransaction(sig, "confirmed");
      setSignature(sig);
      setElapsedMs(Date.now() - confirmStart);

      setStep("executing");
      const out = await redeem({
        url,
        nonce: quote.nonce,
        requestHash: quote.requestHash,
        signature: sig,
      });
      setResult(out);
      setStep("done");

      // El resaltado se enciende antes del refresh del `finally`, para que al
      // llegar los saldos nuevos la fila ya este destacada mientras cuenta.
      setFlash(true);
      window.setTimeout(() => setFlash(false), FLASH_MS);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStep("idle");
    } finally {
      await refresh();
    }
  }, [publicKey, tool, url, sendTransaction, connection, refresh]);

  const price = tool?.price ?? 30_000n;
  const split = useMemo(
    () => computeSplit(price, tool?.creatorBps ?? 8000, tool?.apiBps ?? 1700),
    [price, tool],
  );
  const busy = step === "quoting" || step === "paying" || step === "executing";
  const hasFunds = (balances?.payer ?? 0n) >= price;

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">KipuRun</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Micropagos por ejecución verificada sobre Solana
          </p>
        </div>
        <WalletMultiButton />
      </header>

      <section className="mt-10">
        <label htmlFor="url" className="block text-sm font-medium text-neutral-300">
          Pega el link de un paper o documentación técnica
        </label>
        <input
          id="url"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={busy}
          placeholder="https://arxiv.org/abs/..."
          className="mt-2 w-full rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-3 font-mono text-sm outline-none placeholder:text-neutral-600 focus:border-neutral-600 disabled:opacity-50"
        />

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={run}
            disabled={!connected || busy || !tool || !hasFunds || !url}
            className="rounded-lg bg-emerald-500 px-5 py-3 text-sm font-semibold text-neutral-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500"
          >
            {busy ? labelFor(step) : `Extraer + briefing de audio — ${formatUnits(price)} USDC`}
          </button>

          <button
            onClick={() => void refresh()}
            disabled={busy}
            className="rounded-lg border border-neutral-800 px-4 py-3 text-sm text-neutral-400 transition hover:border-neutral-600 hover:text-neutral-200 disabled:opacity-50"
          >
            Refrescar saldos
          </button>
        </div>

        {/* Tira comparativa: hace el argumento del pitch sin necesidad de narrarlo */}
        <div className="mt-5 flex flex-wrap gap-2">
          <Rail label="Stripe" value={"rechaza < $0.50"} />
          <Rail label="PayPal Ecuador" value="−65% + $10 retiro" />
          {/* 2 decimales a proposito: en un chip de comparacion, $0.03 lee
              mejor que $0.030000. El detalle exacto vive en el reparto. */}
          <Rail label="KipuRun" value={`$${toDecimal(price).toFixed(2)} · una vez`} good />
        </div>

        {!connected && (
          <p className="mt-3 text-sm text-amber-400">Conecta tu wallet para ejecutar.</p>
        )}
        {connected && !hasFunds && (
          <p className="mt-3 text-sm text-amber-400">
            Tu wallet no tiene {formatUnits(price)} mUSDC. Fondéala con{" "}
            <code className="rounded bg-neutral-900 px-1.5 py-0.5 font-mono text-xs">
              npm run fund -- --address {publicKey?.toBase58() ?? "<tu wallet>"}
            </code>
          </p>
        )}
      </section>

      {/* Reparto en vivo: lo que hace visible la logica del contrato */}
      <section className="mt-10 rounded-xl border border-neutral-800 bg-neutral-900/50 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">
            Reparto en vivo
          </h2>
          {tool && (
            <span className="font-mono text-xs text-neutral-500">
              {tool.executions.toString()} ejecuciones on-chain
            </span>
          )}
        </div>

        <div className="mt-4 space-y-3">
          <SplitRow
            label="Creador del flujo"
            bps={tool?.creatorBps ?? 8000}
            share={split.creator}
            balance={balances?.creator}
            ata={tool?.creatorAta.toBase58()}
            color="bg-emerald-500"
            flash={flash}
          />
          <SplitRow
            label="Fondo de créditos API"
            bps={tool?.apiBps ?? 1700}
            share={split.api}
            balance={balances?.api}
            ata={tool?.apiVaultAta.toBase58()}
            color="bg-sky-500"
            flash={flash}
          />
          <SplitRow
            label="Tesorería del protocolo"
            bps={tool?.treasuryBps ?? 300}
            share={split.treasury}
            balance={balances?.treasury}
            ata={tool?.treasuryAta.toBase58()}
            color="bg-violet-500"
            flash={flash}
          />
        </div>

        <p className="mt-4 font-mono text-xs text-neutral-500">
          suma = {formatUnits(split.creator + split.api + split.treasury)} · precio ={" "}
          {formatUnits(price)} · liquidado en una sola transacción atómica
        </p>

        {/* El kipu: un nudo por ejecución, leído del contador on-chain */}
        <div className="mt-5 border-t border-neutral-800 pt-4">
          <KipuCord executions={Number(tool?.executions ?? 0n)} flash={flash} />
        </div>
      </section>

      {/* Progreso del ciclo 402 */}
      {(busy || signature) && (
        <section className="mt-6 space-y-2 rounded-xl border border-neutral-800 bg-neutral-900/50 p-5 font-mono text-xs">
          <Line done={step !== "quoting"} active={step === "quoting"}>
            POST /run-tool sin pago → 402 Payment Required
          </Line>
          <Line done={!!signature} active={step === "paying"}>
            firma pay_and_settle_call
            {elapsedMs !== null && (
              <span className="text-neutral-500"> · confirmado en {elapsedMs} ms</span>
            )}
          </Line>
          <Line done={!!result} active={step === "executing"}>
            POST /run-tool con X-PAYMENT → verificación on-chain + ejecución
          </Line>
        </section>
      )}

      {error && (
        <section className="mt-6 rounded-xl border border-red-900/60 bg-red-950/30 p-5">
          <h2 className="text-sm font-semibold text-red-300">Error</h2>
          <p className="mt-1 break-words font-mono text-xs text-red-200">{error}</p>
        </section>
      )}

      {result && (
        <section className="mt-6 space-y-5">
          <ReceiptTicket result={result} requestHash={requestHash} signature={signature} />

          {result.audioBase64 && (
            <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">
                Briefing de audio
              </h2>
              <audio
                controls
                className="mt-3 w-full"
                src={`data:audio/mpeg;base64,${result.audioBase64}`}
              />
              {result.briefing && (
                <p className="mt-3 text-sm leading-relaxed text-neutral-400">{result.briefing}</p>
              )}
            </div>
          )}

          <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">
              Markdown extraído
              <span className="ml-2 font-normal normal-case text-neutral-600">
                {result.markdown.length.toLocaleString("es")} caracteres
              </span>
            </h2>
            <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-neutral-950 p-4 text-xs leading-relaxed text-neutral-300">
              {result.markdown}
            </pre>
          </div>
        </section>
      )}

      <footer className="mt-10 space-y-1.5 border-t border-neutral-800 pt-5 font-mono text-xs text-neutral-500">
        <FooterLink label="programa" href={explorerAddressUrl(PROGRAM_ID)}>
          {PROGRAM_ID.toBase58()}
        </FooterLink>
        <FooterLink label="herramienta" href={explorerAddressUrl(toolPda)}>
          {TOOL_ID} · {toolPda.toBase58()}
        </FooterLink>
        {/* La transacción y el recibo viven en el ticket, no aquí. */}
        <p className="pt-2 truncate text-neutral-600">gateway: {GATEWAY_URL}</p>
      </footer>
    </main>
  );
}

/**
 * Recibo on-chain presentado como ticket.
 *
 * No es adorno: el `request_hash` es la semilla del PDA del recibo, y por eso
 * el mismo pago no puede reutilizarse para una segunda ejecucion. Mostrarlo
 * hace visible el mecanismo anti-replay.
 */
function ReceiptTicket({
  result,
  requestHash,
  signature,
}: {
  result: ToolResult;
  requestHash: string | null;
  signature: string | null;
}) {
  const when = result.receipt.timestamp
    ? new Date(Number(result.receipt.timestamp) * 1000).toLocaleString("es-EC", {
        dateStyle: "short",
        timeStyle: "medium",
      })
    : null;

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/50">
      <div className="border-b border-dashed border-neutral-700 px-5 py-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-mono text-xs uppercase tracking-widest text-neutral-400">
            Recibo on-chain
          </h2>
          <span className="font-mono text-xs text-emerald-400">
            #{result.executionIndex}
          </span>
        </div>
      </div>

      <dl className="space-y-2 px-5 py-4 font-mono text-xs">
        <Row label="monto liquidado">
          {result.amountPaid ? `${formatUnits(BigInt(result.amountPaid))} USDC` : "—"}
        </Row>
        {when && <Row label="marca de tiempo">{when}</Row>}
        {requestHash && (
          <Row label="hash de petición">
            <span title={requestHash}>{requestHash.slice(0, 24)}…</span>
          </Row>
        )}
        <Row label="recibo (PDA)">
          <span title={result.receipt.pda}>{result.receipt.pda.slice(0, 24)}…</span>
        </Row>
      </dl>

      <div className="border-t border-dashed border-neutral-700 px-5 py-3 font-mono text-xs">
        <p className="text-neutral-500">
          el PDA está sembrado con el hash de la petición: el mismo pago no sirve dos veces
        </p>
        <div className="mt-2 flex flex-wrap gap-4">
          <a
            href={result.receipt.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="text-emerald-400 underline decoration-emerald-700 hover:text-emerald-300"
          >
            ver recibo ↗
          </a>
          {signature && (
            <a
              href={explorerTxUrl(signature)}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 underline decoration-emerald-700 hover:text-emerald-300"
            >
              ver transacción ↗
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-neutral-500">{label}</dt>
      <dd className="truncate text-neutral-200">{children}</dd>
    </div>
  );
}

function labelFor(step: Step): string {
  if (step === "quoting") return "Pidiendo cotización…";
  if (step === "paying") return "Firma en tu wallet…";
  if (step === "executing") return "Ejecutando herramienta…";
  return "…";
}

function SplitRow({
  label,
  bps,
  share,
  balance,
  ata,
  color,
  flash,
}: {
  label: string;
  bps: number;
  share: bigint;
  balance?: bigint;
  ata?: string;
  color: string;
  flash: boolean;
}) {
  const animated = useCountUp(toDecimal(balance));

  return (
    <div
      className={`-mx-2 rounded-lg px-2 py-1.5 transition-colors duration-500 ${
        flash ? "bg-emerald-500/10 ring-1 ring-emerald-500/40" : "ring-1 ring-transparent"
      }`}
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-neutral-300">
          {label}
          <span className="ml-2 text-xs text-neutral-500">{bps / 100}%</span>
        </span>

        <span className="flex items-baseline gap-3 font-mono">
          {/* El incremento solo aparece en el momento de la liquidacion */}
          <span
            className={`text-emerald-400 transition-all duration-500 ${
              flash ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
            }`}
          >
            +{formatUnits(share)}
          </span>
          <span
            className={`tabular-nums transition-colors duration-500 ${
              flash ? "text-emerald-300" : "text-neutral-200"
            }`}
          >
            {balance === undefined ? "…" : animated.toFixed(6)}
          </span>
        </span>
      </div>

      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-800">
        <div
          className={`h-full ${color} transition-opacity duration-500 ${
            flash ? "opacity-100" : "opacity-70"
          }`}
          style={{ width: `${bps / 100}%` }}
        />
      </div>

      {ata && <p className="mt-1 truncate font-mono text-[10px] text-neutral-600">{ata}</p>}
    </div>
  );
}

/** Cuantos nudos se dibujan antes de resumir con "+N". */
const MAX_KNOTS = 22;

/**
 * Cuerda de kipu: un nudo por cada ejecucion liquidada on-chain.
 *
 * El kipu andino registraba cuentas con nudos verificables. Aqui los nudos no
 * son decoracion: salen del contador `executions` del ToolRegistry, el mismo
 * numero que puede auditarse en el Explorer.
 */
function KipuCord({ executions, flash }: { executions: number; flash: boolean }) {
  const shown = Math.min(executions, MAX_KNOTS);
  const hidden = Math.max(0, executions - MAX_KNOTS);

  // Altura de la cuerda en x, con una leve caida para que no parezca una regla.
  const cordY = (x: number) => 16 + 7 * Math.sin((Math.PI * (x - 8)) / 384);

  const xs = Array.from({ length: shown }, (_, i) =>
    shown === 1 ? 200 : 24 + (i * 352) / (shown - 1),
  );

  return (
    <div>
      <svg viewBox="0 0 400 68" className="w-full" role="img" aria-label="Cuerda de kipu">
        {/* cuerda principal */}
        <path
          d="M 8 16 Q 200 30 392 16"
          fill="none"
          className="stroke-neutral-600"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {xs.map((x, i) => {
          const y = cordY(x);
          const len = 24 + (i % 3) * 5;
          const isNewest = i === shown - 1;
          const tone = isNewest ? "stroke-emerald-400" : "stroke-neutral-600";
          const knotTone = isNewest ? "fill-emerald-400" : "fill-neutral-500";
          return (
            <g key={i} className={isNewest && flash ? "animate-pulse" : undefined}>
              <line
                x1={x}
                y1={y}
                x2={x}
                y2={y + len}
                className={tone}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <ellipse
                cx={x}
                cy={y + len - 5}
                rx={isNewest && flash ? 4.6 : 3.4}
                ry={isNewest && flash ? 6.2 : 4.8}
                className={knotTone}
                style={{ transition: "all 400ms ease-out" }}
              />
            </g>
          );
        })}

        {hidden > 0 && (
          <text x="392" y="58" textAnchor="end" className="fill-neutral-500" fontSize="11">
            +{hidden}
          </text>
        )}
      </svg>

      <p className="mt-1 text-center text-xs text-neutral-500">
        {executions === 0
          ? "sin ejecuciones todavía"
          : `${executions} ${executions === 1 ? "nudo" : "nudos"} · una ejecución verificada on-chain cada uno`}
      </p>
    </div>
  );
}

/** Chip de la tira comparativa de rieles de pago. */
function Rail({
  label,
  value,
  good = false,
}: {
  label: string;
  value: string;
  good?: boolean;
}) {
  return (
    <div
      className={`flex-1 min-w-[9rem] rounded-lg border px-3 py-2 ${
        good
          ? "border-emerald-500/40 bg-emerald-500/10"
          : "border-neutral-800 bg-neutral-900/50"
      }`}
    >
      <p className={`text-[11px] ${good ? "text-emerald-400" : "text-neutral-500"}`}>{label}</p>
      <p
        className={`mt-0.5 font-mono text-sm ${
          good ? "text-emerald-300" : "text-neutral-400 line-through decoration-red-500/60"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function Line({
  done,
  active,
  children,
}: {
  done: boolean;
  active: boolean;
  children: React.ReactNode;
}) {
  const mark = done ? "✓" : active ? "→" : "·";
  const tone = done ? "text-emerald-400" : active ? "text-amber-400" : "text-neutral-600";
  return (
    <p className={tone}>
      <span className="mr-2 inline-block w-3">{mark}</span>
      {children}
    </p>
  );
}

function FooterLink({
  label,
  href,
  children,
}: {
  label: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <p className="truncate">
      <span className="text-neutral-600">{label}: </span>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="text-neutral-400 underline decoration-neutral-700 hover:text-neutral-200"
      >
        {children}
      </a>
    </p>
  );
}
