  -- =============================================================================
  -- Migration: Add Banking & Security Sectors, Groups, and Professions
  -- =============================================================================
  BEGIN;

  -- 1. CLEANUP PREVIOUS ATTEMPTS (Idempotent)
  DELETE FROM app_group_professions
  WHERE group_id IN (SELECT id FROM app_sector_groups WHERE sector_code IN ('banking_money_exchange', 'security_guarding'));

  DELETE FROM app_professions WHERE sector_code IN ('banking_money_exchange', 'security_guarding');
  DELETE FROM app_sector_groups WHERE sector_code IN ('banking_money_exchange', 'security_guarding');
  DELETE FROM app_sectors WHERE code IN ('banking_money_exchange', 'security_guarding');

  -- 2. FIX SEQUENCES (Solves 'duplicate key value violates unique constraint' error)
  SELECT setval(pg_get_serial_sequence('app_sector_groups', 'id'), COALESCE(MAX(id), 1)) FROM app_sector_groups;
  SELECT setval(pg_get_serial_sequence('app_professions', 'id'), COALESCE(MAX(id), 1)) FROM app_professions;

  -- 3. Insert Sectors
  INSERT INTO app_sectors (code, name_ar, name_en, sort_order, is_active, jobseeker_name_key, company_name_key)
  VALUES
    ('banking_money_exchange', 'قطاع المصارف والصرافة', 'Banking & money exchange sector', 100, true, 'jobSectorPick.v2.sector.banking_money_exchange', 'jobSectorPick.v2.sector.banking_money_exchange'),
    ('security_guarding', 'قطاع الأمن والحراسات', 'Security & guarding sector', 110, true, 'jobSectorPick.v2.sector.security_guarding', 'jobSectorPick.v2.sector.security_guarding')
  ON CONFLICT (code) DO NOTHING;

  -- Helper Function for inserting professions
  CREATE OR REPLACE FUNCTION _seed_catalog_link_profession(
    gid bigint,
    sort_ord int,
    code text,
    ar text,
    en text,
    sector text
  ) RETURNS void
  LANGUAGE plpgsql
  AS $helper$
  DECLARE
    new_id bigint;
  BEGIN
    INSERT INTO app_professions (
      profession_code,
      name_key,
      name_ar,
      name_en,
      sector_code,
      sort_order,
      is_active
    ) VALUES (
      code,
      code,
      ar,
      en,
      sector,
      sort_ord,
      true
    )
    RETURNING id INTO new_id;

    INSERT INTO app_group_professions (group_id, profession_id, sort_order)
    VALUES (gid, new_id, sort_ord);
  END;
  $helper$;

  DO $$
  DECLARE
    v_banking  text := 'banking_money_exchange';
    v_security text := 'security_guarding';

    -- Banking groups
    g_bank_retail   bigint;
    g_bank_exchange bigint;
    g_bank_ops      bigint;
    g_bank_risk     bigint;

    -- Security groups
    g_sec_static bigint;
    g_sec_mobile bigint;
    g_sec_cit    bigint;
    g_sec_elec   bigint;
    g_sec_sup    bigint;

  BEGIN
    -- -------- Banking: groups --------
    INSERT INTO app_sector_groups (sector_code, group_code, name_key, name_ar, name_en, sort_order, is_active)
    VALUES (v_banking, 'banking_grp_retail_branch_services', 'banking_grp_retail_branch_services', 'الخدمات المصرفية للأفراد والفروع', 'Retail & branch banking services', 100, true) RETURNING id INTO g_bank_retail;
    INSERT INTO app_sector_groups (sector_code, group_code, name_key, name_ar, name_en, sort_order, is_active)
    VALUES (v_banking, 'banking_grp_exchange_remittances', 'banking_grp_exchange_remittances', 'الصرافة والحوالات المالية', 'Exchange houses & remittances', 200, true) RETURNING id INTO g_bank_exchange;
    INSERT INTO app_sector_groups (sector_code, group_code, name_key, name_ar, name_en, sort_order, is_active)
    VALUES (v_banking, 'banking_grp_credit_ops_admin', 'banking_grp_credit_ops_admin', 'الائتمان والعمليات والدعم الإداري', 'Credit, operations & administrative support', 300, true) RETURNING id INTO g_bank_ops;
    INSERT INTO app_sector_groups (sector_code, group_code, name_key, name_ar, name_en, sort_order, is_active)
    VALUES (v_banking, 'banking_grp_risk_compliance_aml', 'banking_grp_risk_compliance_aml', 'المخاطر والامتثال ومكافحة غسل الأموال', 'Risk, compliance & AML', 400, true) RETURNING id INTO g_bank_risk;

    -- Banking: professions + links
    PERFORM _seed_catalog_link_profession(g_bank_retail, 10, 'banking_retail_bank_teller', 'أمين صندوق / كاشير بنك', 'Bank teller / bank cashier', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_retail, 20, 'banking_retail_customer_service', 'موظف خدمة عملاء (بنك)', 'Bank customer service officer', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_retail, 30, 'banking_retail_branch_sales', 'موظف مبيعات فرع', 'Branch sales officer', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_retail, 40, 'banking_retail_branch_operations', 'موظف عمليات فرع', 'Branch operations officer', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_retail, 50, 'banking_retail_cash_vault_assistant', 'مساعد عهدة نقدية / خزينة', 'Cash / vault assistant', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_retail, 60, 'banking_retail_atm_replenishment_team', 'فريق تعبئة أجهزة الصراف (إن رغبت تضمين أدوار ميدانية)', 'ATM replenishment team (optional field roles if you want to include them)', v_banking);

    PERFORM _seed_catalog_link_profession(g_bank_exchange, 10, 'banking_exchange_house_teller', 'أمين صندوق صرافة', 'Exchange house cashier / teller', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_exchange, 20, 'banking_exchange_remittance_clerk', 'موظف حوالات', 'Remittance clerk', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_exchange, 30, 'banking_exchange_currency_clerk', 'متعامل صرف عملات (في إطار الترخيص)', 'Currency exchange clerk (within licensed scope)', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_exchange, 40, 'banking_exchange_branch_supervisor', 'مشرف فرع صرافة', 'Exchange branch supervisor', v_banking);

    PERFORM _seed_catalog_link_profession(g_bank_ops, 10, 'banking_ops_credit_officer', 'موظف ائتمان / قرض', 'Credit / loans officer', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_ops, 20, 'banking_ops_collections_officer', 'موظف تحصيل', 'Collections officer', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_ops, 30, 'banking_ops_banking_operations_officer', 'موظف عمليات (بنك)', 'Banking operations officer', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_ops, 40, 'banking_ops_data_entry_banking', 'إدخال بيانات (قطاع مصرفي)', 'Data entry clerk (banking)', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_ops, 50, 'banking_ops_document_verifier', 'موثق مستندات / تحقق من أوراق', 'Document verifier / documentation & KYC paperwork checker', v_banking);

    PERFORM _seed_catalog_link_profession(g_bank_risk, 10, 'banking_risk_compliance_assistant', 'مساعد امتثال', 'Compliance assistant', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_risk, 20, 'banking_risk_aml_kyc_analyst_junior', 'محلل مكافحة غسل أموال / اعرف عميلك (مبتدئ)', 'AML / KYC analyst (junior / entry-level)', v_banking);
    PERFORM _seed_catalog_link_profession(g_bank_risk, 30, 'banking_risk_internal_audit_support', 'دعم تدقيق داخلي (مصرفي)', 'Internal audit support (banking)', v_banking);

    -- -------- Security: groups --------
    INSERT INTO app_sector_groups (sector_code, group_code, name_key, name_ar, name_en, sort_order, is_active)
    VALUES (v_security, 'security_grp_static_facilities', 'security_grp_static_facilities', 'الحراسة الثابتة للمنشآت', 'Static site security (facilities)', 100, true) RETURNING id INTO g_sec_static;
    INSERT INTO app_sector_groups (sector_code, group_code, name_key, name_ar, name_en, sort_order, is_active)
    VALUES (v_security, 'security_grp_patrol_mobile', 'security_grp_patrol_mobile', 'الدوريات والأمن المتحرك', 'Patrols & mobile security', 200, true) RETURNING id INTO g_sec_mobile;
    INSERT INTO app_sector_groups (sector_code, group_code, name_key, name_ar, name_en, sort_order, is_active)
    VALUES (v_security, 'security_grp_cit_valuables', 'security_grp_cit_valuables', 'نقل الأموال والعهد الثمينة', 'Cash-in-transit & valuables custody', 300, true) RETURNING id INTO g_sec_cit;
    INSERT INTO app_sector_groups (sector_code, group_code, name_key, name_ar, name_en, sort_order, is_active)
    VALUES (v_security, 'security_grp_electronic_control', 'security_grp_electronic_control', 'الأمن الإلكتروني وغرف التحكم', 'Electronic security & control rooms', 400, true) RETURNING id INTO g_sec_elec;
    INSERT INTO app_sector_groups (sector_code, group_code, name_key, name_ar, name_en, sort_order, is_active)
    VALUES (v_security, 'security_grp_supervision_training', 'security_grp_supervision_training', 'الإشراف والتدريب', 'Supervision & training', 500, true) RETURNING id INTO g_sec_sup;

    -- Security: professions + links
    PERFORM _seed_catalog_link_profession(g_sec_static, 10, 'security_static_building_guard', 'حارس أمن مبنى', 'Building security guard', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_static, 20, 'security_static_mall_guard', 'حارس مجمع تجاري', 'Shopping mall / commercial complex guard', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_static, 30, 'security_static_hospital_guard', 'حارس مستشفى', 'Hospital security guard', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_static, 40, 'security_static_school_guard', 'حارس مدرسة', 'School security guard', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_static, 50, 'security_static_bank_guard', 'حارس بنك', 'Bank security guard', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_static, 60, 'security_static_residential_guard', 'حارس مجمع سكني', 'Residential compound guard', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_static, 70, 'security_static_gate_guard', 'حارس بوابة', 'Gate / entrance guard', v_security);

    PERFORM _seed_catalog_link_profession(g_sec_mobile, 10, 'security_mobile_patrol_guard', 'حارس دوريات', 'Patrol guard', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_mobile, 20, 'security_mobile_rapid_response_guard', 'حارس تدخل سريع / استجابة متحركة', 'Rapid response / mobile intervention guard', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_mobile, 30, 'security_mobile_parking_marshal', 'مراقب مواقف / تنظيم مروري (ضمن الأمن)', 'Parking attendant / traffic marshalling (within security remit)', v_security);

    PERFORM _seed_catalog_link_profession(g_sec_cit, 10, 'security_cit_crew_member', 'عضو طاقم نقل أموال', 'Cash-in-transit crew member', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_cit, 20, 'security_cit_valuables_escort', 'مرافق عهدة (حسب الإطار القانوني للمسمى)', 'Valuables escort (title subject to legal/regulatory framing)', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_cit, 30, 'security_cit_strongroom_guard', 'حارس غرفة عهد ثمينة', 'Strongroom / valuables vault guard', v_security);

    PERFORM _seed_catalog_link_profession(g_sec_elec, 10, 'security_electronic_cctv_operator', 'مشغل كاميرات مراقبة', 'CCTV operator', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_elec, 20, 'security_electronic_control_room_operator', 'مشغل غرفة تحكم', 'Control room operator', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_elec, 30, 'security_electronic_access_alarm_officer', 'موظف تحكم بالدخول والإنذار', 'Access control & alarm monitoring officer', v_security);

    PERFORM _seed_catalog_link_profession(g_sec_sup, 10, 'security_super_shift_supervisor', 'مشرف وردية أمن', 'Security shift supervisor', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_sup, 20, 'security_super_site_lead', 'رئيس أمن موقع', 'Site security lead / head of site security', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_sup, 30, 'security_super_trainer', 'مدرب أمن وحماية', 'Security & protection trainer', v_security);
    PERFORM _seed_catalog_link_profession(g_sec_sup, 40, 'security_super_roster_coordinator', 'منسق جداول / دوام الحراسة', 'Security roster / scheduling coordinator', v_security);
  END $$;

  DROP FUNCTION IF EXISTS _seed_catalog_link_profession(bigint, int, text, text, text, text);

  COMMIT;
