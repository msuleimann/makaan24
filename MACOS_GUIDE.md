# دليل التشغيل الشامل لمشروع Makaan24 على نظام macOS

## 📋 المتطلبات الأساسية

### 1. تثبيت Node.js
```bash
# تحميل وتثبيت Node.js (الإصدار 18 أو أحدث)
# من الموقع الرسمي: https://nodejs.org/
# أو باستخدام Homebrew:
brew install node

# التحقق من التثبيت
node --version
npm --version
```

### 2. تثبيت PostgreSQL
```bash
# تثبيت PostgreSQL باستخدام Homebrew
brew install postgresql@15

# تشغيل خدمة PostgreSQL
brew services start postgresql@15

# إنشاء قاعدة بيانات
createdb makaan24
```

### 3. تثبيت Git (اختياري)
```bash
# تثبيت Git باستخدام Homebrew
brew install git
```

## 🚀 خطوات التشغيل

### الخطوة 1: استخراج المشروع
```bash
# انتقل إلى مجلد سطح المكتب
cd ~/Desktop

# استخراج ملف ZIP
unzip makaan24-fixed.zip
cd makaan24
```

### الخطوة 2: تثبيت التبعيات
```bash
# تثبيت تبعيات الخلفية
cd backend
npm install

# تثبيت تبعيات الواجهة الأمامية
cd ../frontend
npm install

# العودة إلى المجلد الرئيسي
cd ..
```

### الخطوة 3: إعداد قاعدة البيانات
```bash
cd backend

# نسخ ملف الإعدادات
cp .env.example .env

# تعديل ملف .env (اختياري - الإعدادات الافتراضية تعمل)
# DATABASE_URL="postgresql://username:password@localhost:5432/makaan24"
```

### الخطوة 4: تطبيق هجرات قاعدة البيانات
```bash
# تطبيق الهجرات
npx prisma migrate dev --name init

# إضافة البيانات التجريبية
npm run db:seed
```

### الخطوة 5: تشغيل المشروع

#### الطريقة الأولى: تشغيل منفصل
```bash
# تشغيل الخلفية (في terminal منفصل)
cd backend
npm run start:dev

# تشغيل الواجهة الأمامية (في terminal آخر)
cd frontend
npm run dev
```

#### الطريقة الثانية: تشغيل متزامن
```bash
# من المجلد الرئيسي
npm run dev
```

### الخطوة 6: الوصول للتطبيق
- **الواجهة الأمامية**: http://localhost:3000
- **API الخلفية**: http://localhost:3001/api
- **توثيق Swagger**: http://localhost:3001/api/docs

## 📊 البيانات التجريبية المتوفرة

### المستخدمون:
1. **مدير النظام**
   - البريد الإلكتروني: `admin@makaan24.com`
   - كلمة المرور: `123456`

2. **وكيل عقاري**
   - البريد الإلكتروني: `agent@makaan24.com`
   - كلمة المرور: `123456`

3. **مستخدم عادي**
   - البريد الإلكتروني: `user@makaan24.com`
   - كلمة المرور: `123456`

### العقارات المتوفرة:
1. **فيلا فاخرة في دمشق** - 500,000,000 ل.س
2. **شقة عصرية في حلب** - 150,000,000 ل.س
3. **منزل تقليدي في اللاذقية** - 200,000,000 ل.س
4. **مكتب تجاري في دمشق** - 300,000,000 ل.س
5. **أرض للبيع في ريف دمشق** - 100,000,000 ل.س

## 🔧 إضافة بيانات حقيقية

### 1. إضافة عقار جديد عبر الواجهة
1. سجل دخول كوكيل عقاري أو مدير
2. انتقل إلى "إضافة عقار"
3. املأ جميع البيانات المطلوبة
4. ارفع الصور
5. احفظ العقار

### 2. إضافة عقار عبر API
```bash
# مثال على إضافة عقار عبر API
curl -X POST http://localhost:3001/api/properties \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "title": "شقة للبيع في دمشق",
    "description": "شقة جميلة في موقع مميز",
    "price": 200000000,
    "area": 120,
    "bedrooms": 3,
    "bathrooms": 2,
    "type": "APARTMENT",
    "address": "شارع الثورة",
    "city": "دمشق",
    "country": "سوريا"
  }'
```

### 3. تعديل البيانات في قاعدة البيانات مباشرة
```bash
# فتح Prisma Studio لتعديل البيانات
cd backend
npx prisma studio
```

## 🐳 التشغيل باستخدام Docker (اختياري)

### تثبيت Docker
```bash
# تحميل Docker Desktop من الموقع الرسمي
# https://www.docker.com/products/docker-desktop/

# التحقق من التثبيت
docker --version
docker compose version
```

### تشغيل المشروع
```bash
# تشغيل جميع الخدمات
docker compose up -d

# مراقبة السجلات
docker compose logs -f

# إيقاف الخدمات
docker compose down
```

## 🛠️ حل المشاكل الشائعة

### مشكلة: المنفذ مستخدم
```bash
# إيقاف العمليات على المنفذ 3000
lsof -ti:3000 | xargs kill -9

# إيقاف العمليات على المنفذ 3001
lsof -ti:3001 | xargs kill -9
```

### مشكلة: خطأ في قاعدة البيانات
```bash
# إعادة تعيين قاعدة البيانات
cd backend
npx prisma migrate reset --force
npm run db:seed
```

### مشكلة: خطأ في التبعيات
```bash
# حذف node_modules وإعادة التثبيت
rm -rf node_modules package-lock.json
npm install
```

### مشكلة: خطأ في Prisma
```bash
# إعادة توليد Prisma Client
npx prisma generate
```

## 📱 اختبار التطبيق

### 1. اختبار الواجهة الأمامية
- تصفح العقارات
- البحث والفلترة
- تسجيل الدخول
- إضافة عقار جديد

### 2. اختبار API
```bash
# اختبار الصحة العامة
curl http://localhost:3001/api/health

# الحصول على قائمة العقارات
curl http://localhost:3001/api/properties

# تسجيل الدخول
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@makaan24.com", "password": "123456"}'
```

## 🔒 الأمان والإنتاج

### تغيير كلمات المرور الافتراضية
1. غيّر `JWT_SECRET` في ملف `.env`
2. غيّر كلمات مرور المستخدمين الافتراضية
3. استخدم قاعدة بيانات منفصلة للإنتاج

### إعدادات الإنتاج
```bash
# بناء المشروع للإنتاج
cd backend
npm run build

cd ../frontend
npm run build
```

## 📞 الدعم والمساعدة

إذا واجهت أي مشاكل:
1. تأكد من تثبيت جميع المتطلبات
2. تحقق من تشغيل PostgreSQL
3. راجع سجلات الأخطاء في Terminal
4. تأكد من أن المنافذ 3000 و 3001 غير مستخدمة

---

**ملاحظة**: هذا الدليل مخصص لنظام macOS. للأنظمة الأخرى، قد تختلف بعض الأوامر.

