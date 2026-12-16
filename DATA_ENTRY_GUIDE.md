# دليل إدخال البيانات الحقيقية - مشروع Makaan24

## 📊 طرق إدخال البيانات

### 1. إدخال البيانات عبر الواجهة الأمامية (الطريقة الأسهل)

#### تسجيل الدخول
1. افتح المتصفح وانتقل إلى: http://localhost:3000
2. اضغط على "تسجيل الدخول"
3. استخدم أحد الحسابات التالية:
   - **وكيل عقاري**: `agent@makaan24.com` / `123456`
   - **مدير النظام**: `admin@makaan24.com` / `123456`

#### إضافة عقار جديد
1. بعد تسجيل الدخول، اضغط على "إضافة عقار"
2. املأ النموذج بالمعلومات التالية:

**المعلومات الأساسية:**
- العنوان: مثل "شقة فاخرة في حي المالكي"
- الوصف: وصف مفصل للعقار
- السعر: بالليرة السورية (مثل: 250000000)
- المساحة: بالمتر المربع (مثل: 150)
- عدد الغرف: (مثل: 3)
- عدد الحمامات: (مثل: 2)

**الموقع:**
- العنوان: العنوان التفصيلي
- المدينة: دمشق، حلب، اللاذقية، إلخ
- البلد: سوريا

**التفاصيل:**
- نوع العقار: شقة، منزل، فيلا، مكتب، أرض، تجاري
- الحالة: متاح، مباع، مؤجر، قيد الانتظار

3. ارفع صور العقار (يُفضل 3-5 صور)
4. اضغط "حفظ"

### 2. إدخال البيانات عبر Prisma Studio (للمطورين)

#### فتح Prisma Studio
```bash
cd backend
npx prisma studio
```

#### إضافة مستخدم جديد
1. انتقل إلى جدول "User"
2. اضغط "Add record"
3. املأ البيانات:
   ```
   email: "newuser@example.com"
   password: "$2b$10$..." (استخدم bcrypt لتشفير كلمة المرور)
   name: "اسم المستخدم"
   phone: "+963-XX-XXXXXXX"
   role: "USER" أو "AGENT" أو "ADMIN"
   ```

#### إضافة عقار جديد
1. انتقل إلى جدول "Property"
2. اضغط "Add record"
3. املأ البيانات:
   ```
   title: "عنوان العقار"
   description: "وصف مفصل"
   price: 200000000
   area: 120.5
   bedrooms: 3
   bathrooms: 2
   type: "APARTMENT"
   status: "AVAILABLE"
   address: "العنوان التفصيلي"
   city: "دمشق"
   country: "سوريا"
   userId: "معرف المستخدم"
   ```

### 3. إدخال البيانات عبر API (للتطبيقات الخارجية)

#### الحصول على رمز المصادقة
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "agent@makaan24.com",
    "password": "123456"
  }'
```

#### إضافة عقار جديد
```bash
curl -X POST http://localhost:3001/api/properties \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "title": "شقة للبيع في دمشق الجديدة",
    "description": "شقة عصرية بتشطيب فاخر في منطقة دمشق الجديدة، قريبة من جميع الخدمات",
    "price": 180000000,
    "area": 110,
    "bedrooms": 2,
    "bathrooms": 2,
    "type": "APARTMENT",
    "status": "AVAILABLE",
    "address": "دمشق الجديدة، شارع المتنبي",
    "city": "دمشق",
    "country": "سوريا"
  }'
```

#### إضافة صور للعقار
```bash
curl -X POST http://localhost:3001/api/properties/{propertyId}/images \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "image=@/path/to/image.jpg"
```

### 4. إدخال البيانات بالجملة (Bulk Import)

#### إنشاء ملف CSV
قم بإنشاء ملف CSV بالتنسيق التالي:
```csv
title,description,price,area,bedrooms,bathrooms,type,address,city,country
"شقة في المزة","شقة جميلة",150000000,100,2,1,"APARTMENT","المزة","دمشق","سوريا"
"فيلا في قدسيا","فيلا فاخرة",400000000,300,4,3,"VILLA","قدسيا","ريف دمشق","سوريا"
```

#### سكريبت الاستيراد
```javascript
// import-properties.js
const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const csv = require('csv-parser');

const prisma = new PrismaClient();

async function importProperties() {
  const properties = [];
  
  fs.createReadStream('properties.csv')
    .pipe(csv())
    .on('data', (row) => {
      properties.push({
        title: row.title,
        description: row.description,
        price: parseFloat(row.price),
        area: parseFloat(row.area),
        bedrooms: parseInt(row.bedrooms),
        bathrooms: parseInt(row.bathrooms),
        type: row.type,
        address: row.address,
        city: row.city,
        country: row.country,
        userId: 'USER_ID_HERE', // ضع معرف المستخدم
        status: 'AVAILABLE'
      });
    })
    .on('end', async () => {
      for (const property of properties) {
        await prisma.property.create({ data: property });
      }
      console.log('تم استيراد العقارات بنجاح');
    });
}

