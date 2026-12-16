// Prisma client
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('بدء عملية إضافة البيانات التجريبية...');

  try {
    // حذف البيانات الموجودة
    await prisma.propertyFeature.deleteMany();
    await prisma.propertyImage.deleteMany();
    await prisma.property.deleteMany();
    await prisma.feature.deleteMany();
    await prisma.user.deleteMany();

    // إضافة المستخدمين
    const hashedPassword = await bcrypt.hash('123456', 10);

    const users = await Promise.all([
      prisma.user.create({
        data: {
          email: 'admin@makaan24.com',
          password: hashedPassword,
          name: 'مدير النظام',
          phone: '+963-11-1234567',
          role: 'ADMIN',
        },
      }),
      prisma.user.create({
        data: {
          email: 'agent@makaan24.com',
          password: hashedPassword,
          name: 'أحمد محمد - وكيل عقاري',
          phone: '+963-11-2345678',
          role: 'AGENT',
        },
      }),
      prisma.user.create({
        data: {
          email: 'user@makaan24.com',
          password: hashedPassword,
          name: 'سارة أحمد',
          phone: '+963-11-3456789',
          role: 'USER',
        },
      }),
    ]);

    console.log('تم إضافة المستخدمين بنجاح');

    // إضافة الميزات
    const features = await Promise.all([
      prisma.feature.create({
        data: {
          name: 'حديقة',
          description: 'حديقة خاصة',
        },
      }),
      prisma.feature.create({
        data: {
          name: 'حمام سباحة',
          description: 'حمام سباحة خاص',
        },
      }),
      prisma.feature.create({
        data: {
          name: 'موقف سيارات',
          description: 'موقف سيارات خاص',
        },
      }),
      prisma.feature.create({
        data: {
          name: 'مصعد',
          description: 'مصعد كهربائي',
        },
      }),
      prisma.feature.create({
        data: {
          name: 'تدفئة مركزية',
          description: 'نظام تدفئة مركزية',
        },
      }),
      prisma.feature.create({
        data: {
          name: 'نظام أمان',
          description: 'نظام أمان متكامل',
        },
      }),
    ]);

    console.log('تم إضافة الميزات بنجاح');

    // إضافة العقارات
    const properties = [
      {
        title: 'فيلا فاخرة مع حديقة في دمشق',
        description: 'فيلا فاخرة مع حديقة واسعة وحمام سباحة، تصميم عصري مع لمسات شرقية أصيلة. تتميز بموقع استراتيجي في أرقى أحياء دمشق، قريبة من جميع الخدمات والمرافق الحيوية.',
        price: 500000000,
        area: 450,
        bedrooms: 5,
        bathrooms: 4,
        type: 'VILLA',
        status: 'AVAILABLE',
        address: 'حي المزة، شارع الفردوس',
        city: 'دمشق',
        country: 'سوريا',
        userId: users[1].id,
        images: [
          '/properties/villa1.jpg',
          '/properties/villa2.jpg',
          '/properties/villa3.jpg'
        ],
        features: [0, 1, 2, 4, 5] // حديقة، حمام سباحة، موقف، تدفئة، أمان
      },
      {
        title: 'شقة عصرية في حلب',
        description: 'شقة عصرية في قلب مدينة حلب، تتميز بالتصميم الحديث والموقع المتميز. قريبة من الجامعة والمراكز التجارية.',
        price: 150000000,
        area: 120,
        bedrooms: 3,
        bathrooms: 2,
        type: 'APARTMENT',
        status: 'AVAILABLE',
        address: 'حي الفرقان، شارع الجامعة',
        city: 'حلب',
        country: 'سوريا',
        userId: users[1].id,
        images: [
          '/properties/apartment1.jpg',
          '/properties/apartment2.jpg'
        ],
        features: [2, 3, 4] // موقف، مصعد، تدفئة
      },
      {
        title: 'منزل تقليدي في اللاذقية',
        description: 'منزل تقليدي جميل بإطلالة على البحر، يجمع بين الأصالة والحداثة. مناسب للعائلات الكبيرة.',
        price: 200000000,
        area: 200,
        bedrooms: 4,
        bathrooms: 3,
        type: 'HOUSE',
        status: 'AVAILABLE',
        address: 'حي الزراعة، قرب الكورنيش',
        city: 'اللاذقية',
        country: 'سوريا',
        userId: users[1].id,
        images: [
          '/properties/house1.jpg',
          '/properties/house2.jpg'
        ],
        features: [0, 2, 5] // حديقة، موقف، أمان
      },
      {
        title: 'مكتب تجاري في دمشق',
        description: 'مكتب تجاري في موقع استراتيجي في وسط دمشق، مناسب للشركات والمكاتب المهنية.',
        price: 300000000,
        area: 80,
        bedrooms: 0,
        bathrooms: 2,
        type: 'OFFICE',
        status: 'AVAILABLE',
        address: 'شارع بغداد، وسط البلد',
        city: 'دمشق',
        country: 'سوريا',
        userId: users[1].id,
        images: [
          '/properties/office1.jpg'
        ],
        features: [2, 3, 5] // موقف، مصعد، أمان
      },
      {
        title: 'أرض للبيع في ريف دمشق',
        description: 'قطعة أرض مميزة في ريف دمشق، مناسبة للاستثمار أو البناء السكني.',
        price: 100000000,
        area: 1000,
        bedrooms: 0,
        bathrooms: 0,
        type: 'LAND',
        status: 'AVAILABLE',
        address: 'منطقة قدسيا',
        city: 'ريف دمشق',
        country: 'سوريا',
        userId: users[1].id,
        images: [
          '/properties/land1.jpg'
        ],
        features: [] // لا توجد ميزات خاصة للأرض
      }
    ];

    for (const propertyData of properties) {
      const property = await prisma.property.create({
        data: {
          title: propertyData.title,
          description: propertyData.description,
          price: propertyData.price,
          area: propertyData.area,
          bedrooms: propertyData.bedrooms,
          bathrooms: propertyData.bathrooms,
          type: propertyData.type,
          status: propertyData.status,
          address: propertyData.address,
          city: propertyData.city,
          country: propertyData.country,
          userId: propertyData.userId,
        },
      });

      // إضافة الصور
      for (const imageUrl of propertyData.images) {
        await prisma.propertyImage.create({
          data: {
            url: imageUrl,
            propertyId: property.id,
          },
        });
      }

      // إضافة الميزات
      for (const featureIndex of propertyData.features) {
        await prisma.propertyFeature.create({
          data: {
            propertyId: property.id,
            featureId: features[featureIndex].id,
          },
        });
      }
    }

    console.log('تم إضافة العقارات بنجاح');
    console.log('تمت عملية إضافة البيانات التجريبية بنجاح!');

  } catch (error) {
    console.error('حدث خطأ أثناء إضافة البيانات التجريبية:', error);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

