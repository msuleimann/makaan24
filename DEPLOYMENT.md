# دليل النشر - مشروع Makaan24

هذا الدليل يوضح كيفية نشر مشروع Makaan24 في بيئات مختلفة.

## النشر باستخدام Docker

### المتطلبات الأساسية
- Docker
- Docker Compose

### خطوات النشر

1. **استنساخ المشروع**
   ```bash
   git clone https://github.com/yourusername/makaan24.git
   cd makaan24
   ```

2. **إعداد متغيرات البيئة**
   ```bash
   # نسخ ملفات البيئة النموذجية
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   
   # تعديل الإعدادات حسب الحاجة
   nano backend/.env
   nano frontend/.env.local
   ```

3. **بناء وتشغيل الحاويات**
   ```bash
   docker-compose up -d
   ```

4. **تطبيق هجرات قاعدة البيانات وإضافة البيانات الأولية**
   ```bash
   docker-compose exec backend npx prisma migrate deploy
   docker-compose exec backend npm run db:seed
   ```

5. **الوصول إلى التطبيق**
   - الواجهة الأمامية: http://localhost:3000
   - API الخلفية: http://localhost:3001/api
   - توثيق Swagger: http://localhost:3001/api/docs

### إدارة الحاويات

- **إيقاف الحاويات**
  ```bash
  docker-compose down
  ```

- **عرض السجلات**
  ```bash
  docker-compose logs -f
  ```

- **إعادة بناء الحاويات بعد التغييرات**
  ```bash
  docker-compose up -d --build
  ```

## النشر على خادم VPS

### المتطلبات الأساسية
- Ubuntu 20.04 أو أحدث
- Node.js 18 أو أحدث
- PostgreSQL 14 أو أحدث
- Nginx
- PM2

### خطوات النشر

1. **تثبيت المتطلبات الأساسية**
   ```bash
   # تحديث النظام
   sudo apt update
   sudo apt upgrade -y
   
   # تثبيت Node.js
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt install -y nodejs
   
   # تثبيت PostgreSQL
   sudo apt install -y postgresql postgresql-contrib
   
   # تثبيت Nginx
   sudo apt install -y nginx
   
   # تثبيت PM2
   sudo npm install -g pm2
   ```

2. **إعداد قاعدة البيانات**
   ```bash
   # إنشاء مستخدم وقاعدة بيانات
   sudo -u postgres psql -c "CREATE USER makaan24user WITH ENCRYPTED PASSWORD 'your_password';"
   sudo -u postgres psql -c "CREATE DATABASE makaan24;"
   sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE makaan24 TO makaan24user;"
   ```

3. **استنساخ المشروع**
   ```bash
   git clone https://github.com/yourusername/makaan24.git
   cd makaan24
   ```

4. **إعداد الخلفية**
   ```bash
   cd backend
   
   # نسخ ملف البيئة النموذجي وتعديله
   cp .env.example .env
   nano .env
   
   # تثبيت التبعيات
   npm install
   
   # تطبيق هجرات قاعدة البيانات
   npx prisma migrate deploy
   
   # إضافة البيانات الأولية
   npm run db:seed
   
   # بناء التطبيق
   npm run build
   
   # تشغيل التطبيق باستخدام PM2
   pm2 start dist/main.js --name makaan24-backend
   ```

5. **إعداد الواجهة الأمامية**
   ```bash
   cd ../frontend
   
   # نسخ ملف البيئة النموذجي وتعديله
   cp .env.example .env.local
   nano .env.local
   
   # تثبيت التبعيات
   npm install
   
   # بناء التطبيق
   npm run build
   
   # تشغيل التطبيق باستخدام PM2
   pm2 start npm --name makaan24-frontend -- start
   ```

6. **إعداد Nginx**
   ```bash
   # إنشاء ملف تكوين للخلفية
   sudo nano /etc/nginx/sites-available/makaan24-backend
   ```
   
   أضف المحتوى التالي:
   ```nginx
   server {
       listen 80;
       server_name api.yourdomain.com;
   
       location / {
           proxy_pass http://localhost:3001;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```
   
   ```bash
   # إنشاء ملف تكوين للواجهة الأمامية
   sudo nano /etc/nginx/sites-available/makaan24-frontend
   ```
   
   أضف المحتوى التالي:
   ```nginx
   server {
       listen 80;
       server_name yourdomain.com;
   
       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```
   
   ```bash
   # تفعيل المواقع
   sudo ln -s /etc/nginx/sites-available/makaan24-backend /etc/nginx/sites-enabled/
   sudo ln -s /etc/nginx/sites-available/makaan24-frontend /etc/nginx/sites-enabled/
   
   # اختبار تكوين Nginx
   sudo nginx -t
   
   # إعادة تشغيل Nginx
   sudo systemctl restart nginx
   ```

