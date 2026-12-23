-- ============================================================================
-- VALORGT AI — SUITE REPRODUCIBLE DE PRUEBAS DE SEGURIDAD (MEMBRESÍAS + XAUt)
-- ============================================================================
-- Uso:
--   Ejecutar en Supabase SQL Editor después de aplicar:
--     1. supabase_payment_security_hardening.sql
--     2. supabase_xaut_wallet_hardening.sql
--
-- Seguridad de ejecución:
--   - NO contiene datos personales, contraseñas ni claves privadas.
--   - Se ejecuta dentro de un bloque que finaliza con RAISE EXCEPTION para
--     forzar ROLLBACK automático: NO deja registros de prueba en producción.
--   - Si alguna aserción falla, informa exactamente qué verificación falló.
-- ============================================================================

DO $$
DECLARE
    v_user_a record;
    v_user_b record;
    v_admin record;
    v_res jsonb := '{}'::jsonb;
    v_failed_keys text[];
    v_cnt integer;
    v_ok boolean;
    v_path_a text;
    v_path_renew text;
    v_exp_12m timestamptz;
    v_exp_renew timestamptz;
    v_exp_apr2 timestamptz;
    v_apr2 jsonb;
    v_adm1 jsonb;
    v_adm2 jsonb;
    v_p2p1 jsonb;
    v_p2p2 jsonb;
    v_wth1 public.withdrawal_requests;
    v_wth2 public.withdrawal_requests;
    v_proc1 jsonb;
    v_proc2 jsonb;
    v_sum_a jsonb;
    v_sum_b jsonb;
    v_del_rows integer;
