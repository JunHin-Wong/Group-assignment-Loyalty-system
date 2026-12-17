# AGENTS.md — Cashier POS (`pos/`)

> Inherits all shared rules, API auth, design rules, and team workflow from the root [AGENTS.md](../AGENTS.md).

## App Overview

This folder contains the **Cashier POS** app for the Restaurant Loyalty System.

- **Target User**: Cashier / Merchant Staff (owned by Developer 2)
- **Tech Stack**: Ionic Angular + Capacitor (`ionic.config.json`, `angular.json`)
- **Backend**: Connects directly to the shared pre-built API at `https://xcodeappapi.xcode.com.my` (no custom backend).
- **Keep POS Minimal**: Focus strictly on 5 screens — merchant login, find customer, add sale & points, vouchers, and transactions.
- **Points Formula**: `RM1 = 1 point`, rounded down (`Math.floor(amount)`). Example: `RM25.80` → `25` points.
- **Core Sync Requirement**: Points and vouchers recorded here must immediately show up when the customer refreshes `ionic/` (Mobile) and `mvc/User/` (User Web), and in `mvc/Admin/` (Admin Portal).

---

## Functional Requirements (`P1–P7`)

- **P1 — Log in**: Authenticate cashier using merchant ID and password.
- **P2 — Scan QR code**: Open device camera, scan customer's QR code (phone number), fetch customer details, and display customer name.
- **P3 — Find by phone**: Fallback phone search input if camera fails or is unavailable; display `Customer not found` when no match exists.
- **P4 — Key in the bill**: Enter total bill amount (`Amount (RM)`); reject zero or negative values (`<= 0`).
- **P5 — Add points**: Auto-compute points from bill (`Math.floor(amount)`), prompt for **staff password**, add points, and display the customer's updated points total.
- **P6 — Give a voucher**: List/select a voucher for the customer, confirm, and record it; **disallow expired vouchers**.
- **P7 — Check transactions**: Display the selected customer's past sales and point assignment records.

---

## Screen Layouts & UI/UX Rules

### Required Screens & 3-Step Customer Flow
- **Merchant Login Screen**: Merchant ID, Password, primary `Log in` button.
- **Step 1 — Find Customer**:
  - Primary `Scan QR code` button
  - Fallback `Or type the phone number` input + `Find` button
  - Selectable matched customer card (`Tap to select`) or `Customer not found` message
- **Step 2 — Add Sale and Points**:
  - Customer header (`<Name>`)
  - `Amount (RM)` numeric input (`> 0`)
  - Calculated `Points` display (`Math.floor`)
  - `Staff password` input
  - Primary `Confirm` button
- **Step 3 — Transactions**:
  - Customer header (`<Name>`)
  - Sales & points history card list (description, date/time, `+points`)
  - Primary `Next customer` button
- **Voucher Screen**: Reuses the Step 3 list style to select, validate (non-expired only), confirm, and record a voucher for the current customer.

### Global Design Rules (Must Follow)
1. Match the shared primary color, font, and button style used across all four apps.
2. Give every screen **one clearly visible primary action button**.
3. Make all buttons and inputs at least **44 px** tall for fast touch usability at the counter.
4. Show a loading spinner (`ion-spinner` / `LoadingController`) while fetching/submitting and **disable submit buttons** to prevent double submissions (especially critical for sales & points).
5. Show clear feedback messages after every action (e.g., `10 points added`, `Customer not found`, `Voucher expired`).
6. Show an empty-state message when a list has no items (e.g., `No transactions yet`, `No vouchers available`).
7. Ask for confirmation before recording/giving a voucher or any destructive action.

---

## Backend API & Authentication

- **Base URL**: `https://xcodeappapi.xcode.com.my`
- **App-Level JWT Auth (Developer 2 Responsibility)**:
  1. Call `POST /api/JWTToken/Post?UserName=...&Password=...` (query parameters).
  2. Write **one shared Angular HTTP interceptor** that attaches `Authorization: Bearer <TOKEN>` to every API request, and share it with the rest of the team (`ionic/`).
  3. On `401 Unauthorized`, fetch a fresh token and **retry the request once**.
  4. Keep app JWT auth separate from merchant login (`MerchantPosMachineLoginGetProfile`).

### Endpoints Used by This App

| Req | Feature | Method & Endpoint |
| :--- | :--- | :--- |
| Auth | Get app JWT token | `POST /api/JWTToken/Post?UserName=...&Password=...` |
| P1 | Merchant login | `POST /api/MerchantLogin/MerchantPosMachineLoginGetProfile` |
| P2 | Customer details (QR scan) | `POST /api/MerchantScanMemberInfo/ScanGetMemberDetails` |
| P3 | Find customer by phone | `POST /api/ManageMember/FindMemberByPhone` |
| P4 | Key in a cash sale | `POST /api/MerchantSpend/CashSpend` |
| P5 | Add points | `POST /api/ManagePoint/AssignPoint` |
| P6 | Customer's vouchers | `POST /api/MemberVoucher/GetVoucherByPhone` |
| P6 | Record voucher | `POST /api/MerchantScanReward/ScanReward` |
| P7 | Customer's sales | `POST /api/MerchantTransactionHistories/GetMemberSpendRecords` |
| P7 | Customer's points | `POST /api/History/GetAssignPointRecordByPhoneNumber` |

### Adding Points Payload (`POST /api/ManagePoint/AssignPoint`)
```json
{
  "PhoneNumber": "CUSTOMER_PHONE",
  "Point": 10,
  "MerchantId": "YOUR_MERCHANT_ID",
  "Description": "Purchase RM10",
  "StaffName": "YOUR_STAFF_NAME",
  "StaffPassword": "YOUR_STAFF_PASSWORD"
}
```

> **Important API Caveat**: `POST /api/MerchantSpend/CashSpend` may already award points automatically. Always check the customer's points balance after calling `CashSpend` first before calling `AssignPoint`, so points are **not added twice**.

---

## Secrets, Git & Shared-API Rules

- **No Secrets in Git**: Never commit API `UserName`/`Password`, `MerchantId`, `StaffName`, `StaffPassword`, or JWT tokens. Store secrets in a gitignored environment file and commit `src/environments/environment.example.ts` with empty placeholder values.
- **Shared API Etiquette**: Use fake test customers only, prefixed with your group number (e.g., `G1 Aina`). Only modify records created by your own group.
- **Branching**: Develop on your feature branch and merge into `main` via peer-reviewed PR.

---

## Demo Flow Responsibilities

- **Step 3**: Cashier scans the new customer's QR code in `pos/`.
- **Step 4**: Cashier enters the bill amount and awards points.
- **Step 5**: Cashier gives the customer a voucher.
- **Step 6**: Cashier opens the customer's transactions in `pos/` and verifies the new records.

---

## Local Commands

```powershell
# Install dependencies
npm install

# Run locally in browser
ionic serve

# Production build check
npm run build
```
