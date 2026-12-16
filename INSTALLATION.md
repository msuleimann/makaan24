# دليل التثبيت المفصل - مشروع Makaan24

هذا الدليل يوفر تعليمات تفصيلية لتثبيت وإعداد مشروع Makaan24 على بيئات مختلفة.

## المتطلبات الأساسية

قبل البدء، تأكد من تثبيت البرامج التالية:

- **Node.js**: الإصدار 18 أو أحدث
- **npm** أو **yarn**: مدير حزم Node.js
- **PostgreSQL**: الإصدار 14 أو أحدث
- **Git**: للحصول على نسخة من المشروع (اختياري)

## خطوات التثبيت

### 1. الحصول على المشروع

#### خيار 1: استخدام Git
```bash
git clone https://github.com/yourusername/makaan24.git
cd makaan24
```

#### خيار 2: استخدام ملف ZIP
```bash
# استخراج الملف
unzip makaan24.zip
cd makaan24
```

### 2. إعداد قاعدة البيانات PostgreSQL

#### على نظام Ubuntu/Debian
```bash
# تثبيت PostgreSQL إذا لم يكن مثبتاً
sudo apt update
sudo apt install postgresql postgresql-contrib

# تشغيل الخدمة
sudo service postgresql start

# إنشاء قاعدة البيانات
sudo -u postgres psql -c "CREATE DATABASE makaan24;"

# إنشاء مستخدم وإعطاء صلاحيات
sudo -u postgres psql -c "CREATE USER makaan24user WITH ENCRYPTED PASSWORD 'your_password';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE makaan24 TO makaan24user;"
```

#### على نظام Windows
1. قم بتثبيت PostgreSQL من [الموقع الرسمي](https://www.postgresql.org/download/windows/)
2. افتح pgAdmin أو أداة مشابهة
3. قم بإنشاء قاعدة بيانات جديدة باسم `makaan24`
4. قم بإنشاء مستخدم جديد وإعطائه صلاحيات على قاعدة البيانات

### 3. إعداد ملفات البيئة

#### ملف البيئة للخلفية (backend/.env)
قم بإنشاء ملف `.env` في مجلد `backend` بالمحتوى التالي:

```
# Database - إعدادات قاعدة البيانات
DATABASE_URL="postgresql://makaan24user:your_password@localhost:5432/makaan24?schema=public"

# JWT - إعدادات التوثيق
JWT_SECRET="your_jwt_secret_key"
JWT_EXPIRES_IN="7d"

# App - إعدادات التطبيق
PORT=3001
NODE_ENV=development

# Upload - إعدادات رفع الملفات
UPLOAD_DIR="uploads"
MAX_FILE_SIZE=5242880
```

#### ملف البيئة للواجهة الأمامية (frontend/.env.local)
قم بإنشاء ملف `.env.local` في مجلد `frontend` بالمحتوى التالي:

```
NEXT_PUBLIC_API_URL=http://localhost:3001/api
NEXT_PUBLIC_UPLOADS_URL=http://localhost:3001/uploads
```

### 4. تثبيت التبعيات

#### تثبيت تبعيات الخلفية
```bash
cd backend
npm install
# أو باستخدام yarn
yarn install
```

#### تثبيت تبعيات الواجهة الأمامية
```bash
cd ../frontend
npm install
# أو باستخدام yarn
yarn install
```

### 5. إعداد قاعدة البيانات

```bash
cd ../backend
# تطبيق هجرات قاعدة البيانات
npx prisma migrate dev --name init

# إضافة البيانات الأولية
npm run db:seed
# أو باستخدام yarn
yarn db:seed
```

### 6. تشغيل المشروع للتطوير

#### تشغيل الخلفية
```bash
cd backend
npm run start:dev
# أو باستخدام yarn
yarn start:dev
```

#### تشغيل الواجهة الأمامية
```bash
cd ../frontend
npm run dev
# أو باستخدام yarn
yarn dev
```

### 7. بناء المشروع للإنتاج

#### بناء الخلفية
```bash
cd backend
npm run build
# أو باستخدام yarn
yarn build
```

#### بناء الواجهة الأمامية
```bash
cd ../frontend
npm run build
# أو باستخدام yarn
yarn build
```

### 8. تشغيل المشروع في بيئة الإنتاج

#### تشغيل الخلفية
```bash
cd backend
npm run start:prod
# أو باستخدام yarn
yarn start:prod
```

#### تشغيل الواجهة الأمامية
```bash
cd ../frontend
npm run start
# أو باستخدام yarn
yarn start
```

## الوصول إلى المشروع

- **الواجهة الأمامية**: http://localhost:3000
- **API الخلفية**: http://localhost:3001/api
- **توثيق Swagger**: http://localhost:3001/api/docs
- **Prisma Studio** (لإدارة قاعدة البيانات): http://localhost:5555 (بعد تشغيل `npx prisma studio`)

## حل المشاكل الشائعة

### مشكلة الاتصال بقاعدة البيانات
إذا واجهت مشاكل في الاتصال بقاعدة البيانات:
1. تأكد من تشغيل خدمة PostgreSQL
2. تحقق من صحة بيانات الاتصال في ملف `.env`
3. تأكد من وجود صلاحيات كافية للمستخدم

```bash
# إعادة تشغيل PostgreSQL
sudo service postgresql restart
```

### مشكلة المنافذ المستخدمة
إذا كانت المنافذ مستخدمة بالفعل:

```bash
# للتحقق من العمليات التي تستخدم المنفذ 3000
lsof -i :3000
# للتحقق من العمليات التي تستخدم المنفذ 3001
lsof -i :3001

# لإنهاء العمليات
kill -9 [PID]
```

### مشكلة تثبيت التبعيات
إذا واجهت مشاكل في تثبيت التبعيات:

```bash
# حذف مجلد node_modules وملف package-lock.json
rm -rf node_modules package-lock.json
# إعادة تثبيت التبعيات
npm install
```

## الدعم والمساعدة

إذا واجهت أي مشاكل أخرى، يرجى:
1. مراجعة [الأسئلة الشائعة](FAQ.md)
2. فتح issue جديد على GitHub
3. التواصل مع فريق الدعم على info@makaan24.com

---

تم تحديث هذا الدليل آخر مرة في: يونيو 2025

