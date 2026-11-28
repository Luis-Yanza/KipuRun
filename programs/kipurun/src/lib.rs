//! KipuRun — micropagos por ejecucion verificada sobre Solana.
//!
//! Un "kipu" andino registraba cuentas mediante nudos verificables. Aqui cada
//! ejecucion de una micro-herramienta deja su propio nudo: un recibo on-chain
//! determinista, atado criptograficamente a la peticion que lo origino.
//!
//! Dos instrucciones centrales:
//!   - `initialize_tool`    registra precio y destinos del reparto
//!   - `pay_and_settle_call` cobra y liquida a 3 actores en una sola tx atomica
//!
//! La pieza no obvia: el recibo es un PDA sembrado con el hash de la peticion.
//! Si alguien reintenta la misma peticion, `init` falla porque la cuenta ya
//! existe. Eso da anti-replay sin escribir una sola linea de logica extra.

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

declare_id!("ETkTg3LHtfjkb77Q1PaEA8GxSwCWzrFAziKpEdNtZaAA");

/// Denominador de los basis points. 10_000 bps = 100%.
pub const BPS_DENOM: u64 = 10_000;

#[program]
pub mod kipurun {
    use super::*;

    /// Registra una micro-herramienta on-chain.
    ///
    /// Las tres cuentas destino quedan grabadas en el PDA. En el momento del
    /// pago se validan contra lo grabado, de modo que un cliente malicioso no
    /// puede redirigir el reparto hacia wallets propias.
    pub fn initialize_tool(
        ctx: Context<InitializeTool>,
        tool_id: [u8; 32],
        price: u64,
        creator_bps: u16,
        api_bps: u16,
        treasury_bps: u16,
    ) -> Result<()> {
        require!(price > 0, KipuError::InvalidPrice);
        require!(
            creator_bps as u64 + api_bps as u64 + treasury_bps as u64 == BPS_DENOM,
            KipuError::InvalidSplit
        );

        let tool = &mut ctx.accounts.tool;
        tool.authority = ctx.accounts.authority.key();
        tool.mint = ctx.accounts.mint.key();
        tool.creator_ata = ctx.accounts.creator_ata.key();
        tool.api_vault_ata = ctx.accounts.api_vault_ata.key();
        tool.treasury_ata = ctx.accounts.treasury_ata.key();
        tool.price = price;
        tool.creator_bps = creator_bps;
        tool.api_bps = api_bps;
        tool.treasury_bps = treasury_bps;
        tool.executions = 0;
        tool.tool_id = tool_id;
        tool.active = true;
        tool.bump = ctx.bumps.tool;

        msg!(
            "kipurun: tool registrada | precio {} | reparto {}/{}/{} bps",
            price,
            creator_bps,
            api_bps,
            treasury_bps
        );
        Ok(())
    }