7. **إعداد SSL (اختياري ولكن موصى به)**
   ```bash
   # تثبيت Certbot
   sudo apt install -y certbot python3-certbot-nginx
   
   # الحصول على شهادات SSL
   sudo certbot --nginx -d yourdomain.com -d api.yourdomain.com
   ```

8. **إعداد PM2 للتشغيل التلقائي عند إعادة تشغيل الخادم**
   ```bash
   pm2 startup
   pm2 save
   ```

## النشر على خدمات السحابة

### النشر على Vercel (للواجهة الأمامية)

1. **إنشاء حساب على Vercel**
   قم بإنشاء حساب على [Vercel](https://vercel.com) إذا لم يكن لديك حساب بالفعل.

2. **تثبيت Vercel CLI**
   ```bash
   npm install -g vercel
   ```

3. **تسجيل الدخول إلى Vercel**
   ```bash
   vercel login
   ```

4. **نشر الواجهة الأمامية**
   ```bash
   cd frontend
   vercel
   ```

5. **إعداد متغيرات البيئة**
   قم بإعداد متغيرات البيئة في لوحة تحكم Vercel.

### النشر على Heroku (للخلفية)

1. **إنشاء حساب على Heroku**
   قم بإنشاء حساب على [Heroku](https://heroku.com) إذا لم يكن لديك حساب بالفعل.

2. **تثبيت Heroku CLI**
   ```bash
   npm install -g heroku
   ```

3. **تسجيل الدخول إلى Heroku**
   ```bash
   heroku login
   ```

4. **إنشاء تطبيق Heroku**
   ```bash
   cd backend
   heroku create makaan24-backend
   ```

5. **إضافة قاعدة بيانات PostgreSQL**
   ```bash
   heroku addons:create heroku-postgresql:hobby-dev
   ```

6. **إعداد متغيرات البيئة**
   ```bash
   heroku config:set JWT_SECRET=your_jwt_secret_key
   heroku config:set JWT_EXPIRES_IN=7d
   heroku config:set NODE_ENV=production
   ```

7. **نشر التطبيق**
   ```bash
   git subtree push --prefix backend heroku main
   ```

8. **تطبيق هجرات قاعدة البيانات**
   ```bash
   heroku run npx prisma migrate deploy
   ```

9. **إضافة البيانات الأولية**
   ```bash
   heroku run npm run db:seed
   ```

## تحديث التطبيق

### تحديث النشر باستخدام Docker
```bash
# سحب التغييرات الجديدة
git pull

# إعادة بناء وتشغيل الحاويات
docker-compose up -d --build

# تطبيق هجرات قاعدة البيانات
docker-compose exec backend npx prisma migrate deploy
```

### تحديث النشر على خادم VPS
```bash
# سحب التغييرات الجديدة
git pull

# تحديث الخلفية
cd backend
npm install
npx prisma migrate deploy
npm run build
pm2 restart makaan24-backend

# تحديث الواجهة الأمامية
cd ../frontend
npm install
npm run build
pm2 restart makaan24-frontend
```

## النسخ الاحتياطي واستعادة قاعدة البيانات

### النسخ الاحتياطي
```bash
# باستخدام Docker
docker-compose exec postgres pg_dump -U makaan24user makaan24 > backup.sql

# على خادم VPS
sudo -u postgres pg_dump makaan24 > backup.sql
```

### استعادة النسخ الاحتياطي
```bash
# باستخدام Docker
cat backup.sql | docker-compose exec -T postgres psql -U makaan24user -d makaan24

# على خادم VPS
sudo -u postgres psql makaan24 < backup.sql
```

## مراقبة التطبيق

### مراقبة باستخدام PM2
```bash
# عرض حالة التطبيقات
pm2 status

# عرض السجلات
pm2 logs

# عرض استخدام الموارد
pm2 monit
```

### مراقبة باستخدام Docker
```bash
# عرض حالة الحاويات
docker-compose ps

# عرض السجلات
docker-compose logs -f

# عرض استخدام الموارد
docker stats
```

## حل المشاكل الشائعة

### مشاكل الاتصال بقاعدة البيانات
- تأكد من صحة بيانات الاتصال في ملف `.env`
- تأكد من تشغيل خدمة PostgreSQL
- تأكد من وجود صلاحيات كافية للمستخدم

### مشاكل CORS
- تأكد من إعداد CORS بشكل صحيح في الخلفية
- تأكد من استخدام عناوين URL صحيحة في الواجهة الأمامية

### مشاكل الأداء
- استخدم CDN لتحسين أداء الواجهة الأمامية
- قم بتكوين Nginx لتخزين الملفات الثابتة مؤقتًا
- استخدم Redis لتخزين الجلسات والبيانات المؤقتة

## الدعم والمساعدة

إذا واجهت أي مشاكل أخرى، يرجى:
1. مراجعة [الأسئلة الشائعة](FAQ.md)
2. فتح issue جديد على GitHub
3. التواصل مع فريق الدعم على info@makaan24.com