BEGIN
    -- ------------------------------------------------------------------------
    -- 0. VERIFICACIONES ESTRUCTURALES (RLS, INVOKER, PERMISOS, CONCILIACIÓN)
    -- ------------------------------------------------------------------------
    SELECT count(*) INTO v_cnt
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname IN ('profiles','payment_requests','saldos_oro','historial_oro','transactions','withdrawal_requests','wallet_market_rates')
       AND c.relrowsecurity = true;
    v_res := v_res || jsonb_build_object('all_7_tables_have_rls_enabled', (v_cnt = 7));

    SELECT count(*) INTO v_cnt
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('protect_profile_membership','enforce_payment_request_integrity','block_ledger_mutation')
       AND p.prosecdef = false;
    v_res := v_res || jsonb_build_object('all_3_triggers_are_security_invoker', (v_cnt = 3));

    SELECT count(*) INTO v_cnt
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN (
           'is_valorgt_admin','is_receipt_locked','submit_payment_request','approve_payment_request',
           'distribuir_airdrop_oro','extraer_oro','admin_adjust_xaut_wallet','set_official_xaut_market_rates',
           'transfer_xaut_p2p','request_xaut_withdrawal','process_xaut_withdrawal','get_my_xaut_wallet_summary'
       )
       AND (p.proconfig IS NULL OR has_function_privilege('anon', p.oid, 'EXECUTE'));
    v_res := v_res || jsonb_build_object('zero_anon_exec_and_fixed_search_path', (v_cnt = 0));

    SELECT count(*) INTO v_cnt
      FROM public.profiles p
      LEFT JOIN public.saldos_oro s ON s.usuario_id = p.id
      LEFT JOIN (
          SELECT usuario_id, coalesce(sum(coalesce(delta_xaut, CASE WHEN tipo='canje' THEN -monto_xaut ELSE monto_xaut END)), 0) AS net
            FROM public.historial_oro GROUP BY usuario_id
      ) h ON h.usuario_id = p.id
     WHERE coalesce(p.usdt_balance, 0) <> coalesce(s.balance_xaut, 0)
        OR coalesce(s.balance_xaut, 0) <> coalesce(h.net, 0);
    v_res := v_res || jsonb_build_object('prod_wallet_100pct_reconciled', (v_cnt = 0));

    SELECT count(*) INTO v_cnt FROM public.get_public_agent_directory() WHERE lower(role) <> 'agente';
    v_res := v_res || jsonb_build_object('public_directory_only_active_agents', (v_cnt = 0));

    -- Descubrir dinámicamente 2 cuentas estándar y 1 cuenta admin existentes (sin hardcodear datos personales)
    SELECT p.id, p.email INTO v_user_a
      FROM public.profiles p
     WHERE lower(coalesce(p.role, '')) <> 'admin'
       AND lower(p.email) NOT IN ('admin@valorgt.com','sgalindo@outlook.com','sgalindo@valorgt.com','valorgt.ai@gmail.com')
     ORDER BY p.created_at ASC
     LIMIT 1;

    SELECT p.id, p.email INTO v_user_b
      FROM public.profiles p
     WHERE p.id <> v_user_a.id
       AND lower(coalesce(p.role, '')) <> 'admin'
       AND lower(p.email) NOT IN ('admin@valorgt.com','sgalindo@outlook.com','sgalindo@valorgt.com','valorgt.ai@gmail.com')
     ORDER BY p.created_at ASC
     LIMIT 1;

    SELECT u.id, u.email INTO v_admin
      FROM auth.users u
     WHERE lower(u.email) IN ('admin@valorgt.com','sgalindo@outlook.com','sgalindo@valorgt.com','valorgt.ai@gmail.com')
        OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id AND lower(coalesce(p.role,'')) = 'admin')
     ORDER BY u.created_at ASC
     LIMIT 1;

    IF v_user_a.id IS NULL OR v_user_b.id IS NULL OR v_admin.id IS NULL THEN
        RAISE EXCEPTION 'Se requieren al menos 2 perfiles estándar y 1 cuenta admin en auth.users para ejecutar las pruebas dinámicas. Estructurales: %', v_res::text;
    END IF;

    -- ------------------------------------------------------------------------
    -- SUITE A: MEMBRESÍAS, PERFILES Y COMPROBANTES PRIVADOS
    -- ------------------------------------------------------------------------
    v_path_a := v_user_a.id::text || '/TXN-REPRO-ANNUAL.jpg';
    v_path_renew := v_user_a.id::text || '/TXN-REPRO-RENEW.jpg';

    INSERT INTO storage.objects (bucket_id, name, owner, owner_id, metadata)
    VALUES ('payment-receipts', v_path_a, v_user_a.id, v_user_a.id::text, '{"mimetype":"image/jpeg"}'::jsonb);

    -- A1. Usuario estándar no puede alterar rol, plan, estado ni saldo en profiles
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';

    BEGIN UPDATE public.profiles SET role = 'admin' WHERE id = v_user_a.id; v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('profile_block_role_escalation', v_ok);

    BEGIN UPDATE public.profiles SET plan = 'VIP' WHERE id = v_user_a.id; v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('profile_block_plan_change', v_ok);

    BEGIN UPDATE public.profiles SET status = CASE WHEN lower(status)='activo' THEN 'pendiente' ELSE 'activo' END WHERE id = v_user_a.id; v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('profile_block_status_change', v_ok);

    BEGIN PERFORM set_config('valorgt.trusted_wallet_rpc', '1', true); UPDATE public.profiles SET usdt_balance = coalesce(usdt_balance, 0) + 99 WHERE id = v_user_a.id; v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('profile_block_balance_and_guc_spoof', v_ok);

    -- A2. Comprobante inexistente o ajeno rechazado; comprobante válido del titular aceptado e idempotente
    BEGIN PERFORM public.submit_payment_request('TXN-REPRO-MISSING', 'pro', 12, 'Test', 'x', v_user_a.id::text || '/missing.jpg', NULL, 'GTQ', NULL); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('receipt_missing_storage_blocked', v_ok);

    BEGIN PERFORM public.submit_payment_request('TXN-REPRO-FOREIGN', 'pro', 12, 'Test', 'x', v_user_b.id::text || '/foreign.jpg', NULL, 'GTQ', NULL); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('receipt_foreign_folder_blocked', v_ok);

    PERFORM public.submit_payment_request('TXN-REPRO-ANNUAL', 'pro', 12, 'Suscripción Plan Pro Anual', 'ignored', v_path_a, 'BI-REPRO-01', 'GTQ', NULL);
    PERFORM public.submit_payment_request('TXN-REPRO-ANNUAL', 'pro', 12, 'Suscripción Plan Pro Anual', 'ignored', v_path_a, 'BI-REPRO-01', 'GTQ', NULL);
    SELECT count(*) INTO v_cnt FROM public.payment_requests WHERE id = 'TXN-REPRO-ANNUAL' AND total_gtq = 2397.00 AND total_usd = 306.00;
    v_res := v_res || jsonb_build_object('payment_submit_idempotent_server_priced', (v_cnt = 1));

    -- A3. Usuario B no puede ver ni sobrescribir el comprobante ni la solicitud del usuario A
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b.id::text, 'email', v_user_b.email, 'role', 'authenticated')::text, true);
    SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'payment-receipts' AND name = v_path_a;
    v_res := v_res || jsonb_build_object('cross_user_receipt_storage_blocked', (v_cnt = 0));
    SELECT count(*) INTO v_cnt FROM public.payment_requests WHERE id = 'TXN-REPRO-ANNUAL';
    v_res := v_res || jsonb_build_object('cross_user_payment_request_blocked', (v_cnt = 0));

    -- A4. Admin aprueba 12 meses; usuario A no puede reemplazar ni reutilizar comprobante aprobado; renovación acumula +1 mes; 2a aprobación es idempotente
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin.id::text, 'email', v_admin.email, 'role', 'authenticated')::text, true);
    PERFORM public.approve_payment_request('TXN-REPRO-ANNUAL', true, 'Aprobado prueba anual');
    SELECT subscription_expires_at INTO v_exp_12m FROM public.profiles WHERE id = v_user_a.id;

    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    UPDATE storage.objects SET metadata = '{"tampered":true}'::jsonb WHERE bucket_id = 'payment-receipts' AND name = v_path_a;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    v_res := v_res || jsonb_build_object('approved_receipt_replace_blocked', (v_cnt = 0));

    BEGIN PERFORM public.submit_payment_request('TXN-REPRO-REUSE', 'premium', 12, 'Reuso', 'ignored', v_path_a, NULL, 'GTQ', NULL); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('approved_receipt_reuse_blocked', v_ok);

    EXECUTE 'RESET ROLE';
    INSERT INTO storage.objects (bucket_id, name, owner, owner_id, metadata)
    VALUES ('payment-receipts', v_path_renew, v_user_a.id, v_user_a.id::text, '{"mimetype":"image/jpeg"}'::jsonb);

    EXECUTE 'SET LOCAL ROLE authenticated';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    PERFORM public.submit_payment_request('TXN-REPRO-RENEW', 'pro', 1, 'Renovación 1 Mes', 'ignored', v_path_renew, 'BI-REPRO-02', 'GTQ', NULL);

    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin.id::text, 'email', v_admin.email, 'role', 'authenticated')::text, true);
    PERFORM public.approve_payment_request('TXN-REPRO-RENEW', true, 'Aprobado renovación');
    SELECT subscription_expires_at INTO v_exp_renew FROM public.profiles WHERE id = v_user_a.id;

    PERFORM pg_sleep(0.05);
    v_apr2 := public.approve_payment_request('TXN-REPRO-RENEW', true, '2a aprobación');
    SELECT subscription_expires_at INTO v_exp_apr2 FROM public.profiles WHERE id = v_user_a.id;

    v_res := v_res || jsonb_build_object(
        'renewal_preserves_and_extends_validity', (v_exp_renew = v_exp_12m + interval '1 month'),
        'second_approval_idempotent_no_change', ((v_apr2->>'already_processed')::boolean = true AND v_exp_apr2 = v_exp_renew)
    );

    -- ------------------------------------------------------------------------
    -- SUITE B: BILLETERA XAUt (RLS, RPCs, IDEMPOTENCIA, INMUTABILIDAD, CONCILIACIÓN)
    -- ------------------------------------------------------------------------
    EXECUTE 'RESET ROLE';
    EXECUTE 'SET LOCAL ROLE anon';
    SELECT count(*) INTO v_cnt FROM public.saldos_oro;
    v_res := v_res || jsonb_build_object('wallet_anon_reads_zero_saldos', (v_cnt = 0));
    BEGIN PERFORM public.distribuir_airdrop_oro(ARRAY[v_user_a.id], 1000, 0.5, 2000); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_anon_blocked_airdrop', v_ok);
    BEGIN PERFORM public.extraer_oro(ARRAY[v_user_a.id], 100, 0.05, 2000); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_anon_blocked_extraer', v_ok);
    EXECUTE 'RESET ROLE';

    -- B1. Usuario estándar B bloqueado en lectura ajena, escritura directa y RPCs admin
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b.id::text, 'email', v_user_b.email, 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';

    SELECT count(*) INTO v_cnt FROM public.saldos_oro WHERE usuario_id = v_user_a.id;
    v_res := v_res || jsonb_build_object('wallet_cross_user_saldo_blocked', (v_cnt = 0));

    SELECT count(*) INTO v_cnt FROM public.historial_oro WHERE usuario_id = v_user_a.id;
    v_res := v_res || jsonb_build_object('wallet_cross_user_hist_blocked', (v_cnt = 0));

    BEGIN INSERT INTO public.saldos_oro (usuario_id, balance_xaut) VALUES (v_user_b.id, 999) ON CONFLICT (usuario_id) DO UPDATE SET balance_xaut = 999; v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_direct_saldo_write_blocked', v_ok);

    BEGIN INSERT INTO public.transactions (sender_email, receiver_email, amount, tx_hash) VALUES (v_user_a.email, v_user_b.email, 5, '0xFAKE'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_direct_tx_insert_blocked', v_ok);

    BEGIN PERFORM public.admin_adjust_xaut_wallet('REPRO-NOADMIN', 'credit', ARRAY[v_user_b.id], 1.0, 2500, 'test', 'credito_interno'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_non_admin_adjust_blocked', v_ok);

    -- B2. Admin acredita simulado primero y luego credito_interno: NO debe reclasificar ni sumar al saldo real
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin.id::text, 'email', v_admin.email, 'role', 'authenticated')::text, true);
    PERFORM public.admin_adjust_xaut_wallet('REPRO-SIM-A', 'credit', ARRAY[v_user_a.id], 5.0000, 3500.00, 'Saldo simulado previo', 'simulado');
    v_adm1 := public.admin_adjust_xaut_wallet('REPRO-ADM-01', 'credit', ARRAY[v_user_a.id], 0.5000, 3500.00, 'Prueba reproducible crédito', 'credito_interno');
    v_adm2 := public.admin_adjust_xaut_wallet('REPRO-ADM-01', 'credit', ARRAY[v_user_a.id], 0.5000, 3500.00, 'Prueba reproducible crédito', 'credito_interno');
    PERFORM public.admin_adjust_xaut_wallet('REPRO-ORO-A', 'credit', ARRAY[v_user_a.id], 0.3000, 3500.00, 'Oro custodiado separado', 'oro_custodiado');
    v_res := v_res || jsonb_build_object('wallet_admin_credit_idempotent', ((v_adm1->>'processed')::int = 1 AND (v_adm2->>'skipped_idempotent')::int = 1));

    -- Verificar que el saldo simulado previo (5.0) NO fue reclasificado al acreditar credito_interno ni oro_custodiado
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    v_sum_a := public.get_my_xaut_wallet_summary();
    v_res := v_res || jsonb_build_object(
        'wallet_admin_credit_no_reclassification',
        ((v_sum_a->>'balance_simulado')::numeric = 5.0000
         AND (v_sum_a->>'balance_credito_interno')::numeric = 0.5000
         AND (v_sum_a->>'balance_oro_custodiado')::numeric = 0.3000
         AND (v_sum_a->>'balance_xaut')::numeric = 0.8000)
    );

    -- B3. P2P atómico + segregación estricta (receptor tiene saldo simulado previo; no se mezcla) + idempotencia + bloqueo de sobregiro
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin.id::text, 'email', v_admin.email, 'role', 'authenticated')::text, true);
    PERFORM public.admin_adjust_xaut_wallet('REPRO-SIM-B', 'credit', ARRAY[v_user_b.id], 3.0000, 3500.00, 'Saldo simulado previo B', 'simulado');
    PERFORM public.admin_adjust_xaut_wallet('REPRO-ORO-B', 'credit', ARRAY[v_user_b.id], 1.0000, 3500.00, 'Oro custodiado previo B', 'oro_custodiado');

    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    v_p2p1 := public.transfer_xaut_p2p_by_mode('REPRO-P2P-01', v_user_b.email, 0.1000, 'credito_interno');
    v_p2p2 := public.transfer_xaut_p2p_by_mode('REPRO-P2P-01', v_user_b.email, 0.1000, 'credito_interno');
    BEGIN PERFORM public.transfer_xaut_p2p_by_mode('REPRO-P2P-OVER', v_user_b.email, 0.7000, 'credito_interno'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object(
        'wallet_p2p_atomic_idempotent', ((v_p2p1->>'already_processed')::boolean = false AND (v_p2p2->>'already_processed')::boolean = true),
        'wallet_p2p_overdraft_and_bucket_mix_blocked', v_ok
    );

    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b.id::text, 'email', v_user_b.email, 'role', 'authenticated')::text, true);
    v_sum_b := public.get_my_xaut_wallet_summary();
    v_res := v_res || jsonb_build_object(
        'wallet_p2p_receiver_buckets_separated',
        ((v_sum_b->>'balance_credito_interno')::numeric = 0.1000
         AND (v_sum_b->>'balance_oro_custodiado')::numeric = 1.0000
         AND (v_sum_b->>'balance_simulado')::numeric = 3.0000
         AND (v_sum_b->>'balance_xaut')::numeric = 1.1000)
    );

    -- B4. Cotizaciones: valor inicial/manual NO verificado bloquea retiros; vencida bloquea retiros; verificada vigente permite retiro ignorando tasas del cliente
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin.id::text, 'email', v_admin.email, 'role', 'authenticated')::text, true);
    PERFORM public.set_official_xaut_market_rates(2650.00, 7.78, 'valor_gt_server_oracle');
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    BEGIN PERFORM public.request_xaut_withdrawal('REPRO-WTH-UNVER', 0.0500, 'BI', '2700012345', 'Monetaria', 999999.00, 500.00); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_unverified_seed_rate_blocks_withdrawal', v_ok);

    BEGIN PERFORM public.record_verified_xaut_market_rates(9999.00, 9.00, 'hack', 'hack', 900); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_user_cannot_forge_verified_oracle', v_ok);

    -- Simular tasa verificada vencida -> debe bloquear retiros
    EXECUTE 'RESET ROLE';
    PERFORM set_config('request.jwt.claims', '{}', true);
    PERFORM public.record_verified_xaut_market_rates(3500.00, 7.65, 'coingecko+okx', 'fxratesapi+floatrates', 900);

    -- Verificar que real_withdrawals_enabled = false bloquea retiros incluso con tasa verificada vigente
    EXECUTE 'SET LOCAL ROLE authenticated';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    BEGIN PERFORM public.request_xaut_withdrawal('REPRO-WTH-HOLD', 0.0500, 'BI', '2700012345', 'Monetaria'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_real_withdrawals_hold_blocks_payout', v_ok);

    BEGIN PERFORM public.set_real_withdrawals_enabled(true, 'hack'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_non_admin_cannot_enable_withdrawals', v_ok);

    BEGIN PERFORM public.get_admin_xaut_reserve_overview(); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_non_admin_cannot_read_reserve_overview', v_ok);

    -- Habilitar temporalmente retiros reales SOLO dentro de esta transacción revertida para probar quorum, discordancia y flujo de retiro
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin.id::text, 'email', v_admin.email, 'role', 'authenticated')::text, true);
    PERFORM public.set_real_withdrawals_enabled(true, 'Prueba reproducible con rollback');

    -- Quorum estricto (>= 2 fuentes independientes): rechazar 1 sola fuente XAUt, 1 duplicada o 1 sola fuente FX
    EXECUTE 'RESET ROLE';
    PERFORM set_config('request.jwt.claims', '{}', true);
    BEGIN PERFORM public.record_verified_xaut_market_rates(3500.00, 7.65, 'coingecko', 'fxratesapi+floatrates', 900); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := (SQLERRM ILIKE '%Quorum insuficiente%'); END;
    v_res := v_res || jsonb_build_object('wallet_oracle_db_rejects_single_xaut_source', v_ok);

    BEGIN PERFORM public.record_verified_xaut_market_rates(3500.00, 7.65, 'coingecko+coingecko', 'fxratesapi+floatrates', 900); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := (SQLERRM ILIKE '%Quorum insuficiente%'); END;
    v_res := v_res || jsonb_build_object('wallet_oracle_db_rejects_duplicate_xaut_source', v_ok);

    BEGIN PERFORM public.record_verified_xaut_market_rates(3500.00, 7.65, 'coingecko+okx', 'fxratesapi', 900); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := (SQLERRM ILIKE '%Quorum insuficiente%'); END;
    v_res := v_res || jsonb_build_object('wallet_oracle_db_rejects_single_fx_source', v_ok);

    -- Escenario 1 fuente / cotizaciones discordantes: error del oráculo revoca is_live_verified al instante y bloquea retiros
    PERFORM public.record_xaut_market_rate_sync_error('USD/GTQ (DISCORDANT_QUOTES): Cotizaciones discordantes');
    EXECUTE 'SET LOCAL ROLE authenticated';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    BEGIN PERFORM public.request_xaut_withdrawal('REPRO-WTH-DISC', 0.0500, 'BI', '2700012345', 'Monetaria'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_discordant_or_single_source_blocks_withdrawal', v_ok);

    EXECUTE 'RESET ROLE';
    PERFORM set_config('request.jwt.claims', '{}', true);
    PERFORM public.record_verified_xaut_market_rates(3500.00, 7.65, 'coingecko+okx', 'fxratesapi+floatrates', 900);
    UPDATE public.wallet_market_rates SET fetched_at = now() - interval '20 minutes', expires_at = now() - interval '5 minutes' WHERE id = 'xaut_gtq';

    EXECUTE 'SET LOCAL ROLE authenticated';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    BEGIN PERFORM public.request_xaut_withdrawal('REPRO-WTH-EXP', 0.0500, 'BI', '2700012345', 'Monetaria'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_expired_rate_blocks_withdrawal', v_ok);

    -- Activar cotización verificada vigente en servidor (quorum >= 2 fuentes) -> retiros operan solo con tasa del servidor
    EXECUTE 'RESET ROLE';
    PERFORM set_config('request.jwt.claims', '{}', true);
    PERFORM public.record_verified_xaut_market_rates(3500.00, 7.65, 'coingecko+okx', 'fxratesapi+floatrates', 900);

    EXECUTE 'SET LOCAL ROLE authenticated';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);

    BEGIN PERFORM public.request_xaut_withdrawal('REPRO-WTH-TINY', 0.0001, 'BI', '12345678', 'Monetaria', 999999.00, 500.00); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_withdrawal_min_q100_enforced_ignoring_forged_rate', v_ok);

    SELECT * INTO v_wth1 FROM public.request_xaut_withdrawal('REPRO-WTH-01', 0.0500, 'Banco Industrial', '2700012345', 'Monetaria', 999999.00, 500.00);
    SELECT * INTO v_wth2 FROM public.request_xaut_withdrawal('REPRO-WTH-01', 0.0500, 'Banco Industrial', '2700012345', 'Monetaria', 999999.00, 500.00);
    v_res := v_res || jsonb_build_object(
        'wallet_withdrawal_idempotent', (v_wth1.id = v_wth2.id AND v_wth1.status = 'pendiente'),
        'wallet_withdrawal_uses_server_rates_not_client', (v_wth1.xaut_price_usd = 3500.00 AND v_wth1.exchange_rate = 7.6500)
    );

    -- B4b. Usuario normal no puede alterar wallet_market_rates; saldo SIMULADO bloqueado en retiro y en P2P
    BEGIN PERFORM public.set_official_xaut_market_rates(99999, 10, 'hack'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_non_admin_rate_update_blocked', v_ok);

    BEGIN PERFORM public.request_xaut_withdrawal_by_mode('REPRO-WTH-SIM', 0.1000, 'BI', '2700099999', 'Monetaria', 'simulado'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := (SQLERRM ILIKE '%simulado%'); END;
    v_res := v_res || jsonb_build_object('wallet_simulated_balance_withdrawal_blocked', v_ok);

    BEGIN PERFORM public.transfer_xaut_p2p_by_mode('REPRO-P2P-SIM', v_user_b.email, 0.1000, 'simulado'); v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := (SQLERRM ILIKE '%simulado%'); END;
    v_res := v_res || jsonb_build_object('wallet_simulated_balance_p2p_blocked', v_ok);

    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin.id::text, 'email', v_admin.email, 'role', 'authenticated')::text, true);
    v_proc1 := public.process_xaut_withdrawal(v_wth1.id, false, 'Rechazo prueba');
    v_proc2 := public.process_xaut_withdrawal(v_wth1.id, false, 'Reintento rechazo');
    v_res := v_res || jsonb_build_object(
        'wallet_withdrawal_reject_refund_idempotent', ((v_proc1->>'status') = 'rechazado' AND (v_proc1->>'already_processed')::boolean = false AND (v_proc2->>'already_processed')::boolean = true)
    );

    -- B5. Inmutabilidad del libro mayor (0 filas borradas por RLS y excepción en trigger si se intenta como postgres)
    DELETE FROM public.historial_oro WHERE usuario_id = v_user_a.id;
    GET DIAGNOSTICS v_del_rows = ROW_COUNT;
    EXECUTE 'RESET ROLE';
    BEGIN DELETE FROM public.historial_oro WHERE usuario_id = v_user_a.id; v_ok := false; EXCEPTION WHEN OTHERS THEN v_ok := true; END;
    v_res := v_res || jsonb_build_object('wallet_ledger_immutable', (v_del_rows = 0 AND v_ok));

    -- B6. Conciliación 1:1 final + clasificación explícita de activo
    EXECUTE 'SET LOCAL ROLE authenticated';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a.id::text, 'email', v_user_a.email, 'role', 'authenticated')::text, true);
    v_sum_a := public.get_my_xaut_wallet_summary();
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b.id::text, 'email', v_user_b.email, 'role', 'authenticated')::text, true);
    v_sum_b := public.get_my_xaut_wallet_summary();

    v_res := v_res || jsonb_build_object(
        'wallet_final_reconciliation_ok', ((v_sum_a->>'reconciled')::boolean AND (v_sum_b->>'reconciled')::boolean),
        'wallet_asset_mode_explicit', ((v_sum_a->>'asset_mode') = 'credito_interno')
    );

    SELECT array_agg(k) INTO v_failed_keys
      FROM jsonb_each_text(v_res) AS t(k, v)
     WHERE v <> 'true';

    IF v_failed_keys IS NOT NULL THEN
        RAISE EXCEPTION 'SECURITY_SUITE_FAILED:% | FULL:%', array_to_string(v_failed_keys, ','), v_res::text;
    END IF;

    -- Rollback controlado (0 cambios persistidos en producción)
    RAISE EXCEPTION 'SECURITY_SUITE_ALL_PASS:%', v_res::text;
END $$;
