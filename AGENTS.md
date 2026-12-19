# AGENTS.md — Restaurant Loyalty System (Group Assignment)

## Project Overview

This repository contains **four front-end applications** for a restaurant loyalty system sharing a single pre-built backend API. No custom backend is needed.

- **Business Flow**: A customer eats at the restaurant, shows their QR code (phone number) at the counter, and receives points from the cashier's POS. The customer can later receive/use vouchers.
- **Core Sync Requirement**: When the POS awards points to a customer, the updated balance and history must appear across the mobile app, user web, and admin portal.
- **Points Formula**: `RM1 = 1 point`, rounded down (`Math.floor(amount)`). Example: `RM25.80` → `25` points.
- **Priority Rule**: Features marked with `*` are **bonus features** — implement them only after all core requirements work end-to-end.

---

## Repository Structure & Tech Stack

Use a single repository with the following app folders:

| Folder | App | Target User | Required Technology |
| :--- | :--- | :--- | :--- |
| `ionic/` | Mobile App | Customer | **Ionic Angular (`NgModule`)** — required |
| `mvc/User/` | User Web | Customer | **ASP.NET Core MVC (.NET 10.0)** |
| `mvc/Admin/` | Admin Portal | Admin | **ASP.NET Core MVC (.NET 10.0)** |
| `pos/` | Cashier POS | Cashier | Angular or Ionic |

---

## Team Roles & Ownership

