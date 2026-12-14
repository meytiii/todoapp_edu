# راهنمای نصب روی Windows Server

این سند نصب بومی (بدون Docker) سامانه روی ویندوز سرور را پوشش می دهد. همه دستورها در PowerShell با دسترسی Administrator اجرا می شوند.

## ۰. پیش نیازها

- Windows Server 2019 یا 2022 (ویندوز ۱۰ و ۱۱ هم برای آزمون مناسب اند)
- Node.js 20 یا جدیدتر (LTS) — نصب از فایل msi، گزینه Add to PATH
- PostgreSQL 16 یا جدیدتر — نصب از نصاب رسمی EnterpriseDB
- دسترسی به پورت ۳۰۰۰ از شبکه داخلی

بررسی نصب:

```powershell
node -v
npm -v
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" --version
```

## ۱. آماده سازی PostgreSQL

در نصب PostgreSQL یک رمز برای کاربر `postgres` تعیین می شود. سپس پایگاه داده و کاربر اختصاصی برنامه را بسازید:

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres -c "CREATE USER todoapp WITH PASSWORD 'RAMZ-E-GHOVI';"
```

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U postgres -c "CREATE DATABASE todoapp OWNER todoapp ENCODING 'UTF8';"
```

بررسی اتصال:

```powershell
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -U todoapp -d todoapp -c "select now();"
```

سرویس PostgreSQL باید روی Automatic باشد:

```powershell
Get-Service postgresql* | Set-Service -StartupType Automatic
```

## ۲. استقرار فایل های برنامه

پوشه برنامه را در مسیری بدون فاصله و بدون نیاز به دسترسی Administrator کپی کنید، برای نمونه `C:\apps\hamadan-tasks`.

```powershell
cd C:\apps\hamadan-tasks
npm ci
```

سپس فایل `.env` را از `.env.example` بسازید و مقادیر واقعی را وارد کنید:

```powershell
Copy-Item .env.example .env
notepad .env
```

مقادیر الزامی:

| کلید | توضیح |
| --- | --- |
| `DATABASE_URL` | `postgresql://todoapp:RAMZ-E-GHOVI@localhost:5432/todoapp?schema=public` |
| `SESSION_SECRET` | رشته تصادفی حداقل ۳۲ کاراکتری. با دستور زیر بسازید |
| `UPLOAD_DIR` | مسیر ذخیره پیوست ها، برای نمونه `C:\apps\hamadan-tasks\uploads` |
| `COOKIE_SECURE` | تا وقتی TLS راه اندازی نشده `false` بماند. بعد از HTTPS آن را `true` کنید |
| `RUN_SCHEDULER` | پیش فرض `true`. فقط اگر بیش از یک نمونه از برنامه اجرا می کنید روی `false` بگذارید |

ساخت رمز نشست:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

پوشه پیوست ها را بسازید و مطمئن شوید حساب سرویس به آن دسترسی نوشتن دارد:

```powershell
New-Item -ItemType Directory -Force -Path C:\apps\hamadan-tasks\uploads
```

## ۳. ساخت پایگاه داده و داده اولیه

```powershell
npx prisma migrate deploy
```

```powershell
npm run db:seed
```

داده اولیه: اداره «واحد حراست» با چهار بخش، و حساب مدیر سیستم با کد پرسنلی `000000` و رمز `123456`. اسکریپت seed تکرارپذیر است و رمز تغییر یافته مدیر را بازنویسی نمی کند.

پس از نخستین ورود، رمز `000000` را از صفحه «پروفایل» تغییر دهید.

## ۴. build و اجرای آزمایشی

```powershell
npm run build
```

```powershell
npm start
```

سپس از همان سرور `http://localhost:3000` را باز کنید. پس از آزمون با `Ctrl+C` متوقف کنید.

## ۵. اجرای دائمی به عنوان سرویس ویندوز

### روش الف: NSSM (پیشنهادی)

NSSM را از `nssm.cc` دانلود و در `C:\tools\nssm\nssm.exe` قرار دهید (فایل exe با معماری سیستم خودتان، 64-bit).

```powershell
C:\tools\nssm\nssm.exe install HamadanTasks "C:\Program Files\nodejs\node.exe" "C:\apps\hamadan-tasks\node_modules\next\dist\bin\next" start
```

تنظیمات ضروری:

```powershell
C:\tools\nssm\nssm.exe set HamadanTasks AppDirectory C:\apps\hamadan-tasks
```

```powershell
C:\tools\nssm\nssm.exe set HamadanTasks AppEnvironmentExtra NODE_ENV=production
```

```powershell
C:\tools\nssm\nssm.exe set HamadanTasks AppStdout C:\apps\hamadan-tasks\logs\out.log
```

```powershell
C:\tools\nssm\nssm.exe set HamadanTasks AppStderr C:\apps\hamadan-tasks\logs\err.log
```

```powershell
C:\tools\nssm\nssm.exe set HamadanTasks Start SERVICE_AUTO_START
```

