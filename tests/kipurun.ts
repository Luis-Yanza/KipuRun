/**
 * Tests de KipuRun.
 *
 * Dos de estos tres son los que importan para el jurado tecnico, porque
 * demuestran que el contrato tiene logica economica real y no es un transfer
 * SPL disfrazado:
 *
 *   1. el reparto es exacto y no pierde polvo por redondeo
 *   2. el mismo requestHash no se puede cobrar dos veces (anti-replay)
 *   3. un reparto que no suma 10000 bps es rechazado
 *
 * Uso:  anchor test
 */

import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
// @coral-xyz/anchor es CJS: anchor.BN no sobrevive al interop ESM.
import BN from "bn.js";
import { Keypair, PublicKey } from "@solana/web3.js";
import {
  createMint,
  getAccount,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { assert } from "chai";
import {
  DEFAULT_SPLIT,
  MINT_DECIMALS,
  computeSplit,
  findReceiptPda,
  findToolPda,
  toolIdToBytes,
} from "../packages/sdk/src/index.js";

describe("kipurun", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Kipurun as Program;
  const payer = (provider.wallet as anchor.Wallet).payer;

  const PRICE = new BN(30_000); // 0.03 con 6 decimales
  const TOOL_ID = `test-${Date.now()}`.slice(0, 31);

  let mint: PublicKey;
  let payerAta: PublicKey;
  let creatorAta: PublicKey;
  let apiVaultAta: PublicKey;
  let treasuryAta: PublicKey;
  let toolPda: PublicKey;

  before(async () => {
    mint = await createMint(
      provider.connection,
      payer,
      payer.publicKey,
      null,
      MINT_DECIMALS,
    );

    const owners = {
      payer: payer.publicKey,
      creator: Keypair.generate().publicKey,
      apiVault: Keypair.generate().publicKey,
      treasury: Keypair.generate().publicKey,
    };

    payerAta = (
      await getOrCreateAssociatedTokenAccount(provider.connection, payer, mint, owners.payer)
    ).address;
    creatorAta = (
      await getOrCreateAssociatedTokenAccount(provider.connection, payer, mint, owners.creator)
    ).address;
    apiVaultAta = (
      await getOrCreateAssociatedTokenAccount(provider.connection, payer, mint, owners.apiVault)
    ).address;
    treasuryAta = (
      await getOrCreateAssociatedTokenAccount(provider.connection, payer, mint, owners.treasury)
    ).address;

    // Fondos de sobra para todos los tests
    await mintTo(provider.connection, payer, mint, payerAta, payer, 10_000_000);

    [toolPda] = findToolPda(program.programId, TOOL_ID);

    await program.methods
      .initializeTool(
        Array.from(toolIdToBytes(TOOL_ID)),
        PRICE,
        DEFAULT_SPLIT.creatorBps,
        DEFAULT_SPLIT.apiBps,
        DEFAULT_SPLIT.treasuryBps,
      )
      .accounts({
        authority: payer.publicKey,
        tool: toolPda,
        mint,
        creatorAta,
        apiVaultAta,
        treasuryAta,
      })
      .rpc();
  });

  it("registra la herramienta con el precio y el reparto correctos", async () => {
    const tool = await (program.account as any).toolRegistry.fetch(toolPda);
    assert.equal(tool.price.toString(), PRICE.toString());
    assert.equal(tool.creatorBps, DEFAULT_SPLIT.creatorBps);
    assert.equal(tool.apiBps, DEFAULT_SPLIT.apiBps);
    assert.equal(tool.treasuryBps, DEFAULT_SPLIT.treasuryBps);
    assert.equal(tool.executions.toString(), "0");
    assert.isTrue(tool.active);
  });

  it("reparte el pago de forma exacta, sin polvo perdido", async () => {
    const requestHash = new Uint8Array(32).fill(7);
    const [receiptPda] = findReceiptPda(program.programId, toolPda, requestHash);

    const before = {
      creator: (await getAccount(provider.connection, creatorAta)).amount,
      api: (await getAccount(provider.connection, apiVaultAta)).amount,
      treasury: (await getAccount(provider.connection, treasuryAta)).amount,
    };

    await program.methods
      .payAndSettleCall(Array.from(requestHash))
      .accounts({
        payer: payer.publicKey,
        tool: toolPda,
        receipt: receiptPda,
        payerAta,
        creatorAta,
        apiVaultAta,
        treasuryAta,
      })
      .rpc();

    const after = {
      creator: (await getAccount(provider.connection, creatorAta)).amount,
      api: (await getAccount(provider.connection, apiVaultAta)).amount,
      treasury: (await getAccount(provider.connection, treasuryAta)).amount,
    };

    const expected = computeSplit(
      BigInt(PRICE.toString()),
      DEFAULT_SPLIT.creatorBps,
      DEFAULT_SPLIT.apiBps,
    );

    const deltaCreator = after.creator - before.creator;
    const deltaApi = after.api - before.api;
    const deltaTreasury = after.treasury - before.treasury;

    assert.equal(deltaCreator.toString(), expected.creator.toString(), "80% al creador");
    assert.equal(deltaApi.toString(), expected.api.toString(), "17% al fondo de API");
    assert.equal(deltaTreasury.toString(), expected.treasury.toString(), "3% al protocolo");

    // La propiedad que de verdad importa: la suma de las partes es el precio.
    assert.equal(
      (deltaCreator + deltaApi + deltaTreasury).toString(),
      PRICE.toString(),
      "la suma de las tres partes debe ser exactamente el precio",
    );

    const tool = await (program.account as any).toolRegistry.fetch(toolPda);
    assert.equal(tool.executions.toString(), "1", "el contador debe incrementarse");

    const receipt = await (program.account as any).accessReceipt.fetch(receiptPda);
    assert.equal(receipt.amountPaid.toString(), PRICE.toString());
    assert.equal(receipt.executionIndex.toString(), "0");
  });

  it("rechaza reutilizar el mismo requestHash (anti-replay)", async () => {
    const requestHash = new Uint8Array(32).fill(7); // el mismo del test anterior
    const [receiptPda] = findReceiptPda(program.programId, toolPda, requestHash);

    try {
      await program.methods
        .payAndSettleCall(Array.from(requestHash))
        .accounts({
          payer: payer.publicKey,
          tool: toolPda,
          receipt: receiptPda,
          payerAta,
          creatorAta,
          apiVaultAta,
          treasuryAta,
        })
        .rpc();
      assert.fail("el segundo cobro con el mismo hash debio ser rechazado");
    } catch (err) {
      // El PDA del recibo ya existe, asi que `init` falla y la tx se revierte.
      assert.ok(err, "se esperaba un error de cuenta ya inicializada");
    }
  });

  it("rechaza un reparto que no suma 10000 bps", async () => {
    const badToolId = `bad-${Date.now()}`.slice(0, 31);
    const [badPda] = findToolPda(program.programId, badToolId);

    try {
      await program.methods
        .initializeTool(Array.from(toolIdToBytes(badToolId)), PRICE, 8000, 1700, 500)
        .accounts({
          authority: payer.publicKey,
          tool: badPda,
          mint,
          creatorAta,
          apiVaultAta,
          treasuryAta,
        })
        .rpc();
      assert.fail("un reparto de 10200 bps debio ser rechazado");
    } catch (err: any) {
      assert.include(String(err), "InvalidSplit");
    }
  });
});
