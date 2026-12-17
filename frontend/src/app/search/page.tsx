'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import PropertyCard from '../../components/PropertyCard';
import SearchFilters from '../../components/SearchFilters';
import { Property } from '../../types';
import { fetchProperties } from '../../lib/api';
import { FaFilter, FaSort, FaList, FaTh } from 'react-icons/fa';

export default function SearchPage() {
  const searchParams = useSearchParams();
  const [properties, setProperties] = useState<Property[]>([]);
  const [filteredProperties, setFilteredProperties] = useState<Property[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFiltersVisible, setIsFiltersVisible] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortOption, setSortOption] = useState<string>('newest');

  // استخراج معلمات البحث
  const city = searchParams.get('city') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const bedrooms = searchParams.get('bedrooms') || '';
  const propertyType = searchParams.get('type') || '';
  const minArea = searchParams.get('minArea') || '';
  const maxArea = searchParams.get('maxArea') || '';

  useEffect(() => {
    const loadProperties = async () => {
      try {
        const data = await fetchProperties();
        setProperties(data);
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching properties:', error);
        setIsLoading(false);
      }
    };

    loadProperties();
  }, []);

  // تطبيق الفلاتر عند تغيير البيانات أو معلمات البحث
  useEffect(() => {
    if (properties.length > 0) {
      let filtered = [...properties];

      // تطبيق فلتر المدينة
      if (city) {
        filtered = filtered.filter(property => property.city.includes(city));
      }

      // تطبيق فلتر السعر
      if (minPrice) {
        filtered = filtered.filter(property => property.price >= parseInt(minPrice));
      }
      if (maxPrice) {
        filtered = filtered.filter(property => property.price <= parseInt(maxPrice));
      }

      // تطبيق فلتر غرف النوم
      if (bedrooms) {
        filtered = filtered.filter(property => property.bedrooms >= parseInt(bedrooms));
      }

      // تطبيق فلتر نوع العقار
      if (propertyType && propertyType !== 'ALL') {
        filtered = filtered.filter(property => property.type === propertyType);
      }

      // تطبيق فلتر المساحة
      if (minArea) {
        filtered = filtered.filter(property => property.area >= parseInt(minArea));
      }
      if (maxArea) {
        filtered = filtered.filter(property => property.area <= parseInt(maxArea));
      }

      // تطبيق الترتيب
      switch (sortOption) {
        case 'newest':
          filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          break;
        case 'price_asc':
          filtered.sort((a, b) => a.price - b.price);
          break;
        case 'price_desc':
          filtered.sort((a, b) => b.price - a.price);
          break;
        case 'area_asc':
          filtered.sort((a, b) => a.area - b.area);
          break;
        case 'area_desc':
          filtered.sort((a, b) => b.area - a.area);
          break;
        default:
          break;
      }

      setFilteredProperties(filtered);
    }
  }, [properties, city, minPrice, maxPrice, bedrooms, propertyType, minArea, maxArea, sortOption]);

  // تحديد عنوان الصفحة بناءً على معلمات البحث
  const getPageTitle = () => {
    if (city) {
      return `عقارات في ${city}`;
    } else if (propertyType && propertyType !== 'ALL') {
      const types: Record<string, string> = {
        'APARTMENT': 'شقق',
        'VILLA': 'فلل',
        'OFFICE': 'مكاتب',
        'COMMERCIAL': 'عقارات تجارية',
        'LAND': 'أراضي',
      };
      return types[propertyType] || 'عقارات';
    } else {
      return 'جميع العقارات';
    }
  };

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
            <li aria-current="page">
              <div className="flex items-center">
                <span className="mx-2 text-gray-400">/</span>
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  {getPageTitle()}
                </span>
              </div>
            </li>
          </ol>
        </nav>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* الفلاتر الجانبية */}
        {isFiltersVisible && (
          <div className="md:w-1/4">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 sticky top-24">
              <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400 mb-6">فلترة النتائج</h2>
              <SearchFilters />
            </div>
          </div>
        )}

        {/* قائمة العقارات */}
        <div className={isFiltersVisible ? 'md:w-3/4' : 'w-full'}>
          {/* شريط التحكم */}
          <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
            <div>
              <h1 className="text-2xl font-bold">{getPageTitle()}</h1>
              <p className="text-gray-600 dark:text-gray-400">
                {isLoading ? 'جاري التحميل...' : `${filteredProperties.length} عقار`}
              </p>
            </div>
            
            <div className="flex items-center gap-4">
              {/* زر إظهار/إخفاء الفلاتر (للشاشات الصغيرة) */}
              <button
                onClick={() => setIsFiltersVisible(!isFiltersVisible)}
                className="md:hidden bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-md border border-gray-300 dark:border-gray-600 flex items-center"
              >
                <FaFilter className="mr-2" />
                <span>{isFiltersVisible ? 'إخفاء الفلاتر' : 'إظهار الفلاتر'}</span>
              </button>
              
              {/* اختيار طريقة العرض */}
              <div className="flex border border-gray-300 dark:border-gray-600 rounded-md overflow-hidden">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`px-3 py-2 ${viewMode === 'grid' ? 'bg-primary-600 text-white' : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'}`}
                >
                  <FaTh />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-2 ${viewMode === 'list' ? 'bg-primary-600 text-white' : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'}`}
                >
                  <FaList />
                </button>
              </div>
              
              {/* اختيار الترتيب */}
              <div className="relative">
                <select
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value)}
                  className="appearance-none bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-4 py-2 pr-8 rounded-md border border-gray-300 dark:border-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="newest">الأحدث</option>
                  <option value="price_asc">السعر: من الأقل للأعلى</option>
                  <option value="price_desc">السعر: من الأعلى للأقل</option>
                  <option value="area_asc">المساحة: من الأصغر للأكبر</option>
                  <option value="area_desc">المساحة: من الأكبر للأصغر</option>
                </select>
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <FaSort className="text-gray-400" />
                </div>
              </div>
            </div>
          </div>

          {/* عرض العقارات */}
          {isLoading ? (
            <div className={`grid ${viewMode === 'grid' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'} gap-8`}>
              {[...Array(6)].map((_, index) => (
                <div key={index} className="h-80 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse"></div>
              ))}
            </div>
          ) : filteredProperties.length > 0 ? (
            <div className={`grid ${viewMode === 'grid' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'} gap-8`}>
              {filteredProperties.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-lg shadow">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="mt-2 text-lg font-medium text-gray-900 dark:text-white">لا توجد نتائج</h3>
              <p className="mt-1 text-gray-500 dark:text-gray-400">لم يتم العثور على عقارات تطابق معايير البحث.</p>
              <div className="mt-6">
                <Link href="/search" className="text-primary-600 hover:text-primary-500 font-medium">
                  عرض جميع العقارات
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

