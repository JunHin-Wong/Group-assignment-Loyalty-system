# AGENTS.md — User Web (`mvc/User/`)

> Inherits all shared rules, API auth, design rules, and team workflow from the root [AGENTS.md](../../AGENTS.md).

## App Overview

This folder contains the **Customer User Web** (`LoyaltySystem.User`) for the Restaurant Loyalty System.

- **Target User**: Customer
- **Tech Stack**: **ASP.NET Core MVC (.NET 10.0)** — Razor Views, Controllers, typed `HttpClient` services, Session/Cookie authentication for customer login state.
- **Backend**: Consumes the shared pre-built REST API at `https://xcodeappapi.xcode.com.my` (no local database or custom backend API needed).
- **Sync Requirement**: Must use the exact same customer account and show the exact same points balance and transaction history as the mobile app (`ionic/`).
- **Priority Rule**: Features marked with `*` (`W4*`) are **bonus features** — implement only after `W1–W3` and the end-to-end demo flow work cleanly.

---

## Functional Requirements (`W1–W4*`)

- **W1 — Log in & Log out**: Customer signs in with **email or phone number + password** (no OTP) using the same account registered in the mobile app; support clean logout clearing the customer session.
- **W2 — See points & history**: Display the customer's current points balance and transaction history matching the mobile app (newest first).
- **W3 — See rewards**: Display available rewards showing each reward's name, picture/icon, and points needed.
- **W4* — Edit profile (bonus)**: Allow the customer to update their name, email, and birthday with validation and confirmation feedback.

---

## Screen Layouts & UI/UX Rules

### Required Layout & Wireframe Elements
- **Login Screen**: Clean customer login form (Email or Phone Number, Password, primary `Log in` button, clear error feedback; no OTP).
- **Top Navigation Bar** (after login): App name/logo on the left; `Home`, `Profile`, and `Log out` links on the right.
- **Home Page** (combines points, history, and rewards on one page):
  - **Top-Left**: `My points` summary card showing prominent points balance and customer name.
  - **Top-Right**: Transaction history table with columns `Date`, `Transaction`, `Points` (`+points`).
  - **Bottom**: `Rewards` section with a responsive card grid displaying each reward's image/icon, name, and points needed.
- **Profile Page (`W4*`)**: View customer details and form to edit name, email, and birthday.

### Global Design Rules (Must Follow)
1. Match the shared primary color, font, and button style across all four apps.
2. Give every screen **one clearly visible primary action button**.
3. Make all buttons and form inputs at least **44 px** tall.
4. Show a loading spinner while fetching/submitting and disable submit buttons on form submit to prevent double submissions.
5. Show clear feedback messages (`TempData` alerts/toasts) after every login, logout, or profile update.
6. Show an empty-state message when a list has no items (e.g., `No transactions yet`, `No rewards available`).
7. Always ask for confirmation before any destructive action.

---

## Backend API & Authentication (ASP.NET Core MVC)

- **Base URL**: `https://xcodeappapi.xcode.com.my`
- **App-Level JWT Auth**:
  1. Request a token via `POST /api/JWTToken/Post?UserName=...&Password=...` (query parameters).
  2. Attach `Authorization: Bearer <TOKEN>` centrally using an ASP.NET Core **`DelegatingHandler`** registered on a typed `HttpClient` (do not manually add `Authorization` headers in controllers).
  3. Cache the token in memory (`IMemoryCache` / singleton token service). If the API returns `401 Unauthorized`, fetch a fresh token and **retry the request once**.
  4. Note: App JWT (`Authorization: Bearer <TOKEN>`) authorizes this MVC app to call the API; customer sign-in is handled separately via `CheckEmailPassword` and stored in MVC Session/Cookie. **No OTP endpoints are used.**

### Endpoints Used by This App

| Req | Feature | Method & Endpoint |
| :--- | :--- | :--- |
| Auth | Get app JWT token | `POST /api/JWTToken/Post?UserName=...&Password=...` |
| W1 | Customer login (Email or Phone + Password) | `POST /api/MemberLogin/CheckEmailPassword` *(resolve email via `GetMemberDetails` / `FindMemberByPhone` when phone is entered)* |
| W2 | Profile & points | `POST /api/MemberDetails/GetMemberDetails` |
| W2 | Transaction history | `POST /api/History/GetAllRecordByPhoneNumber` |
| W3 | Rewards list | `GET /api/MemberReward/GetRewards` |
| W4* | Edit profile (`UserName`, `Email`, `Birthday`, `PhoneNumber`) | `POST /api/MemberAccount/MemberEditProfile` |

---

## Secrets, Git & Shared-API Rules

- **No Secrets in Git**: Never put real API `UserName`/`Password` in `appsettings.json` or `appsettings.Development.json`. Store credentials in gitignored `appsettings.Local.json` or `dotnet user-secrets`, and keep empty placeholder keys in `appsettings.json` (or `appsettings.Example.json`).
- **Shared API Etiquette**: Use fake customer data only. Prefix test accounts with your group number (`G2`, e.g., `G2 Aina`). Only modify records created by your own group.
- **Branching**: Develop on a branch and merge into `main` via a peer-reviewed Pull Request.

---

## Demo Flow Responsibilities

- **Step 7**: Customer refreshes User Web after POS checkout and sees the updated points balance and new transaction history matching the mobile app.

---

## Local Commands

```powershell
# Run User MVC (http://localhost:5211 | https://localhost:7216)
dotnet run

# Build verification
dotnet build LoyaltySystem.User.csproj
```
