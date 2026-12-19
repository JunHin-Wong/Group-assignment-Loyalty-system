# AGENTS.md — Mobile App (`ionic/`)

> Inherits all shared rules, API auth, design rules, and team workflow from the root [AGENTS.md](../AGENTS.md).

## App Overview

This folder contains the **Customer Mobile App** for the Restaurant Loyalty System.

- **Target User**: Customer
- **Tech Stack**: Ionic Angular (`NgModule`) + Capacitor (`ionic.config.json` `"type": "angular"`, `app.module.ts`, `app-routing.module.ts`).
- **Backend**: Connects directly to the shared pre-built API at `https://xcodeappapi.xcode.com.my` (no custom backend).
- **Sync Requirement**: Points and transaction history must match `mvc/User` and immediately reflect points awarded by the POS after pull-to-refresh.
- **Note on POS**: The Cashier POS (`P1–P7`) is a separate app (`pos/`); keep this project focused on customer features (`M1–M6`).

---

## Functional Requirements (`M1–M6`)

- **M1 — Register**: Collect name, email, phone number, birthday, and password. Validate every field and display clear inline error messages if any field is empty or invalid. **No OTP required.**
- **M2 — Log in & Log out**: Authenticate with **email or phone number + password** (no OTP); persist session cleanly and clear it on logout.
- **M3 — See points**: Display the customer's latest points balance prominently on the `Home` tab with **pull-to-refresh** (`ion-refresher`).
- **M4 — Show QR code**: Generate and display a scannable QR code encoding the customer's phone number on the `Home` tab (`Show this to the cashier`).
- **M5 — See history**: Display transaction list with date/time, description, and points (`+points`), sorted **newest first**.
- **M6 — See vouchers**: Display the customer's vouchers with name and expiry date; tapping a voucher opens its details.

---

## Screen Layouts & UI/UX Rules

### Required Screens & Wireframe Elements
- **Login Screen**: App icon/name, `Email or Phone Number` input, `Password` input, primary `Log in` button, and `New here? Register` link (no OTP).
- **Register Screen**: Inputs for Name, Email, Phone Number, Birthday, Password + validation errors + primary `Register` button.
- **Bottom Tabs**: `Home`, `Vouchers`, `History`, `Profile`.
- **Home Tab**: Greeting (`Hi, <Name>`), `My points` summary card, QR code card (`Show this to the cashier`), and pull-to-refresh.
- **History Tab**: Card list showing icon, description, timestamp, and `+points` (newest first).
- **Vouchers Tab**: Same card list layout as History showing voucher name & expiry; tap to view details.
- **Profile Tab**: Customer details and `Log out` action.

### Global Design Rules (Must Follow)
1. Match the shared primary color, font, and button style used across all apps.
2. One clearly visible primary action button per screen.
3. All buttons and inputs must be at least **44 px** tall.
4. Show a loading spinner (`ion-spinner` / `LoadingController`) during API calls and disable submit buttons to prevent double submissions.
5. Show clear feedback messages (`ion-toast` / inline alerts) after every action.
6. Show an empty-state message when a list has no items (e.g., `No transactions yet`, `No vouchers available`).
7. Ask for confirmation before any destructive action.

---

## Backend API & Authentication

- **Base URL**: `https://xcodeappapi.xcode.com.my`
- **App-Level JWT Auth**:
  1. Call `POST /api/JWTToken/Post?UserName=...&Password=...` (query parameters).
  2. Attach `Authorization: Bearer <TOKEN>` via **one shared Angular HTTP interceptor** (never manually attach auth headers inside pages/components).
  3. On `401 Unauthorized`, fetch a fresh token and **retry the request once**.
  4. Keep app JWT auth (`Authorization: Bearer <TOKEN>`) separate from customer login (`CheckEmailPassword`). **No OTP endpoints are used.**

### Endpoints Used by This App

| Req | Feature | Method & Endpoint |
| :--- | :--- | :--- |
| Auth | Get app JWT token | `POST /api/JWTToken/Post?UserName=...&Password=...` |
| M1 | Register customer | `POST /api/MemberLogin/RegisterMember` |
| M2 | Customer login (Email or Phone + Password) | `POST /api/MemberLogin/CheckEmailPassword` *(resolve email via `GetMemberDetails` / `FindMemberByPhone` when phone is entered)* |
| M3 | Profile & points | `POST /api/MemberDetails/GetMemberDetails` |
| M5 | Transaction history | `POST /api/History/GetAllRecordByPhoneNumber` |
| M6 | Customer's vouchers | `POST /api/MemberVoucher/GetVoucherByPhone` *(details: `POST /api/MemberVoucher/GetVoucherById`)* |

---

## Secrets, Git & Shared-API Rules

- **No Secrets in Git**: Store API `UserName`/`Password` in a gitignored `src/environments/environment.local.ts` (or `environment.secrets.ts`) file and commit `src/environments/environment.example.ts` with empty placeholder values. Never commit real credentials or JWT tokens.
- **Shared API Etiquette**: Use fake customer data only. Prefix created test names with your group number (`G2`, e.g., `G2 Aina`). Only modify/delete your own group's records.
- **Branching**: Work on your feature branch and merge to `main` via peer-reviewed PR.

---

## Demo Flow Responsibilities

- **Step 2**: New customer registers in this app, logs in, and displays their QR code.
- **Step 7**: Customer pulls to refresh and sees the updated points balance and new transaction history after POS checkout.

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
