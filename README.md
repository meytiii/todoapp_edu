# برمک

برنامه ریزی و مدیریت کارها — سامانه داخلی مدیریت کارها، کارهای گروهی و گزارش اقدامات برای اداره کل آموزش و پرورش استان همدان. رابط کاربری فارسی، راست به چپ، فقط حالت روشن و کاملا آفلاین.

## پشته فنی

- Next.js (App Router) + TypeScript strict + Tailwind CSS 4
- Prisma ORM + SQLite (فایل محلی روی Windows Server، بدون نیاز به سرور پایگاه داده جداگانه)
- احراز هویت محلی با کد پرسنلی، کوکی امضا شده HttpOnly و bcrypt
- تقویم شمسی محلی، فونت IRANYekan محلی، آیکن های lucide-react (بسته بندی شده، بدون CDN)

## راه اندازی سریع

```bash
npm install
copy .env.example .env
# SESSION_SECRET و در صورت نیاز مسیر DATABASE_URL را در .env تنظیم کنید
npx prisma migrate deploy
npm run db:seed
npm run dev
```

حساب مدیر سیستم پیش فرض: کد پرسنلی `000000` و رمز `123456`.

راهنمای کامل نصب روی سرور در [DEPLOYMENT_WINDOWS.md](DEPLOYMENT_WINDOWS.md) است.

## فونت IRANYekan

فایل های خریداری شده فونت را در دو مسیر قرار دهید:

```
public/fonts/IRANYekan-Regular.ttf
public/fonts/IRANYekan-Medium.ttf
public/fonts/IRANYekan-Bold.ttf
public/fonts/IRANYekan-Black.ttf
```

همین فایل ها را می توانید در `src/assets/fonts/` هم نگه دارید تا همراه مخزن باشند؛ مسیر بارگذاری در `src/app/globals.css` تعریف شده است.

اگر یکی از فایل ها موجود نباشد برنامه خطا نمی دهد و همان وزن با فونت جایگزین سیستم (`Tahoma`, `Segoe UI`, `Arial`) نمایش داده می شود. برای همین از `@font-face` ساده استفاده شده است، نه از `next/font/local` که در نبود فایل، کل build را متوقف می کند.

## لوگو

فایل لوگو را در `public/images/logo.png` قرار دهید. اگر نبود، `logo.webp` و در نهایت یک نشان متنی مینیمال نمایش داده می شود.

## اسکریپت ها

| دستور | کاربرد |
| --- | --- |
| `npm run dev` | اجرای محیط توسعه |
| `npm run build` | build تولیدی |
| `npm start` | اجرای نسخه تولیدی |
| `npm run db:migrate` | اعمال migration ها (`prisma migrate deploy`) |
| `npm run db:seed` | داده اولیه (اداره، بخش ها، مدیر سیستم) — تکرارپذیر |
| `npm run check` | بررسی TypeScript، قاعده نیم فاصله و آزمون خودکار منطق تاریخ و قفل گزارش |
| `npm run self-check` | آزمون واحد تقویم شمسی، تکرار زمان بندی و قفل یک ساعته |
| `npm run smoke` | آزمون سرتاسری با سرور در حال اجرا (نقش ها، دسترسی ها، قفل گزارش، اعلان ها) |
| `npm run check:zwnj` | اطمینان از نبود نیم فاصله در متن های فارسی |

## آزمون

```bash
npm run check          # TypeScript + نیم فاصله + self-check
npm run dev            # در ترمینال دیگر
npm run smoke          # نیازمند پایگاه داده seed شده و سرور روی پورت ۳۱۰۰
```

اسکریپت `smoke` کاربران آزمایشی با کدهای `۹۰۰۰۰۱` تا `۹۰۰۰۰۵` می سازد و در پایان پاک می کند. برای اجرا، سرور را روی پورت ۳۱۰۰ بالا بیاورید: `npm run dev -- --port 3100`.

## مستندات

- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) — قانون بصری برنامه
- [DEPLOYMENT_WINDOWS.md](DEPLOYMENT_WINDOWS.md) — نصب، سرویس ویندوز، فایروال و پشتیبان گیری
