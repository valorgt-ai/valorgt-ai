-- ============================================================================
-- VALORGT AI — ENDURECIMIENTO DE PAGOS, COMPROBANTES PRIVADOS Y RLS (2026)
-- ============================================================================
-- Protege:
-- 1. Comprobantes en bucket privado 'payment-receipts' (solo dueño y admin).
-- 2. Datos personales en 'profiles' y 'payment_requests' con RLS estricto.
-- 3. Directorio público mínimo (get_public_agent_directory) solo con agentes
--    comerciales activos autorizados (sin PII, inversionistas ni propietarios).
-- 4. Validación de importes oficiales en el servidor (Pro Q235/$30, Premium Q505/$65, Anual -15%).
-- 5. Triggers SECURITY INVOKER (sin bypass por current_user = 'postgres') que
--    impiden a cuentas estándar alterar rol, plan, estado, saldo o vigencia.
-- 6. Verificación de titularidad y existencia real del comprobante en storage.objects.
-- 7. Aprobación estrictamente idempotente: una segunda aprobación jamás altera la vigencia.
-- ============================================================================

-- 1. EXTENSIÓN DE COLUMNAS E ÍNDICES (IDEMPOTENTE)
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS subscription_started_at timestamptz,
    ADD COLUMN IF NOT EXISTS subscription_expires_at timestamptz,
    ADD COLUMN IF NOT EXISTS last_payment_approved_at timestamptz;

ALTER TABLE public.payment_requests
    ADD COLUMN IF NOT EXISTS receipt_path text,
    ADD COLUMN IF NOT EXISTS bank_reference text,
    ADD COLUMN IF NOT EXISTS currency text DEFAULT 'GTQ',
    ADD COLUMN IF NOT EXISTS promo_code text,
    ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
    ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES auth.users(id),
    ADD COLUMN IF NOT EXISTS admin_notes text;

CREATE INDEX IF NOT EXISTS idx_payment_requests_client_ts
    ON public.payment_requests (client_id, "timestamp" DESC);

CREATE INDEX IF NOT EXISTS idx_payment_requests_reviewed_by
    ON public.payment_requests (reviewed_by)
    WHERE reviewed_by IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_requests_receipt_path_active
    ON public.payment_requests (receipt_path)
    WHERE receipt_path IS NOT NULL
      AND trim(receipt_path) <> ''
      AND lower(coalesce(status, '')) <> 'rechazado';

-- 2. HELPER DE ADMINISTRADOR VALORGT (SECURITY DEFINER + SEARCH_PATH FIJO)
CREATE OR REPLACE FUNCTION public.is_valorgt_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid uuid := (SELECT auth.uid());
    v_email text;
    v_role text;
BEGIN
    IF v_uid IS NULL THEN
        RETURN false;
    END IF;

    v_email := lower(coalesce((SELECT auth.jwt()) ->> 'email', ''));
    IF v_email IN (
        'admin@valorgt.com',
        'sgalindo@outlook.com',
        'sgalindo@valorgt.com',
        'valorgt.ai@gmail.com'
    ) THEN
        RETURN true;
    END IF;

    SELECT lower(coalesce(role, ''))
      INTO v_role
      FROM public.profiles
     WHERE id = v_uid;

    RETURN v_role = 'admin';
END;
$$;

REVOKE ALL ON FUNCTION public.is_valorgt_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_valorgt_admin() TO authenticated, service_role;

