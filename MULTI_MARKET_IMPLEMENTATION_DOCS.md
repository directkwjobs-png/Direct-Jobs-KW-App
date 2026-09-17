# Multi-Market Country Engine — Architecture & Implementation Documentation

## 1. Executive Summary & Objective

The **Multi-Market Engine** transforms the Direct Jobs application from a single-market (Kuwait) platform into a multi-country, multi-currency regional platform across GCC countries (Kuwait, Saudi Arabia, UAE, Qatar, Bahrain, Oman) and global markets.

### Key Goals Accomplished:
- **Market Isolation & Flexibility**: Seamless switching between country markets with localized content, sector names, currencies, and dial codes.
- **Data Integrity & Separation of Concerns**: Strict architectural separation between **User Nationalities / Residency** (`app_countries`) and **Active App Markets** (`app_markets`), preventing any data collisions or schema regressions.
- **Dynamic Pricing Engine**: Automated localized pricing derived from base plan prices multiplied by real-time/configured market exchange rates.
- **Unified Real-time Payment Processing**: Complete integration with live payment gateways (Payzah), automatically converting local currency invoices into accurate processor-compatible transactions.
- **Global Dial Code Support**: Universal, searchable global phone dial codes replacing static country codes across all forms.

---

## 2. Database Architecture & Migrations

### 2.1 Table: `app_markets`
The central catalog and configuration engine for all supported country markets.

