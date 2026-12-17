# مكان24 — Makaan24

منصة عقارية متكاملة (Full Stack) لبيع وشراء واستئجار العقارات في سوريا وألمانيا — **موقع ويب + تطبيق قابل للتثبيت (PWA) + تطبيق أندرويد و iOS** من نفس الكود. الواجهة بثلاث لغات: **العربية (من اليمين لليسار)، الألمانية، الإنكليزية**.

## المزايا

- بحث مع فلاتر (بيع/إيجار، النوع، المدينة، السعر، عدد الغرف، العملة) وترتيب وتقسيم صفحات
- صفحة إعلان مع معرض صور بالسحب، المزايا، وتواصل مباشر (اتصال، واتساب، إيميل، مشاركة)
- حسابات مستخدمين (JWT)، إضافة وتعديل وحذف الإعلانات، وتحديد الإعلان كمُباع أو مؤجَّر
- **رفع الصور** (حتى 15 صورة): تصغير بالمتصفح، تحويل إلى WebP بالسيرفر مع حذف بيانات الموقع (GPS)، اختيار صورة الغلاف
- وضع ليلي، شريط تنقل سفلي للموبايل، يعمل بدون إنترنت (Service Worker)

## التشغيل على اللابتوب

المتطلبات: Node.js 22 أو أحدث، و Docker Desktop.

```bash
# 1) قاعدة البيانات
docker compose -f docker-compose.dev.yml up -d

# 2) السيرفر (API) — http://localhost:3001/api
cd backend
cp .env.example .env     # عدّل DATABASE_URL إلى: postgresql://makaan:makaan@localhost:5432/makaan24
npm install
npx prisma migrate deploy
npm run build && npm run db:seed:demo    # بيانات تجريبية (يطبع كلمة سر حساب التجربة)
npm run start:dev

# 3) الموقع — http://localhost:3000 (بتيرمينال تاني)
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

## النشر على الإنترنت

الشرح الكامل بملف [DEPLOYMENT.md](DEPLOYMENT.md): سيرفر Linux + دومين + أمر واحد `docker compose up -d --build`، وشهادة HTTPS بتنعمل تلقائياً.

## التطبيق (أندرويد و iOS)

الشرح بملف [MOBILE_APP.md](MOBILE_APP.md). باختصار:

```bash
cd frontend
npm install
npm run cap:android    # بيفتح Android Studio ← Run لتجربة التطبيق ← Generate Signed App Bundle للنشر على Google Play
npm run cap:ios        # على الماك مع Xcode
```

## قبل الإطلاق

- عبّي **الـ Impressum** وراجع **سياسة الخصوصية** بصفحة `legal` (إلزامي بألمانيا).
- استخدم كلمات سر قوية بملف `.env` ولا ترفعه على GitHub أبداً.
- فعّل نسخ احتياطي يومي لقاعدة البيانات والصور.