-- 3. CALCULADORA OFICIAL DE PRECIOS EN EL SERVIDOR (ÚNICA FUENTE DE VERDAD)
CREATE OR REPLACE FUNCTION public.calculate_official_plan_price(
    p_plan_key text,
    p_months integer,
    p_promo_code text DEFAULT NULL
)
RETURNS TABLE (
    canonical_plan text,
    safe_months integer,
    discount_rate numeric,
    total_gtq numeric(10, 2),
    total_usd numeric(10, 2)
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
    v_key text := lower(trim(coalesce(p_plan_key, '')));
    v_months integer := coalesce(p_months, 1);
    v_base_gtq numeric(10, 2);
    v_base_usd numeric(10, 2);
    v_disc numeric(5, 2) := 0.00;
BEGIN
    IF v_months NOT IN (1, 12) THEN
        RAISE EXCEPTION 'Ciclo de facturación inválido (%). Solo se permite 1 o 12 meses.', v_months;
    END IF;

    IF v_key IN ('pro', 'basico') THEN
        canonical_plan := 'pro';
        v_base_gtq := 235.00;
        v_base_usd := 30.00;
    ELSIF v_key IN ('premium', 'vip') THEN
        canonical_plan := CASE WHEN v_key = 'vip' THEN 'vip' ELSE 'premium' END;
        IF v_key = 'vip' AND upper(trim(coalesce(p_promo_code, ''))) = 'VGT-0626' THEN
            v_base_gtq := 250.00;
            v_base_usd := 32.00;
        ELSE
            v_base_gtq := 505.00;
            v_base_usd := 65.00;
        END IF;
    ELSIF v_key = 'ad' THEN
        canonical_plan := 'ad';
        v_months := 1;
        v_base_gtq := 450.00;
        v_base_usd := 58.00;
    ELSE
        RAISE EXCEPTION 'Plan no reconocido: %', p_plan_key;
    END IF;

    IF v_months = 12 AND canonical_plan <> 'ad' THEN
        v_disc := 0.15;
    END IF;

    safe_months := v_months;
    discount_rate := v_disc;
    total_gtq := round((v_base_gtq * v_months) * (1 - v_disc), 2);
    total_usd := round((v_base_usd * v_months) * (1 - v_disc), 2);
    RETURN NEXT;
END;
$$;

-- 4. BUCKET PRIVADO DE STORAGE PARA COMPROBANTES DE TRANSFERENCIA
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'payment-receipts',
    'payment-receipts',
    false,
    8388608,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 8388608,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

DROP POLICY IF EXISTS "payment_receipts_owner_insert" ON storage.objects;
DROP POLICY IF EXISTS "payment_receipts_owner_update" ON storage.objects;
DROP POLICY IF EXISTS "payment_receipts_owner_or_admin_select" ON storage.objects;
DROP POLICY IF EXISTS "payment_receipts_admin_delete" ON storage.objects;

CREATE POLICY "payment_receipts_owner_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'payment-receipts'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

CREATE OR REPLACE FUNCTION public.is_receipt_locked(p_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
          FROM public.payment_requests pr
         WHERE pr.receipt_path = p_path
           AND lower(coalesce(pr.status, '')) = 'aprobado'
    );
$$;

REVOKE ALL ON FUNCTION public.is_receipt_locked(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_receipt_locked(text) TO authenticated, service_role;

CREATE POLICY "payment_receipts_owner_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (
    bucket_id = 'payment-receipts'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND NOT public.is_receipt_locked(name)
)
WITH CHECK (
    bucket_id = 'payment-receipts'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND NOT public.is_receipt_locked(name)
);

CREATE POLICY "payment_receipts_owner_or_admin_select"
ON storage.objects FOR SELECT
TO authenticated
USING (
    bucket_id = 'payment-receipts'
    AND (
        (storage.foldername(name))[1] = (SELECT auth.uid())::text
        OR public.is_valorgt_admin()
    )
);

CREATE POLICY "payment_receipts_admin_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'payment-receipts'
    AND public.is_valorgt_admin()
);

-- 5. RLS ESTRICTO EN PUBLIC.PAYMENT_REQUESTS (SOLO DUEÑO Y ADMIN)
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol record;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'payment_requests'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.payment_requests', pol.policyname);
    END LOOP;
END $$;

CREATE POLICY "payment_requests_select_owner_or_admin"
ON public.payment_requests FOR SELECT
TO authenticated
USING (
    client_id = (SELECT auth.uid())
    OR public.is_valorgt_admin()
);

CREATE POLICY "payment_requests_insert_owner_pending"
ON public.payment_requests FOR INSERT
TO authenticated
WITH CHECK (
    client_id = (SELECT auth.uid())
    AND lower(coalesce(status, 'pendiente')) = 'pendiente'
);

CREATE POLICY "payment_requests_update_admin_only"
ON public.payment_requests FOR UPDATE
TO authenticated
USING (public.is_valorgt_admin())
WITH CHECK (public.is_valorgt_admin());

CREATE POLICY "payment_requests_delete_admin_only"
ON public.payment_requests FOR DELETE
TO authenticated
USING (public.is_valorgt_admin());