importProperties();
```

## 📋 أمثلة على البيانات الحقيقية

### عقارات سكنية

#### شقة في دمشق
```json
{
  "title": "شقة 3 غرف في حي الصالحية",
  "description": "شقة واسعة ومشمسة في الطابق الثالث، تتميز بإطلالة جميلة على الحديقة. تحتوي على 3 غرف نوم، صالون، مطبخ مجهز، وحمامين. قريبة من المدارس والمراكز التجارية.",
  "price": 175000000,
  "area": 125,
  "bedrooms": 3,
  "bathrooms": 2,
  "type": "APARTMENT",
  "address": "حي الصالحية، شارع الجلاء",
  "city": "دمشق",
  "country": "سوريا"
}
```

#### فيلا في حلب
```json
{
  "title": "فيلا مستقلة في حي الفرقان",
  "description": "فيلا مستقلة بحديقة واسعة، تصميم معماري أنيق. تحتوي على 4 غرف نوم، 3 حمامات، صالة استقبال كبيرة، مطبخ واسع، وموقف سيارتين.",
  "price": 350000000,
  "area": 280,
  "bedrooms": 4,
  "bathrooms": 3,
  "type": "VILLA",
  "address": "حي الفرقان، شارع الكندي",
  "city": "حلب",
  "country": "سوريا"
}
```

### عقارات تجارية

#### مكتب في دمشق
```json
{
  "title": "مكتب تجاري في شارع بغداد",
  "description": "مكتب تجاري في موقع حيوي، مناسب للشركات والمكاتب المهنية. يحتوي على 4 غرف، استقبال، ومرافق صحية.",
  "price": 280000000,
  "area": 90,
  "bedrooms": 0,
  "bathrooms": 2,
  "type": "OFFICE",
  "address": "شارع بغداد، وسط البلد",
  "city": "دمشق",
  "country": "سوريا"
}
```

### أراضي

#### أرض في ريف دمشق
```json
{
  "title": "أرض للبيع في منطقة قطنا",
  "description": "قطعة أرض مميزة بمساحة واسعة، مناسبة للاستثمار أو البناء السكني. تتميز بموقع هادئ وإطلالة جميلة.",
  "price": 120000000,
  "area": 800,
  "bedrooms": 0,
  "bathrooms": 0,
  "type": "LAND",
  "address": "منطقة قطنا",
  "city": "ريف دمشق",
  "country": "سوريا"
}
```

## 🖼️ إضافة الصور

### رفع الصور عبر الواجهة
1. في نموذج إضافة العقار، اضغط على "اختيار الصور"
2. اختر صور عالية الجودة (يُفضل 1920x1080 أو أعلى)
3. يمكن رفع حتى 10 صور لكل عقار

### أنواع الصور المطلوبة
- صورة خارجية للعقار
- صور الغرف الرئيسية
- صور المطبخ والحمامات
- صور الحديقة أو الشرفة (إن وجدت)
- صور الإطلالة

### مواصفات الصور
- التنسيق: JPG, PNG, WebP
- الحد الأقصى للحجم: 5 MB لكل صورة
- الدقة المُفضلة: 1920x1080 أو أعلى

## 🏷️ إضافة الميزات

### الميزات المتوفرة
- حديقة
- حمام سباحة
- موقف سيارات
- مصعد
- تدفئة مركزية
- نظام أمان

### إضافة ميزة جديدة
```bash
# عبر Prisma Studio
# انتقل إلى جدول "Feature"
# أضف ميزة جديدة مثل:
{
  "name": "تكييف مركزي",
  "description": "نظام تكييف مركزي للعقار"
}
```

## 📞 نصائح مهمة

### جودة البيانات
- استخدم أوصافاً مفصلة وواضحة
- تأكد من دقة الأسعار والمساحات
- أضف معلومات الاتصال الصحيحة

### الصور
- استخدم صوراً عالية الجودة
- تأكد من إضاءة جيدة في الصور
- اعرض جميع أجزاء العقار المهمة

### التصنيف
- اختر النوع الصحيح للعقار
- حدد الحالة بدقة (متاح، مباع، إلخ)
- استخدم العنوان الكامل والدقيق

---

**ملاحظة**: يمكنك دائماً تعديل أو حذف البيانات لاحقاً عبر الواجهة الأمامية أو Prisma Studio.

