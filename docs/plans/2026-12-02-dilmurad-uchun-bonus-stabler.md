# Labor bonus dasturi: Billz'dan Stabler POS'ga — Dilmurad uchun (2026-12-02)

**Kimdan:** Zafar. **Kimga:** Dilmurad.
**Nima uchun:** siz tayyorlagan `labor-hammasi-2026-12-02.zip` (bonus klub va Instagram bot) asosida
nima qilinganini, nima qolganini va bundan keyin qanday birga ishlashimizni bitta joyda ko'rsatish.

## 1. Qisqacha

- Bonus hisobi (daftar) Billz'dan **Stabler**'ga (labor.erpstable.com, ERPNext) ko'chadi. Kassa ham
  Stabler POS bo'ladi.
- Sizning bonus klubingiz (@Labor_loyalty_bot, mini-app, xabarlar, hisobot) **qoladi**. Faqat
  `wallet/billz.py` o'rniga `wallet/stabler.py` adapteri yoziladi. Bu siz `DEVELOPER.md` 9-bo'limida
  yozgan rejaning aynan o'zi.
- Stabler tomoni tayyor (kod va testlar), lekin hali production'ga joylanmagan.
- Sizdan: kodni o'z git repozitoriyingizga joylash va Stabler adapterini yozish (6-bo'lim).

## 2. Zafarning qarorlari

| Mavzu | Qaror |
|---|---|
| Bonus daftari | **Stabler** (ERPNext Loyalty). Billz bonusi o'chadi |
| Keshbek | Hammaga **5%**, darajalar yo'q |
| Welcome bonus | **20 000**, bir marta (hozirgidek) |
| Tug'ilgan kun bonusi | **50 000**, yiliga bir marta |
| Bonus muddati | Yangi bonus: **180 kun**. Billz'dan kelgan balans: o'tish kunidan boshlab 180 kun. Tugashidan 14 kun oldin Telegram eslatma |
| Bonus bilan to'lash | **Cheklov yo'q**: balans yetgancha, xaridning hammasi |
| Kassada mijozni topish | Karta QR'i **va** telefon raqami |
| Pul qaytarish | Yo'q, faqat almashtirish. Qaytarilgan tovarning 5% bonusi balansdan olinadi, yangi tovar 5% beradi |

## 3. Zip'dan nimani oldik

