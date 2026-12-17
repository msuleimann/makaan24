'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { fetchPropertyById } from '../../../lib/api';
import { Property } from '../../../types';
import SimilarProperties from '../../../components/SimilarProperties';
import { FaBed, FaBath, FaRulerCombined, FaMapMarkerAlt, FaPhone, FaWhatsapp, FaHeart, FaShare, FaPrint, FaRegCalendarAlt } from 'react-icons/fa';

export default function PropertyDetails({ params }: { params: { id: string } }) {
  const [property, setProperty] = useState<Property | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    const loadProperty = async () => {
      try {
        const data = await fetchPropertyById(params.id);
        setProperty(data);
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching property:', error);
        setIsLoading(false);
      }
    };

    loadProperty();
  }, [params.id]);

  // تحويل السعر إلى تنسيق مقروء
  const formatPrice = (price: number) => {
    return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " ل.س";
  };

  // تحديد نوع العقار بالعربية
  const getPropertyTypeArabic = (type: string) => {
    const types: Record<string, string> = {
      'APARTMENT': 'شقة',
      'VILLA': 'فيلا',
      'OFFICE': 'مكتب',
      'COMMERCIAL': 'تجاري',
      'LAND': 'أرض',
    };
    return types[type] || type;
  };

  // التعامل مع النقر على زر المفضلة
  const handleFavoriteClick = () => {
    setIsFavorite(!isFavorite);
  };

  // التعامل مع مشاركة العقار
  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: property?.title || 'عقار من Makaan24',
        text: property?.description || 'شاهد هذا العقار على منصة Makaan24',
        url: window.location.href,
      });
    } else {
      // نسخ الرابط إلى الحافظة إذا كانت ميزة المشاركة غير متوفرة
      navigator.clipboard.writeText(window.location.href);
      alert('تم نسخ الرابط إلى الحافظة');
    }
  };

  // التعامل مع طباعة صفحة العقار
  const handlePrint = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-12">
        <div className="animate-pulse">
          <div className="h-96 bg-gray-200 dark:bg-gray-700 rounded-lg mb-8"></div>
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-4"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-8"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full mb-4"></div>
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full mb-4"></div>
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full mb-4"></div>
            </div>
            <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <h1 className="text-2xl font-bold mb-4">العقار غير موجود</h1>
        <p className="mb-8">لم يتم العثور على العقار المطلوب</p>
        <Link href="/search" className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-md transition-colors">
          العودة إلى قائمة العقارات
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12">
      {/* شريط التنقل */}
      <div className="mb-6">
        <nav className="flex" aria-label="Breadcrumb">
          <ol className="inline-flex items-center space-x-1 md:space-x-3 rtl:space-x-reverse">
            <li className="inline-flex items-center">
              <Link href="/" className="inline-flex items-center text-sm font-medium text-gray-700 hover:text-primary-600 dark:text-gray-400 dark:hover:text-white">
                الرئيسية
              </Link>
            </li>
            <li>
              <div className="flex items-center">
                <span className="mx-2 text-gray-400">/</span>
                <Link href="/search" className="text-sm font-medium text-gray-700 hover:text-primary-600 dark:text-gray-400 dark:hover:text-white">
                  العقارات
                </Link>
              </div>
            </li>
            <li aria-current="page">
              <div className="flex items-center">
                <span className="mx-2 text-gray-400">/</span>
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400 line-clamp-1">
                  {property.title}
                </span>
              </div>
            </li>
          </ol>
        </nav>
      </div>

      {/* معرض الصور */}
      <div className="mb-8">
        <div className="relative h-[500px] rounded-lg overflow-hidden">
          <Image
            unoptimized
            src={property.images && property.images.length > 0 ? property.images[activeImageIndex].url : '/placeholder-property.svg'}
            alt={property.title}
            fill
            className="object-cover"
          />
          
          {/* أزرار التنقل بين الصور */}
          {property.images && property.images.length > 1 && (
            <>
              <button 
                onClick={() => setActiveImageIndex((prev) => (prev === 0 ? property.images!.length - 1 : prev - 1))}
                className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white w-10 h-10 rounded-full flex items-center justify-center transition-colors"
              >
                <span className="sr-only">السابق</span>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button 
                onClick={() => setActiveImageIndex((prev) => (prev === property.images!.length - 1 ? 0 : prev + 1))}
                className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white w-10 h-10 rounded-full flex items-center justify-center transition-colors"
              >
                <span className="sr-only">التالي</span>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </>
          )}
          
          {/* عدد الصور */}
          {property.images && property.images.length > 0 && (
            <div className="absolute bottom-4 right-4 bg-black/60 text-white px-3 py-1 rounded-full text-sm">
              {activeImageIndex + 1} / {property.images.length}
            </div>
          )}
        </div>
        
        {/* صور مصغرة */}
        {property.images && property.images.length > 1 && (
          <div className="flex mt-4 space-x-2 rtl:space-x-reverse overflow-x-auto pb-2">
            {property.images.map((image, index) => (
              <div 
                key={index}
                onClick={() => setActiveImageIndex(index)}
                className={`relative h-20 w-32 flex-shrink-0 cursor-pointer rounded-md overflow-hidden border-2 ${activeImageIndex === index ? 'border-primary-500' : 'border-transparent'}`}
              >
                <Image
                  unoptimized
                  src={image.url}
                  alt={`${property.title} - صورة ${index + 1}`}
                  fill
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* معلومات العقار */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* القسم الرئيسي */}
        <div className="md:col-span-2">
          <div className="flex justify-between items-start mb-4">
            <div>
              <div className="flex items-center mb-2">
                <span className={`inline-block px-3 py-1 text-xs font-semibold rounded-full mr-2 ${property.status === 'AVAILABLE' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                  {property.status === 'AVAILABLE' ? 'متاح' : 'محجوز'}
                </span>
                <span className={`inline-block px-3 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800`}>
                  {getPropertyTypeArabic(property.type)}
                </span>
              </div>
              <h1 className="text-3xl font-bold mb-2">{property.title}</h1>
              <div className="flex items-center text-gray-600 dark:text-gray-400 mb-4">
                <FaMapMarkerAlt className="mr-2 text-primary-500" />
                <p>{property.address}, {property.city}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-primary-600">{formatPrice(property.price)}</p>
            </div>
          </div>

          {/* المواصفات */}
          <div className="flex flex-wrap gap-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg mb-8">
            {property.bedrooms > 0 && (
              <div className="flex items-center">
                <div className="p-2 bg-white dark:bg-gray-700 rounded-lg mr-3">
                  <FaBed className="text-primary-500 text-xl" />
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">غرف النوم</p>
                  <p className="font-semibold">{property.bedrooms}</p>
                </div>
              </div>
            )}
            
            {property.bathrooms > 0 && (
              <div className="flex items-center">
                <div className="p-2 bg-white dark:bg-gray-700 rounded-lg mr-3">
                  <FaBath className="text-primary-500 text-xl" />
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">الحمامات</p>
                  <p className="font-semibold">{property.bathrooms}</p>
                </div>
              </div>
            )}
            
            <div className="flex items-center">
              <div className="p-2 bg-white dark:bg-gray-700 rounded-lg mr-3">
                <FaRulerCombined className="text-primary-500 text-xl" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">المساحة</p>
                <p className="font-semibold">{property.area} م²</p>
              </div>
            </div>
            
            <div className="flex items-center">
              <div className="p-2 bg-white dark:bg-gray-700 rounded-lg mr-3">
                <FaRegCalendarAlt className="text-primary-500 text-xl" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">تاريخ النشر</p>
                <p className="font-semibold">{new Date(property.createdAt).toLocaleDateString('ar-SY')}</p>
              </div>
            </div>
          </div>

          {/* الوصف */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold mb-4">الوصف</h2>
            <p className="text-gray-700 dark:text-gray-300 whitespace-pre-line">
              {property.description}
            </p>
          </div>

          {/* المميزات */}
          {property.features && (
            <div className="mb-8">
              <h2 className="text-2xl font-bold mb-4">المميزات</h2>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2">
                {property.features.map((item) => item.feature?.name || '').filter(Boolean).map((feature, index) => (
                  <li key={index} className="flex items-center">
                    <svg className="w-4 h-4 mr-2 text-primary-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"></path>
                    </svg>
                    {feature.trim()}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* الموقع */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold mb-4">الموقع</h2>
            <div className="h-80 bg-gray-200 dark:bg-gray-700 rounded-lg overflow-hidden">
              <div className="w-full h-full flex items-center justify-center">
                <p className="text-gray-500 dark:text-gray-400">خريطة الموقع</p>
              </div>
            </div>
          </div>
        </div>

        {/* الشريط الجانبي */}
        <div className="md:col-span-1">
          {/* بطاقة الاتصال */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-6 sticky top-24">
            <h3 className="text-xl font-bold mb-4">تواصل مع المالك</h3>
            
            <div className="flex items-center mb-6">
              <div className="w-12 h-12 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mr-4">
                <Image
                  src="/placeholder-user.svg"
                  alt="صورة المالك"
                  width={48}
                  height={48}
                  className="object-cover"
                />
              </div>
              <div>
                <p className="font-semibold">{property.user?.name || 'مالك العقار'}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">وكيل عقاري</p>
              </div>
            </div>
            
            <div className="space-y-3">
              <button className="w-full bg-primary-600 hover:bg-primary-700 text-white py-3 rounded-md flex items-center justify-center transition-colors">
                <FaPhone className="mr-2" />
                <span>اتصل الآن</span>
              </button>
              
              <button className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-md flex items-center justify-center transition-colors">
                <FaWhatsapp className="mr-2" />
                <span>واتساب</span>
              </button>
              
              <div className="flex justify-between mt-4">
                <button 
                  onClick={handleFavoriteClick}
                  className={`flex items-center justify-center px-4 py-2 rounded-md transition-colors ${isFavorite ? 'bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-300' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'}`}
                >
                  <FaHeart className={isFavorite ? 'text-red-500' : ''} />
                  <span className="ml-2">{isFavorite ? 'تمت الإضافة' : 'المفضلة'}</span>
                </button>
                
                <button 
                  onClick={handleShare}
                  className="flex items-center justify-center px-4 py-2 bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 rounded-md transition-colors hover:bg-gray-200 dark:hover:bg-gray-600"
                >
                  <FaShare />
                  <span className="ml-2">مشاركة</span>
                </button>
                
                <button 
                  onClick={handlePrint}
                  className="flex items-center justify-center px-4 py-2 bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 rounded-md transition-colors hover:bg-gray-200 dark:hover:bg-gray-600"
                >
                  <FaPrint />
                  <span className="ml-2">طباعة</span>
                </button>
              </div>
            </div>
          </div>
          
          {/* عقارات مشابهة */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
            <SimilarProperties 
              currentPropertyId={property.id} 
              propertyType={property.type} 
              city={property.city} 
            />
          </div>
        </div>
      </div>
    </div>
  );
}

