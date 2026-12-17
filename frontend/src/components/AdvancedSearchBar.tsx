'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FaSearch, FaMapMarkerAlt, FaBed, FaBuilding, FaCoins } from 'react-icons/fa';

const AdvancedSearchBar = () => {
  const router = useRouter();
  const [keyword, setKeyword] = useState('');
  const [city, setCity] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [priceRange, setPriceRange] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);

  const handleSearch = () => {
    const params = new URLSearchParams();
    
    if (keyword) params.append('keyword', keyword);
    if (city) params.append('city', city);
    if (propertyType) params.append('type', propertyType);
    
    if (priceRange) {
      const [min, max] = priceRange.split('-');
      if (min) params.append('minPrice', min);
      if (max) params.append('maxPrice', max);
    }
    
    if (bedrooms) params.append('bedrooms', bedrooms);

    router.push(`/search?${params.toString()}`);
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4 md:p-6">
      <div className="flex flex-col md:flex-row gap-4">
        {/* حقل البحث الرئيسي */}
        <div className="flex-grow relative">
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            <FaSearch className="text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="ابحث عن عقار..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full pr-10 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
          />
        </div>

        {/* زر البحث */}
        <button
          onClick={handleSearch}
          className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-md flex items-center justify-center transition-colors"
        >
          <span>بحث</span>
        </button>

        {/* زر توسيع البحث المتقدم */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="bg-gray-100 hover:bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 px-4 py-3 rounded-md flex items-center justify-center transition-colors"
        >
          <span>{isExpanded ? 'تصغير' : 'بحث متقدم'}</span>
        </button>
      </div>

      {/* خيارات البحث المتقدم */}
      {isExpanded && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          {/* المدينة */}
          <div className="relative">
            <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
              <FaMapMarkerAlt className="text-gray-400" />
            </div>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full pr-10 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white appearance-none"
            >
              <option value="">جميع المدن</option>
              <option value="دمشق">دمشق</option>
              <option value="حلب">حلب</option>
              <option value="اللاذقية">اللاذقية</option>
              <option value="حمص">حمص</option>
              <option value="ريف دمشق">ريف دمشق</option>
            </select>
          </div>

          {/* نوع العقار */}
          <div className="relative">
            <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
              <FaBuilding className="text-gray-400" />
            </div>
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              className="w-full pr-10 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white appearance-none"
            >
              <option value="">جميع العقارات</option>
              <option value="APARTMENT">شقة</option>
              <option value="VILLA">فيلا</option>
              <option value="OFFICE">مكتب</option>
              <option value="COMMERCIAL">تجاري</option>
              <option value="LAND">أرض</option>
            </select>
          </div>

          {/* نطاق السعر */}
          <div className="relative">
            <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
              <FaCoins className="text-gray-400" />
            </div>
            <select
              value={priceRange}
              onChange={(e) => setPriceRange(e.target.value)}
              className="w-full pr-10 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white appearance-none"
            >
              <option value="">جميع الأسعار</option>
              <option value="0-50000000">أقل من 50 مليون</option>
              <option value="50000000-100000000">50 - 100 مليون</option>
              <option value="100000000-200000000">100 - 200 مليون</option>
              <option value="200000000-300000000">200 - 300 مليون</option>
              <option value="300000000-">أكثر من 300 مليون</option>
            </select>
          </div>

          {/* عدد غرف النوم */}
          <div className="relative">
            <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
              <FaBed className="text-gray-400" />
            </div>
            <select
              value={bedrooms}
              onChange={(e) => setBedrooms(e.target.value)}
              className="w-full pr-10 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white appearance-none"
            >
              <option value="">عدد غرف النوم</option>
              <option value="1">1+</option>
              <option value="2">2+</option>
              <option value="3">3+</option>
              <option value="4">4+</option>
              <option value="5">5+</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdvancedSearchBar;

