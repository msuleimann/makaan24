'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type PropertyType = 'ALL' | 'APARTMENT' | 'VILLA' | 'OFFICE' | 'COMMERCIAL' | 'LAND';

const SearchFilters = () => {
  const router = useRouter();
  const [city, setCity] = useState<string>('');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [bedrooms, setBedrooms] = useState<string>('');
  const [propertyType, setPropertyType] = useState<PropertyType>('ALL');
  const [minArea, setMinArea] = useState<string>('');
  const [maxArea, setMaxArea] = useState<string>('');

  const handleSearch = () => {
    const params = new URLSearchParams();
    
    if (city) params.append('city', city);
    if (minPrice) params.append('minPrice', minPrice);
    if (maxPrice) params.append('maxPrice', maxPrice);
    if (bedrooms) params.append('bedrooms', bedrooms);
    if (propertyType !== 'ALL') params.append('type', propertyType);
    if (minArea) params.append('minArea', minArea);
    if (maxArea) params.append('maxArea', maxArea);

    router.push(`/search?${params.toString()}`);
  };

  const handleReset = () => {
    setCity('');
    setMinPrice('');
    setMaxPrice('');
    setBedrooms('');
    setPropertyType('ALL');
    setMinArea('');
    setMaxArea('');
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-8">
      <h2 className="text-2xl font-bold text-primary-600 dark:text-primary-400 mb-4">البحث المتقدم</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="mb-4">
          <label htmlFor="city" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            المدينة
          </label>
          <select
            id="city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
          >
            <option value="">جميع المدن</option>
            <option value="دمشق">دمشق</option>
            <option value="حلب">حلب</option>
            <option value="اللاذقية">اللاذقية</option>
            <option value="حمص">حمص</option>
            <option value="ريف دمشق">ريف دمشق</option>
          </select>
        </div>

        <div className="mb-4">
          <label htmlFor="propertyType" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            نوع العقار
          </label>
          <select
            id="propertyType"
            value={propertyType}
            onChange={(e) => setPropertyType(e.target.value as PropertyType)}
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
          >
            <option value="ALL">جميع العقارات</option>
            <option value="APARTMENT">شقة</option>
            <option value="VILLA">فيلا</option>
            <option value="OFFICE">مكتب</option>
            <option value="COMMERCIAL">تجاري</option>
            <option value="LAND">أرض</option>
          </select>
        </div>

        <div className="mb-4">
          <label htmlFor="bedrooms" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            عدد غرف النوم
          </label>
          <select
            id="bedrooms"
            value={bedrooms}
            onChange={(e) => setBedrooms(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
          >
            <option value="">الكل</option>
            <option value="1">1+</option>
            <option value="2">2+</option>
            <option value="3">3+</option>
            <option value="4">4+</option>
            <option value="5">5+</option>
          </select>
        </div>

        <div className="mb-4">
          <label htmlFor="minPrice" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            السعر الأدنى
          </label>
          <input
            type="number"
            id="minPrice"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="السعر الأدنى"
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
          />
        </div>

        <div className="mb-4">
          <label htmlFor="maxPrice" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            السعر الأقصى
          </label>
          <input
            type="number"
            id="maxPrice"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="السعر الأقصى"
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
          />
        </div>

        <div className="mb-4">
          <label htmlFor="minArea" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            المساحة الأدنى (م²)
          </label>
          <input
            type="number"
            id="minArea"
            value={minArea}
            onChange={(e) => setMinArea(e.target.value)}
            placeholder="المساحة الأدنى"
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
          />
        </div>

        <div className="mb-4">
          <label htmlFor="maxArea" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            المساحة الأقصى (م²)
          </label>
          <input
            type="number"
            id="maxArea"
            value={maxArea}
            onChange={(e) => setMaxArea(e.target.value)}
            placeholder="المساحة الأقصى"
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
          />
        </div>
      </div>

      <div className="flex justify-center mt-6 space-x-4 rtl:space-x-reverse">
        <button
          onClick={handleSearch}
          className="px-6 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors"
        >
          بحث
        </button>
        <button
          onClick={handleReset}
          className="px-6 py-2 bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200 rounded-md hover:bg-gray-300 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-colors"
        >
          إعادة ضبط
        </button>
      </div>
    </div>
  );
};

export default SearchFilters;

