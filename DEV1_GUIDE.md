# Developer 1 Guide — Restaurant Loyalty System

Summary of all key requirements, UI/UX rules, Swagger API contracts, demo flow, and submission rules extracted from the assignment PDF and `swagger.json` for **Developer 1**.

---

## 1. Your Scope & Responsibilities (Developer 1)

- **Group Number**: **`G2`** *(prefix all created test accounts/records with `G2`, e.g. `G2 Aina`, so your team never collides with other groups on the shared class API)*
- **Mobile App (`ionic/`)**: Customer features **`M1–M6`** using **Ionic Angular (`NgModule`)**.
- **User Web (`mvc/User/`)**: Customer features **`W1–W4*`** using **ASP.NET Core MVC (.NET 10.0)**.
- **Other Team Duties**:
  - Share consistent API logic/contracts across both apps.
  - Take screenshots of the apps for `README.md`.
  - Review PRs (e.g., review Leader's PRs; merge your own work via peer-reviewed PRs).
- **Timeline**: 1 week (7-day plan below).
- **Priority Rule**: Features marked with `*` (`W4*` Edit Profile) are **bonus features** — build them only after `M1–M6`, `W1–W3`, and the full demo flow work end-to-end.
- **Core Business Rule**:
  - Points formula: `RM1 = 1 point`, rounded down (`Math.floor(amount)`). Example: `RM25.80` → `25` points.
  - **Sync Requirement**: Points balance and transaction history in Mobile App and User Web must use the same customer account and immediately reflect points awarded by the POS upon refresh.

---

## 2. Functional Requirements

### Mobile App — Customer (`M1–M6`)

| ID | Feature | Details & Rules |
| :--- | :--- | :--- |
| **M1** | **Register** | Collect **name, email, phone number, birthday, and password**. Validate every field and show clear error messages if any field is empty or invalid. **No OTP required.** |
| **M2** | **Log in & Log out** | Customer logs in using **email or phone number + password** (no OTP). Persist session and clear cleanly on logout. |
| **M3** | **See points** | Display latest points balance prominently on the `Home` tab. Support **pull-to-refresh** (`ion-refresher`). |
| **M4** | **Show QR code** | Generate a scannable QR code containing the **customer's phone number** on the `Home` tab (`Show this to the cashier`). |
| **M5** | **See history** | List each transaction's **date/time, description, and points (`+points`)**, sorted **newest first**. |
| **M6** | **See vouchers** | List customer's vouchers with **name and expiry date** using the same card list style as History. **Tap a voucher to view details.** |

### User Web — Customer (`W1–W4*`)

| ID | Feature | Details & Rules |
| :--- | :--- | :--- |
| **W1** | **Log in & Log out** | Use the **same customer account** as the mobile app (**email or phone number + password**, no OTP). Clean logout clearing session/cookie. |
| **W2** | **See points & history** | Display the **same points total and transaction history** as the mobile app (newest first). |
| **W3** | **See rewards** | Display each reward's **name, picture/icon, and points needed**. |
| **W4\*** | **Edit profile (bonus)** | Allow updating **name, email, and birthday** with validation and feedback. |

---

## 3. UI/UX & Wireframe Guidelines

### Global Design Rules (All 4 Apps)
1. **Consistent Branding**: Same main color (**`#D95D39`** per root `AGENTS.md`), font, and button style across all four apps.
2. **Primary Action**: One clearly visible primary button per screen.
3. **Touch Targets**: All buttons and inputs must be at least **44 px** tall.
4. **Loading & Double-Submit Prevention**: Show a loading spinner while fetching/submitting and **disable submit buttons** during requests.
5. **Action Feedback**: Show clear feedback messages after every action (e.g., `Login successful`, `Profile updated`, `Invalid credentials`).
6. **Empty States**: Show a friendly message when a list has no items (e.g., `No transactions yet`, `No vouchers available`, `No rewards available`).
7. **Destructive Confirmation**: Always ask for confirmation before deleting anything.

### Mobile App Wireframe Elements
- **Login**: App icon/name, Email/Phone input, Password input, primary `Log in` button, `New here? Register` link.
- **Register**: Name, Email, Phone Number, Birthday, Password, inline validation errors, primary `Register` button.
- **Bottom Tabs**: `Home`, `Vouchers`, `History`, `Profile`.
- **Home Tab**: Greeting (`Hi, <Name>`), `My points` card, QR code card (`Show this to the cashier`), pull-to-refresh.
- **History Tab**: Card list (icon, title/description, timestamp, `+points`).
- **Vouchers Tab**: Same card list layout as History (icon, voucher name, expiry date; tap for detail view/modal).
- **Profile Tab**: Customer details + `Log out` button.

### User Web Wireframe Elements
- **Login**: Email/Phone input, Password input, primary `Log in` button, error feedback.
- **Top Nav Bar**: App logo/name (left); `Home`, `Profile`, `Log out` (right).
- **Home Page (single combined view)**:
  - **Top-Left**: `My points` card (prominent balance + customer name).
  - **Top-Right**: Transaction history table (`Date`, `Transaction`, `Points`).
  - **Bottom**: `Rewards` card grid (picture/icon, reward name, points needed).
- **Profile Page (`W4*`)**: Customer details + edit form (Name, Email, Birthday).

---

## 4. Backend API & Swagger Reference (Developer 1)

- **Base URL**: `https://xcodeappapi.xcode.com.my`
- **Swagger JSON**: `https://xcodeappapi.xcode.com.my/swagger/v1/swagger.json`

### App-Level JWT Authentication
1. Request token via `POST /api/JWTToken/Post?UserName=<USERNAME>&Password=<PASSWORD>` (**query parameters**).
   - **Security**: Store credentials in gitignored local config files only (never commit them to Git!).
2. Attach `Authorization: Bearer <TOKEN>` automatically on every API request:
   - **Ionic (`ionic/`)**: One shared Angular `HttpInterceptor`.
   - **User Web (`mvc/User/`)**: One shared ASP.NET Core `DelegatingHandler` on a typed `HttpClient` with in-memory token caching.
3. **401 Retry**: If any request returns `401 Unauthorized`, fetch a fresh JWT token and **retry the request once**.
4. **Important**: This JWT authorizes the *application* to call the API; it is separate from customer login.

### Developer 1 Endpoints & Exact Request Schemas (from Swagger)

| Req | Feature | Method & Endpoint | Request Payload / Params |
| :--- | :--- | :--- | :--- |
| **Auth** | Get JWT Token | `POST /api/JWTToken/Post` | Query params: `UserName`, `Password` |
| **M1** | Register Customer | `POST /api/MemberLogin/RegisterMember` | JSON (`RegisterMemberParam`): `{ Name, Email, PhoneNumber, Password, Birthday, ReferralBy?, EmailSubcribe?, Image?, ImageByte? }` |
| **M2, W1** | Customer Login (Email) | `POST /api/MemberLogin/CheckEmailPassword` | JSON (`EmailLogin`): `{ Email, Password }` |
| **M2, W1** | Phone Lookup (for Phone Login without OTP) | `POST /api/MemberDetails/GetMemberDetails` or `POST /api/ManageMember/FindMemberByPhone` | JSON (`PostPhoneNumberParam`): `{ PhoneNumber }` → resolve `Email`, then authenticate via `CheckEmailPassword` *(verify exact behavior in Swagger first)* |
| **M3, W2** | Profile & Points | `POST /api/MemberDetails/GetMemberDetails` | JSON (`PostPhoneNumberParam`): `{ PhoneNumber }` → returns `MemberDetails` (`Name`, `Email`, `PhoneNumber`, `BirthDate`, `Point`, `Balance`, `Tier`, `AccountStatus`, etc.) |
| **M5, W2** | Transaction History | `POST /api/History/GetAllRecordByPhoneNumber` | JSON (`HistoryParam`): `{ PhoneNumber }` *(also `POST /api/History/GetAssignPointRecordByPhoneNumber` for point-only records)* |
| **M6** | Customer's Vouchers | `POST /api/MemberVoucher/GetVoucherByPhone` | JSON (`PostPhoneNumberParam`): `{ PhoneNumber }` |
| **M6** | Voucher Details (optional) | `POST /api/MemberVoucher/GetVoucherById` | JSON (`FindVoucherParam`): `{ RewardId, PhoneNumber }` |
| **W3** | Rewards List | `GET /api/MemberReward/GetRewards` | No body/params *(optional detail: `POST /api/MemberReward/FindReward` with `{ RewardId }`)* |
| **W4\*** | Edit Profile (bonus) | `POST /api/MemberAccount/MemberEditProfile` | JSON (`MemberEditParam`): `{ PhoneNumber, UserName, Email, Birthday, ImageByte? }` *(note: field is `UserName`, not `Name`!)* |

> **Note on OTP endpoints in Swagger**: Ignore `RequestOTP`, `RegisterOtp`, `GenerateMailOTP`, and `MemberMobileLoginGetProfile` — no OTP is required for this project.

---

## 5. End-to-End Demo Flow (Your Parts Highlighted)

1. Admin adds a voucher in Admin Portal.
2. **[Dev 1 — Mobile]** New customer registers in Mobile App, logs in, and opens their QR code.
3. Cashier scans the customer's QR code in POS.
4. Cashier keys in the bill and awards points.
5. Cashier gives the customer a voucher.
6. Cashier checks the customer's transactions in POS.
7. **[Dev 1 — Mobile & User Web]** Customer refreshes Mobile App and User Web and sees the updated points, new transaction history, and voucher.
8. Admin views the new point record in Admin Portal.

---

## 6. 7-Day Plan (from PDF)

| Day | Focus |
| :--- | :--- |
| **Day 1** | Create GitHub repo, divide apps, test all endpoints in Swagger |
| **Day 2** | Create projects, implement JWT token fetch + HTTP interceptor / `DelegatingHandler` |
| **Day 3** | Finish login & first screen of each app |
| **Day 4** | Finish main features (points, QR code, rewards, members, sales) |
| **Day 5** | Finish history & voucher screens, loading spinners, empty states, error messages |
| **Day 6** | Merge everything into `main` and test full 8-step demo flow together |
| **Day 7** | Fix bugs, write `README.md` (with screenshots), record 3–5 min demo video |

---

## 7. Git, Security & Shared API Rules

- **No Secrets in Git**: Never commit API `UserName`, `Password`, or JWT tokens. Put them in gitignored config files (`appsettings.Local.json` for MVC; gitignored `environment.local.ts` / `environment.secrets.ts` for Ionic) and commit example files with empty values.
- **Branching & PRs**: Work on your own feature branch and merge into `main` via peer-reviewed Pull Request.
- **Fake Data Only**: Never enter real personal names, emails, or phone numbers.
- **Shared Class API Etiquette**: Prefix all created test accounts/records with your group number (`G2`, e.g., `G2 Aina`). Only edit/delete records created by your own group.
- **Submission Checklist**:
  - Accessible GitHub repo with all apps merged into `main`
  - `README.md` with member names, app ownership, setup/run steps, and screenshots
  - 3–5 minute demo video showing the full 8-step flow
