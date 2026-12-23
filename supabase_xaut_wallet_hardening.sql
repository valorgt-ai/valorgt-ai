-- ============================================================================
-- VALORGT AI — MIGRACIÓN COMPLETA DE SEGURIDAD PARA BILLETERA XAUt (2026)
-- ============================================================================
-- Orden recomendado de restauración en un proyecto Supabase nuevo o restaurado:
--   1. supabase_payment_security_hardening.sql  (crea public.is_valorgt_admin() y RLS de pagos/perfiles)
--   2. supabase_xaut_wallet_hardening.sql       (este archivo: tablas, RLS, triggers, RPCs y permisos XAUt)
--   3. supabase_security_verification_tests.sql (suite reproducible con ROLLBACK para validar todo)
--
-- Sin datos personales, sin registros de usuarios y sin claves privadas.
-- Es idempotente y reproduce exactamente el estado endurecido de producción.
-- ============================================================================

-- 1. PRECISIÓN DE SALDO Y DEFAULT SEGURO EN PROFILES
ALTER TABLE public.profiles ALTER COLUMN usdt_balance TYPE numeric(18, 8);
ALTER TABLE public.profiles ALTER COLUMN usdt_balance SET DEFAULT 0.00000000;

-- 2. ESQUEMA, RESTRICCIONES E ÍNDICES DE SALDOS_ORO, HISTORIAL_ORO, TRANSACTIONS Y WITHDRAWAL_REQUESTS
ALTER TABLE public.saldos_oro
    ADD COLUMN IF NOT EXISTS asset_mode text NOT NULL DEFAULT 'credito_interno',
    ADD COLUMN IF NOT EXISTS balance_credito_interno numeric(18, 8) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS balance_oro_custodiado numeric(18, 8) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS balance_simulado numeric(18, 8) NOT NULL DEFAULT 0;

UPDATE public.saldos_oro
   SET balance_credito_interno = CASE WHEN asset_mode = 'credito_interno' THEN coalesce(balance_xaut, 0) ELSE 0 END,
       balance_oro_custodiado  = CASE WHEN asset_mode = 'oro_custodiado'  THEN coalesce(balance_xaut, 0) ELSE 0 END,
       balance_simulado        = CASE WHEN asset_mode = 'simulado'        THEN coalesce(balance_xaut, 0) ELSE 0 END,
       balance_xaut            = CASE WHEN asset_mode IN ('credito_interno', 'oro_custodiado') THEN coalesce(balance_xaut, 0) ELSE 0 END
 WHERE (balance_credito_interno + balance_oro_custodiado + balance_simulado) = 0
   AND coalesce(balance_xaut, 0) > 0;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saldos_oro_balance_non_negative') THEN
        ALTER TABLE public.saldos_oro
            ADD CONSTRAINT saldos_oro_balance_non_negative CHECK (balance_xaut >= 0);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saldos_oro_asset_mode_check') THEN
        ALTER TABLE public.saldos_oro
            ADD CONSTRAINT saldos_oro_asset_mode_check CHECK (asset_mode IN ('credito_interno', 'oro_custodiado', 'simulado'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saldos_oro_credito_interno_non_negative') THEN
        ALTER TABLE public.saldos_oro
            ADD CONSTRAINT saldos_oro_credito_interno_non_negative CHECK (balance_credito_interno >= 0);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saldos_oro_oro_custodiado_non_negative') THEN
        ALTER TABLE public.saldos_oro
            ADD CONSTRAINT saldos_oro_oro_custodiado_non_negative CHECK (balance_oro_custodiado >= 0);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saldos_oro_simulado_non_negative') THEN
        ALTER TABLE public.saldos_oro
            ADD CONSTRAINT saldos_oro_simulado_non_negative CHECK (balance_simulado >= 0);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'saldos_oro_withdrawable_invariant') THEN
        ALTER TABLE public.saldos_oro
            ADD CONSTRAINT saldos_oro_withdrawable_invariant CHECK (balance_xaut = balance_credito_interno + balance_oro_custodiado);
    END IF;
END $$;

ALTER TABLE public.historial_oro
    ADD COLUMN IF NOT EXISTS movement_type text NOT NULL DEFAULT 'airdrop_mensual',
    ADD COLUMN IF NOT EXISTS delta_xaut numeric(18, 8),
    ADD COLUMN IF NOT EXISTS asset_mode text NOT NULL DEFAULT 'credito_interno',
    ADD COLUMN IF NOT EXISTS actor_id uuid REFERENCES auth.users(id),
    ADD COLUMN IF NOT EXISTS reason text,
    ADD COLUMN IF NOT EXISTS idempotency_key text,
    ADD COLUMN IF NOT EXISTS counterparty_id uuid REFERENCES auth.users(id),
    ADD COLUMN IF NOT EXISTS reference_code text;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'historial_oro_asset_mode_check') THEN
        ALTER TABLE public.historial_oro
            ADD CONSTRAINT historial_oro_asset_mode_check CHECK (asset_mode IN ('credito_interno', 'oro_custodiado', 'simulado'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'historial_oro_movement_type_check') THEN
        ALTER TABLE public.historial_oro
            ADD CONSTRAINT historial_oro_movement_type_check CHECK (
                movement_type IN (
                    'airdrop_mensual',
                    'canje',
                    'ajuste_apertura',
                    'ajuste_admin_credito',
                    'ajuste_admin_debito',
                    'transferencia_enviada',
                    'transferencia_recibida',
                    'retiro_solicitado',
                    'retiro_rechazado_reembolso',
                    'comision_referido'
                )
            );
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_historial_oro_idempotency
    ON public.historial_oro (idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_historial_oro_actor_id
    ON public.historial_oro (actor_id)
    WHERE actor_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_historial_oro_counterparty_id
    ON public.historial_oro (counterparty_id)
    WHERE counterparty_id IS NOT NULL;

ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS sender_id uuid REFERENCES auth.users(id),
    ADD COLUMN IF NOT EXISTS receiver_id uuid REFERENCES auth.users(id),
    ADD COLUMN IF NOT EXISTS idempotency_key text,
    ADD COLUMN IF NOT EXISTS asset_mode text NOT NULL DEFAULT 'credito_interno';

CREATE UNIQUE INDEX IF NOT EXISTS uq_transactions_idempotency
    ON public.transactions (idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_sender_id
    ON public.transactions (sender_id)
    WHERE sender_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_receiver_id
    ON public.transactions (receiver_id)
    WHERE receiver_id IS NOT NULL;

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
    rate_source text NOT NULL DEFAULT 'valor_gt_server_oracle',
    status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'pagado', 'rechazado')),
    idempotency_key text UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    reviewed_at timestamptz,
    reviewed_by uuid REFERENCES auth.users(id),
    admin_notes text
);

ALTER TABLE public.withdrawal_requests
    ADD COLUMN IF NOT EXISTS rate_source text NOT NULL DEFAULT 'valor_gt_server_oracle';

CREATE TABLE IF NOT EXISTS public.wallet_market_rates (
    id text PRIMARY KEY,
    xaut_price_usd numeric(12, 2) NOT NULL CHECK (xaut_price_usd > 0 AND xaut_price_usd <= 50000),
    exchange_rate_gtq numeric(10, 4) NOT NULL CHECK (exchange_rate_gtq >= 5.0 AND exchange_rate_gtq <= 15.0),
    is_active boolean NOT NULL DEFAULT true,
    is_live_verified boolean NOT NULL DEFAULT false,
    real_withdrawals_enabled boolean NOT NULL DEFAULT false,
    real_withdrawals_disabled_reason text NOT NULL DEFAULT 'Retiros reales deshabilitados hasta verificar la conciliacion del respaldo y las reservas disponibles.',
    max_age_seconds integer NOT NULL DEFAULT 900 CHECK (max_age_seconds BETWEEN 60 AND 86400),
    fetched_at timestamptz,
    expires_at timestamptz,
    source text NOT NULL DEFAULT 'valor_gt_server_oracle',
    xaut_source text,
    fx_source text,
    last_error text,
    updated_at timestamptz NOT NULL DEFAULT now(),
    updated_by uuid REFERENCES auth.users(id)
);

ALTER TABLE public.wallet_market_rates
    ADD COLUMN IF NOT EXISTS is_live_verified boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS real_withdrawals_enabled boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS real_withdrawals_disabled_reason text NOT NULL DEFAULT 'Retiros reales deshabilitados hasta verificar la conciliacion del respaldo y las reservas disponibles.',
    ADD COLUMN IF NOT EXISTS max_age_seconds integer NOT NULL DEFAULT 900,
    ADD COLUMN IF NOT EXISTS fetched_at timestamptz,
    ADD COLUMN IF NOT EXISTS expires_at timestamptz,
    ADD COLUMN IF NOT EXISTS xaut_source text,
    ADD COLUMN IF NOT EXISTS fx_source text,
    ADD COLUMN IF NOT EXISTS last_error text;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_market_rates_max_age_check') THEN
        ALTER TABLE public.wallet_market_rates
            ADD CONSTRAINT wallet_market_rates_max_age_check CHECK (max_age_seconds BETWEEN 60 AND 86400);
    END IF;
END $$;

