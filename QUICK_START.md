# دليل التشغيل السريع - مشروع Makaan24

## 🚀 تشغيل المشروع (3 خطوات فقط!)

### المتطلبات الأساسية:
- Node.js (الإصدار 18 أو أحدث)
- PostgreSQL
- npm أو yarn

### الخطوة 1: إعداد قاعدة البيانات
```bash
# تشغيل PostgreSQL
sudo service postgresql start

# إنشاء قاعدة البيانات
sudo -u postgres createdb makaan24

# إنشاء مستخدم (إذا لم يكن موجوداً)
sudo -u postgres psql -c "CREATE USER ubuntu WITH SUPERUSER PASSWORD 'ubuntu';"
```

### الخطوة 2: تثبيت التبعيات وإعداد قاعدة البيانات
```bash
# تثبيت تبعيات الخلفية
cd backend
npm install

# تطبيق هجرة قاعدة البيانات
npx prisma migrate dev --name init

# إضافة البيانات الأولية
npm run db:seed

# تثبيت تبعيات الواجهة الأمامية
cd ../frontend
npm install
```

### الخطوة 3: تشغيل المشروع
```bash
# تشغيل الخلفية (في terminal منفصل)
cd backend
npm run start:dev

# تشغيل الواجهة الأمامية (في terminal آخر)
cd frontend
npm run dev
```

## 🌐 الوصول للتطبيق:
- **الواجهة الأمامية**: http://localhost:3000
- **API الخلفية**: http://localhost:3001/api
- **توثيق Swagger**: http://localhost:3001/api/docs

## 👥 حسابات جاهزة للاختبار:
- **مدير**: admin@makaan24.com / 123456
- **وكيل**: agent@makaan24.com / 123456
- **مستخدم**: user@makaan24.com / 123456

## 🛠️ أوامر مفيدة:
```bash
# فتح Prisma Studio لإدارة قاعدة البيانات
cd backend && npx prisma studio

# إعادة تعيين قاعدة البيانات
cd backend && npx prisma migrate reset --force

# بناء المشروع للإنتاج
cd backend && npm run build
cd frontend && npm run build
```

## 🔧 حل المشاكل الشائعة:

### مشكلة قاعدة البيانات:
```bash
# إذا فشل الاتصال بقاعدة البيانات
sudo service postgresql restart
sudo -u postgres psql -c "ALTER USER ubuntu PASSWORD 'ubuntu';"
```

### مشكلة المنافذ:
```bash
# إذا كان المنفذ مستخدماً
pkill -f "nest start"
pkill -f "next dev"
```

## 📁 هيكل المشروع:
```
makaan24/
├── backend/          # خلفية NestJS
├── frontend/         # واجهة أمامية Next.js
├── README.md         # دليل المشروع
└── package.json      # إعدادات المشروع الرئيسي
```

## ✨ الميزات المتاحة:
- 🏠 عرض العقارات مع الصور
- 🔍 بحث متقدم مع فلاتر
- 👤 نظام مصادقة كامل
- 📱 تصميم متجاوب
- 🌙 دعم الوضع الليلي
- 📊 لوحة تحكم
- 🖼️ رفع صور متعدد
- 💬 معلومات الوكلاء

المشروع جاهز للاستخدام! 🎉