    /// Instruccion central: cobra la ejecucion y liquida a los tres actores en
    /// una sola transaccion atomica, emitiendo el recibo determinista.
    ///
    /// Si cualquiera de las tres transferencias falla, la transaccion completa
    /// se revierte. No existe estado intermedio donde el creador cobro pero el
    /// fondo de API no.
    pub fn pay_and_settle_call(
        ctx: Context<PayAndSettleCall>,
        request_hash: [u8; 32],
    ) -> Result<()> {
        // Se leen los valores antes de tomar el prestamo mutable del registry.
        let price = ctx.accounts.tool.price;
        let creator_bps = ctx.accounts.tool.creator_bps as u64;
        let api_bps = ctx.accounts.tool.api_bps as u64;
        let execution_index = ctx.accounts.tool.executions;

        require!(ctx.accounts.tool.active, KipuError::ToolInactive);
        require!(
            ctx.accounts.payer_ata.amount >= price,
            KipuError::InsufficientFunds
        );

        // El remanente de la division entera va a tesoreria para que la suma de
        // las tres partes sea EXACTAMENTE el precio. Sin polvo perdido.
        let creator_amount = price
            .checked_mul(creator_bps)
            .ok_or(KipuError::MathOverflow)?
            .checked_div(BPS_DENOM)
            .ok_or(KipuError::MathOverflow)?;
        let api_amount = price
            .checked_mul(api_bps)
            .ok_or(KipuError::MathOverflow)?
            .checked_div(BPS_DENOM)
            .ok_or(KipuError::MathOverflow)?;
        let treasury_amount = price
            .checked_sub(creator_amount)
            .ok_or(KipuError::MathOverflow)?
            .checked_sub(api_amount)
            .ok_or(KipuError::MathOverflow)?;

        settle(
            &ctx.accounts.token_program,
            &ctx.accounts.payer_ata,
            &ctx.accounts.creator_ata,
            &ctx.accounts.payer,
            creator_amount,
        )?;
        settle(
            &ctx.accounts.token_program,
            &ctx.accounts.payer_ata,
            &ctx.accounts.api_vault_ata,
            &ctx.accounts.payer,
            api_amount,
        )?;
        settle(
            &ctx.accounts.token_program,
            &ctx.accounts.payer_ata,
            &ctx.accounts.treasury_ata,
            &ctx.accounts.payer,
            treasury_amount,
        )?;

        let clock = Clock::get()?;

        let tool = &mut ctx.accounts.tool;
        tool.executions = tool
            .executions
            .checked_add(1)
            .ok_or(KipuError::MathOverflow)?;
        let tool_key = tool.key();

        let receipt = &mut ctx.accounts.receipt;
        receipt.tool = tool_key;
        receipt.payer = ctx.accounts.payer.key();
        receipt.request_hash = request_hash;
        receipt.amount_paid = price;
        receipt.timestamp = clock.unix_timestamp;
        receipt.execution_index = execution_index;
        receipt.bump = ctx.bumps.receipt;

        emit!(CallSettled {
            tool: tool_key,
            payer: ctx.accounts.payer.key(),
            request_hash,
            creator_amount,
            api_amount,
            treasury_amount,
            execution_index,
            timestamp: clock.unix_timestamp,
        });

        msg!(
            "kipurun: ejecucion #{} liquidada | {} / {} / {}",
            execution_index,
            creator_amount,
            api_amount,
            treasury_amount
        );
        Ok(())
    }

    /// Permite al autor pausar o reactivar su herramienta.
    pub fn set_tool_active(ctx: Context<SetToolActive>, active: bool) -> Result<()> {
        ctx.accounts.tool.active = active;
        Ok(())
    }

    /// Actualiza el precio por ejecucion.
    pub fn update_price(ctx: Context<SetToolActive>, price: u64) -> Result<()> {
        require!(price > 0, KipuError::InvalidPrice);
        ctx.accounts.tool.price = price;
        Ok(())
    }
}

/// Transferencia SPL desde el ATA del pagador hacia un destino.
///
/// Se extrae a funcion libre (en vez de metodo sobre Context) para que los
/// prestamos de `ctx.accounts` terminen antes de tomar el prestamo mutable
/// del registry.
fn settle<'info>(
    token_program: &Program<'info, Token>,
    from: &Account<'info, TokenAccount>,
    to: &Account<'info, TokenAccount>,
    authority: &Signer<'info>,
    amount: u64,
) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    token::transfer(
        CpiContext::new(
            // Anchor 1.x recibe el program id por valor, no el AccountInfo.
            token_program.key(),
            Transfer {
                from: from.to_account_info(),
                to: to.to_account_info(),
                authority: authority.to_account_info(),
            },
        ),
        amount,
    )
}

// ---------------------------------------------------------------- Accounts

#[derive(Accounts)]
#[instruction(tool_id: [u8; 32])]
pub struct InitializeTool<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = 8 + ToolRegistry::INIT_SPACE,
        seeds = [b"tool", tool_id.as_ref()],
        bump
    )]
    pub tool: Account<'info, ToolRegistry>,

    pub mint: Account<'info, Mint>,

    #[account(constraint = creator_ata.mint == mint.key() @ KipuError::MintMismatch)]
    pub creator_ata: Account<'info, TokenAccount>,

    #[account(constraint = api_vault_ata.mint == mint.key() @ KipuError::MintMismatch)]
    pub api_vault_ata: Account<'info, TokenAccount>,

    #[account(constraint = treasury_ata.mint == mint.key() @ KipuError::MintMismatch)]
    pub treasury_ata: Account<'info, TokenAccount>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(request_hash: [u8; 32])]
