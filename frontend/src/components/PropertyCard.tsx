'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
  FiHeart, 
  FiShare2, 
  FiMapPin, 
  FiHome, 
  FiMaximize, 
  FiEye,
  FiPhone,
  FiMail,
  FiStar,
  FiCalendar,
  FiTrendingUp,
  FiCamera
} from 'react-icons/fi';
import { FaBed as FiBed, FaBath as FiBath, FaCar as FiCar } from 'react-icons/fa';

const PropertyCard = ({ property, featured = false, layout = 'grid' }: { property: any; featured?: boolean; layout?: 'grid' | 'list' }) => {
  // Supports both homepage sample data and the NestJS/Prisma response shape.
  const images: string[] = (property.images || []).map((img: any) => typeof img === 'string' ? img : img?.url).filter(Boolean);
  const location = property.location || [property.address, property.city].filter(Boolean).join('، ');
  const createdAt = typeof property.createdAt === 'string' && !Number.isNaN(Date.parse(property.createdAt))
    ? new Date(property.createdAt).toLocaleDateString('ar-SY') : (property.createdAt || 'اليوم');
  property = { ...property, images, location, createdAt, status: String(property.status || 'available').toLowerCase() };
  const [isFavorited, setIsFavorited] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const handleFavorite = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsFavorited(!isFavorited);
  };

  const handleShare = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Handle share logic
  };

  const formatPrice = (price) => {
    if (price >= 1000000000) {
      return `${(price / 1000000000).toFixed(1)} مليار`;
    } else if (price >= 1000000) {
      return `${(price / 1000000).toFixed(1)} مليون`;
    } else if (price >= 1000) {
      return `${(price / 1000).toFixed(0)} ألف`;
    }
    return price.toString();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'available':
        return 'bg-success-100 text-success-700 border-success-200';
      case 'sold':
        return 'bg-error-100 text-error-700 border-error-200';
      case 'reserved':
        return 'bg-warning-100 text-warning-700 border-warning-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'available':
        return 'متاح';
      case 'sold':
        return 'مباع';
      case 'reserved':
        return 'محجوز';
      default:
        return 'غير محدد';
    }
  };

  if (layout === 'list') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ y: -2 }}
        className={`bg-white dark:bg-gray-800 rounded-xl shadow-soft hover:shadow-medium transition-all duration-300 border border-gray-100 dark:border-gray-700 overflow-hidden ${
          featured ? 'ring-2 ring-primary-500 ring-opacity-50' : ''
        }`}
      >
        <div className="flex flex-col md:flex-row">
          {/* Image Section */}
          <div className="relative md:w-80 h-64 md:h-auto">
            <div className="relative w-full h-full bg-gray-200 dark:bg-gray-700 rounded-t-xl md:rounded-l-xl md:rounded-tr-none overflow-hidden">
              {property.images && property.images.length > 0 ? (
                <>
                  <Image
                    src={property.images[0]}
                    unoptimized
                    alt={property.title}
                    fill
                    className={`object-cover transition-all duration-500 ${
                      imageLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
                    }`}
                    onLoad={() => setImageLoaded(true)}
                  />
                  {!imageLoaded && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-800">
                  <FiHome className="w-12 h-12 text-gray-400" />
                </div>
              )}

              {/* Image Count */}
              {property.images && property.images.length > 1 && (
                <div className="absolute bottom-3 right-3 bg-black/70 text-white px-2 py-1 rounded-lg text-xs flex items-center space-x-1 rtl:space-x-reverse">
                  <FiCamera className="w-3 h-3" />
                  <span>{property.images.length}</span>
                </div>
              )}

              {/* Status Badge */}
              <div className="absolute top-3 right-3">
                <span className={`px-2 py-1 rounded-lg text-xs font-medium border ${getStatusColor(property.status)}`}>
                  {getStatusText(property.status)}
                </span>
              </div>

              {/* Featured Badge */}
              {featured && (
                <div className="absolute top-3 left-3">
                  <span className="bg-primary-600 text-white px-2 py-1 rounded-lg text-xs font-medium flex items-center space-x-1 rtl:space-x-reverse">
                    <FiStar className="w-3 h-3" />
                    <span>مميز</span>
                  </span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="absolute top-3 left-3 flex flex-col space-y-2">
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={handleFavorite}
                  className={`p-2 rounded-lg backdrop-blur-sm transition-all duration-200 ${
                    isFavorited 
                      ? 'bg-red-500 text-white' 
                      : 'bg-white/80 text-gray-700 hover:bg-white'
                  }`}
                >
                  <FiHeart className={`w-4 h-4 ${isFavorited ? 'fill-current' : ''}`} />
                </motion.button>
                
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={handleShare}
                  className="p-2 rounded-lg bg-white/80 text-gray-700 hover:bg-white backdrop-blur-sm transition-all duration-200"
                >
                  <FiShare2 className="w-4 h-4" />
                </motion.button>
              </div>
            </div>
          </div>

          {/* Content Section */}
          <div className="flex-1 p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2 line-clamp-2">
                  {property.title}
                </h3>
                <div className="flex items-center text-gray-600 dark:text-gray-400 mb-3">
                  <FiMapPin className="w-4 h-4 ml-1" />
                  <span className="text-sm">{property.location}</span>
                </div>
              </div>
              
              <div className="text-left">
                <div className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                  {formatPrice(property.price)} ل.س
                </div>
                {property.pricePerSqm && (
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {formatPrice(property.pricePerSqm)} ل.س/م²
                  </div>
                )}
              </div>
            </div>

            {/* Property Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              {property.bedrooms && (
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <FiBed className="w-4 h-4 ml-2" />
                  <span className="text-sm">{property.bedrooms} غرفة</span>
                </div>
              )}
              {property.bathrooms && (
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <FiBath className="w-4 h-4 ml-2" />
                  <span className="text-sm">{property.bathrooms} حمام</span>
                </div>
              )}
              {property.area && (
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <FiMaximize className="w-4 h-4 ml-2" />
                  <span className="text-sm">{property.area} م²</span>
                </div>
              )}
              {property.parking && (
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <FiCar className="w-4 h-4 ml-2" />
                  <span className="text-sm">موقف</span>
                </div>
              )}
            </div>

            {/* Description */}
            {property.description && (
              <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 line-clamp-2">
                {property.description}
              </p>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-700">
              <div className="flex items-center space-x-4 rtl:space-x-reverse">
                <div className="flex items-center text-gray-500 dark:text-gray-400 text-xs">
                  <FiEye className="w-3 h-3 ml-1" />
                  <span>{property.views || 0} مشاهدة</span>
                </div>
                <div className="flex items-center text-gray-500 dark:text-gray-400 text-xs">
                  <FiCalendar className="w-3 h-3 ml-1" />
                  <span>{property.createdAt || 'اليوم'}</span>
                </div>
              </div>
              
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Link
                  href={`/properties/${property.id}`}
                  className="btn btn-outline btn-sm"
                >
                  <FiEye className="w-4 h-4" />
                  <span>التفاصيل</span>
                </Link>
                <button className="btn btn-primary btn-sm">
                  <FiPhone className="w-4 h-4" />
                  <span>اتصل</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  // Grid Layout (Default)
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -5 }}
      className={`bg-white dark:bg-gray-800 rounded-xl shadow-soft hover:shadow-medium transition-all duration-300 border border-gray-100 dark:border-gray-700 overflow-hidden group ${
        featured ? 'ring-2 ring-primary-500 ring-opacity-50' : ''
      }`}
    >
      {/* Image Section */}
      <div className="relative h-48 sm:h-56 bg-gray-200 dark:bg-gray-700 overflow-hidden">
        {property.images && property.images.length > 0 ? (
          <>
            <Image
              src={property.images[0]}
                    unoptimized
              alt={property.title}
              fill
              className={`object-cover transition-all duration-500 group-hover:scale-105 ${
                imageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              onLoad={() => setImageLoaded(true)}
            />
            {!imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-800">
            <FiHome className="w-12 h-12 text-gray-400" />
          </div>
        )}

        {/* Image Count */}
        {property.images && property.images.length > 1 && (
          <div className="absolute bottom-3 right-3 bg-black/70 text-white px-2 py-1 rounded-lg text-xs flex items-center space-x-1 rtl:space-x-reverse">
            <FiCamera className="w-3 h-3" />
            <span>{property.images.length}</span>
          </div>
        )}

        {/* Status Badge */}
        <div className="absolute top-3 right-3">
          <span className={`px-2 py-1 rounded-lg text-xs font-medium border ${getStatusColor(property.status)}`}>
            {getStatusText(property.status)}
          </span>
        </div>

        {/* Featured Badge */}
        {featured && (
          <div className="absolute top-3 left-3">
            <span className="bg-primary-600 text-white px-2 py-1 rounded-lg text-xs font-medium flex items-center space-x-1 rtl:space-x-reverse">
              <FiStar className="w-3 h-3" />
              <span>مميز</span>
            </span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="absolute top-3 left-3 flex space-x-2 rtl:space-x-reverse opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleFavorite}
            className={`p-2 rounded-lg backdrop-blur-sm transition-all duration-200 ${
              isFavorited 
                ? 'bg-red-500 text-white' 
                : 'bg-white/80 text-gray-700 hover:bg-white'
            }`}
          >
            <FiHeart className={`w-4 h-4 ${isFavorited ? 'fill-current' : ''}`} />
          </motion.button>
          
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleShare}
            className="p-2 rounded-lg bg-white/80 text-gray-700 hover:bg-white backdrop-blur-sm transition-all duration-200"
          >
            <FiShare2 className="w-4 h-4" />
          </motion.button>
        </div>

        {/* Price Overlay */}
        <div className="absolute bottom-3 left-3 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm px-3 py-2 rounded-lg">
          <div className="text-lg font-bold text-primary-600 dark:text-primary-400">
            {formatPrice(property.price)} ل.س
          </div>
          {property.pricePerSqm && (
            <div className="text-xs text-gray-600 dark:text-gray-400">
              {formatPrice(property.pricePerSqm)} ل.س/م²
            </div>
          )}
        </div>
      </div>

      {/* Content Section */}
      <div className="p-4 sm:p-5">
        <div className="mb-3">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 line-clamp-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors duration-200">
            {property.title}
          </h3>
          <div className="flex items-center text-gray-600 dark:text-gray-400 mb-3">
            <FiMapPin className="w-4 h-4 ml-1 flex-shrink-0" />
            <span className="text-sm truncate">{property.location}</span>
          </div>
        </div>

        {/* Property Details */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {property.bedrooms && (
            <div className="flex items-center text-gray-600 dark:text-gray-400">
              <FiBed className="w-4 h-4 ml-2 flex-shrink-0" />
              <span className="text-sm">{property.bedrooms} غرفة</span>
            </div>
          )}
          {property.bathrooms && (
            <div className="flex items-center text-gray-600 dark:text-gray-400">
              <FiBath className="w-4 h-4 ml-2 flex-shrink-0" />
              <span className="text-sm">{property.bathrooms} حمام</span>
            </div>
          )}
          {property.area && (
            <div className="flex items-center text-gray-600 dark:text-gray-400">
              <FiMaximize className="w-4 h-4 ml-2 flex-shrink-0" />
              <span className="text-sm">{property.area} م²</span>
            </div>
          )}
          {property.parking && (
            <div className="flex items-center text-gray-600 dark:text-gray-400">
              <FiCar className="w-4 h-4 ml-2 flex-shrink-0" />
              <span className="text-sm">موقف</span>
            </div>
          )}
        </div>

        {/* Description */}
        {property.description && (
          <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 line-clamp-2">
            {property.description}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700">
          <div className="flex items-center space-x-3 rtl:space-x-reverse text-xs text-gray-500 dark:text-gray-400">
            <div className="flex items-center">
              <FiEye className="w-3 h-3 ml-1" />
              <span>{property.views || 0}</span>
            </div>
            <div className="flex items-center">
              <FiCalendar className="w-3 h-3 ml-1" />
              <span>{property.createdAt || 'اليوم'}</span>
            </div>
          </div>
          
          <Link
            href={`/properties/${property.id}`}
            className="btn btn-primary btn-sm"
          >
            <span>التفاصيل</span>
          </Link>
        </div>
      </div>
    </motion.div>
  );
};

export default PropertyCard;

