# Dashboard Multi-Market Architecture & Implementation Plan

## 1. Executive Summary & Objective

This document outlines the solution architecture and step-by-step implementation strategy to upgrade the **Direct Jobs Admin Dashboard** (`C:\Users\andro\DIRECT JOBS KW\Dashboard Direct-Jobs KW\Dashboard Direct-Jobs KW`) to fully support the **Multi-Market Country Engine** (`app_markets`, multi-currency revenue, localized pricing, and market-targeted moderation).

---

## 2. Issue-by-Issue Solution Breakdown

```mermaid
flowchart LR
    subgraph Data["Phase 1: Types & Data Layer"]
        T1["external-types.ts (AppMarket, market_code)"]
        T2["useExternalData.ts (useMarkets CRUD hooks)"]
    end

    subgraph Gov["Phase 2: Governance & Operations"]
        G1["MarketsManagement.tsx (CRUD & Exchange Rates)"]
        G2["AdminSidebar & App.tsx (/markets Route)"]
        G3["PlansManagement.tsx (Multi-Market Pricing Grid)"]
    end

    subgraph Content["Phase 3: Content & Moderation"]
        C1["AdsList.tsx & AdDetails.tsx (Market Filters & Badges)"]
        C2["BannersManagement.tsx (Targeting Dropdowns)"]
        C3["Commercial & Services (Market Segmentation)"]
        C4["CompaniesManagement.tsx (Operating Markets)"]
    end

    subgraph Finance["Phase 4: Finance & Analytics"]
        F1["PaymentsHistory.tsx (Multi-Currency Grouping)"]
        F2["Dashboard.tsx (Market Breakdown & Scope Filter)"]
        F3["AdminTopbar.tsx (Global Market Context Switcher)"]
    end

    Data --> Gov --> Content --> Finance
```

---

### Issue 1: Missing Market Types & Data Hooks
- **Target Files**:
  - `src/integrations/supabase/external-types.ts`
  - `src/hooks/useExternalData.ts`
- **Solution Steps**:
  1. Add `AppMarket` interface with all fields: `market_code`, `name_en`, `name_ar`, `currency_code`, `currency_symbol`, `exchange_rate`, `dial_code`, `flag_emoji`, `is_active`, `sort_order`.
  2. Extend `AppApplication`, `AppCommercialAd`, `AppService`, `AppBanner`, `AppCompany`, `AppJob` with `market_code?: string | null`.
  3. Extend `AppPlan` with `plan_key?: string | null` and `base_price?: number`.
  4. Create React Query hooks: `useMarkets()`, `useCreateMarket()`, `useUpdateMarket()`, `useDeleteMarket()`, and `useToggleMarketActive()`.

---

### Issue 2: Lack of Country Markets Management Page (`/markets`)
- **Target Files**:
  - `src/pages/MarketsManagement.tsx` [NEW]
  - `src/App.tsx` [MODIFY]
  - `src/components/layout/AdminSidebar.tsx` [MODIFY]
- **Solution Steps**:
  1. Build a full-featured admin screen (`MarketsManagement.tsx`) with:
     - Data table displaying Flag, Code, English Name, Arabic Name, Currency Code & Symbol, Exchange Rate (with inline editing), Dial Code, and Active toggle switch.
     - Add Market Dialog & Edit Market Dialog with input validations.
     - Search bar and sorting.
  2. Register `/markets` route in `App.tsx`.
  3. In `AdminSidebar.tsx`, add **`Country Markets` (`/markets`)** under the `Regions` / `الدول والمناطق` menu group, clearly separated from `Countries (Nationalities)` (`/countries`).

---

### Issue 3: Plans Management Lacking Multi-Market Pricing Previews
- **Target Files**:
  - `src/pages/PlansManagement.tsx`
- **Solution Steps**:
  1. Add fields for `base_price` (in KWD) and `plan_key` in plan creation/editing.
  2. Implement a **Multi-Market Pricing Preview Grid** that automatically calculates and displays the effective localized price across all active markets using their current `exchange_rate`:
     $$\text{Market Price} = \text{Base Price} \times \text{Exchange Rate}$$

---

### Issue 4: Ads List & Moderation Lacking Market Filtering & Badges
- **Target Files**:
  - `src/pages/AdsList.tsx`
  - `src/pages/AdDetails.tsx`
  - `src/components/moderation/ManageAdDialog.tsx`
- **Solution Steps**:
  1. Add a **Market Filter Dropdown** (`All Markets`, `Kuwait (KW)`, `Saudi Arabia (SA)`, `UAE (AE)`, etc.) in the toolbar.
  2. Add Market Flag + Code Badge (`🇰🇼 KW`, `🇸🇦 SA`, etc.) to each ad row in the table.
  3. Display the ad's native currency symbol (`app.currency` / `app.payment_amount`) in moderation details.

---

### Issue 5: Banner Ads Lacking Market Targeting
- **Target Files**:
  - `src/pages/BannersManagement.tsx`
- **Solution Steps**:
  1. Add a `market_code` dropdown to the Add/Edit Banner modal so administrators can target banners to specific countries (or All Markets).
  2. Add a Market badge column and a Market filter dropdown to the banners table.

---

### Issue 6: Commercial Ads & Service Listings Lacking Market Segmentation
- **Target Files**:
  - `src/pages/CommercialAdsList.tsx`
  - `src/pages/ServicesList.tsx`
- **Solution Steps**:
  1. Add `market_code` filter dropdown to the top bar.
  2. Add Market Badge column to table rows.
  3. Format pricing using each listing's active market currency.

---

### Issue 7: Companies Management Missing Market Filtering
- **Target Files**:
  - `src/pages/CompaniesManagement.tsx`
- **Solution Steps**:
  1. Add a Market Filter dropdown to inspect companies registered or operating in specific country markets.
  2. Display operating market badges on company profile cards.

---

### Issue 8: Distorted Payment & Revenue Calculations
- **Target Files**:
  - `src/pages/PaymentsHistory.tsx`
- **Solution Steps**:
  1. Replace the naive flat sum with **Multi-Currency Revenue Cards**:
     - 🇰🇼 Total KWD Revenue
     - 🇸🇦 Total SAR Revenue
     - 🇦🇪 Total AED Revenue
     - 🌐 Normalized Base Revenue (in KWD).
  2. Add Market/Currency filter dropdown to inspect transactions by currency.

---

### Issue 9: Executive Dashboard Lacking Market Analytics
- **Target Files**:
  - `src/pages/Dashboard.tsx`
- **Solution Steps**:
  1. Add a **Global Market Filter** at the top of the dashboard (`All Markets`, `Kuwait`, `Saudi Arabia`, `UAE`, etc.).
  2. Add a **Market Breakdown Widget** displaying the distribution of Ads and Revenue across active country markets.
  3. Update summary metrics (Total Ads, Active Ads, Revenue) to dynamically filter by the selected market.

---

### Issue 10: Global Navigation & Header Market Context
- **Target Files**:
  - `src/components/layout/AdminTopbar.tsx`
- **Solution Steps**:
  1. Add a Global Market Switcher dropdown in the top navigation bar to allow administrators to switch context across the entire dashboard on the fly.