| Zip'da | Nima qildik |
|---|---|
| `DEVELOPER.md` 9.1 — adapter interfeysi | Stabler API shu funksiyalarga moslab yozildi (5-bo'lim) |
| 9.2 — yangi POS'ga savollar | Hammasiga Stabler'da javob bor: telefon bo'yicha aniq qidirish, karta kodi, atomar `+N`, webhook o'rniga `bonus_changes` |
| 9.3 — ko'chirish rejasi | O'tish kuni tartibi (8-bo'lim) shunga asoslangan |
| 8 — biznes qoidalari | Stabler'da xuddi shunday (welcome, tug'ilgan kun, 5%) |
| Kassir: ism yoki telefonning oxirgi 4 raqami | Stabler kassasida ko'rsatiladi |
| `labor-bot/` (Instagram) | Hali tegmadik. Billz katalogini o'qiydi, Billz yopilsa ishlamay qoladi (6-bo'lim, 6-band) |
| `bazalar/` (shaxsiy ma'lumot) | Hech qayerga, hech qanday repozitoriyga ko'chirilmadi |

## 4. Stabler'da nima qilindi

| Ish | Holat |
|---|---|
| Kassada shisha etiketi (TSC TE200, logo, QR, shtrix-kod) | `main`'ga qo'shildi, production'da hali yo'q |
| 1-bosqich: bonus daftari va API (5-bo'lim) | Pull request, ko'rib chiqilmoqda |
| 2-bosqich: kassa ekrani (a'zo topish, yangi a'zo, karta berish, bonus bilan to'lash) | Pull request, 1-bosqich ustiga |

Stabler repozitoriysi yopiq (private). Sizga kerakli qismi — API hujjati — shu papkada nusxa sifatida:
`2026-12-02-stabler-bonus-api.md`.

Stabler qoidalari:
- ERPNext Loyalty Program, har bir kompaniyaga bitta. 1 ball = 1 so'm.
- Bonus sarflanganda **eng tez tugaydigan** bonusdan boshlanadi.
- Kompaniya bo'yicha yoqib-o'chiriladigan modul (`pos_bonus`), standart holatda **o'chiq**. O'chiq bo'lsa
  kassa bugungidek ishlaydi.
- Yangi karta kodlari `29` bilan boshlanadi, tasodifiy (ketma-ket emas). Billz kodlari o'zgarmasdan
  ko'chiriladi, mijozlar qo'lidagi QR'lar ishlashda davom etadi.

## 5. Bonus klub uchun Stabler API

```
POST https://labor.erpstable.com/api/method/stabler.api.pos_bonus.<uch>
Authorization: token <api_key>:<api_secret>
Content-Type: application/json
```

- Foydalanuvchi: faqat `Bonus API` roli bor alohida foydalanuvchi. Uni Zafar ochadi va kalitni o'zi
  Railway → wallet → Variables'ga kiritadi. Kalit xabarda yuborilmaydi.
- `company` — Labor kompaniyasining Stabler'dagi nomi (Zafar beradi).
- Bir xil `key` ikki marta kelsa, birinchi javob qaytadi va hech narsa o'zgarmaydi: timeout'dan keyin
  qayta so'rash har doim xavfsiz.

| `billz.py` funksiyasi | Stabler uchi | Farqi |
|---|---|---|
| `find_client(phone)` | `bonus_find_member(company, query)` | `query` — telefon (istalgan ko'rinishda) yoki karta kodi. `id` → `customer`, `first_transaction_date` → `first_purchase` |
| `create_client(phone, first_name, birth_date)` | `bonus_create_member(company, name, phone, birth_date?)` | Shu telefon bor bo'lsa, o'shani qaytaradi (dublikat yo'q) |
| `set_birth_date(client, birth_date)` | `bonus_set_birth_date(company, customer, birth_date)` | Faqat bo'sh bo'lsa yozadi. `true` / `false` qaytaradi |
| `get_customer(client_id)`, `active_card(client_id)` | `bonus_find_member` javobidagi `balance` va `cards` | Telefon yoki karta bilan so'raladi. `customer` nomi bo'yicha alohida uch kerak bo'lsa, ayting, qo'shamiz |
| `create_card(client_id)` | `bonus_issue_card(company, customer)` | Faol karta bo'lsa, o'shani qaytaradi |
| `list_clients` + `balances.py` polling | `bonus_changes(company, since)` | Butun bazani aylanmaydi: `since`'dan beri balansi o'zgargan a'zolar (hozirgi balansi bilan) va ularning xaridlari (sana, filial, tovarlar). Javobdagi `until` keyingi `since` bo'ladi. Bir a'zo ikki marta kelishi mumkin: hodisalarni emas, balanslarni solishtiring |
| `set_balance(client_id, balance)` | `bonus_grant(company, customer, points, reason, key, expires_on?)` | "Belgilash" yo'q, faqat `+N`. Kalitlar: `welcome:<customer>`, `birthday:<customer>:<yil>` |
| `BillzError` | HTTP 403 / 404 / 417 va `exc_type` | 403 — rol yoki modul, 404 — a'zo topilmadi, 417 — noto'g'ri telefon, bonus yetmaydi va h.k. |

Onlayn do'kon (laborparfum.com) uchun `bonus_spend`, `bonus_unspend`, `bonus_earn`, `bonus_unearn` ham
bor. Bonus klubga ular kerak emas.

## 6. Sizdan so'raladigan ishlar (3-bosqich)

1. **Repozitoriy.** GitHub'da **private** repozitoriy oching (tavsiya: bitta repo, ikki papka —
   `bonus-klub/` va `instagram-bot/`). Zafarni (`zvictory`) collaborator qilib qo'shing.
   - `.gitignore`ga: `.env`, `*.sqlite3`, `bazalar/`, `data/`. Birinchi commit'dan oldin `git status`
     bilan shaxsiy ma'lumot yo'qligini tekshiring.
   - Birinchi commit — Railway'dagi holat aynan, o'zgarishsiz. Shunda keyingi har bir o'zgarish aniq
     ko'rinadi.
2. **`wallet/stabler.py`** — `billz.py` bilan bir xil interfeys (5-bo'limdagi jadval). Qaysi adapter
   ishlashini `POS_ADAPTER=billz|stabler` muhit o'zgaruvchisi hal qiladi, standart — `billz`. Shunda
   joylash hech narsani o'zgartirmaydi; o'tish kuni bitta o'zgaruvchi bilan bo'ladi.
3. **`balances.py`** — butun bazani aylanish o'rniga `bonus_changes`. Kursor (`until`) `meta`
   jadvalida saqlanadi.
4. **Eslatmalar** (`reminders.py`) — `bonus_changes` javobidagi oxirgi xarid tovarlari nomi bilan
   shaxsiylashtirish.
5. **Testlar** (pytest, soxta Stabler'ga qarshi): topish, ochish, karta, sovg'a bonusining bir marta
   yozilishi, `bonus_changes` to'xtagan joyidan davom etishi, tungi soatlarda xabar yubormaslik.
6. **Instagram bot** (`labor-bot`) — katalog manbasini Billz'dan boshqasiga o'tkazish (qaysi biriga —
   9-bo'lim, 1-savol), soxta manba bilan test.
7. **Joylash** — Railway'ga faqat Zafar bilan kelishib. O'tish kunigacha production'da `billz`
   adapteri qoladi.

## 7. Qanday birga ishlaymiz va kuzatib boramiz

- Har bir ish — alohida branch va Pull Request. `main` — Railway'dagi holat.
- PR tavsifida: nima o'zgardi, nega, qanday sinaldi. Claude Code yozgan bo'lsa ham, PR'ni o'zingiz ko'rib
  chiqing.
- Zafar PR'larni o'qiydi va izoh qoldiradi. Merge — kelishilgan holda.
- Yangi g'oyalar: avval GitHub Issue (yoki `docs/` ichida qisqa md) — nima va nega. Keyin kod.
- Stabler tomonida o'zgarish kerak bo'lsa (yangi uch, yangi maydon): Issue'da yozing. Stabler kodini
  biz o'zgartiramiz.
- Maxfiy kalitlar faqat Railway Variables'da. Xabarda, Issue'da, PR'da — hech qachon. Kalit ko'rinib
  qolsa, darhol yangilanadi.
- Shaxsiy ma'lumot (mijozlar bazasi, telefonlar, Instagram yozishmalari) repozitoriyga, Issue'ga, PR'ga
  va chatga kirmaydi. Testlarda faqat soxta ma'lumot.
- Lokal ishga tushirishda `RUN_BOT=0`, `RUN_SCHEDULER=0` (siz `OQING.md`da yozgandek), aks holda
  production bot bilan to'qnashadi.

## 8. O'tish kuni tartibi (qisqa)

1. Kechqurun: Billz'da sotuv va bonus to'xtaydi. Bonus klubda `RUN_SCHEDULER=0`.
2. Billz'dan oxirgi o'qish → sinov ko'chirish → raqamlar mos kelsa, haqiqiy ko'chirish (Stabler skripti).
3. Bonus klub: `client_id` → Stabler `customer` xaritasi (ko'chirish skripti beradi), `balances`
   jadvali tozalanadi (`DELETE FROM balances`), `POS_ADAPTER=stabler`, `RUN_SCHEDULER=1`.
4. Ertalab kassalar Stabler'da. Test karta bilan: QR → a'zo topildi → xariddan keyin bot xabari.
5. Bot orqali hammaga e'lon: karta o'sha, balans o'sha, yangi 180 kun qoidasi.

Har bir qadam Zafarning roziligi bilan.

## 9. Ochiq savollar

1. Instagram bot katalogi qayerdan o'qisin: Stabler'danmi yoki onlayn do'kon (laborparfum.com)
   katalogidanmi?
2. Railway'ga kirish: Zafar sizni `labor-bot` loyihasiga a'zo qiladi (kalitlarni yubormaslik uchun).
   Sizga qulaymi?
3. `customer` nomi bo'yicha a'zoni o'qish uchi kerakmi (5-bo'lim, `get_customer`)?
4. Sizda zip'dan keyin yangi o'zgarishlar bormi? Bo'lsa, birinchi commit'dan keyin alohida PR qilib
   qo'shing — shunda nima yangiligi ko'rinadi.