-- TRIGGER DE INTEGRIDAD EN PAYMENT_REQUESTS (SECURITY INVOKER + VERIFICACIÓN DE STORAGE)
CREATE OR REPLACE FUNCTION public.enforce_payment_request_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, storage
AS $$
DECLARE
    v_uid uuid := (SELECT auth.uid());
    v_is_admin boolean := public.is_valorgt_admin();
    v_is_db_admin boolean := (current_user IN ('postgres', 'service_role', 'supabase_admin') AND v_uid IS NULL);
    v_is_trusted_rpc boolean := (
        current_user IN ('postgres', 'service_role', 'supabase_admin')
        AND current_setting('valorgt.trusted_payment_rpc', true) = '1'
    );
    v_price record;
    v_clean_path text;
    v_receipt_exists boolean;
BEGIN
    IF TG_OP = 'INSERT' THEN
        SELECT * INTO v_price
          FROM public.calculate_official_plan_price(NEW.plan_key, NEW.months, NEW.promo_code);

        NEW.plan_key := v_price.canonical_plan;
        NEW.months := v_price.safe_months;
        NEW.total_gtq := v_price.total_gtq;
        NEW.total_usd := v_price.total_usd;

        IF NOT (v_is_admin OR v_is_db_admin) THEN
            IF v_uid IS NULL THEN
                RAISE EXCEPTION 'Debes iniciar sesión para registrar una solicitud de pago.';
            END IF;

            NEW.client_id := v_uid;
            NEW.status := 'pendiente';
            NEW.reviewed_at := NULL;
            NEW.reviewed_by := NULL;
            NEW.admin_notes := NULL;

            v_clean_path := trim(coalesce(NEW.receipt_path, ''));
            IF v_clean_path = '' OR left(v_clean_path, 1) = '/' OR position('..' in v_clean_path) > 0 THEN
                RAISE EXCEPTION 'Ruta de comprobante inválida.';
            END IF;

            IF (storage.foldername(v_clean_path))[1] IS DISTINCT FROM v_uid::text THEN
                RAISE EXCEPTION 'El comprobante debe pertenecer exclusivamente a la carpeta privada del titular.';
            END IF;

            SELECT EXISTS (
                SELECT 1
                  FROM storage.objects o
                 WHERE o.bucket_id = 'payment-receipts'
                   AND o.name = v_clean_path
                   AND (storage.foldername(o.name))[1] = v_uid::text
                   AND (o.owner = v_uid OR o.owner_id = v_uid::text)
            ) INTO v_receipt_exists;

            IF NOT v_receipt_exists THEN
                RAISE EXCEPTION 'El comprobante no existe en el almacenamiento privado (payment-receipts) o no pertenece al titular.';
            END IF;

            IF EXISTS (
                SELECT 1
                  FROM public.payment_requests pr
                 WHERE pr.receipt_path = v_clean_path
                   AND pr.id IS DISTINCT FROM NEW.id
                   AND lower(coalesce(pr.status, '')) <> 'rechazado'
            ) THEN
                RAISE EXCEPTION 'Este comprobante ya fue utilizado en otra solicitud de pago y no puede reutilizarse.';
            END IF;

            NEW.receipt_path := v_clean_path;
            NEW.receipt := 'storage://payment-receipts/' || v_clean_path;
        END IF;

        IF NEW."timestamp" IS NULL THEN
            NEW."timestamp" := now();
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NOT (v_is_admin OR v_is_db_admin OR v_is_trusted_rpc) THEN
            RAISE EXCEPTION 'Solo un administrador autorizado puede modificar solicitudes de pago.';
        END IF;

        IF NOT v_is_db_admin AND lower(coalesce(OLD.status, '')) <> 'pendiente' THEN
            RAISE EXCEPTION 'La solicitud % ya fue procesada (estado: %) y es inmutable.', OLD.id, OLD.status;
        END IF;

        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_payment_request_integrity ON public.payment_requests;
CREATE TRIGGER trg_enforce_payment_request_integrity
    BEFORE INSERT OR UPDATE ON public.payment_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_payment_request_integrity();

REVOKE ALL ON FUNCTION public.enforce_payment_request_integrity() FROM PUBLIC, anon, authenticated;