- **Group Number**: `G2` *(prefix all created test records with `G2`, e.g. `G2 Aina`)*
- **Leader**: Builds `mvc/Admin/` (`A1–A4`). Creates repo, invites members, reviews/merges PRs, leads full testing and demo. *(A developer must review the leader's PRs.)*
- **Developer 1**: Builds `ionic/` (`M1–M6`) and `mvc/User/` (`W1–W4`). Shares consistent API contracts/flows across both apps; captures screenshots for `README.md`.
- **Developer 2**: Builds `pos/` (`P1–P7`). Writes and shares the Angular JWT HTTP interceptor; records the 3–5 minute demo video.

*(For a team of 2, divide the four apps and responsibilities between both members and document the split in `README.md`.)*

---

## Functional Requirements

### Mobile App — Customer (`ionic/`)
- **M1 — Register**: Collect name, email, phone number, birthday, and password. Validate and show errors if any field is empty or invalid. **No OTP required.**
- **M2 — Log in & Log out**: Authenticate using **email or phone number + password** (no OTP required).
- **M3 — See points**: Display latest points balance prominently on the home page; support pull-to-refresh.
- **M4 — Show QR code**: Generate a QR code containing the customer's phone number for the cashier to scan.
- **M5 — See history**: List transaction date, description, and points, newest first.
- **M6 — See vouchers**: List customer's vouchers with name and expiry date; tap a voucher to view details.

### User Web — Customer (`mvc/User/`)
- **W1 — Log in & Log out**: Same customer account as the mobile app (**email or phone number + password**, no OTP required).
- **W2 — See points & history**: Display the same points total and transaction history as the mobile app.
- **W3 — See rewards**: Show each reward's name, picture, and points needed.
- **W4* — Edit profile (bonus)**: Update name, email, and birthday.

### Admin Portal — Admin (`mvc/Admin/`)
- **A1 — Manage members**: List members, search by name or phone, add member, and edit member.
- **A2 — Check points**: Show all point records with customer, points, staff name, and date.
- **A3 — Manage vouchers**: Add and edit vouchers (name, description, discount, expiry date).
- **A4* — Manage rewards (bonus)**: Add, edit, and delete rewards with points needed.

### POS — Cashier (`pos/`)
Keep the POS minimal: merchant login + find customer + add sale/points + vouchers + transactions.
- **P1 — Log in**: Authenticate using merchant ID and password.
- **P2 — Scan QR code**: Open camera, scan customer's QR code, and display customer name.
- **P3 — Find by phone**: Fallback phone search if camera fails; display `Customer not found` when no match exists.
- **P4 — Key in the bill**: Enter total bill amount; reject zero or negative values (`<= 0`).
- **P5 — Add points**: Compute points from bill (`Math.floor`), prompt for staff password, add points, and show the new total.
- **P6 — Give a voucher**: Select a voucher for the customer, confirm, and record it; disallow expired vouchers.
- **P7 — Check transactions**: Display the customer's past sales and point records.

---

## UI/UX Guidelines & Wireframe Structure

### Global Design Rules (All 4 Apps)
1. Use a consistent primary color, font, and button style across all four apps, main color using #D95D39.
2. Give every screen **one clearly visible primary action button**.
3. Make all buttons and inputs at least **44 px** tall for touch usability.
4. Show a **loading spinner** while fetching/submitting and **disable submit buttons** to prevent double submissions.
5. Show clear feedback messages after every action (e.g., `10 points added`, `Customer not found`).
6. Show an empty-state message when a list has no items (e.g., `No transactions yet`).
7. Always ask for **confirmation before deleting** anything.

### Screen Layouts (Keep All Wireframe Elements)
- **Mobile (`ionic/`)**:
  - Bottom tabs: `Home`, `Vouchers`, `History`, `Profile`.
  - Login: App icon/name, Email or Phone Number, Password, primary `Log in` button, `New here? Register` link (no OTP).
  - Home: Greeting (`Hi, <Name>`), `My points` card, QR code (`Show this to the cashier`).
  - History & Vouchers: Card list (icon, title/description, timestamp/expiry, points/detail tap).
- **User Web (`mvc/User/`)**:
  - Login: Email or Phone Number, Password, primary `Log in` button (no OTP).
  - Top nav: App name, `Home`, `Profile`, `Log out`.
  - Home combines `My points` card (left), transaction history table (`Date`, `Transaction`, `Points`) (right), and `Rewards` card grid (below).
- **Admin Portal (`mvc/Admin/`)**:
  - Left sidebar: `Members`, `Point records`, `Rewards`, and `Log out`.
  - Right panel: Title, search input (`Search name or phone`), primary `+ Add ...` button, and data table (`Name`, `Phone`, `Status`, `Edit`).
  - Reuse the same layout for `Point records` and `Rewards` (include vouchers on the `Rewards` page).
- **POS (`pos/`)**:
  - Merchant login screen → 3-step flow:
    1. `Find customer`: `Scan QR code` button, phone input + `Find`, selectable customer card.
    2. `Add sale and points`: `Amount (RM)`, `Points`, `Staff password`, `Confirm`.
    3. `Transactions`: Customer sales/points list + `Next customer` button.
  - Voucher screen reuses the Step 3 list style.

---

## Backend API & Authentication

- **Base URL**: `https://xcodeappapi.xcode.com.my`
- **Swagger**: `https://xcodeappapi.xcode.com.my/swagger/v1/swagger.json` — test every endpoint in Swagger before writing client code.

### App-Level JWT Authentication
1. Request a token via `POST /api/JWTToken/Post` passing `UserName` and `Password` as **query parameters** (stored in gitignored local config files — never hardcoded in git).
2. Attach `Authorization: Bearer <TOKEN>` to every API request centrally:
   - **Ionic / Angular (`ionic/`, `pos/`)**: Use one shared Angular `HttpInterceptor`.
   - **ASP.NET Core MVC (`mvc/User/`, `mvc/Admin/`)**: Use one shared `DelegatingHandler` registered on a typed `HttpClient` with in-memory token caching.
3. If the API returns `401 Unauthorized`, fetch a fresh token and **retry the request once**.
4. Note: This JWT authorizes the **application** to call the API. Customer login and Merchant login are separate endpoints below. **No OTP endpoints are used.**

### Endpoints Reference

| Req | Feature | Method & Endpoint |
| :--- | :--- | :--- |
| Auth | Get app JWT token | `POST /api/JWTToken/Post?UserName=...&Password=...` |
| M1 | Register customer | `POST /api/MemberLogin/RegisterMember` |
| M2, W1 | Customer login (Email or Phone + Password, no OTP) | `POST /api/MemberLogin/CheckEmailPassword` *(for phone login, resolve email via `GetMemberDetails` / `FindMemberByPhone` first)* |
| M3, W2 | Profile & points | `POST /api/MemberDetails/GetMemberDetails` |
| M5, W2 | Transaction history | `POST /api/History/GetAllRecordByPhoneNumber` |
| M6, P6 | Customer's vouchers | `POST /api/MemberVoucher/GetVoucherByPhone` *(details: `POST /api/MemberVoucher/GetVoucherById`)* |
| W3 | Rewards list | `GET /api/MemberReward/GetRewards` |
| W4* | Edit profile (`UserName`, `Email`, `Birthday`, `PhoneNumber`) | `POST /api/MemberAccount/MemberEditProfile` |
| P1 | Merchant login | `POST /api/MerchantLogin/MerchantPosMachineLoginGetProfile` |
| P2 | Customer details (QR scan) | `POST /api/MerchantScanMemberInfo/ScanGetMemberDetails` |
| P3 | Find customer by phone | `POST /api/ManageMember/FindMemberByPhone` |
| P4 | Key in a cash sale | `POST /api/MerchantSpend/CashSpend` |
| P5 | Add points | `POST /api/ManagePoint/AssignPoint` |
| P6 | Record voucher | `POST /api/MerchantScanReward/ScanReward` |
| P7 | Customer's sales | `POST /api/MerchantTransactionHistories/GetMemberSpendRecords` |
| P7 | Customer's points | `POST /api/History/GetAssignPointRecordByPhoneNumber` |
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

> **Important API Caveat**: `POST /api/MerchantSpend/CashSpend` may already award points automatically. Check the customer's balance after calling `CashSpend` first so points are **not added twice**.

---

## Security, Git & Shared-API Rules

- **No Secrets in Git**: Never commit API usernames, passwords, staff credentials, merchant credentials, or JWT tokens. Store secrets in a gitignored config file and commit an example config file (e.g., `environment.example.ts`) with empty placeholder values.
- **Branching & PRs**: Each member develops on their own branch and merges into `main` via a **peer-reviewed Pull Request**. Never push unfinished work directly to `main`.
- **Fake Data Only**: Use fabricated names, emails, and phone numbers — never enter real personal information.
- **Shared API Etiquette**: The backend is shared by the entire class. Prefix all created test records with your group number (`G2`, e.g., `G2 Aina`). **Only edit or delete records created by your own group.**
- **Code Ownership**: Every member must understand and be able to explain their own code.

---

## End-to-End Demo Flow (Must Pass)

1. Admin adds a voucher in `mvc/Admin/`.
2. New customer registers in `ionic/`, logs in, and opens their QR code.
3. Cashier scans the customer's QR code in `pos/`.
4. Cashier enters the bill amount and awards points.
5. Cashier gives the customer a voucher.
6. Cashier views the customer's transactions in `pos/` and sees the new records.
7. Customer refreshes `ionic/` and `mvc/User/` and sees the updated points and history.
8. Admin views the new point record in `mvc/Admin/`.

---

## Submission Checklist

- [ ] Public/accessible GitHub repository link with `ionic/`, `mvc/User/`, `mvc/Admin/`, and `pos/` merged into `main`.
- [ ] `README.md` listing team members, app ownership, setup/run steps for all 4 apps, and screenshots.
- [ ] 3–5 minute demo video showing the complete 8-step demo flow.
- [ ] No credentials or tokens committed anywhere in git history; `.gitignore` and example config file present.