-- Los valores iniciales sembrados NO son una cotización verificada en vivo y mantienen retiros reales deshabilitados
INSERT INTO public.wallet_market_rates (id, xaut_price_usd, exchange_rate_gtq, is_active, is_live_verified, real_withdrawals_enabled, source, last_error, updated_at)
VALUES ('xaut_gtq', 2650.00, 7.7800, true, false, false, 'valor_gt_server_oracle', 'Cotizacion inicial sin verificacion en vivo', now())
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.count_distinct_rate_sources(p_sources text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
    SELECT count(DISTINCT lower(trim(tok)))::integer
      FROM unnest(string_to_array(coalesce(p_sources, ''), '+')) AS tok
     WHERE trim(tok) <> '';
$$;

CREATE OR REPLACE FUNCTION public.derive_primary_xaut_asset_mode(
    p_credito numeric,
    p_custodiado numeric,
    p_simulado numeric
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
    SELECT CASE
        WHEN coalesce(p_credito, 0) = 0 AND coalesce(p_custodiado, 0) = 0 AND coalesce(p_simulado, 0) > 0 THEN 'simulado'
        WHEN coalesce(p_custodiado, 0) > 0 AND coalesce(p_credito, 0) = 0 THEN 'oro_custodiado'
        ELSE 'credito_interno'
    END;
$$;

CREATE INDEX IF NOT EXISTS idx_wallet_market_rates_updated_by
    ON public.wallet_market_rates (updated_by)
    WHERE updated_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_user_created
    ON public.withdrawal_requests (usuario_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_reviewed_by
    ON public.withdrawal_requests (reviewed_by)
    WHERE reviewed_by IS NOT NULL;

-- 3. CONCILIACIÓN IDEMPOTENTE DE SALDOS EXISTENTES AL RESTAURAR
INSERT INTO public.historial_oro (
    usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut, precio_pivote_xaut,
    asset_mode, reason, idempotency_key, reference_code, fecha
)
SELECT
    s.usuario_id,
    'airdrop_mensual',
    'ajuste_apertura',
    round(s.balance_xaut * 2380.00, 2),
    s.balance_xaut,
    s.balance_xaut,
    2380.00,
    s.asset_mode,
    'Asiento de apertura y conciliación inicial de auditoría XAUt (crédito contable interno)',
    'AUDIT-OPENING-' || s.usuario_id::text,
    'OPEN-' || left(s.usuario_id::text, 8),
    now()
FROM public.saldos_oro s
WHERE s.balance_xaut > 0
  AND NOT EXISTS (
      SELECT 1 FROM public.historial_oro h WHERE h.usuario_id = s.usuario_id
  );

UPDATE public.profiles p
   SET usdt_balance = coalesce((SELECT s.balance_xaut FROM public.saldos_oro s WHERE s.usuario_id = p.id), 0)
 WHERE coalesce(p.usdt_balance, 0) IS DISTINCT FROM coalesce((SELECT s.balance_xaut FROM public.saldos_oro s WHERE s.usuario_id = p.id), 0);

-- 4. ACTIVAR RLS Y POLÍTICAS ESTRICTAS (SOLO LECTURA PARA TITULAR O ADMIN; CERO ESCRITURAS DIRECTAS)
ALTER TABLE public.saldos_oro ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_oro ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_market_rates ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol record;
BEGIN
    FOR pol IN
        SELECT tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN ('saldos_oro', 'historial_oro', 'transactions', 'withdrawal_requests', 'wallet_market_rates')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
    END LOOP;
END $$;

CREATE POLICY "wallet_market_rates_select_authenticated"
ON public.wallet_market_rates FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "saldos_oro_select_owner_or_admin"
ON public.saldos_oro FOR SELECT
TO authenticated
USING (
    usuario_id = (SELECT auth.uid())
    OR public.is_valorgt_admin()
);

CREATE POLICY "saldos_oro_deny_direct_mutations"
ON public.saldos_oro FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);

CREATE POLICY "historial_oro_select_owner_or_admin"
ON public.historial_oro FOR SELECT
TO authenticated
USING (
    usuario_id = (SELECT auth.uid())
    OR public.is_valorgt_admin()
);

CREATE POLICY "historial_oro_deny_direct_insert"
ON public.historial_oro FOR INSERT
TO authenticated
WITH CHECK (false);

CREATE POLICY "transactions_select_party_or_admin"
ON public.transactions FOR SELECT
TO authenticated
USING (
    sender_id = (SELECT auth.uid())
    OR receiver_id = (SELECT auth.uid())
    OR lower(sender_email) = lower(coalesce((SELECT auth.jwt()) ->> 'email', ''))
    OR lower(receiver_email) = lower(coalesce((SELECT auth.jwt()) ->> 'email', ''))
    OR public.is_valorgt_admin()
);

CREATE POLICY "transactions_deny_direct_insert"
ON public.transactions FOR INSERT
TO authenticated
WITH CHECK (false);

CREATE POLICY "withdrawal_requests_select_owner_or_admin"
ON public.withdrawal_requests FOR SELECT
TO authenticated
USING (
    usuario_id = (SELECT auth.uid())
    OR public.is_valorgt_admin()
);

-- 5. TRIGGERS DE INMUTABILIDAD DEL LIBRO MAYOR (BLOQUEAN UPDATE Y DELETE)
CREATE OR REPLACE FUNCTION public.block_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
    RAISE EXCEPTION 'El libro mayor contable (%) es inmutable: no se permite modificar ni eliminar registros.', TG_TABLE_NAME;
END;
$$;

REVOKE ALL ON FUNCTION public.block_ledger_mutation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_historial_oro_immutable ON public.historial_oro;
CREATE TRIGGER trg_historial_oro_immutable
    BEFORE UPDATE OR DELETE ON public.historial_oro
    FOR EACH ROW
    EXECUTE FUNCTION public.block_ledger_mutation();

DROP TRIGGER IF EXISTS trg_transactions_immutable ON public.transactions;
CREATE TRIGGER trg_transactions_immutable
    BEFORE UPDATE OR DELETE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.block_ledger_mutation();

-- 6. PROTECCIÓN DE PERFILES COMPATIBLE CON RPCs CONFIABLES DE BILLETERA
CREATE OR REPLACE FUNCTION public.protect_profile_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := (SELECT auth.uid());
    v_is_admin boolean := public.is_valorgt_admin();
    v_is_db_admin boolean := (current_user IN ('postgres', 'service_role', 'supabase_admin') AND v_uid IS NULL);
    v_is_trusted_wallet_rpc boolean := (
        current_user IN ('postgres', 'service_role', 'supabase_admin')
        AND current_setting('valorgt.trusted_wallet_rpc', true) = '1'
    );
BEGIN
    IF v_is_admin OR v_is_db_admin THEN
        RETURN NEW;
    END IF;

    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticación requerida para crear o modificar perfiles.';
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.id <> v_uid THEN
            RAISE EXCEPTION 'No puedes crear un perfil para otro usuario.';
        END IF;

        IF lower(coalesce(NEW.role, 'agente')) = 'propietario' THEN
            NEW.role := 'propietario';
            NEW.plan := 'Propietario';
            NEW.status := 'activo';
        ELSE
            IF lower(coalesce(NEW.role, 'agente')) NOT IN ('agente', 'inversionista') THEN
                NEW.role := 'agente';
            END IF;
            IF lower(coalesce(NEW.plan, 'pro')) NOT IN ('pro', 'premium', 'vip', 'basico', 'básico') THEN
                NEW.plan := 'Pro';
            END IF;
            NEW.status := 'pendiente';
        END IF;

        NEW.usdt_balance := 0;
        NEW.is_founder_premium := false;
        NEW.subscription_started_at := NULL;
        NEW.subscription_expires_at := NULL;
        NEW.last_payment_approved_at := NULL;
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF v_is_trusted_wallet_rpc THEN
            IF NEW.role IS DISTINCT FROM OLD.role
               OR NEW.plan IS DISTINCT FROM OLD.plan
               OR NEW.status IS DISTINCT FROM OLD.status
               OR NEW.is_founder_premium IS DISTINCT FROM OLD.is_founder_premium
               OR NEW.subscription_started_at IS DISTINCT FROM OLD.subscription_started_at
               OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at
               OR NEW.last_payment_approved_at IS DISTINCT FROM OLD.last_payment_approved_at
            THEN
                RAISE EXCEPTION 'RPC de billetera no autorizado a modificar membresía.';
            END IF;
            RETURN NEW;
        END IF;

        IF OLD.id <> v_uid OR NEW.id <> OLD.id THEN
            RAISE EXCEPTION 'No tienes permisos para modificar este perfil.';
        END IF;

        IF NEW.role IS DISTINCT FROM OLD.role
           OR NEW.plan IS DISTINCT FROM OLD.plan
           OR NEW.status IS DISTINCT FROM OLD.status
           OR NEW.usdt_balance IS DISTINCT FROM OLD.usdt_balance
           OR NEW.is_founder_premium IS DISTINCT FROM OLD.is_founder_premium
           OR NEW.subscription_started_at IS DISTINCT FROM OLD.subscription_started_at
           OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at
           OR NEW.last_payment_approved_at IS DISTINCT FROM OLD.last_payment_approved_at
        THEN
            RAISE EXCEPTION 'Operación no autorizada: una cuenta estándar no puede modificar rol, plan, estado, saldo ni vigencia de membresía.';
        END IF;

        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_profile_membership() FROM PUBLIC, anon, authenticated;

-- 7. RPCs ADMINISTRATIVOS ENDURECIDOS (SALDOS ESTRICTAMENTE SEGREGADOS POR CATEGORÍA + FOR UPDATE + AUDITORÍA)
CREATE OR REPLACE FUNCTION public.distribuir_airdrop_oro(
    p_usuario_ids uuid[],
    p_monto_usd_por_usuario numeric,
    p_monto_xaut_por_usuario numeric,
    p_precio_pivote numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid := (SELECT auth.uid());
    u_id uuid;
    v_row public.saldos_oro;
    v_calc_usd numeric(12, 2);
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede distribuir fondos XAUt.';
    END IF;

    IF array_length(p_usuario_ids, 1) IS NULL OR array_length(p_usuario_ids, 1) = 0 THEN
        RAISE EXCEPTION 'La lista de usuarios no puede estar vacia.';
    END IF;

    IF coalesce(p_monto_xaut_por_usuario, 0) <= 0 OR coalesce(p_precio_pivote, 0) <= 0 THEN
        RAISE EXCEPTION 'El monto XAUt y el precio pivote deben ser mayores a cero.';
    END IF;

    v_calc_usd := round(p_monto_xaut_por_usuario * p_precio_pivote, 2);

    FOR u_id IN SELECT DISTINCT unnest(p_usuario_ids) ORDER BY 1 LOOP
        INSERT INTO public.saldos_oro (usuario_id, balance_xaut, balance_credito_interno, balance_oro_custodiado, balance_simulado, asset_mode, updated_at)
        VALUES (u_id, 0, 0, 0, 0, 'credito_interno', now())
        ON CONFLICT (usuario_id) DO NOTHING;

        UPDATE public.saldos_oro
           SET balance_credito_interno = balance_credito_interno + p_monto_xaut_por_usuario,
               balance_xaut = (balance_credito_interno + p_monto_xaut_por_usuario) + balance_oro_custodiado,
               asset_mode = public.derive_primary_xaut_asset_mode(balance_credito_interno + p_monto_xaut_por_usuario, balance_oro_custodiado, balance_simulado),
               updated_at = now()
         WHERE usuario_id = u_id
         RETURNING * INTO v_row;

        INSERT INTO public.historial_oro (
            usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut,
            precio_pivote_xaut, asset_mode, actor_id, reason, reference_code, fecha
        ) VALUES (
            u_id, 'airdrop_mensual', 'airdrop_mensual', v_calc_usd, p_monto_xaut_por_usuario, p_monto_xaut_por_usuario,
            p_precio_pivote, 'credito_interno', v_admin_id, 'Distribucion administrativa de credito indexado XAUt',
            'AIR-' || upper(substr(md5(u_id::text || clock_timestamp()::text), 1, 8)), now()
        );

        UPDATE public.profiles
           SET usdt_balance = v_row.balance_xaut
         WHERE id = u_id;
    END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.distribuir_airdrop_oro(uuid[], numeric, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.distribuir_airdrop_oro(uuid[], numeric, numeric, numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.extraer_oro(
    p_usuario_ids uuid[],
    p_monto_usd_por_usuario numeric,
    p_monto_xaut_por_usuario numeric,
    p_precio_pivote numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid := (SELECT auth.uid());
    u_id uuid;
    v_row public.saldos_oro;
    v_calc_usd numeric(12, 2);
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede ejecutar extracciones administrativas.';
    END IF;

    IF array_length(p_usuario_ids, 1) IS NULL OR array_length(p_usuario_ids, 1) = 0 THEN
        RAISE EXCEPTION 'La lista de usuarios no puede estar vacia.';
    END IF;

    IF coalesce(p_monto_xaut_por_usuario, 0) <= 0 OR coalesce(p_precio_pivote, 0) <= 0 THEN
        RAISE EXCEPTION 'El monto XAUt y el precio pivote deben ser mayores a cero.';
    END IF;

    v_calc_usd := round(p_monto_xaut_por_usuario * p_precio_pivote, 2);

    FOR u_id IN SELECT DISTINCT unnest(p_usuario_ids) ORDER BY 1 LOOP
        SELECT * INTO v_row
          FROM public.saldos_oro
         WHERE usuario_id = u_id
         FOR UPDATE;

        IF NOT FOUND OR v_row.balance_credito_interno < p_monto_xaut_por_usuario THEN
            RAISE EXCEPTION 'Fondos insuficientes en credito_interno para extraer % XAUt del usuario %.', p_monto_xaut_por_usuario, u_id;
        END IF;

        UPDATE public.saldos_oro
           SET balance_credito_interno = balance_credito_interno - p_monto_xaut_por_usuario,
               balance_xaut = (balance_credito_interno - p_monto_xaut_por_usuario) + balance_oro_custodiado,
               asset_mode = public.derive_primary_xaut_asset_mode(balance_credito_interno - p_monto_xaut_por_usuario, balance_oro_custodiado, balance_simulado),
               updated_at = now()
         WHERE usuario_id = u_id
         RETURNING * INTO v_row;

        INSERT INTO public.historial_oro (
            usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut,
            precio_pivote_xaut, asset_mode, actor_id, reason, reference_code, fecha
        ) VALUES (
            u_id, 'canje', 'ajuste_admin_debito', v_calc_usd, p_monto_xaut_por_usuario, -p_monto_xaut_por_usuario,
            p_precio_pivote, 'credito_interno', v_admin_id, 'Extraccion administrativa de credito indexado XAUt',
            'DEB-' || upper(substr(md5(u_id::text || clock_timestamp()::text), 1, 8)), now()
        );

        UPDATE public.profiles
           SET usdt_balance = v_row.balance_xaut
         WHERE id = u_id;
    END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.extraer_oro(uuid[], numeric, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.extraer_oro(uuid[], numeric, numeric, numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_adjust_xaut_wallet(
    p_idempotency_key text,
    p_operation text,
    p_usuario_ids uuid[],
    p_monto_xaut numeric,
    p_precio_pivote numeric,
    p_reason text,
    p_asset_mode text DEFAULT 'credito_interno'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid := (SELECT auth.uid());
    v_op text := lower(trim(coalesce(p_operation, '')));
    v_mode text := lower(trim(coalesce(p_asset_mode, 'credito_interno')));
    v_reason text := nullif(trim(coalesce(p_reason, '')), '');
    u_id uuid;
    v_key text;
    v_row public.saldos_oro;
    v_new_credito numeric(18, 8);
    v_new_oro numeric(18, 8);
    v_new_sim numeric(18, 8);
    v_new_withdrawable numeric(18, 8);
    v_calc_usd numeric(12, 2);
    v_processed integer := 0;
    v_skipped integer := 0;
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede ajustar la billetera XAUt.';
    END IF;

    IF coalesce(trim(p_idempotency_key), '') = '' THEN
        RAISE EXCEPTION 'Se requiere p_idempotency_key para prevenir duplicados.';
    END IF;

    IF v_op NOT IN ('credit', 'debit') THEN
        RAISE EXCEPTION 'Operacion invalida (%). Usa credit o debit.', p_operation;
    END IF;

    IF v_mode NOT IN ('credito_interno', 'oro_custodiado', 'simulado') THEN
        RAISE EXCEPTION 'Modo de activo invalido (%).', p_asset_mode;
    END IF;

    IF v_reason IS NULL THEN
        RAISE EXCEPTION 'Se requiere un motivo auditable para todo movimiento administrativo.';
    END IF;

    IF array_length(p_usuario_ids, 1) IS NULL OR array_length(p_usuario_ids, 1) = 0 THEN
        RAISE EXCEPTION 'La lista de usuarios no puede estar vacia.';
    END IF;

    IF coalesce(p_monto_xaut, 0) <= 0 OR coalesce(p_precio_pivote, 0) <= 0 THEN
        RAISE EXCEPTION 'El monto XAUt y el precio pivote deben ser mayores a cero.';
    END IF;

    v_calc_usd := round(p_monto_xaut * p_precio_pivote, 2);

    FOR u_id IN SELECT DISTINCT unnest(p_usuario_ids) ORDER BY 1 LOOP
        v_key := trim(p_idempotency_key) || ':' || u_id::text;

        IF EXISTS (SELECT 1 FROM public.historial_oro WHERE idempotency_key = v_key) THEN
            v_skipped := v_skipped + 1;
            CONTINUE;
        END IF;

        INSERT INTO public.saldos_oro (usuario_id, balance_xaut, balance_credito_interno, balance_oro_custodiado, balance_simulado, asset_mode, updated_at)
        VALUES (u_id, 0, 0, 0, 0, 'credito_interno', now())
        ON CONFLICT (usuario_id) DO NOTHING;

        SELECT * INTO v_row
          FROM public.saldos_oro
         WHERE usuario_id = u_id
         FOR UPDATE;

        v_new_credito := v_row.balance_credito_interno;
        v_new_oro := v_row.balance_oro_custodiado;
        v_new_sim := v_row.balance_simulado;

        IF v_op = 'credit' THEN
            IF v_mode = 'credito_interno' THEN
                v_new_credito := v_new_credito + p_monto_xaut;
            ELSIF v_mode = 'oro_custodiado' THEN
                v_new_oro := v_new_oro + p_monto_xaut;
            ELSE
                v_new_sim := v_new_sim + p_monto_xaut;
            END IF;
        ELSE
            IF v_mode = 'credito_interno' THEN
                IF v_new_credito < p_monto_xaut THEN
                    RAISE EXCEPTION 'Fondos insuficientes en credito_interno (% XAUt) para debitar % XAUt del usuario %.', v_new_credito, p_monto_xaut, u_id;
                END IF;
                v_new_credito := v_new_credito - p_monto_xaut;
            ELSIF v_mode = 'oro_custodiado' THEN
                IF v_new_oro < p_monto_xaut THEN
                    RAISE EXCEPTION 'Fondos insuficientes en oro_custodiado (% XAUt) para debitar % XAUt del usuario %.', v_new_oro, p_monto_xaut, u_id;
                END IF;
                v_new_oro := v_new_oro - p_monto_xaut;
            ELSE
                IF v_new_sim < p_monto_xaut THEN
                    RAISE EXCEPTION 'Fondos insuficientes en simulado (% XAUt) para debitar % XAUt del usuario %.', v_new_sim, p_monto_xaut, u_id;
                END IF;
                v_new_sim := v_new_sim - p_monto_xaut;
            END IF;
        END IF;

        v_new_withdrawable := v_new_credito + v_new_oro;

        UPDATE public.saldos_oro
           SET balance_credito_interno = v_new_credito,
               balance_oro_custodiado = v_new_oro,
               balance_simulado = v_new_sim,
               balance_xaut = v_new_withdrawable,
               asset_mode = public.derive_primary_xaut_asset_mode(v_new_credito, v_new_oro, v_new_sim),
               updated_at = now()
         WHERE usuario_id = u_id;

        INSERT INTO public.historial_oro (
            usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut,
            precio_pivote_xaut, asset_mode, actor_id, reason, idempotency_key, reference_code, fecha
        ) VALUES (
            u_id,
            CASE WHEN v_op = 'credit' THEN 'airdrop_mensual' ELSE 'canje' END,
            CASE WHEN v_op = 'credit' THEN 'ajuste_admin_credito' ELSE 'ajuste_admin_debito' END,
            v_calc_usd,
            p_monto_xaut,
            CASE WHEN v_op = 'credit' THEN p_monto_xaut ELSE -p_monto_xaut END,
            p_precio_pivote,
            v_mode,
            v_admin_id,
            v_reason,
            v_key,
            'ADM-' || left(md5(v_key), 8),
            now()
        );

        UPDATE public.profiles
           SET usdt_balance = v_new_withdrawable
         WHERE id = u_id;

        v_processed := v_processed + 1;
    END LOOP;

    RETURN jsonb_build_object(
        'operation', v_op,
        'asset_mode', v_mode,
        'processed', v_processed,
        'skipped_idempotent', v_skipped,
        'amount_xaut', p_monto_xaut,
        'actor_id', v_admin_id
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_adjust_xaut_wallet(text, text, uuid[], numeric, numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_xaut_wallet(text, text, uuid[], numeric, numeric, text, text) TO authenticated;

-- 8. ORÁCULO VERIFICADO EN SERVIDOR (QUORUM >= 2 FUENTES INDEPENDIENTES) + FALLA CERRADA + RETENCIÓN DE RETIROS REALES
CREATE OR REPLACE FUNCTION public.get_xaut_market_rate_status()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_rate public.wallet_market_rates;
    v_now timestamptz := now();
    v_age_seconds integer;
    v_xaut_sources integer := 0;
    v_fx_sources integer := 0;
    v_is_fresh boolean := false;
    v_withdrawals_allowed boolean := false;
    v_reason text := NULL;
BEGIN
    SELECT * INTO v_rate
      FROM public.wallet_market_rates
     WHERE id = 'xaut_gtq';

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'available', false,
            'is_fresh', false,
            'real_withdrawals_enabled', false,
            'withdrawals_allowed', false,
            'block_reason', 'No existe cotizacion oficial configurada en el servidor.'
        );
    END IF;

    v_xaut_sources := public.count_distinct_rate_sources(v_rate.xaut_source);
    v_fx_sources := public.count_distinct_rate_sources(v_rate.fx_source);

    IF v_rate.fetched_at IS NOT NULL THEN
        v_age_seconds := greatest(0, floor(extract(epoch FROM (v_now - v_rate.fetched_at)))::integer);
    END IF;

    IF v_rate.is_active IS NOT TRUE THEN
        v_reason := 'Cotizacion oficial desactivada por administracion.';
    ELSIF v_rate.is_live_verified IS NOT TRUE OR v_rate.fetched_at IS NULL OR v_rate.expires_at IS NULL THEN
        v_reason := coalesce(nullif(trim(v_rate.last_error), ''), 'La cotizacion no esta verificada en vivo por el oraculo.');
    ELSIF v_xaut_sources < 2 OR v_fx_sources < 2 THEN
        v_reason := 'Quorum insuficiente: se requieren al menos 2 fuentes independientes concordantes para XAUt/USD y USD/GTQ.';
    ELSIF v_rate.expires_at <= v_now OR (v_now - v_rate.fetched_at) > make_interval(secs => v_rate.max_age_seconds) THEN
        v_reason := 'La cotizacion oficial de XAUt/GTQ esta vencida; sincroniza desde fuentes verificadas.';
    ELSIF coalesce(v_rate.xaut_price_usd, 0) <= 0 OR coalesce(v_rate.exchange_rate_gtq, 0) <= 0 THEN
        v_reason := 'Cotizacion oficial invalida en el servidor.';
    ELSE
        v_is_fresh := true;
    END IF;

    IF v_is_fresh THEN
        IF v_rate.real_withdrawals_enabled IS TRUE THEN
            v_withdrawals_allowed := true;
        ELSE
            v_withdrawals_allowed := false;
            v_reason := coalesce(nullif(trim(v_rate.real_withdrawals_disabled_reason), ''), 'Retiros reales deshabilitados hasta verificar la conciliacion del respaldo y las reservas disponibles.');
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'available', true,
        'is_fresh', v_is_fresh,
        'real_withdrawals_enabled', coalesce(v_rate.real_withdrawals_enabled, false),
        'withdrawals_allowed', v_withdrawals_allowed,
        'xaut_price_usd', v_rate.xaut_price_usd,
        'exchange_rate_gtq', v_rate.exchange_rate_gtq,
        'is_active', v_rate.is_active,
        'is_live_verified', v_rate.is_live_verified,
        'source', v_rate.source,
        'xaut_source', v_rate.xaut_source,
        'fx_source', v_rate.fx_source,
        'xaut_source_count', v_xaut_sources,
        'fx_source_count', v_fx_sources,
        'fetched_at', v_rate.fetched_at,
        'expires_at', v_rate.expires_at,
        'max_age_seconds', v_rate.max_age_seconds,
        'age_seconds', v_age_seconds,
        'last_error', v_rate.last_error,
        'block_reason', v_reason
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_xaut_market_rate_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_xaut_market_rate_status() TO authenticated;

CREATE OR REPLACE FUNCTION public.record_verified_xaut_market_rates(
    p_xaut_price_usd numeric,
    p_exchange_rate_gtq numeric,
    p_xaut_source text,
    p_fx_source text,
    p_max_age_seconds integer DEFAULT 900
)
RETURNS public.wallet_market_rates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now timestamptz := now();
    v_ttl integer := greatest(60, least(coalesce(p_max_age_seconds, 900), 3600));
    v_xaut_cnt integer := public.count_distinct_rate_sources(p_xaut_source);
    v_fx_cnt integer := public.count_distinct_rate_sources(p_fx_source);
    v_row public.wallet_market_rates;
BEGIN
    IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') OR (SELECT auth.uid()) IS NOT NULL THEN
        RAISE EXCEPTION 'Acceso denegado: solo el oraculo del servidor puede registrar cotizaciones verificadas en vivo.';
    END IF;

    IF coalesce(p_xaut_price_usd, 0) < 500 OR p_xaut_price_usd > 50000 THEN
        RAISE EXCEPTION 'Precio XAUt fuera de rango verificado (%).', p_xaut_price_usd;
    END IF;

    IF coalesce(p_exchange_rate_gtq, 0) < 5.0 OR p_exchange_rate_gtq > 15.0 THEN
        RAISE EXCEPTION 'Tipo de cambio USD/GTQ fuera de rango verificado (%).', p_exchange_rate_gtq;
    END IF;

    IF v_xaut_cnt < 2 THEN
        RAISE EXCEPTION 'Quorum insuficiente para XAUt/USD (% fuentes): se requieren al menos 2 fuentes independientes verificadas.', v_xaut_cnt;
    END IF;

    IF v_fx_cnt < 2 THEN
        RAISE EXCEPTION 'Quorum insuficiente para USD/GTQ (% fuentes): se requieren al menos 2 fuentes independientes verificadas.', v_fx_cnt;
    END IF;

    INSERT INTO public.wallet_market_rates (
        id, xaut_price_usd, exchange_rate_gtq, is_active, is_live_verified,
        real_withdrawals_enabled, max_age_seconds, fetched_at, expires_at,
        source, xaut_source, fx_source, last_error, updated_at, updated_by
    ) VALUES (
        'xaut_gtq', round(p_xaut_price_usd, 2), round(p_exchange_rate_gtq, 4), true, true,
        false, v_ttl, v_now, v_now + make_interval(secs => v_ttl), 'verified_edge_oracle',
        trim(p_xaut_source), trim(p_fx_source), NULL, v_now, NULL
    )
    ON CONFLICT (id)
    DO UPDATE SET
        xaut_price_usd = EXCLUDED.xaut_price_usd,
        exchange_rate_gtq = EXCLUDED.exchange_rate_gtq,
        is_active = true,
        is_live_verified = true,
        max_age_seconds = EXCLUDED.max_age_seconds,
        fetched_at = EXCLUDED.fetched_at,
        expires_at = EXCLUDED.expires_at,
        source = EXCLUDED.source,
        xaut_source = EXCLUDED.xaut_source,
        fx_source = EXCLUDED.fx_source,
        last_error = NULL,
        updated_at = v_now,
        updated_by = NULL
    RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.record_verified_xaut_market_rates(numeric, numeric, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_verified_xaut_market_rates(numeric, numeric, text, text, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.record_xaut_market_rate_sync_error(p_error text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') OR (SELECT auth.uid()) IS NOT NULL THEN
        RAISE EXCEPTION 'Acceso denegado: solo el oraculo del servidor puede registrar errores de sincronizacion.';
    END IF;

    UPDATE public.wallet_market_rates
       SET is_live_verified = false,
           expires_at = now(),
           last_error = left(coalesce(nullif(trim(p_error), ''), 'Error al sincronizar cotizaciones verificadas (quorum/concordancia)'), 400),
           updated_at = now()
     WHERE id = 'xaut_gtq';
END;
$$;

REVOKE ALL ON FUNCTION public.record_xaut_market_rate_sync_error(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_xaut_market_rate_sync_error(text) TO service_role;

CREATE OR REPLACE FUNCTION public.set_real_withdrawals_enabled(
    p_enabled boolean,
    p_reason text DEFAULT NULL
)
RETURNS public.wallet_market_rates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_row public.wallet_market_rates;
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede habilitar o deshabilitar retiros reales.';
    END IF;

    UPDATE public.wallet_market_rates
       SET real_withdrawals_enabled = coalesce(p_enabled, false),
           real_withdrawals_disabled_reason = CASE
               WHEN coalesce(p_enabled, false) THEN 'Retiros reales habilitados por administracion tras conciliacion de reservas.'
               ELSE coalesce(nullif(trim(p_reason), ''), 'Retiros reales deshabilitados hasta verificar la conciliacion del respaldo y las reservas disponibles.')
           END,
           updated_at = now(),
           updated_by = (SELECT auth.uid())
     WHERE id = 'xaut_gtq'
     RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.set_real_withdrawals_enabled(boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_real_withdrawals_enabled(boolean, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_official_xaut_market_rates(
    p_xaut_price_usd numeric,
    p_exchange_rate_gtq numeric,
    p_source text DEFAULT 'valor_gt_admin_manual'
)
RETURNS public.wallet_market_rates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_row public.wallet_market_rates;
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede actualizar las tasas de referencia.';
    END IF;

    IF coalesce(p_xaut_price_usd, 0) <= 0 OR p_xaut_price_usd > 50000 THEN
        RAISE EXCEPTION 'Precio XAUt fuera de rango permitido.';
    END IF;

    IF coalesce(p_exchange_rate_gtq, 0) < 5.0 OR p_exchange_rate_gtq > 15.0 THEN
        RAISE EXCEPTION 'Tipo de cambio GTQ fuera de rango permitido.';
    END IF;

    INSERT INTO public.wallet_market_rates (
        id, xaut_price_usd, exchange_rate_gtq, is_active, is_live_verified,
        fetched_at, expires_at, source, last_error, updated_at, updated_by
    )
    VALUES (
        'xaut_gtq', round(p_xaut_price_usd, 2), round(p_exchange_rate_gtq, 4), true, false,
        NULL, NULL, coalesce(nullif(trim(p_source), ''), 'valor_gt_admin_manual'),
        'Tasa manual administrativa no verificada por oraculo en vivo; retiros bloqueados hasta sincronizar fuentes verificadas.',
        now(), (SELECT auth.uid())
    )
    ON CONFLICT (id)
    DO UPDATE SET
        xaut_price_usd = EXCLUDED.xaut_price_usd,
        exchange_rate_gtq = EXCLUDED.exchange_rate_gtq,
        is_active = true,
        is_live_verified = false,
        fetched_at = NULL,
        expires_at = NULL,
        source = EXCLUDED.source,
        last_error = EXCLUDED.last_error,
        updated_at = now(),
        updated_by = (SELECT auth.uid())
    RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.set_official_xaut_market_rates(numeric, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_official_xaut_market_rates(numeric, numeric, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.transfer_xaut_p2p_by_mode(
    p_idempotency_key text,
    p_receiver_email text,
    p_amount_xaut numeric,
    p_asset_mode text DEFAULT 'credito_interno'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_sender_id uuid := (SELECT auth.uid());
    v_mode text := lower(trim(coalesce(p_asset_mode, 'credito_interno')));
    v_sender record;
    v_receiver record;
    v_rate public.wallet_market_rates;
    v_existing public.transactions;
    v_first_id uuid;
    v_second_id uuid;
    v_srow public.saldos_oro;
    v_rrow public.saldos_oro;
    v_s_credito numeric(18, 8);
    v_s_oro numeric(18, 8);
    v_s_sim numeric(18, 8);
    v_r_credito numeric(18, 8);
    v_r_oro numeric(18, 8);
    v_r_sim numeric(18, 8);
    v_new_sender_bal numeric(18, 8);
    v_new_receiver_bal numeric(18, 8);
    v_ref text;
    v_usd numeric(12, 2);
BEGIN
    IF v_sender_id IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesion para realizar transferencias.';
    END IF;

    IF coalesce(trim(p_idempotency_key), '') = '' THEN
        RAISE EXCEPTION 'Se requiere clave de idempotencia para evitar transferencias duplicadas.';
    END IF;

    IF coalesce(p_amount_xaut, 0) <= 0 THEN
        RAISE EXCEPTION 'El monto a transferir debe ser mayor a cero.';
    END IF;

    IF v_mode = 'simulado' THEN
        RAISE EXCEPTION 'Operacion rechazada: un saldo simulado no puede transferirse a otra cuenta.';
    END IF;

    IF v_mode NOT IN ('credito_interno', 'oro_custodiado') THEN
        RAISE EXCEPTION 'Tipo de saldo invalido para transferencia P2P (%).', p_asset_mode;
    END IF;

    SELECT * INTO v_existing FROM public.transactions WHERE idempotency_key = trim(p_idempotency_key);
    IF FOUND THEN
        IF v_existing.sender_id IS DISTINCT FROM v_sender_id THEN
            RAISE EXCEPTION 'Clave de idempotencia pertenece a otro usuario.';
        END IF;
        SELECT coalesce(balance_xaut, 0) INTO v_new_sender_bal FROM public.saldos_oro WHERE usuario_id = v_sender_id;
        RETURN jsonb_build_object(
            'reference', v_existing.tx_hash,
            'amount_xaut', v_existing.amount,
            'receiver_email', v_existing.receiver_email,
            'new_balance_xaut', v_new_sender_bal,
            'asset_mode', v_existing.asset_mode,
            'already_processed', true
        );
    END IF;

    SELECT * INTO v_rate
      FROM public.wallet_market_rates
     WHERE id = 'xaut_gtq'
       AND is_active = true;

    IF NOT FOUND OR v_rate.xaut_price_usd <= 0 OR v_rate.exchange_rate_gtq <= 0 THEN
        RAISE EXCEPTION 'Las tasas oficiales del servidor no estan disponibles.';
    END IF;

    SELECT id, email, name INTO v_sender FROM public.profiles WHERE id = v_sender_id;
    SELECT id, email, name INTO v_receiver FROM public.profiles WHERE lower(email) = lower(trim(coalesce(p_receiver_email, ''))) LIMIT 1;

    IF v_receiver.id IS NULL THEN
        RAISE EXCEPTION 'Destinatario no encontrado en ValorGT.';
    END IF;

    IF v_receiver.id = v_sender_id THEN
        RAISE EXCEPTION 'No puedes transferirte fondos a ti mismo.';
    END IF;

    INSERT INTO public.saldos_oro (usuario_id, balance_xaut, balance_credito_interno, balance_oro_custodiado, balance_simulado, asset_mode, updated_at)
    VALUES
        (v_sender_id, 0, 0, 0, 0, 'credito_interno', now()),
        (v_receiver.id, 0, 0, 0, 0, 'credito_interno', now())
    ON CONFLICT (usuario_id) DO NOTHING;

    IF v_sender_id < v_receiver.id THEN
        v_first_id := v_sender_id; v_second_id := v_receiver.id;
    ELSE
        v_first_id := v_receiver.id; v_second_id := v_sender_id;
    END IF;

    PERFORM 1 FROM public.saldos_oro WHERE usuario_id = v_first_id FOR UPDATE;
    PERFORM 1 FROM public.saldos_oro WHERE usuario_id = v_second_id FOR UPDATE;

    SELECT * INTO v_srow FROM public.saldos_oro WHERE usuario_id = v_sender_id;
    SELECT * INTO v_rrow FROM public.saldos_oro WHERE usuario_id = v_receiver.id;

    v_s_credito := v_srow.balance_credito_interno;
    v_s_oro := v_srow.balance_oro_custodiado;
    v_s_sim := v_srow.balance_simulado;

    v_r_credito := v_rrow.balance_credito_interno;
    v_r_oro := v_rrow.balance_oro_custodiado;
    v_r_sim := v_rrow.balance_simulado;

    IF v_mode = 'credito_interno' THEN
        IF v_s_credito < p_amount_xaut THEN
            IF v_s_credito = 0 AND v_s_oro = 0 AND v_s_sim > 0 THEN
                RAISE EXCEPTION 'Operacion rechazada: un saldo simulado no puede transferirse a otra cuenta.';
            END IF;
            RAISE EXCEPTION 'Fondos insuficientes en credito_interno: disponible % XAUt, solicitado % XAUt.', v_s_credito, p_amount_xaut;
        END IF;
        v_s_credito := v_s_credito - p_amount_xaut;
        v_r_credito := v_r_credito + p_amount_xaut;
    ELSE
        IF v_s_oro < p_amount_xaut THEN
            IF v_s_credito = 0 AND v_s_oro = 0 AND v_s_sim > 0 THEN
                RAISE EXCEPTION 'Operacion rechazada: un saldo simulado no puede transferirse a otra cuenta.';
            END IF;
            RAISE EXCEPTION 'Fondos insuficientes en oro_custodiado: disponible % XAUt, solicitado % XAUt.', v_s_oro, p_amount_xaut;
        END IF;
        v_s_oro := v_s_oro - p_amount_xaut;
        v_r_oro := v_r_oro + p_amount_xaut;
    END IF;

    v_new_sender_bal := v_s_credito + v_s_oro;
    v_new_receiver_bal := v_r_credito + v_r_oro;
    v_usd := round(p_amount_xaut * v_rate.xaut_price_usd, 2);
    v_ref := 'VGT-P2P-' || upper(substr(md5(trim(p_idempotency_key) || v_sender_id::text), 1, 10));

    UPDATE public.saldos_oro
       SET balance_credito_interno = v_s_credito,
           balance_oro_custodiado = v_s_oro,
           balance_simulado = v_s_sim,
           balance_xaut = v_new_sender_bal,
           asset_mode = public.derive_primary_xaut_asset_mode(v_s_credito, v_s_oro, v_s_sim),
           updated_at = now()
     WHERE usuario_id = v_sender_id;

    UPDATE public.saldos_oro
       SET balance_credito_interno = v_r_credito,
           balance_oro_custodiado = v_r_oro,
           balance_simulado = v_r_sim,
           balance_xaut = v_new_receiver_bal,
           asset_mode = public.derive_primary_xaut_asset_mode(v_r_credito, v_r_oro, v_r_sim),
           updated_at = now()
     WHERE usuario_id = v_receiver.id;

    PERFORM set_config('valorgt.trusted_wallet_rpc', '1', true);
    UPDATE public.profiles SET usdt_balance = v_new_sender_bal WHERE id = v_sender_id;
    UPDATE public.profiles SET usdt_balance = v_new_receiver_bal WHERE id = v_receiver.id;
    PERFORM set_config('valorgt.trusted_wallet_rpc', '0', true);

    INSERT INTO public.historial_oro (
        usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut, precio_pivote_xaut,
        asset_mode, actor_id, counterparty_id, reason, idempotency_key, reference_code, fecha
    ) VALUES (
        v_sender_id, 'canje', 'transferencia_enviada', v_usd, p_amount_xaut, -p_amount_xaut, v_rate.xaut_price_usd,
        v_mode, v_sender_id, v_receiver.id, 'Transferencia interna P2P (' || v_mode || ') enviada a ' || v_receiver.email,
        trim(p_idempotency_key) || ':out', v_ref, now()
    ), (
        v_receiver.id, 'airdrop_mensual', 'transferencia_recibida', v_usd, p_amount_xaut, p_amount_xaut, v_rate.xaut_price_usd,
        v_mode, v_sender_id, v_sender_id, 'Transferencia interna P2P (' || v_mode || ') recibida de ' || coalesce(v_sender.email, ''),
        trim(p_idempotency_key) || ':in', v_ref, now()
    );

    INSERT INTO public.transactions (
        sender_id, receiver_id, sender_email, receiver_email, amount, tx_hash,
        xaut_price, exchange_rate, idempotency_key, asset_mode, created_at
    ) VALUES (
        v_sender_id, v_receiver.id, coalesce(v_sender.email, ''), v_receiver.email, p_amount_xaut, v_ref,
        v_rate.xaut_price_usd, v_rate.exchange_rate_gtq, trim(p_idempotency_key), v_mode, now()
    );

    RETURN jsonb_build_object(
        'reference', v_ref,
        'amount_xaut', p_amount_xaut,
        'receiver_email', v_receiver.email,
        'receiver_name', v_receiver.name,
        'new_balance_xaut', v_new_sender_bal,
        'new_balance_credito_interno', v_s_credito,
        'new_balance_oro_custodiado', v_s_oro,
        'new_balance_simulado', v_s_sim,
        'xaut_price_usd', v_rate.xaut_price_usd,
        'exchange_rate_gtq', v_rate.exchange_rate_gtq,
        'asset_mode', v_mode,
        'already_processed', false
    );
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_xaut_p2p_by_mode(text, text, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_xaut_p2p_by_mode(text, text, numeric, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.transfer_xaut_p2p(
    p_idempotency_key text,
    p_receiver_email text,
    p_amount_xaut numeric,
    p_xaut_price_usd numeric DEFAULT NULL,
    p_exchange_rate numeric DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_sender_id uuid := (SELECT auth.uid());
    v_srow public.saldos_oro;
    v_selected_mode text := 'credito_interno';
BEGIN
    SELECT * INTO v_srow FROM public.saldos_oro WHERE usuario_id = v_sender_id;
    IF FOUND THEN
        IF v_srow.balance_credito_interno > 0 THEN
            v_selected_mode := 'credito_interno';
        ELSIF v_srow.balance_oro_custodiado > 0 THEN
            v_selected_mode := 'oro_custodiado';
        ELSIF v_srow.balance_simulado > 0 THEN
            v_selected_mode := 'simulado';
        END IF;
    END IF;

    RETURN public.transfer_xaut_p2p_by_mode(p_idempotency_key, p_receiver_email, p_amount_xaut, v_selected_mode);
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_xaut_p2p(text, text, numeric, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_xaut_p2p(text, text, numeric, numeric, numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.request_xaut_withdrawal_by_mode(
    p_idempotency_key text,
    p_amount_xaut numeric,
    p_bank_name text,
    p_account_number text,
    p_account_type text,
    p_asset_mode text DEFAULT 'credito_interno'
)
RETURNS public.withdrawal_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := (SELECT auth.uid());
    v_mode text := lower(trim(coalesce(p_asset_mode, 'credito_interno')));
    v_existing public.withdrawal_requests;
    v_rate public.wallet_market_rates;
    v_row public.saldos_oro;
    v_new_credito numeric(18, 8);
    v_new_oro numeric(18, 8);
    v_new_sim numeric(18, 8);
    v_new_bal numeric(18, 8);
    v_gross_usd numeric(12, 2);
    v_gross_gtq numeric(12, 2);
    v_fee_gtq numeric(12, 2);
    v_net_gtq numeric(12, 2);
    v_acc text := trim(coalesce(p_account_number, ''));
    v_masked text;
    v_ref text;
    v_rate_source text;
    v_result public.withdrawal_requests;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesion para solicitar un retiro.';
    END IF;

    IF coalesce(trim(p_idempotency_key), '') = '' THEN
        RAISE EXCEPTION 'Se requiere clave de idempotencia para prevenir retiros duplicados.';
    END IF;

    SELECT * INTO v_existing FROM public.withdrawal_requests WHERE idempotency_key = trim(p_idempotency_key);
    IF FOUND THEN
        IF v_existing.usuario_id IS DISTINCT FROM v_uid THEN
            RAISE EXCEPTION 'Clave de idempotencia pertenece a otro usuario.';
        END IF;
        RETURN v_existing;
    END IF;

    IF v_mode = 'simulado' THEN
        RAISE EXCEPTION 'Operacion rechazada: un saldo simulado no puede retirarse a cuenta bancaria.';
    END IF;

    IF v_mode NOT IN ('credito_interno', 'oro_custodiado') THEN
        RAISE EXCEPTION 'Tipo de saldo invalido para retiro bancario (%).', p_asset_mode;
    END IF;

    IF coalesce(p_amount_xaut, 0) <= 0 THEN
        RAISE EXCEPTION 'El monto XAUt a retirar debe ser mayor a cero.';
    END IF;

    IF length(v_acc) < 4 OR coalesce(trim(p_bank_name), '') = '' OR coalesce(trim(p_account_type), '') = '' THEN
        RAISE EXCEPTION 'Datos bancarios incompletos.';
    END IF;

    SELECT * INTO v_rate
      FROM public.wallet_market_rates
     WHERE id = 'xaut_gtq';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Retiros bloqueados: no existe configuracion de cotizacion oficial en el servidor.';
    END IF;

    IF v_rate.real_withdrawals_enabled IS NOT TRUE THEN
        RAISE EXCEPTION '%', coalesce(nullif(trim(v_rate.real_withdrawals_disabled_reason), ''), 'Retiros reales deshabilitados hasta verificar la conciliacion del respaldo y las reservas disponibles.');
    END IF;

    IF v_rate.is_active IS NOT TRUE
       OR v_rate.is_live_verified IS NOT TRUE
       OR v_rate.xaut_price_usd <= 0
       OR v_rate.exchange_rate_gtq <= 0
       OR v_rate.fetched_at IS NULL
       OR v_rate.expires_at IS NULL
       OR v_rate.expires_at <= now()
       OR (now() - v_rate.fetched_at) > make_interval(secs => v_rate.max_age_seconds)
       OR public.count_distinct_rate_sources(v_rate.xaut_source) < 2
       OR public.count_distinct_rate_sources(v_rate.fx_source) < 2
    THEN
        RAISE EXCEPTION 'Retiros bloqueados: la cotizacion oficial XAUt/GTQ esta vencida, sin quorum minimo (2 fuentes independientes) o no verificada en vivo.';
    END IF;

    SELECT * INTO v_row
      FROM public.saldos_oro
     WHERE usuario_id = v_uid
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Fondos insuficientes: no tienes saldo real disponible para retirar.';
    END IF;

    v_new_credito := v_row.balance_credito_interno;
    v_new_oro := v_row.balance_oro_custodiado;
    v_new_sim := v_row.balance_simulado;

    IF v_mode = 'credito_interno' THEN
        IF v_new_credito < p_amount_xaut THEN
            IF v_new_credito = 0 AND v_new_oro = 0 AND v_new_sim > 0 THEN
                RAISE EXCEPTION 'Operacion rechazada: un saldo simulado no puede retirarse a cuenta bancaria.';
            END IF;
            RAISE EXCEPTION 'Fondos insuficientes en credito_interno: disponible % XAUt, solicitado % XAUt.', v_new_credito, p_amount_xaut;
        END IF;
        v_new_credito := v_new_credito - p_amount_xaut;
    ELSE
        IF v_new_oro < p_amount_xaut THEN
            IF v_new_credito = 0 AND v_new_oro = 0 AND v_new_sim > 0 THEN
                RAISE EXCEPTION 'Operacion rechazada: un saldo simulado no puede retirarse a cuenta bancaria.';
            END IF;
            RAISE EXCEPTION 'Fondos insuficientes en oro_custodiado: disponible % XAUt, solicitado % XAUt.', v_new_oro, p_amount_xaut;
        END IF;
        v_new_oro := v_new_oro - p_amount_xaut;
    END IF;

    v_gross_usd := round(p_amount_xaut * v_rate.xaut_price_usd, 2);
    v_gross_gtq := round(v_gross_usd * v_rate.exchange_rate_gtq, 2);
    v_fee_gtq := round(v_gross_gtq * 0.04, 2);
    v_net_gtq := round(v_gross_gtq - v_fee_gtq, 2);

    IF v_net_gtq < 100.00 THEN
        RAISE EXCEPTION 'Retiro minimo no alcanzado: el monto neto (Q%) calculado con tasa oficial del servidor debe ser al menos Q100.00.', v_net_gtq;
    END IF;

    v_new_bal := v_new_credito + v_new_oro;
    v_masked := '****' || right(v_acc, 4);
    v_ref := 'WTH-' || upper(substr(md5(trim(p_idempotency_key) || v_uid::text), 1, 8));
    v_rate_source := v_rate.source || ':' || coalesce(v_rate.xaut_source, 'xaut') || '+' || coalesce(v_rate.fx_source, 'fx');

    UPDATE public.saldos_oro
       SET balance_credito_interno = v_new_credito,
           balance_oro_custodiado = v_new_oro,
           balance_simulado = v_new_sim,
           balance_xaut = v_new_bal,
           asset_mode = public.derive_primary_xaut_asset_mode(v_new_credito, v_new_oro, v_new_sim),
           updated_at = now()
     WHERE usuario_id = v_uid;

    PERFORM set_config('valorgt.trusted_wallet_rpc', '1', true);
    UPDATE public.profiles SET usdt_balance = v_new_bal WHERE id = v_uid;
    PERFORM set_config('valorgt.trusted_wallet_rpc', '0', true);

    INSERT INTO public.historial_oro (
        usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut, precio_pivote_xaut,
        asset_mode, actor_id, reason, idempotency_key, reference_code, fecha
    ) VALUES (
        v_uid, 'canje', 'retiro_solicitado', v_gross_usd, p_amount_xaut, -p_amount_xaut, v_rate.xaut_price_usd,
        v_mode, v_uid, 'Solicitud de retiro bancario (' || v_mode || ' - ' || trim(p_bank_name) || ' ' || v_masked || ')',
        trim(p_idempotency_key) || ':wth', v_ref, now()
    );

    INSERT INTO public.withdrawal_requests (
        id, usuario_id, bank_name, account_number_masked, account_number, account_type,
        amount_xaut, xaut_price_usd, exchange_rate, gross_gtq, fee_gtq, net_gtq,
        asset_mode, rate_source, status, idempotency_key, created_at
    ) VALUES (
        v_ref, v_uid, trim(p_bank_name), v_masked, v_acc, trim(p_account_type),
        p_amount_xaut, v_rate.xaut_price_usd, v_rate.exchange_rate_gtq, v_gross_gtq, v_fee_gtq, v_net_gtq,
        v_mode, v_rate_source, 'pendiente', trim(p_idempotency_key), now()
    )
    RETURNING * INTO v_result;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.request_xaut_withdrawal_by_mode(text, numeric, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_xaut_withdrawal_by_mode(text, numeric, text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.request_xaut_withdrawal(
    p_idempotency_key text,
    p_amount_xaut numeric,
    p_bank_name text,
    p_account_number text,
    p_account_type text,
    p_xaut_price_usd numeric DEFAULT NULL,
    p_exchange_rate numeric DEFAULT NULL
)
RETURNS public.withdrawal_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := (SELECT auth.uid());
    v_row public.saldos_oro;
    v_selected_mode text := 'credito_interno';
BEGIN
    SELECT * INTO v_row FROM public.saldos_oro WHERE usuario_id = v_uid;
    IF FOUND THEN
        IF v_row.balance_credito_interno > 0 THEN
            v_selected_mode := 'credito_interno';
        ELSIF v_row.balance_oro_custodiado > 0 THEN
            v_selected_mode := 'oro_custodiado';
        ELSIF v_row.balance_simulado > 0 THEN
            v_selected_mode := 'simulado';
        END IF;
    END IF;

    RETURN public.request_xaut_withdrawal_by_mode(
        p_idempotency_key, p_amount_xaut, p_bank_name, p_account_number, p_account_type, v_selected_mode
    );
END;
$$;

REVOKE ALL ON FUNCTION public.request_xaut_withdrawal(text, numeric, text, text, text, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_xaut_withdrawal(text, numeric, text, text, text, numeric, numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.process_xaut_withdrawal(
    p_withdrawal_id text,
    p_approve boolean,
    p_admin_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid := (SELECT auth.uid());
    v_wth public.withdrawal_requests;
    v_srow public.saldos_oro;
    v_new_credito numeric(18, 8);
    v_new_oro numeric(18, 8);
    v_new_sim numeric(18, 8);
    v_new_bal numeric(18, 8);
    v_now timestamptz := now();
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede procesar retiros.';
    END IF;

    SELECT * INTO v_wth FROM public.withdrawal_requests WHERE id = p_withdrawal_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Solicitud de retiro % no encontrada.', p_withdrawal_id;
    END IF;

    IF v_wth.status <> 'pendiente' THEN
        RETURN jsonb_build_object(
            'id', v_wth.id,
            'status', v_wth.status,
            'already_processed', true,
            'reviewed_at', v_wth.reviewed_at
        );
    END IF;

    IF p_approve THEN
        UPDATE public.withdrawal_requests
           SET status = 'pagado',
               reviewed_at = v_now,
               reviewed_by = v_admin_id,
               admin_notes = coalesce(nullif(trim(p_admin_notes), ''), 'Transferencia bancaria liquidada por administracion')
         WHERE id = p_withdrawal_id;

        RETURN jsonb_build_object('id', v_wth.id, 'status', 'pagado', 'already_processed', false, 'reviewed_at', v_now);
    END IF;

    SELECT * INTO v_srow FROM public.saldos_oro WHERE usuario_id = v_wth.usuario_id FOR UPDATE;
    v_new_credito := coalesce(v_srow.balance_credito_interno, 0);
    v_new_oro := coalesce(v_srow.balance_oro_custodiado, 0);
    v_new_sim := coalesce(v_srow.balance_simulado, 0);

    IF v_wth.asset_mode = 'oro_custodiado' THEN
        v_new_oro := v_new_oro + v_wth.amount_xaut;
    ELSE
        v_new_credito := v_new_credito + v_wth.amount_xaut;
    END IF;

    v_new_bal := v_new_credito + v_new_oro;

    UPDATE public.saldos_oro
       SET balance_credito_interno = v_new_credito,
           balance_oro_custodiado = v_new_oro,
           balance_simulado = v_new_sim,
           balance_xaut = v_new_bal,
           asset_mode = public.derive_primary_xaut_asset_mode(v_new_credito, v_new_oro, v_new_sim),
           updated_at = v_now
     WHERE usuario_id = v_wth.usuario_id;

    UPDATE public.profiles SET usdt_balance = v_new_bal WHERE id = v_wth.usuario_id;

    INSERT INTO public.historial_oro (
        usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut, precio_pivote_xaut,
        asset_mode, actor_id, reason, idempotency_key, reference_code, fecha
    ) VALUES (
        v_wth.usuario_id, 'airdrop_mensual', 'retiro_rechazado_reembolso',
        round(v_wth.amount_xaut * v_wth.xaut_price_usd, 2), v_wth.amount_xaut, v_wth.amount_xaut,
        v_wth.xaut_price_usd, v_wth.asset_mode, v_admin_id,
        'Reembolso por retiro rechazado (' || v_wth.id || '): ' || coalesce(nullif(trim(p_admin_notes), ''), 'Rechazado por administracion'),
        'REFUND-' || v_wth.id, v_wth.id, v_now
    );

    UPDATE public.withdrawal_requests
       SET status = 'rechazado',
           reviewed_at = v_now,
           reviewed_by = v_admin_id,
           admin_notes = coalesce(nullif(trim(p_admin_notes), ''), 'Retiro rechazado; saldo reintegrado')
     WHERE id = p_withdrawal_id;

    RETURN jsonb_build_object(
        'id', v_wth.id,
        'status', 'rechazado',
        'asset_mode', v_wth.asset_mode,
        'refunded_xaut', v_wth.amount_xaut,
        'new_balance_xaut', v_new_bal,
        'already_processed', false,
        'reviewed_at', v_now
    );
END;
$$;

REVOKE ALL ON FUNCTION public.process_xaut_withdrawal(text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_xaut_withdrawal(text, boolean, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_xaut_wallet_summary()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := (SELECT auth.uid());
    v_bal numeric(18, 8) := 0;
    v_bal_credito numeric(18, 8) := 0;
    v_bal_oro numeric(18, 8) := 0;
    v_bal_sim numeric(18, 8) := 0;
    v_mode text := 'credito_interno';
    v_ledger_credito numeric(18, 8) := 0;
    v_ledger_oro numeric(18, 8) := 0;
    v_ledger_sim numeric(18, 8) := 0;
    v_ledger_real numeric(18, 8) := 0;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticacion requerida.';
    END IF;

    SELECT
        coalesce(balance_xaut, 0),
        coalesce(balance_credito_interno, 0),
        coalesce(balance_oro_custodiado, 0),
        coalesce(balance_simulado, 0),
        coalesce(asset_mode, 'credito_interno')
      INTO v_bal, v_bal_credito, v_bal_oro, v_bal_sim, v_mode
      FROM public.saldos_oro
     WHERE usuario_id = v_uid;

    SELECT
        coalesce(sum(CASE WHEN asset_mode = 'credito_interno' THEN coalesce(delta_xaut, CASE WHEN tipo = 'canje' THEN -monto_xaut ELSE monto_xaut END) ELSE 0 END), 0),
        coalesce(sum(CASE WHEN asset_mode = 'oro_custodiado' THEN coalesce(delta_xaut, CASE WHEN tipo = 'canje' THEN -monto_xaut ELSE monto_xaut END) ELSE 0 END), 0),
        coalesce(sum(CASE WHEN asset_mode = 'simulado' THEN coalesce(delta_xaut, CASE WHEN tipo = 'canje' THEN -monto_xaut ELSE monto_xaut END) ELSE 0 END), 0)
      INTO v_ledger_credito, v_ledger_oro, v_ledger_sim
      FROM public.historial_oro
     WHERE usuario_id = v_uid;

    v_ledger_real := v_ledger_credito + v_ledger_oro;

    RETURN jsonb_build_object(
        'usuario_id', v_uid,
        'balance_xaut', coalesce(v_bal, 0),
        'balance_credito_interno', coalesce(v_bal_credito, 0),
        'balance_oro_custodiado', coalesce(v_bal_oro, 0),
        'balance_simulado', coalesce(v_bal_sim, 0),
        'ledger_sum_xaut', v_ledger_real,
        'ledger_credito_interno', v_ledger_credito,
        'ledger_oro_custodiado', v_ledger_oro,
        'ledger_simulado', v_ledger_sim,
        'reconciled_credito_interno', (coalesce(v_bal_credito, 0) = v_ledger_credito),
        'reconciled_oro_custodiado', (coalesce(v_bal_oro, 0) = v_ledger_oro),
        'reconciled_simulado', (coalesce(v_bal_sim, 0) = v_ledger_sim),
        'reconciled', (
            coalesce(v_bal_credito, 0) = v_ledger_credito
            AND coalesce(v_bal_oro, 0) = v_ledger_oro
            AND coalesce(v_bal_sim, 0) = v_ledger_sim
        ),
        'asset_mode', coalesce(v_mode, 'credito_interno'),
        'market_rate', public.get_xaut_market_rate_status()
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_xaut_wallet_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_xaut_wallet_summary() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_admin_xaut_reserve_overview()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_total_credito numeric(18, 8) := 0;
    v_total_oro numeric(18, 8) := 0;
    v_total_real numeric(18, 8) := 0;
    v_total_sim numeric(18, 8) := 0;
    v_real_wallets integer := 0;
    v_pending_count integer := 0;
    v_pending_xaut numeric(18, 8) := 0;
    v_pending_net_gtq numeric(14, 2) := 0;
    v_unreconciled integer := 0;
    v_rate jsonb;
    v_xaut_usd numeric(12, 2) := 0;
    v_fx_gtq numeric(10, 4) := 0;
    v_total_real_usd numeric(14, 2) := 0;
    v_total_real_gtq numeric(14, 2) := 0;
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede consultar el resumen global de reservas XAUt.';
    END IF;

    SELECT
        coalesce(sum(balance_credito_interno), 0),
        coalesce(sum(balance_oro_custodiado), 0),
        coalesce(sum(balance_xaut), 0),
        coalesce(sum(balance_simulado), 0),
        count(*) FILTER (WHERE balance_xaut > 0)
      INTO v_total_credito, v_total_oro, v_total_real, v_total_sim, v_real_wallets
      FROM public.saldos_oro;

    SELECT
        count(*),
        coalesce(sum(amount_xaut), 0),
        coalesce(sum(net_gtq), 0)
      INTO v_pending_count, v_pending_xaut, v_pending_net_gtq
      FROM public.withdrawal_requests
     WHERE status = 'pendiente';

    WITH ledger AS (
        SELECT
            usuario_id,
            coalesce(sum(CASE WHEN asset_mode = 'credito_interno' THEN coalesce(delta_xaut, CASE WHEN tipo = 'canje' THEN -monto_xaut ELSE monto_xaut END) ELSE 0 END), 0) AS led_credito,
            coalesce(sum(CASE WHEN asset_mode = 'oro_custodiado' THEN coalesce(delta_xaut, CASE WHEN tipo = 'canje' THEN -monto_xaut ELSE monto_xaut END) ELSE 0 END), 0) AS led_oro,
            coalesce(sum(CASE WHEN asset_mode = 'simulado' THEN coalesce(delta_xaut, CASE WHEN tipo = 'canje' THEN -monto_xaut ELSE monto_xaut END) ELSE 0 END), 0) AS led_sim
        FROM public.historial_oro
        GROUP BY usuario_id
    )
    SELECT count(*)
      INTO v_unreconciled
      FROM public.saldos_oro s
      FULL OUTER JOIN ledger l ON l.usuario_id = s.usuario_id
     WHERE coalesce(s.balance_credito_interno, 0) IS DISTINCT FROM coalesce(l.led_credito, 0)
        OR coalesce(s.balance_oro_custodiado, 0) IS DISTINCT FROM coalesce(l.led_oro, 0)
        OR coalesce(s.balance_simulado, 0) IS DISTINCT FROM coalesce(l.led_sim, 0);

    v_rate := public.get_xaut_market_rate_status();
    v_xaut_usd := coalesce((v_rate->>'xaut_price_usd')::numeric, 0);
    v_fx_gtq := coalesce((v_rate->>'exchange_rate_gtq')::numeric, 0);

    IF v_xaut_usd > 0 THEN
        v_total_real_usd := round(v_total_real * v_xaut_usd, 2);
        IF v_fx_gtq > 0 THEN
            v_total_real_gtq := round(v_total_real_usd * v_fx_gtq, 2);
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'total_credito_interno_xaut', v_total_credito,
        'total_oro_custodiado_xaut', v_total_oro,
        'total_real_xaut', v_total_real,
        'total_simulado_xaut', v_total_sim,
        'wallets_with_real_balance', v_real_wallets,
        'total_real_usd', v_total_real_usd,
        'total_real_gtq', v_total_real_gtq,
        'pending_withdrawals_count', v_pending_count,
        'pending_withdrawals_xaut', v_pending_xaut,
        'pending_withdrawals_net_gtq', v_pending_net_gtq,
        'unreconciled_wallets_count', v_unreconciled,
        'fully_reconciled', (v_unreconciled = 0),
        'market_rate', v_rate
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_xaut_reserve_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_xaut_reserve_overview() TO authenticated;

-- 9. SINCRONIZACIÓN PROGRAMADA DE COTIZACIONES VERIFICADAS (EDGE FUNCTION + PG_CRON)
-- Desplegar supabase/functions/sync-xaut-market-rates/index.ts y programar cada 10 minutos
-- (sin hardcodear claves en el repositorio; reemplazar <PROJECT_REF> y <PUBLISHABLE_OR_ANON_JWT>):
--
--   CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
--   CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
--   SELECT cron.schedule(
--       'sync_xaut_market_rates_every_10m',
--       '*/10 * * * *',
--       $$SELECT net.http_post(
--           url := 'https://<PROJECT_REF>.supabase.co/functions/v1/sync-xaut-market-rates',
--           headers := jsonb_build_object(
--               'Content-Type', 'application/json',
--               'Authorization', 'Bearer <PUBLISHABLE_OR_ANON_JWT>'
--           ),
--           body := '{}'::jsonb
--       );$$
--   );