-- 6. RLS ESTRICTO Y PROTECCIÓN REAL DE PERFILES (SECURITY INVOKER — SIN BYPASS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol record;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'profiles'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.profiles', pol.policyname);
    END LOOP;
END $$;

CREATE POLICY "profiles_select_owner_or_admin"
ON public.profiles FOR SELECT
TO authenticated
USING (
    id = (SELECT auth.uid())
    OR public.is_valorgt_admin()
);

CREATE POLICY "profiles_insert_owner"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY "profiles_update_owner_or_admin"
ON public.profiles FOR UPDATE
TO authenticated
USING (
    id = (SELECT auth.uid())
    OR public.is_valorgt_admin()
)
WITH CHECK (
    id = (SELECT auth.uid())
    OR public.is_valorgt_admin()
);

CREATE POLICY "profiles_delete_admin_only"
ON public.profiles FOR DELETE
TO authenticated
USING (public.is_valorgt_admin());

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
        -- Permitir únicamente a RPCs confiables de billetera sincronizar usdt_balance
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

DROP TRIGGER IF EXISTS trg_protect_profile_membership ON public.profiles;
CREATE TRIGGER trg_protect_profile_membership
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_profile_membership();

REVOKE ALL ON FUNCTION public.protect_profile_membership() FROM PUBLIC, anon, authenticated;

-- Directorio público mínimo: expone ÚNICAMENTE agentes comerciales activos autorizados (sin PII)
DROP VIEW IF EXISTS public.public_agent_profiles;

CREATE OR REPLACE FUNCTION public.get_public_agent_directory()
RETURNS TABLE (
    id uuid,
    name text,
    company text,
    role text,
    status text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT p.id, p.name, p.company, 'agente'::text AS role, 'activo'::text AS status
    FROM public.profiles p
    WHERE lower(coalesce(p.role, '')) = 'agente'
      AND lower(coalesce(p.status, '')) = 'activo';
$$;

REVOKE ALL ON FUNCTION public.get_public_agent_directory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_agent_directory() TO anon, authenticated;

-- 7. RPC IDEMPOTENTE DE ENVÍO DE COMPROBANTE (VALIDA TITULARIDAD, STORAGE PRIVADO Y PRECIO)
CREATE OR REPLACE FUNCTION public.submit_payment_request(
    p_request_id text,
    p_plan_key text,
    p_months integer,
    p_concept text,
    p_receipt text,
    p_receipt_path text DEFAULT NULL,
    p_bank_reference text DEFAULT NULL,
    p_currency text DEFAULT 'GTQ',
    p_promo_code text DEFAULT NULL
)
RETURNS public.payment_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
    v_uid uuid := (SELECT auth.uid());
    v_profile record;
    v_price record;
    v_existing public.payment_requests;
    v_result public.payment_requests;
    v_clean_path text;
    v_canonical_receipt text;
    v_receipt_exists boolean;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión para enviar un comprobante de pago.';
    END IF;

    IF coalesce(trim(p_request_id), '') = '' THEN
        RAISE EXCEPTION 'Se requiere un identificador único de solicitud.';
    END IF;

    v_clean_path := trim(coalesce(p_receipt_path, ''));
    IF v_clean_path = '' AND coalesce(p_receipt, '') LIKE 'storage://payment-receipts/%' THEN
        v_clean_path := substr(p_receipt, length('storage://payment-receipts/') + 1);
    END IF;

    IF v_clean_path = '' OR left(v_clean_path, 1) = '/' OR position('..' in v_clean_path) > 0 THEN
        RAISE EXCEPTION 'Debes subir el comprobante al almacenamiento privado antes de registrar la solicitud.';
    END IF;

    IF (storage.foldername(v_clean_path))[1] IS DISTINCT FROM v_uid::text THEN
        RAISE EXCEPTION 'Acceso denegado: el comprobante no pertenece al usuario titular autenticado.';
    END IF;

    SELECT EXISTS (
        SELECT 1
          FROM storage.objects o
         WHERE o.bucket_id = 'payment-receipts'
           AND o.name = v_clean_path
           AND (storage.foldername(o.name))[1] = v_uid::text
           AND (o.owner = v_uid OR o.owner_id = v_uid::text)
    ) INTO v_receipt_exists;

    IF NOT v_receipt_exists THEN
        RAISE EXCEPTION 'El archivo del comprobante no existe en el bucket privado payment-receipts o no pertenece al titular.';
    END IF;

    IF EXISTS (
        SELECT 1
          FROM public.payment_requests pr
         WHERE pr.receipt_path = v_clean_path
           AND pr.id IS DISTINCT FROM p_request_id
           AND lower(coalesce(pr.status, '')) <> 'rechazado'
    ) THEN
        RAISE EXCEPTION 'Este comprobante ya fue utilizado para acreditar otro pago y no puede reutilizarse.';
    END IF;

    v_canonical_receipt := 'storage://payment-receipts/' || v_clean_path;

    SELECT id, name, email INTO v_profile
      FROM public.profiles
     WHERE id = v_uid;

    SELECT * INTO v_price
      FROM public.calculate_official_plan_price(p_plan_key, p_months, p_promo_code);

    SELECT * INTO v_existing
      FROM public.payment_requests
     WHERE id = p_request_id
     FOR UPDATE;

    IF FOUND THEN
        IF v_existing.client_id IS DISTINCT FROM v_uid THEN
            RAISE EXCEPTION 'El código de transacción pertenece a otro usuario.';
        END IF;
        IF lower(coalesce(v_existing.status, '')) <> 'pendiente' THEN
            RETURN v_existing;
        END IF;

        PERFORM set_config('valorgt.trusted_payment_rpc', '1', true);

        UPDATE public.payment_requests
           SET concept = coalesce(nullif(trim(p_concept), ''), v_existing.concept),
               plan_key = v_price.canonical_plan,
               months = v_price.safe_months,
               total_gtq = v_price.total_gtq,
               total_usd = v_price.total_usd,
               receipt = v_canonical_receipt,
               receipt_path = v_clean_path,
               bank_reference = coalesce(nullif(trim(p_bank_reference), ''), v_existing.bank_reference),
               currency = coalesce(nullif(trim(p_currency), ''), 'GTQ'),
               promo_code = p_promo_code,
               "timestamp" = now()
         WHERE id = p_request_id
           AND client_id = v_uid
           AND lower(status) = 'pendiente'
         RETURNING * INTO v_result;

        RETURN v_result;
    END IF;

    INSERT INTO public.payment_requests (
        id,
        client_id,
        client_name,
        client_email,
        concept,
        plan_key,
        months,
        total_usd,
        total_gtq,
        receipt,
        receipt_path,
        bank_reference,
        currency,
        promo_code,
        status,
        "timestamp"
    ) VALUES (
        p_request_id,
        v_uid,
        coalesce(v_profile.name, 'Socio ValorGT'),
        coalesce(v_profile.email, (SELECT auth.jwt()) ->> 'email', ''),
        coalesce(nullif(trim(p_concept), ''), 'Suscripción ValorGT'),
        v_price.canonical_plan,
        v_price.safe_months,
        v_price.total_usd,
        v_price.total_gtq,
        v_canonical_receipt,
        v_clean_path,
        nullif(trim(p_bank_reference), ''),
        coalesce(nullif(trim(p_currency), ''), 'GTQ'),
        p_promo_code,
        'pendiente',
        now()
    )
    RETURNING * INTO v_result;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_payment_request(text, text, integer, text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_payment_request(text, text, integer, text, text, text, text, text, text) TO authenticated;

-- 8. RPC DE APROBACIÓN / RECHAZO ESTRICTAMENTE IDEMPOTENTE (SOLO ADMINISTRADORES)
CREATE OR REPLACE FUNCTION public.approve_payment_request(
    p_request_id text,
    p_approve boolean DEFAULT true,
    p_admin_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
    v_req public.payment_requests;
    v_profile record;
    v_now timestamptz := now();
    v_expires timestamptz;
    v_plan_label text;
    v_cycle text;
    v_receipt_exists boolean;
BEGIN
    IF NOT public.is_valorgt_admin() THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador de ValorGT puede aprobar o rechazar pagos.';
    END IF;

    SELECT * INTO v_req
      FROM public.payment_requests
     WHERE id = p_request_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Solicitud de pago % no encontrada.', p_request_id;
    END IF;

    IF lower(coalesce(v_req.status, '')) = 'aprobado' THEN
        IF NOT p_approve THEN
            RAISE EXCEPTION 'La solicitud % ya fue aprobada previamente y no puede rechazarse.', p_request_id;
        END IF;

        SELECT plan, billing_period, subscription_started_at, subscription_expires_at
          INTO v_profile
          FROM public.profiles
         WHERE id = v_req.client_id;

        RETURN jsonb_build_object(
            'id', p_request_id,
            'status', 'aprobado',
            'already_processed', true,
            'plan', v_profile.plan,
            'billing_period', v_profile.billing_period,
            'subscription_started_at', v_profile.subscription_started_at,
            'subscription_expires_at', v_profile.subscription_expires_at,
            'reviewed_at', v_req.reviewed_at
        );
    END IF;

    IF lower(coalesce(v_req.status, '')) <> 'pendiente' THEN
        RAISE EXCEPTION 'La solicitud % ya fue procesada (estado: %) y no puede volver a modificarse.', p_request_id, v_req.status;
    END IF;

    IF NOT p_approve THEN
        UPDATE public.payment_requests
           SET status = 'rechazado',
               reviewed_at = v_now,
               reviewed_by = (SELECT auth.uid()),
               admin_notes = coalesce(nullif(trim(p_admin_notes), ''), 'Comprobante rechazado por administración')
         WHERE id = p_request_id;

        RETURN jsonb_build_object(
            'id', p_request_id,
            'status', 'rechazado',
            'already_processed', false,
            'reviewed_at', v_now
        );
    END IF;

    IF coalesce(trim(v_req.receipt_path), '') <> '' THEN
        SELECT EXISTS (
            SELECT 1
              FROM storage.objects o
             WHERE o.bucket_id = 'payment-receipts'
               AND o.name = v_req.receipt_path
               AND (storage.foldername(o.name))[1] = v_req.client_id::text
        ) INTO v_receipt_exists;

        IF NOT v_receipt_exists THEN
            RAISE EXCEPTION 'No se puede aprobar %: el comprobante privado del titular no existe en payment-receipts.', p_request_id;
        END IF;

        IF EXISTS (
            SELECT 1
              FROM public.payment_requests pr
             WHERE pr.receipt_path = v_req.receipt_path
               AND pr.id IS DISTINCT FROM p_request_id
               AND lower(coalesce(pr.status, '')) = 'aprobado'
        ) THEN
            RAISE EXCEPTION 'No se puede aprobar %: este comprobante ya fue acreditado en otra transacción aprobada.', p_request_id;
        END IF;
    END IF;

    v_cycle := CASE WHEN coalesce(v_req.months, 1) >= 12 THEN 'anual' ELSE 'mensual' END;
    v_plan_label := CASE lower(coalesce(v_req.plan_key, 'pro'))
        WHEN 'premium' THEN 'Premium'
        WHEN 'vip' THEN 'VIP'
        ELSE 'Pro'
    END;

    SELECT status, subscription_started_at, subscription_expires_at
      INTO v_profile
      FROM public.profiles
     WHERE id = v_req.client_id
     FOR UPDATE;

    IF lower(coalesce(v_profile.status, '')) = 'activo'
       AND v_profile.subscription_expires_at IS NOT NULL
       AND v_profile.subscription_expires_at > v_now
    THEN
        v_expires := v_profile.subscription_expires_at + make_interval(months => greatest(coalesce(v_req.months, 1), 1));
        v_profile.subscription_started_at := coalesce(v_profile.subscription_started_at, v_now);
    ELSE
        v_expires := v_now + make_interval(months => greatest(coalesce(v_req.months, 1), 1));
        v_profile.subscription_started_at := v_now;
    END IF;

    UPDATE public.payment_requests
       SET status = 'aprobado',
           reviewed_at = v_now,
           reviewed_by = (SELECT auth.uid()),
           admin_notes = coalesce(nullif(trim(p_admin_notes), ''), 'Pago validado y aprobado por administración ValorGT')
     WHERE id = p_request_id;

    IF lower(coalesce(v_req.plan_key, '')) <> 'ad' THEN
        UPDATE public.profiles
           SET status = 'activo',
               plan = v_plan_label,
               billing_period = v_cycle,
               subscription_started_at = v_profile.subscription_started_at,
               subscription_expires_at = v_expires,
               last_payment_approved_at = v_now
         WHERE id = v_req.client_id;
    END IF;

    RETURN jsonb_build_object(
        'id', p_request_id,
        'status', 'aprobado',
        'already_processed', false,
        'plan', v_plan_label,
        'billing_period', v_cycle,
        'subscription_started_at', v_profile.subscription_started_at,
        'subscription_expires_at', v_expires,
        'reviewed_at', v_now
    );
END;
$$;

REVOKE ALL ON FUNCTION public.approve_payment_request(text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_payment_request(text, boolean, text) TO authenticated;
