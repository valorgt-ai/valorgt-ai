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
    ADD COLUMN IF NOT EXISTS asset_mode text NOT NULL DEFAULT 'credito_interno';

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
    source text NOT NULL DEFAULT 'valor_gt_server_oracle',
    updated_at timestamptz NOT NULL DEFAULT now(),
    updated_by uuid REFERENCES auth.users(id)
);

INSERT INTO public.wallet_market_rates (id, xaut_price_usd, exchange_rate_gtq, is_active, source, updated_at)
VALUES ('xaut_gtq', 2650.00, 7.7800, true, 'valor_gt_server_oracle', now())
ON CONFLICT (id) DO NOTHING;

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

-- 7. RPCs ADMINISTRATIVOS ENDURECIDOS (SOLO ADMIN + SEARCH_PATH FIJO + FOR UPDATE + AUDITORÍA)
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
    v_new_balance numeric(18, 8);
    v_calc_usd numeric(12, 2);
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede distribuir fondos XAUt.';
    END IF;

    IF array_length(p_usuario_ids, 1) IS NULL OR array_length(p_usuario_ids, 1) = 0 THEN
        RAISE EXCEPTION 'La lista de usuarios no puede estar vacía.';
    END IF;

    IF coalesce(p_monto_xaut_por_usuario, 0) <= 0 OR coalesce(p_precio_pivote, 0) <= 0 THEN
        RAISE EXCEPTION 'El monto XAUt y el precio pivote deben ser mayores a cero.';
    END IF;

    v_calc_usd := round(p_monto_xaut_por_usuario * p_precio_pivote, 2);

    FOR u_id IN SELECT DISTINCT unnest(p_usuario_ids) ORDER BY 1 LOOP
        INSERT INTO public.saldos_oro (usuario_id, balance_xaut, asset_mode, updated_at)
        VALUES (u_id, p_monto_xaut_por_usuario, 'credito_interno', now())
        ON CONFLICT (usuario_id)
        DO UPDATE SET
            balance_xaut = public.saldos_oro.balance_xaut + EXCLUDED.balance_xaut,
            updated_at = now()
        RETURNING balance_xaut INTO v_new_balance;

        INSERT INTO public.historial_oro (
            usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut,
            precio_pivote_xaut, asset_mode, actor_id, reason, reference_code, fecha
        ) VALUES (
            u_id, 'airdrop_mensual', 'airdrop_mensual', v_calc_usd, p_monto_xaut_por_usuario, p_monto_xaut_por_usuario,
            p_precio_pivote, 'credito_interno', v_admin_id, 'Distribución administrativa de crédito indexado XAUt',
            'AIR-' || upper(substr(md5(u_id::text || clock_timestamp()::text), 1, 8)), now()
        );

        UPDATE public.profiles
           SET usdt_balance = v_new_balance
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
    v_balance numeric(18, 8);
    v_new_balance numeric(18, 8);
    v_calc_usd numeric(12, 2);
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede ejecutar extracciones administrativas.';
    END IF;

    IF array_length(p_usuario_ids, 1) IS NULL OR array_length(p_usuario_ids, 1) = 0 THEN
        RAISE EXCEPTION 'La lista de usuarios no puede estar vacía.';
    END IF;

    IF coalesce(p_monto_xaut_por_usuario, 0) <= 0 OR coalesce(p_precio_pivote, 0) <= 0 THEN
        RAISE EXCEPTION 'El monto XAUt y el precio pivote deben ser mayores a cero.';
    END IF;

    v_calc_usd := round(p_monto_xaut_por_usuario * p_precio_pivote, 2);

    FOR u_id IN SELECT DISTINCT unnest(p_usuario_ids) ORDER BY 1 LOOP
        SELECT balance_xaut INTO v_balance
          FROM public.saldos_oro
         WHERE usuario_id = u_id
         FOR UPDATE;

        IF v_balance IS NULL OR v_balance < p_monto_xaut_por_usuario THEN
            RAISE EXCEPTION 'Fondos insuficientes para extraer % XAUt del usuario %.', p_monto_xaut_por_usuario, u_id;
        END IF;

        v_new_balance := v_balance - p_monto_xaut_por_usuario;

        UPDATE public.saldos_oro
           SET balance_xaut = v_new_balance,
               updated_at = now()
         WHERE usuario_id = u_id;

        INSERT INTO public.historial_oro (
            usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut,
            precio_pivote_xaut, asset_mode, actor_id, reason, reference_code, fecha
        ) VALUES (
            u_id, 'canje', 'ajuste_admin_debito', v_calc_usd, p_monto_xaut_por_usuario, -p_monto_xaut_por_usuario,
            p_precio_pivote, 'credito_interno', v_admin_id, 'Extracción administrativa de crédito indexado XAUt',
            'DEB-' || upper(substr(md5(u_id::text || clock_timestamp()::text), 1, 8)), now()
        );

        UPDATE public.profiles
           SET usdt_balance = v_new_balance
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
    v_balance numeric(18, 8);
    v_new_balance numeric(18, 8);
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
        RAISE EXCEPTION 'Operación inválida (%). Usa credit o debit.', p_operation;
    END IF;

    IF v_mode NOT IN ('credito_interno', 'oro_custodiado', 'simulado') THEN
        RAISE EXCEPTION 'Modo de activo inválido (%).', p_asset_mode;
    END IF;

    IF v_reason IS NULL THEN
        RAISE EXCEPTION 'Se requiere un motivo auditable para todo movimiento administrativo.';
    END IF;

    IF array_length(p_usuario_ids, 1) IS NULL OR array_length(p_usuario_ids, 1) = 0 THEN
        RAISE EXCEPTION 'La lista de usuarios no puede estar vacía.';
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

        IF v_op = 'credit' THEN
            INSERT INTO public.saldos_oro (usuario_id, balance_xaut, asset_mode, updated_at)
            VALUES (u_id, p_monto_xaut, v_mode, now())
            ON CONFLICT (usuario_id)
            DO UPDATE SET
                balance_xaut = public.saldos_oro.balance_xaut + EXCLUDED.balance_xaut,
                asset_mode = v_mode,
                updated_at = now()
            RETURNING balance_xaut INTO v_new_balance;

            INSERT INTO public.historial_oro (
                usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut,
                precio_pivote_xaut, asset_mode, actor_id, reason, idempotency_key, reference_code, fecha
            ) VALUES (
                u_id, 'airdrop_mensual', 'ajuste_admin_credito', v_calc_usd, p_monto_xaut, p_monto_xaut,
                p_precio_pivote, v_mode, v_admin_id, v_reason, v_key, 'ADM-' || left(md5(v_key), 8), now()
            );
        ELSE
            SELECT balance_xaut INTO v_balance
              FROM public.saldos_oro
             WHERE usuario_id = u_id
             FOR UPDATE;

            IF v_balance IS NULL OR v_balance < p_monto_xaut THEN
                RAISE EXCEPTION 'Fondos insuficientes para debitar % XAUt del usuario %.', p_monto_xaut, u_id;
            END IF;

            v_new_balance := v_balance - p_monto_xaut;

            UPDATE public.saldos_oro
               SET balance_xaut = v_new_balance,
                   updated_at = now()
             WHERE usuario_id = u_id;

            INSERT INTO public.historial_oro (
                usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut,
                precio_pivote_xaut, asset_mode, actor_id, reason, idempotency_key, reference_code, fecha
            ) VALUES (
                u_id, 'canje', 'ajuste_admin_debito', v_calc_usd, p_monto_xaut, -p_monto_xaut,
                p_precio_pivote, v_mode, v_admin_id, v_reason, v_key, 'ADM-' || left(md5(v_key), 8), now()
            );
        END IF;

        UPDATE public.profiles
           SET usdt_balance = v_new_balance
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

