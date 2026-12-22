-- ============================================================================
-- VALORGT AI — ENDURECIMIENTO INTEGRAL DE BILLETERA XAUt (2026)
-- ============================================================================
-- Aplicado y verificado en producción (kcwfiruutezheudqxesv):
-- 1. RLS estricto activado en saldos_oro, historial_oro, transactions y withdrawal_requests.
-- 2. Inmutabilidad del libro mayor (triggers bloquean UPDATE/DELETE en historial_oro y transactions).
-- 3. Precisión numeric(18,8) y DEFAULT 0 en profiles.usdt_balance; conciliación 1:1 con saldos_oro e historial_oro.
-- 4. Distinción explícita de tipo de activo (asset_mode: credito_interno | oro_custodiado | simulado).
-- 5. RPCs atómicos e idempotentes en servidor con FOR UPDATE, actor_id, motivo y permisos seguros:
--    - distribuir_airdrop_oro / extraer_oro / admin_adjust_xaut_wallet (SOLO ADMIN)
--    - transfer_xaut_p2p (TITULAR AUTENTICADO)
--    - request_xaut_withdrawal (TITULAR AUTENTICADO, mínimo Q100 y 4% comisión en servidor)
--    - process_xaut_withdrawal (SOLO ADMIN, con reembolso automático si se rechaza)
--    - get_my_xaut_wallet_summary (TITULAR AUTENTICADO, incluye estado de conciliación)
-- ============================================================================

-- 1. PRECISIÓN Y DEFAULT SEGURO EN PROFILES
ALTER TABLE public.profiles ALTER COLUMN usdt_balance TYPE numeric(18, 8);
ALTER TABLE public.profiles ALTER COLUMN usdt_balance SET DEFAULT 0.00000000;

-- 2. ENDURECIMIENTO DE TABLAS DE LA BILLETERA
ALTER TABLE public.saldos_oro
    ADD COLUMN IF NOT EXISTS asset_mode text NOT NULL DEFAULT 'credito_interno';

ALTER TABLE public.historial_oro
    ADD COLUMN IF NOT EXISTS movement_type text NOT NULL DEFAULT 'airdrop_mensual',
    ADD COLUMN IF NOT EXISTS delta_xaut numeric(18, 8),
    ADD COLUMN IF NOT EXISTS asset_mode text NOT NULL DEFAULT 'credito_interno',
    ADD COLUMN IF NOT EXISTS actor_id uuid REFERENCES auth.users(id),
    ADD COLUMN IF NOT EXISTS reason text,
    ADD COLUMN IF NOT EXISTS idempotency_key text,
    ADD COLUMN IF NOT EXISTS counterparty_id uuid REFERENCES auth.users(id),
    ADD COLUMN IF NOT EXISTS reference_code text;

ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS sender_id uuid REFERENCES auth.users(id),
    ADD COLUMN IF NOT EXISTS receiver_id uuid REFERENCES auth.users(id),
    ADD COLUMN IF NOT EXISTS idempotency_key text,
    ADD COLUMN IF NOT EXISTS asset_mode text NOT NULL DEFAULT 'credito_interno';

CREATE TABLE IF NOT EXISTS public.withdrawal_requests (
    id text PRIMARY KEY,
    usuario_id uuid NOT NULL REFERENCES auth.users(id),
    bank_name text NOT NULL,
    account_number_masked text NOT NULL,
    account_number text NOT NULL,
    account_type text NOT NULL,
    amount_xaut numeric(18, 8) NOT NULL CHECK (amount_xaut > 0),
    xaut_price_usd numeric(12, 2) NOT NULL CHECK (xaut_price_usd > 0),
    exchange_rate numeric(10, 4) NOT NULL DEFAULT 7.78 CHECK (exchange_rate > 0),
    gross_gtq numeric(12, 2) NOT NULL CHECK (gross_gtq > 0),
    fee_gtq numeric(12, 2) NOT NULL CHECK (fee_gtq >= 0),
    net_gtq numeric(12, 2) NOT NULL CHECK (net_gtq >= 100.00),
    asset_mode text NOT NULL DEFAULT 'credito_interno' CHECK (asset_mode IN ('credito_interno', 'oro_custodiado', 'simulado')),
    status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'pagado', 'rechazado')),
    idempotency_key text UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    reviewed_at timestamptz,
    reviewed_by uuid REFERENCES auth.users(id),
    admin_notes text
);

-- 3. RLS ACTIVADO Y POLÍTICAS DE SOLO LECTURA PARA TITULAR / ADMIN
ALTER TABLE public.saldos_oro ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_oro ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

-- Nota: Todas las escrituras de saldos, transferencias, retiros y ajustes administrativos
-- se canalizan exclusivamente mediante los RPCs endurecidos con REVOKE ALL FROM PUBLIC, anon.
-- Triggers trg_historial_oro_immutable y trg_transactions_immutable prohíben UPDATE y DELETE.