pub struct PayAndSettleCall<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [b"tool", tool.tool_id.as_ref()],
        bump = tool.bump
    )]
    pub tool: Account<'info, ToolRegistry>,

    /// Recibo determinista. Si ya existe para este `request_hash`, `init` falla
    /// y la transaccion se revierte: anti-replay sin logica adicional.
    #[account(
        init,
        payer = payer,
        space = 8 + AccessReceipt::INIT_SPACE,
        seeds = [b"receipt", tool.key().as_ref(), request_hash.as_ref()],
        bump
    )]
    pub receipt: Account<'info, AccessReceipt>,

    #[account(
        mut,
        constraint = payer_ata.mint == tool.mint @ KipuError::MintMismatch,
        constraint = payer_ata.owner == payer.key() @ KipuError::InvalidOwner
    )]
    pub payer_ata: Account<'info, TokenAccount>,

    // Los tres destinos se validan contra lo grabado en el registry.
    #[account(mut, address = tool.creator_ata @ KipuError::InvalidDestination)]
    pub creator_ata: Account<'info, TokenAccount>,

    #[account(mut, address = tool.api_vault_ata @ KipuError::InvalidDestination)]
    pub api_vault_ata: Account<'info, TokenAccount>,

    #[account(mut, address = tool.treasury_ata @ KipuError::InvalidDestination)]
    pub treasury_ata: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SetToolActive<'info> {
    #[account(constraint = authority.key() == tool.authority @ KipuError::Unauthorized)]
    pub authority: Signer<'info>,

    #[account(mut, seeds = [b"tool", tool.tool_id.as_ref()], bump = tool.bump)]
    pub tool: Account<'info, ToolRegistry>,
}

// ------------------------------------------------------------------- State

#[account]
#[derive(InitSpace)]
pub struct ToolRegistry {
    /// Quien puede pausar o cambiar el precio.
    pub authority: Pubkey,
    /// Mint aceptado como medio de pago (USDC / mUSDC de devnet).
    pub mint: Pubkey,
    /// Destino del porcentaje del creador del flujo.
    pub creator_ata: Pubkey,
    /// Destino del fondo de reposicion de creditos de API.
    pub api_vault_ata: Pubkey,
    /// Destino de la tesoreria del protocolo.
    pub treasury_ata: Pubkey,
    /// Precio por ejecucion, en unidades minimas del mint (6 decimales).
    pub price: u64,
    pub creator_bps: u16,
    pub api_bps: u16,
    pub treasury_bps: u16,
    /// Contador verificable de ejecuciones liquidadas.
    pub executions: u64,
    pub tool_id: [u8; 32],
    pub active: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct AccessReceipt {
    pub tool: Pubkey,
    pub payer: Pubkey,
    /// sha256(tool_id || 0x00 || url || 0x00 || nonce) — calculado off-chain.
    pub request_hash: [u8; 32],
    pub amount_paid: u64,
    pub timestamp: i64,
    pub execution_index: u64,
    pub bump: u8,
}

// ------------------------------------------------------------------ Events

#[event]
pub struct CallSettled {
    pub tool: Pubkey,
    pub payer: Pubkey,
    pub request_hash: [u8; 32],
    pub creator_amount: u64,
    pub api_amount: u64,
    pub treasury_amount: u64,
    pub execution_index: u64,
    pub timestamp: i64,
}

// ------------------------------------------------------------------ Errors

#[error_code]
pub enum KipuError {
    #[msg("El precio debe ser mayor a cero")]
    InvalidPrice,
    #[msg("Los porcentajes de reparto deben sumar exactamente 10000 bps")]
    InvalidSplit,
    #[msg("La herramienta esta pausada")]
    ToolInactive,
    #[msg("Saldo insuficiente para cubrir el precio de la ejecucion")]
    InsufficientFunds,
    #[msg("El mint de la cuenta de token no coincide")]
    MintMismatch,
    #[msg("La cuenta de token no pertenece al firmante")]
    InvalidOwner,
    #[msg("Cuenta destino distinta a la registrada on-chain")]
    InvalidDestination,
    #[msg("Overflow aritmetico")]
    MathOverflow,
    #[msg("No autorizado")]
    Unauthorized,
}