```sql
CREATE TABLE IF NOT EXISTS public.app_markets (
    market_code VARCHAR(5) PRIMARY KEY, -- e.g. 'KW', 'SA', 'AE', 'QA', 'BH', 'OM', 'EG'
    name_en VARCHAR(100) NOT NULL,
    name_ar VARCHAR(100) NOT NULL,
    currency_code VARCHAR(10) NOT NULL, -- e.g. 'KWD', 'SAR', 'AED', 'QAR'
    currency_symbol VARCHAR(10) NOT NULL, -- e.g. 'د.ك', 'ر.س', 'د.إ'
    exchange_rate NUMERIC(10, 4) NOT NULL DEFAULT 1.0000,
    dial_code VARCHAR(10) NOT NULL, -- e.g. '+965', '+966', '+971'
    flag_emoji VARCHAR(10) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 2.2 Schema Extensions
All ad, listing, and payment tables have been enhanced with `market_code` and multi-currency tracking:
- **`app_applications`**: `market_code VARCHAR(5) DEFAULT 'KW'`, `currency VARCHAR(10) DEFAULT 'KWD'`, `payment_amount NUMERIC`.
- **`app_commercial_ads`**: `market_code VARCHAR(5) DEFAULT 'KW'`, `currency VARCHAR(10) DEFAULT 'KWD'`.
- **`app_services`**: `market_code VARCHAR(5) DEFAULT 'KW'`, `currency VARCHAR(10) DEFAULT 'KWD'`.
- **`app_payments`**: `currency VARCHAR(10) DEFAULT 'KWD'`.

### 2.3 Migration File
- **Path**: [`supabase/migrations/20260901_multi_country_market_engine.sql`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/supabase/migrations/20260901_multi_country_market_engine.sql)
- Contains full RLS policies (`SELECT` enabled for all users/anon; `INSERT`/`UPDATE` restricted to service role / admin) and initial seed data for all GCC countries.

---

## 3. Frontend Architecture & State Management

### 3.1 Market Context (`contexts/MarketContext.tsx`)
- Provides `activeCountry`, `activeMarketCode`, `setActiveMarketCode()`, `availableMarkets`, and `isMultiMarketEnabled`.
- Persists selected market across app launches via `@selected_app_market` in `AsyncStorage`.
- Automatically initializes market list from `app_markets` with resilient offline fallbacks.

### 3.2 Country Picker Modal (`src/components/CountryPickerModal.tsx`)
- User interface for switching country markets anywhere in the app (header, drawer, settings).
- Displays flags, localized names (Arabic/English), and active indicators.

### 3.3 Universal Global Dial Codes (`src/constants/middleEastDialCodes.ts` & `src/components/DialCodePicker.tsx`)
- Extended `GLOBAL_DIAL_CODES` list covering GCC, Arab, Asian, African, European, and American dial codes.
- Added `getDialCodeForMarket(marketCode)` to default initial dial codes to the active market (e.g. `+966` for Saudi, `+971` for UAE, `+965` for Kuwait).
- Full search modal by country name (Arabic & English) or numeric code.

---

## 4. Dynamic Pricing & Multi-Currency Engine

### 4.1 Price Calculation Formula
$$\text{Display Price} = \text{Base Price (KWD)} \times \text{Market Exchange Rate}$$

- **Kuwait (`KWD`)**: $2.500 \times 1.0 = \mathbf{2.500 \text{ KWD}}$
- **Saudi Arabia (`SAR`)**: $2.500 \times 12.235 = \mathbf{30.588 \text{ SAR}}$
- **UAE (`AED`)**: $2.500 \times 12.0 = \mathbf{30.000 \text{ AED}}$

### 4.2 Updated Screens:
1. **Job Application Submission** ([`app/jobs/[id].tsx`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/app/jobs/%5Bid%5D.tsx)): Dynamic calculation of plan badge and submit button with `activeCountry.currency_code` and `exchange_rate`.
2. **Ad Details & Renewals** ([`app/my-ads/[id].tsx`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/app/my-ads/%5Bid%5D.tsx)): Dynamic renewal amount calculation and currency symbol based on `activeCountry`.
3. **Category CV Upload** ([`app/upload-category-cv.tsx`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/app/upload-category-cv.tsx)): Dynamic market pricing in plan badge.
4. **Commercial & Service Ads** ([`app/commercial/create.tsx`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/app/commercial/create.tsx)): Market-aware pricing and duration summaries.

---

## 5. Backend & Supabase Edge Functions

### 5.1 `create_direct_ad` ([`supabase/functions/create_direct_ad/index.ts`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/supabase/functions/create_direct_ad/index.ts))
- **Mode Validation**: Updated enum validation to accept `"direct_ad"`, `"inside_kw"`, `"outside_kw"`, `"part_time_kw"`, `"gcc"`, and `"no_nationality"`.
- **Market Lookup**: Fetches `currency_code` and `exchange_rate` from `app_markets` with robust fallback.
- **First Ad Free Rule**: Correctly identifies first ad per user and sets `price = 0`, `status = active`, `payment_status = paid`.
- **Direct Database Fallback**: Client-side fallback in `app/jobs/[id].tsx` to guarantee ad submission even if edge function is temporarily unreachable.

### 5.2 `init_payment` ([`supabase/functions/init_payment/index.ts`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/supabase/functions/init_payment/index.ts))
- **Real-Time Payzah Gateway for All Markets**: Directly connects all markets to Payzah production gateway.
- **Currency Conversion for Kuwait-only Processor**: Since Payzah charges strictly in KWD (`414`), foreign currency transactions (e.g. `SAR`, `AED`) are automatically converted back to base KWD when generating the Payzah invoice:
  $$\text{Payzah KWD Charge} = \frac{\text{Amount (SAR)}}{\text{Exchange Rate}} = \mathbf{2.500 \text{ KWD}}$$
- **Free Ad Gateway Guard**: Automatically blocks zero-amount calls to payment gateways, preventing gateway error codes on free first ads.

### 5.3 Renewal Functions
- **`renew_my_ad`** ([`supabase/functions/renew_my_ad/index.ts`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/supabase/functions/renew_my_ad/index.ts)): Multi-market exchange rate & currency lookup.
- **`renew_commercial_ad`** ([`supabase/functions/renew_commercial_ad/index.ts`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/supabase/functions/renew_commercial_ad/index.ts)): Multi-market price calculation.
- **`renew_service_ad`** ([`supabase/functions/renew_service_ad/index.ts`](file:///c:/Users/andro/DJ/Direct%20Jobs%20KW%20App/supabase/functions/renew_service_ad/index.ts)): Multi-market price calculation.

---

## 6. Internationalization (i18n) & UI Translations

### 6.1 Arabic Dictionary (`i18n/ar.ts`)
- Removed accidental typo block `detailss:`.
- Added `pin.upgradeButton`: `"ترقية تثبيت الإعلان"`.
- Verified all actions: `continuePayment` ("متابعة الدفع"), `edit` ("تعديل الإعلان"), `renew` ("تجديد الإعلان"), `delete` ("حذف الإعلان"), and modal alerts.

### 6.2 English Dictionary (`i18n/en.ts`)
- Removed duplicate `detailss:` block.
- Added `pin.upgradeButton`: `"Pin Upgrade"`.
- Verified all actions: `continuePayment` ("Continue payment"), `edit` ("Edit Ad"), `renew` ("Renew Ad"), `delete` ("Delete Ad"), `save` ("Save Changes"), `cancel` ("Cancel"), and all alert dialogues.

---

## 7. Edge Functions Deployment Status

| Function Name | Status | Purpose |
|---|---|---|
| `create_direct_ad` | ✅ Deployed | Validates multi-market modes, creates direct ads |
| `init_payment` | ✅ Deployed | Multi-market real-time MyFatoorah gateway integration |
| `renew_my_ad` | ✅ Deployed | Market-aware ad renewal engine |
| `renew_commercial_ad` | ✅ Deployed | Commercial ad renewal engine |
| `renew_service_ad` | ✅ Deployed | Service listing renewal engine |

---

## 8. Summary of File Changes

| File | Change Category | Description |
|---|---|---|
| `supabase/migrations/20260901_multi_country_market_engine.sql` | SQL Schema | Creates `app_markets` table and adds `market_code` / `currency` columns |
| `contexts/MarketContext.tsx` | Context / State | Market state provider with persistent storage |
| `src/components/CountryPickerModal.tsx` | UI Component | Market selector modal |
| `src/constants/middleEastDialCodes.ts` | Constants | Global dial codes with dynamic market default |
| `src/components/DialCodePicker.tsx` | UI Component | Global searchable dial code picker |
| `app/jobs/[id].tsx` | Screen / Logic | Dynamic pricing, currency code, and DB fallback |
| `app/my-ads/[id].tsx` | Screen / Logic | Dynamic renewals, free ad auto-heal, i18n keys |
| `app/upload-category-cv.tsx` | Screen / Logic | Multi-market pricing and global dial picker |
| `app/commercial/create.tsx` | Screen / Logic | Dynamic currency formatting |
| `supabase/functions/create_direct_ad/index.ts` | Backend Function | Mode enum fix and market fallback |
| `supabase/functions/init_payment/index.ts` | Backend Function | Real-time MyFatoorah integration with KWD conversion |
| `supabase/functions/renew_my_ad/index.ts` | Backend Function | Market-aware renewal pricing |
| `supabase/functions/renew_commercial_ad/index.ts` | Backend Function | Market-aware renewal pricing |
| `supabase/functions/renew_service_ad/index.ts` | Backend Function | Market-aware renewal pricing |
| `i18n/ar.ts` | Localization | Cleaned `detailss:`, added `pin.upgradeButton` & actions |
| `i18n/en.ts` | Localization | Cleaned `detailss:`, added `pin.upgradeButton` & actions |
