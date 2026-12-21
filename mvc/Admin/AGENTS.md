# AGENTS.md — Admin Portal (`mvc/Admin/`)

> Inherits all shared rules, API auth, design rules, and team workflow from the root [AGENTS.md](../../AGENTS.md).

## App Overview

This folder contains the **Admin Portal** (`LoyaltySystem.Admin`) for the Restaurant Loyalty System.

- **Target User**: Admin (managed by Team Leader)
- **Tech Stack**: **ASP.NET Core MVC (.NET 10.0)** — Razor Views, Controllers, typed `HttpClient` services.
- **Backend**: Consumes the shared pre-built REST API at `https://xcodeappapi.xcode.com.my` (no local database or custom backend API needed).
- **Priority Rule**: Features marked with `*` (`A4*`) are **bonus features** — implement only after `A1–A3` and the end-to-end demo flow work cleanly.

---

## Functional Requirements (`A1–A4*`)

- **A1 — Manage members**: List all members, search/filter by name or phone number, add a new member, and edit an existing member.
- **A2 — Check points**: Display all point assignment records showing customer, points, staff name, and date.
- **A3 — Manage vouchers**: List vouchers, add a new voucher, and edit an existing voucher (name, description, discount, expiry date).
- **A4* — Manage rewards (bonus)**: List rewards, add, edit, and delete rewards with points needed. Always require a confirmation prompt before deleting.

---

## Screen Layouts & UI/UX Rules

### Required Layout & Wireframe Elements
- **Left Sidebar Navigation**: `Admin` header, `Members`, `Point records`, `Rewards`, and `Log out` pinned at the bottom.
- **Right Main Panel** (shared layout across all pages):
  - Page title (e.g., `Members`, `Point records`, `Rewards`)
  - Search input (`Search name or phone`)
  - Primary action button (`+ Add member`, `+ Add voucher`, `+ Add reward`)
  - Data table (e.g., `Members`: `Name`, `Phone`, `Status`, `Edit` action button)
- **Rewards & Vouchers Page**: Reuse the same layout and include **vouchers** on the `Rewards` page (e.g., tabs or stacked sections for Vouchers and Rewards).

### Global Design Rules (Must Follow)
1. Match the shared primary color, font, and button style across all four apps.
2. Give every screen **one clearly visible primary action button**.
3. Make all buttons and form inputs at least **44 px** tall.
4. Show a loading spinner while fetching/submitting and disable submit buttons on form submit to prevent double submissions.
5. Show clear feedback messages (`TempData` alerts/toasts) after every create, edit, or delete action.
6. Show an empty-state message when a table/search has no records (e.g., `No point records yet`, `No members found`).
7. Always ask for **confirmation before deleting** anything (e.g., modal/confirm dialog on `A4*` reward deletion).

---

## Backend API & Authentication (ASP.NET Core MVC)

- **Base URL**: `https://xcodeappapi.xcode.com.my`
- **App-Level JWT Auth**:
  1. Request a token via `POST /api/JWTToken/Post?UserName=...&Password=...` (query parameters).
  2. Attach `Authorization: Bearer <TOKEN>` centrally using an ASP.NET Core **`DelegatingHandler`** registered on a typed `HttpClient` (do not manually add `Authorization` headers in controllers).
  3. Cache the token in memory (`IMemoryCache` / singleton token service). If the API returns `401 Unauthorized`, fetch a fresh token and **retry the request once**.

### Endpoints Used by This App

| Req | Feature | Method & Endpoint |
| :--- | :--- | :--- |
| Auth | Get app JWT token | `POST /api/JWTToken/Post?UserName=...&Password=...` |
| A1 | Member list | `GET /api/ManageMember/GetAllMember` |
| A1 | Add member | `POST /api/ManageMember/CreateMember` |
| A1 | Edit member | `POST /api/ManageMember/EditMember` |
| A2 | All point records | `POST /api/ManagePoint/GetAllPointAssignRecord` |
| A3 | Voucher list | `GET /api/MemberVoucher/GetAllVoucher` |
| A3 | Add voucher | `POST /api/ManageRewards/CreateVoucher` |
| A3 | Edit voucher | `POST /api/ManageRewards/EditVoucher` |
| A4* | Rewards list | `GET /api/ManageRewards/GetAllRewards` |
| A4* | Add reward | `POST /api/ManageRewards/CreateReward` |
| A4* | Edit reward | `POST /api/ManageRewards/EditReward` |
| A4* | Delete reward | `POST /api/ManageRewards/DeleteReward` |

---

## Secrets, Git & Shared-API Rules

- **No Secrets in Git**: Never put real API `UserName`/`Password` in `appsettings.json` or `appsettings.Development.json`. Store credentials in gitignored `appsettings.Local.json` or `dotnet user-secrets`, and keep empty placeholder keys in `appsettings.json` (or `appsettings.Example.json`).
- **Shared API Etiquette**: The backend is shared by the entire class. Prefix every created member, voucher, or reward with your group number (e.g., `G1 Aina`, `G1 RM5 Off`). **Only edit or delete records created by your own group.**
- **Fake Data Only**: Never enter real personal names, emails, or phone numbers.
- **Branching**: Develop on a branch and merge into `main` via a peer-reviewed Pull Request (a developer reviews the leader's PRs).

---

## Demo Flow Responsibilities

- **Step 1**: Admin adds a new voucher in this portal.
- **Step 8**: Admin opens `Point records` and verifies the new point record awarded by the POS.

---

## Local Commands

```powershell
# Run Admin MVC (http://localhost:5152 | https://localhost:7191)
dotnet run

# Build verification
dotnet build LoyaltySystem.Admin.csproj
```