```powershell
New-Item -ItemType Directory -Force -Path C:\apps\hamadan-tasks\logs
```

```powershell
Start-Service HamadanTasks
```

بررسی وضعیت و لاگ:

```powershell
Get-Service HamadanTasks
```

```powershell
Get-Content C:\apps\hamadan-tasks\logs\err.log -Tail 50
```

### روش ب: PM2

```powershell
npm install -g pm2 pm2-windows-startup
```

```powershell
cd C:\apps\hamadan-tasks
pm2 start "npm" --name hamadan-tasks -- start
```

```powershell
pm2 save
```

```powershell
pm2-startup install
```

در این روش پس از هر بار `npm run build` دستور `pm2 restart hamadan-tasks` را اجرا کنید.

## ۶. فایروال ویندوز

```powershell
New-NetFirewallRule -DisplayName "Hamadan Tasks 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Domain,Private
```

از شبکه داخلی، آدرس `http://SERVER-IP:3000` در دسترس خواهد بود. آدرس IP ثابت سرور را در DNS داخلی یا در پیام به کارکنان ثبت کنید.

اگر پورت ۳۰۰۰ اشغال است، آن را با متغیر محیطی عوض کنید:

```powershell
C:\tools\nssm\nssm.exe set HamadanTasks AppEnvironmentExtra NODE_ENV=production PORT=8080
```

## ۷. پشتیبان گیری خودکار PostgreSQL

فایل `scripts\backup-db.ps1` را بسازید (رمز را از `.env` یا متغیر محیطی بخوانید):

```powershell
$ErrorActionPreference = "Stop"
$backupDir = "C:\backups\hamadan-tasks"
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd_HH-mm"
$file = Join-Path $backupDir "todoapp_$stamp.sql"
$env:PGPASSWORD = "RAMZ-E-GHOVI"
& "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe" -U todoapp -h localhost -d todoapp -F c -f $file
Remove-Item Env:\PGPASSWORD
Get-ChildItem $backupDir -Filter "todoapp_*.sql" | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } | Remove-Item
```

ثبت زمان بندی روزانه با Task Scheduler (ساعت ۲ بامداد):

```powershell
schtasks /Create /TN "HamadanTasks Backup" /SC DAILY /ST 02:00 /RL HIGHEST /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File C:\apps\hamadan-tasks\scripts\backup-db.ps1"
```

پوشه `uploads` را هم در همان زمان بندی یا با یک Task جداگانه کپی کنید، چون پیوست ها در پایگاه داده نیستند:

```powershell
robocopy C:\apps\hamadan-tasks\uploads C:\backups\hamadan-tasks\uploads /MIR
```

آزمون بازیابی روی پایگاه داده آزمایشی:

```powershell
& "C:\Program Files\PostgreSQL\16\bin\pg_restore.exe" -U todoapp -h localhost -d todoapp_restore -c C:\backups\hamadan-tasks\todoapp_2026-01-01_02-00.sql
```

## ۸. به روز رسانی نسخه

```powershell
Stop-Service HamadanTasks
cd C:\apps\hamadan-tasks
git pull
npm ci
npx prisma migrate deploy
npm run build
Start-Service HamadanTasks
```

پیش از هر به روز رسانی یک پشتیبان دستی بگیرید.

## ۹. عیب یابی

| نشانه | بررسی |
| --- | --- |
| صفحه سفید یا خطای ۵۰۰ | `logs\err.log` و وجود `SESSION_SECRET` در `.env` |
| «کد پرسنلی یا رمز عبور نادرست است» برای همه | اجرای `npm run db:seed` و بررسی `DATABASE_URL` |
| پیوست آپلود می شود ولی دانلود نمی شود | دسترسی نوشتن حساب سرویس به `UPLOAD_DIR` |
| کارهای زمان بندی شده ساخته نمی شوند | مقدار `RUN_SCHEDULER` و لاگ `[scheduler]` |
| دسترسی از شبکه ممکن نیست | `New-NetFirewallRule` و گوش دادن برنامه روی `0.0.0.0` (پیش فرض Next.js) |
| فونت فارسی درست نیست | وجود فایل های `IRANYekan-*.ttf` در `public\fonts` |
| لوگو نمایش داده نمی شود | وجود `public\images\logo.png` یا `logo.webp` |

## ۱۰. امنیت و نگهداری

- رمز پیش فرض `000000` را در نخستین ورود تغییر دهید و برای همه کاربران جدید رمز متفاوت تعیین کنید (پنل مدیر سیستم، بازنشانی رمز).
- فایل `.env` را در مخزن قرار ندهید و دسترسی آن را به حساب سرویس محدود کنید.
- پشتیبان پایگاه داده و پوشه پیوست ها را جداگانه نگه دارید؛ بازیابی فقط با هر دو کامل است.
- اگر بعدا HTTPS راه اندازی کردید، `COOKIE_SECURE=true` را در `.env` تنظیم و سرویس را restart کنید.
