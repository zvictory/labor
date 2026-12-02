> Stabler'dagi `docs/api/pos-bonus.md` nusxasi (2026-12-02, `feat/pos-bonus` 300d0743). Farq bo'lsa, Stabler'dagisi to'g'ri.

# Bonus programme API

The endpoints the bonus club (Telegram bot and mini-app) and the online store call. The
till uses its own endpoints in the same module (`find_member`, `create_member`,
`issue_card`, `set_birth_date`, and `customer` / `bonus` on `create_pos_invoice`).

Code: `stabler/api/pos_bonus.py`. Tests: `stabler/tests/test_pos_bonus_bench.py`.

## Terms

- 5% of what a member pays, as points; 1 point = 1 UZS.
- Bonus lasts 180 days. Spending takes the soonest-expiring bonus first.
- Bonus can pay a whole sale, up to the member's balance (no percentage cap).
- One programme per company. A member of a company is a Customer on that company's
  programme; one company never sees another's members.
- The company must have the `pos_bonus` module switched on and a bonus expense account
  (`pos_bonus_settings_save`, admin).

## Calling

```
POST https://<site>/api/method/stabler.api.pos_bonus.<endpoint>
Authorization: token <api_key>:<api_secret>
Content-Type: application/json
```

Read endpoints also answer `GET` with query parameters.

**User.** A user with the `Bonus API` role (created by patch v147) and nothing else. If the
user has an Allowed Companies list, it must include the company.

| Role | May call |
|---|---|
| `Bonus API`, System Manager, Stabler Admin | every endpoint below |
| `Sales User`, `Sales Manager` | everything except the five that give or take bonus |

**Errors.** Frappe's error body, with `exc_type`:

| HTTP | `exc_type` | When |
|---|---|---|
| 403 | `PermissionError` | wrong role, company outside the user's list, module off |
| 404 | `DoesNotExistError` | `customer` is not a member of this company |
| 417 | `ValidationError` | bad phone, not enough bonus, zero or negative amount, missing key |

**Keys.** Every endpoint that gives or takes bonus takes a `key`. The same key twice
returns the first answer and changes nothing, so a retry after a timeout is always safe.
Suggested keys: `welcome:<customer>`, `birthday:<customer>:<year>`,
`billz:<billz_id>`, `order:<no>:spend`, `order:<no>:earn`.

## Members

### `bonus_find_member` — `company`, `query`

`query` is a card code (EAN-13) or a phone in any form (`+998 90 123 45 67`, `901234567`).
Returns the member, or `null`.

```json
{
  "customer": "CUST-00042",
  "name": "Dilnoza",
  "phone": "+998901234567",
  "birth_date": "1994-03-08",
  "balance": 28500,
  "cards": ["2901234567896"],
  "first_purchase": "2025-11-02"
}
```

### `bonus_create_member` — `company`, `name`, `phone`, `birth_date?`

Opens a member. If a member of this company already has the phone, returns that member
instead (no duplicate). Same answer as `bonus_find_member`.

### `bonus_set_birth_date` — `company`, `customer`, `birth_date`

Writes only into an empty field. Returns `true` if written, `false` if one was already on
file (a member can't move a birthday to collect the gift twice).

### `bonus_issue_card` — `company`, `customer`

Returns the member's active card code, issuing a new one (prefix `29`, never an item
barcode) if they have none.

## Bonus

### `bonus_grant` — `company`, `customer`, `points`, `reason`, `key`, `expires_on?`

Gives bonus outside a sale: welcome 20 000, birthday 50 000, the Billz import (with
`expires_on` = cutover + 180 days). Returns the entry name.

### `bonus_spend` — `company`, `customer`, `points`, `key`

An online order spends bonus. Refuses, writing nothing, when the balance is short.
Returns the entry names.

### `bonus_unspend` — `company`, `key`

The order was cancelled: gives back what `key` spent. Returns the points given back
(0 on a second call).

### `bonus_earn` — `company`, `customer`, `paid`, `key`

The order was delivered: 5% of `paid`. Returns the entry name, or `null` for nothing to
earn.

### `bonus_unearn` — `company`, `key`

The order came back: takes back what it earned, never below zero.

```json
{"taken_back": 4000, "already_spent": 6000}
```

## What changed

### `bonus_changes` — `company`, `since`

Members whose balance may have moved since `since` (server time, `YYYY-MM-DD HH:MM:SS`),
with their balance **now**, and members' sales in the same window. Send the answer's
`until` as the next `since`. The window starts 2 minutes before `since`, so a member may
come twice; compare balances, not events.

A member is listed for a new entry, a sale submitted or cancelled, an entry deleted
(unspend, unearn, a cancelled return), or bonus that expired.

```json
{
  "until": "2026-12-02 14:05:00.123456",
  "members": [{"customer": "CUST-00042", "name": "Dilnoza", "phone": "+998901234567", "balance": 28500}],
  "sales": [
    {
      "invoice": "ACC-SINV-2026-00981",
      "customer": "CUST-00042",
      "posting_date": "2026-12-02",
      "branch": "Till Chilonzor",
      "grand_total": 200000,
      "bonus_spent": 30000,
      "items": [{"item_code": "...", "item_name": "...", "qty": 1}]
    }
  ]
}
```

## Example

```bash
curl -s -X POST "https://<site>/api/method/stabler.api.pos_bonus.bonus_grant" \
  -H "Authorization: token <api_key>:<api_secret>" \
  -H "Content-Type: application/json" \
  -d '{"company": "<company>", "customer": "CUST-00042", "points": 50000,
       "reason": "Birthday", "key": "birthday:CUST-00042:2026"}'
```
