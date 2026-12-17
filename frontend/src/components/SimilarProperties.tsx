'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Property } from '../types';
import { fetchProperties } from '../lib/api';
import { FaBed, FaBath, FaRulerCombined } from 'react-icons/fa';

interface SimilarPropertiesProps {
  currentPropertyId: string;
  propertyType: string;
  city: string;
}

const SimilarProperties: React.FC<SimilarPropertiesProps> = ({ currentPropertyId, propertyType, city }) => {
  const [properties, setProperties] = useState<Property[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadProperties = async () => {
      try {
        const data = await fetchProperties();
        // تصفية العقارات المشابهة (نفس النوع أو نفس المدينة) واستبعاد العقار الحالي
        const filtered = data
          .filter(property => 
            property.id !== currentPropertyId && 
            (property.type === propertyType || property.city === city)
          )
          .slice(0, 3); // الحصول على 3 عقارات فقط
        
        setProperties(filtered);
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching similar properties:', error);
        setIsLoading(false);
      }
    };

    loadProperties();
  }, [currentPropertyId, propertyType, city]);

  // تحويل السعر إلى تنسيق مقروء
  const formatPrice = (price: number) => {
    return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " ل.س";
  };

  if (isLoading) {
    return (
      <div>
        <h3 className="text-xl font-bold mb-4">عقارات مشابهة</h3>
        <div className="space-y-4">
          {[...Array(3)].map((_, index) => (
            <div key={index} className="h-24 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  if (properties.length === 0) {
    return (
      <div>
        <h3 className="text-xl font-bold mb-4">عقارات مشابهة</h3>
        <p className="text-gray-500 dark:text-gray-400 text-center py-4">
          لا توجد عقارات مشابهة حالياً
        </p>
      </div>
    );
  }

  return (
    <div>
      <h3 className="text-xl font-bold mb-4">عقارات مشابهة</h3>
      <div className="space-y-4">
        {properties.map((property) => (
          <Link href={`/properties/${property.id}`} key={property.id}>
            <div className="flex bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              {/* صورة العقار */}
              <div className="relative h-24 w-24 flex-shrink-0">
                <Image
                  unoptimized
                  src={property.images && property.images.length > 0 ? property.images[0].url : '/placeholder-property.svg'}
                  alt={property.title}
                  fill
                  className="object-cover"
                />
              </div>
              
              {/* معلومات العقار */}
              <div className="p-3 flex-grow">
                <h4 className="font-semibold text-sm line-clamp-1">{property.title}</h4>
                <p className="text-primary-600 font-bold text-sm">{formatPrice(property.price)}</p>
                
                {/* المواصفات */}
                <div className="flex items-center gap-3 mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {property.bedrooms > 0 && (
                    <div className="flex items-center">
                      <FaBed className="mr-1" />
                      <span>{property.bedrooms}</span>
                    </div>
                  )}
                  
                  {property.bathrooms > 0 && (
                    <div className="flex items-center">
                      <FaBath className="mr-1" />
                      <span>{property.bathrooms}</span>
                    </div>
                  )}
                  
                  <div className="flex items-center">
                    <FaRulerCombined className="mr-1" />
                    <span>{property.area} م²</span>
                  </div>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
      
      <div className="text-center mt-4">
        <Link 
          href={`/search?type=${propertyType}&city=${city}`}
          className="text-primary-600 hover:text-primary-700 text-sm font-medium"
        >
          عرض المزيد من العقارات المشابهة
        </Link>
      </div>
    </div>
  );
};

export default SimilarProperties;