-- 8. RPCs ATÓMICOS PARA USUARIOS AUTENTICADOS (TASAS EXCLUSIVAS DE SERVIDOR + BLOQUEO DE SALDOS SIMULADOS)
CREATE OR REPLACE FUNCTION public.set_official_xaut_market_rates(
    p_xaut_price_usd numeric,
    p_exchange_rate_gtq numeric,
    p_source text DEFAULT 'valor_gt_admin_verified'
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
        RAISE EXCEPTION 'Acceso denegado: solo un administrador autorizado puede actualizar las tasas oficiales.';
    END IF;

    IF coalesce(p_xaut_price_usd, 0) <= 0 OR p_xaut_price_usd > 50000 THEN
        RAISE EXCEPTION 'Precio XAUt fuera de rango permitido.';
    END IF;

    IF coalesce(p_exchange_rate_gtq, 0) < 5.0 OR p_exchange_rate_gtq > 15.0 THEN
        RAISE EXCEPTION 'Tipo de cambio GTQ fuera de rango permitido.';
    END IF;

    INSERT INTO public.wallet_market_rates (id, xaut_price_usd, exchange_rate_gtq, is_active, source, updated_at, updated_by)
    VALUES ('xaut_gtq', round(p_xaut_price_usd, 2), round(p_exchange_rate_gtq, 4), true, coalesce(nullif(trim(p_source), ''), 'valor_gt_admin_verified'), now(), (SELECT auth.uid()))
    ON CONFLICT (id)
    DO UPDATE SET
        xaut_price_usd = EXCLUDED.xaut_price_usd,
        exchange_rate_gtq = EXCLUDED.exchange_rate_gtq,
        is_active = true,
        source = EXCLUDED.source,
        updated_at = now(),
        updated_by = (SELECT auth.uid())
    RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.set_official_xaut_market_rates(numeric, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_official_xaut_market_rates(numeric, numeric, text) TO authenticated;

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
    v_sender record;
    v_receiver record;
    v_rate public.wallet_market_rates;
    v_existing public.transactions;
    v_first_id uuid;
    v_second_id uuid;
    v_sender_bal numeric(18, 8);
    v_sender_mode text;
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

    INSERT INTO public.saldos_oro (usuario_id, balance_xaut, asset_mode, updated_at)
    VALUES (v_sender_id, 0, 'credito_interno', now()), (v_receiver.id, 0, 'credito_interno', now())
    ON CONFLICT (usuario_id) DO NOTHING;

    IF v_sender_id < v_receiver.id THEN
        v_first_id := v_sender_id; v_second_id := v_receiver.id;
    ELSE
        v_first_id := v_receiver.id; v_second_id := v_sender_id;
    END IF;

    PERFORM 1 FROM public.saldos_oro WHERE usuario_id = v_first_id FOR UPDATE;
    PERFORM 1 FROM public.saldos_oro WHERE usuario_id = v_second_id FOR UPDATE;

    SELECT balance_xaut, asset_mode INTO v_sender_bal, v_sender_mode
      FROM public.saldos_oro WHERE usuario_id = v_sender_id;

    IF lower(coalesce(v_sender_mode, 'simulado')) = 'simulado' THEN
        RAISE EXCEPTION 'Operacion rechazada: un saldo simulado no puede transferirse a otra cuenta.';
    END IF;

    IF v_sender_bal < p_amount_xaut THEN
        RAISE EXCEPTION 'Fondos insuficientes: saldo disponible % XAUt, monto solicitado % XAUt.', v_sender_bal, p_amount_xaut;
    END IF;

    v_new_sender_bal := v_sender_bal - p_amount_xaut;
    v_usd := round(p_amount_xaut * v_rate.xaut_price_usd, 2);
    v_ref := 'VGT-P2P-' || upper(substr(md5(trim(p_idempotency_key) || v_sender_id::text), 1, 10));

    UPDATE public.saldos_oro SET balance_xaut = v_new_sender_bal, updated_at = now() WHERE usuario_id = v_sender_id;
    UPDATE public.saldos_oro SET balance_xaut = balance_xaut + p_amount_xaut, updated_at = now()
     WHERE usuario_id = v_receiver.id RETURNING balance_xaut INTO v_new_receiver_bal;

    PERFORM set_config('valorgt.trusted_wallet_rpc', '1', true);
    UPDATE public.profiles SET usdt_balance = v_new_sender_bal WHERE id = v_sender_id;
    UPDATE public.profiles SET usdt_balance = v_new_receiver_bal WHERE id = v_receiver.id;
    PERFORM set_config('valorgt.trusted_wallet_rpc', '0', true);

    INSERT INTO public.historial_oro (
        usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut, precio_pivote_xaut,
        asset_mode, actor_id, counterparty_id, reason, idempotency_key, reference_code, fecha
    ) VALUES (
        v_sender_id, 'canje', 'transferencia_enviada', v_usd, p_amount_xaut, -p_amount_xaut, v_rate.xaut_price_usd,
        v_sender_mode, v_sender_id, v_receiver.id, 'Transferencia interna P2P enviada a ' || v_receiver.email,
        trim(p_idempotency_key) || ':out', v_ref, now()
    ), (
        v_receiver.id, 'airdrop_mensual', 'transferencia_recibida', v_usd, p_amount_xaut, p_amount_xaut, v_rate.xaut_price_usd,
        v_sender_mode, v_sender_id, v_sender_id, 'Transferencia interna P2P recibida de ' || coalesce(v_sender.email, ''),
        trim(p_idempotency_key) || ':in', v_ref, now()
    );

    INSERT INTO public.transactions (
        sender_id, receiver_id, sender_email, receiver_email, amount, tx_hash,
        xaut_price, exchange_rate, idempotency_key, asset_mode, created_at
    ) VALUES (
        v_sender_id, v_receiver.id, coalesce(v_sender.email, ''), v_receiver.email, p_amount_xaut, v_ref,
        v_rate.xaut_price_usd, v_rate.exchange_rate_gtq, trim(p_idempotency_key), v_sender_mode, now()
    );

    RETURN jsonb_build_object(
        'reference', v_ref,
        'amount_xaut', p_amount_xaut,
        'receiver_email', v_receiver.email,
        'receiver_name', v_receiver.name,
        'new_balance_xaut', v_new_sender_bal,
        'xaut_price_usd', v_rate.xaut_price_usd,
        'exchange_rate_gtq', v_rate.exchange_rate_gtq,
        'asset_mode', v_sender_mode,
        'already_processed', false
    );
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_xaut_p2p(text, text, numeric, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_xaut_p2p(text, text, numeric, numeric, numeric) TO authenticated;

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
    v_existing public.withdrawal_requests;
    v_rate public.wallet_market_rates;
    v_bal numeric(18, 8);
    v_mode text;
    v_new_bal numeric(18, 8);
    v_gross_usd numeric(12, 2);
    v_gross_gtq numeric(12, 2);
    v_fee_gtq numeric(12, 2);
    v_net_gtq numeric(12, 2);
    v_acc text := trim(coalesce(p_account_number, ''));
    v_masked text;
    v_ref text;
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

    IF coalesce(p_amount_xaut, 0) <= 0 THEN
        RAISE EXCEPTION 'El monto XAUt a retirar debe ser mayor a cero.';
    END IF;

    IF length(v_acc) < 4 OR coalesce(trim(p_bank_name), '') = '' OR coalesce(trim(p_account_type), '') = '' THEN
        RAISE EXCEPTION 'Datos bancarios incompletos.';
    END IF;

    SELECT * INTO v_rate
      FROM public.wallet_market_rates
     WHERE id = 'xaut_gtq'
       AND is_active = true;

    IF NOT FOUND OR v_rate.xaut_price_usd <= 0 OR v_rate.exchange_rate_gtq <= 0 THEN
        RAISE EXCEPTION 'Las tasas oficiales de liquidacion no estan disponibles en el servidor. Intenta mas tarde.';
    END IF;

    SELECT balance_xaut, asset_mode INTO v_bal, v_mode
      FROM public.saldos_oro
     WHERE usuario_id = v_uid
     FOR UPDATE;

    IF lower(coalesce(v_mode, 'simulado')) = 'simulado' OR lower(coalesce(v_mode, '')) NOT IN ('credito_interno', 'oro_custodiado') THEN
        RAISE EXCEPTION 'Operacion rechazada: un saldo simulado o no verificable no puede retirarse a cuenta bancaria.';
    END IF;

    IF v_bal IS NULL OR v_bal < p_amount_xaut THEN
        RAISE EXCEPTION 'Fondos insuficientes: saldo disponible % XAUt, solicitado % XAUt.', coalesce(v_bal, 0), p_amount_xaut;
    END IF;

    v_gross_usd := round(p_amount_xaut * v_rate.xaut_price_usd, 2);
    v_gross_gtq := round(v_gross_usd * v_rate.exchange_rate_gtq, 2);
    v_fee_gtq := round(v_gross_gtq * 0.04, 2);
    v_net_gtq := round(v_gross_gtq - v_fee_gtq, 2);

    IF v_net_gtq < 100.00 THEN
        RAISE EXCEPTION 'Retiro minimo no alcanzado: el monto neto (Q%) calculado con tasa oficial del servidor debe ser al menos Q100.00.', v_net_gtq;
    END IF;

    v_new_bal := v_bal - p_amount_xaut;
    v_masked := '****' || right(v_acc, 4);
    v_ref := 'WTH-' || upper(substr(md5(trim(p_idempotency_key) || v_uid::text), 1, 8));

    UPDATE public.saldos_oro SET balance_xaut = v_new_bal, updated_at = now() WHERE usuario_id = v_uid;

    PERFORM set_config('valorgt.trusted_wallet_rpc', '1', true);
    UPDATE public.profiles SET usdt_balance = v_new_bal WHERE id = v_uid;
    PERFORM set_config('valorgt.trusted_wallet_rpc', '0', true);

    INSERT INTO public.historial_oro (
        usuario_id, tipo, movement_type, monto_usd, monto_xaut, delta_xaut, precio_pivote_xaut,
        asset_mode, actor_id, reason, idempotency_key, reference_code, fecha
    ) VALUES (
        v_uid, 'canje', 'retiro_solicitado', v_gross_usd, p_amount_xaut, -p_amount_xaut, v_rate.xaut_price_usd,
        v_mode, v_uid, 'Solicitud de retiro bancario (' || trim(p_bank_name) || ' ' || v_masked || ')',
        trim(p_idempotency_key) || ':wth', v_ref, now()
    );

    INSERT INTO public.withdrawal_requests (
        id, usuario_id, bank_name, account_number_masked, account_number, account_type,
        amount_xaut, xaut_price_usd, exchange_rate, gross_gtq, fee_gtq, net_gtq,
        asset_mode, rate_source, status, idempotency_key, created_at
    ) VALUES (
        v_ref, v_uid, trim(p_bank_name), v_masked, v_acc, trim(p_account_type),
        p_amount_xaut, v_rate.xaut_price_usd, v_rate.exchange_rate_gtq, v_gross_gtq, v_fee_gtq, v_net_gtq,
        v_mode, v_rate.source, 'pendiente', trim(p_idempotency_key), now()
    )
    RETURNING * INTO v_result;

    RETURN v_result;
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

    UPDATE public.saldos_oro
       SET balance_xaut = balance_xaut + v_wth.amount_xaut,
           updated_at = v_now
     WHERE usuario_id = v_wth.usuario_id
     RETURNING balance_xaut INTO v_new_bal;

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
        'id', v_wth.id, 'status', 'rechazado', 'refunded_xaut', v_wth.amount_xaut,
        'new_balance_xaut', v_new_bal, 'already_processed', false, 'reviewed_at', v_now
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
    v_mode text := 'credito_interno';
    v_ledger_sum numeric(18, 8) := 0;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autenticacion requerida.';
    END IF;

    SELECT coalesce(balance_xaut, 0), coalesce(asset_mode, 'credito_interno')
      INTO v_bal, v_mode
      FROM public.saldos_oro
     WHERE usuario_id = v_uid;

    SELECT coalesce(sum(coalesce(delta_xaut, CASE WHEN tipo = 'canje' THEN -monto_xaut ELSE monto_xaut END)), 0)
      INTO v_ledger_sum
      FROM public.historial_oro
     WHERE usuario_id = v_uid;

    RETURN jsonb_build_object(
        'usuario_id', v_uid,
        'balance_xaut', coalesce(v_bal, 0),
        'ledger_sum_xaut', v_ledger_sum,
        'reconciled', (coalesce(v_bal, 0) = v_ledger_sum),
        'asset_mode', coalesce(v_mode, 'credito_interno')
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_xaut_wallet_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_xaut_wallet_summary() TO authenticated;
