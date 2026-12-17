'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  FiGrid, 
  FiList, 
  FiFilter, 
  FiSearch,
  FiMapPin,
  FiHome,
  FiDollarSign,
  FiTrendingUp,
  FiStar,
  FiArrowRight,
  FiChevronDown
} from 'react-icons/fi';
import PropertyCard from '../components/PropertyCard';
import HeroSection from '../components/HeroSection';

const HomePage = () => {
  const [viewMode, setViewMode] = useState('grid');
  const [sortBy, setSortBy] = useState('newest');
  const [filterOpen, setFilterOpen] = useState(false);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);

  // Mock data - replace with actual API call
  const mockProperties = [
    {
      id: 1,
      title: 'فيلا فاخرة في دمشق الجديدة',
      location: 'دمشق الجديدة، دمشق',
      price: 2500000000,
      pricePerSqm: 1250000,
      area: 400,
      bedrooms: 5,
      bathrooms: 4,
      parking: true,
      status: 'available',
      images: ['/placeholder-property.svg'],
      description: 'فيلا فاخرة مع حديقة واسعة وإطلالة رائعة على المدينة',
      views: 245,
      createdAt: 'منذ يومين',
      featured: true
    },
    {
      id: 2,
      title: 'شقة حديثة في المالكي',
      location: 'المالكي، دمشق',
      price: 800000000,
      pricePerSqm: 2000000,
      area: 150,
      bedrooms: 3,
      bathrooms: 2,
      parking: true,
      status: 'available',
      images: ['/placeholder-property.svg'],
      description: 'شقة حديثة بتشطيب راقي في منطقة المالكي المميزة',
      views: 189,
      createdAt: 'منذ 3 أيام'
    },
    {
      id: 3,
      title: 'منزل تراثي في البلدة القديمة',
      location: 'البلدة القديمة، دمشق',
      price: 1200000000,
      pricePerSqm: 1500000,
      area: 250,
      bedrooms: 4,
      bathrooms: 3,
      parking: false,
      status: 'reserved',
      images: ['/placeholder-property.svg'],
      description: 'منزل تراثي أصيل مع فناء داخلي وتفاصيل معمارية فريدة',
      views: 156,
      createdAt: 'منذ أسبوع'
    },
    {
      id: 4,
      title: 'مكتب تجاري في شارع بغداد',
      location: 'شارع بغداد، دمشق',
      price: 600000000,
      pricePerSqm: 3000000,
      area: 120,
      bedrooms: 0,
      bathrooms: 2,
      parking: true,
      status: 'available',
      images: ['/placeholder-property.svg'],
      description: 'مكتب تجاري في موقع استراتيجي مناسب للشركات والعيادات',
      views: 98,
      createdAt: 'منذ 5 أيام'
    },
    {
      id: 5,
      title: 'أرض للبناء في جرمانا',
      location: 'جرمانا، ريف دمشق',
      price: 400000000,
      pricePerSqm: 800000,
      area: 500,
      bedrooms: 0,
      bathrooms: 0,
      parking: false,
      status: 'available',
      images: ['/placeholder-property.svg'],
      description: 'أرض مميزة للبناء في منطقة جرمانا الراقية',
      views: 67,
      createdAt: 'منذ أسبوع'
    },
    {
      id: 6,
      title: 'شقة استوديو في المزة',
      location: 'المزة، دمشق',
      price: 350000000,
      pricePerSqm: 3500000,
      area: 80,
      bedrooms: 1,
      bathrooms: 1,
      parking: false,
      status: 'sold',
      images: ['/placeholder-property.svg'],
      description: 'شقة استوديو مثالية للشباب أو الاستثمار',
      views: 234,
      createdAt: 'منذ 3 أيام'
    }
  ];

  const featuredProperties = [
    {
      id: 7,
      title: 'قصر فاخر في المهاجرين',
      location: 'المهاجرين، دمشق',
      price: 5000000000,
      pricePerSqm: 2500000,
      area: 800,
      bedrooms: 8,
      bathrooms: 6,
      parking: true,
      status: 'available',
      images: ['/placeholder-property.svg'],
      description: 'قصر فاخر مع مسبح وحديقة واسعة في أرقى أحياء دمشق',
      views: 456,
      createdAt: 'منذ يوم',
      featured: true
    },
    {
      id: 8,
      title: 'بنتهاوس مع تراس في أبو رمانة',
      location: 'أبو رمانة، دمشق',
      price: 3200000000,
      pricePerSqm: 4000000,
      area: 300,
      bedrooms: 4,
      bathrooms: 3,
      parking: true,
      status: 'available',
      images: ['/placeholder-property.svg'],
      description: 'بنتهاوس فاخر مع تراس واسع وإطلالة بانورامية',
      views: 312,
      createdAt: 'منذ يومين',
      featured: true
    },
    {
      id: 9,
      title: 'فيلا مع مسبح في قدسيا',
      location: 'قدسيا، ريف دمشق',
      price: 1800000000,
      pricePerSqm: 1200000,
      area: 450,
      bedrooms: 6,
      bathrooms: 4,
      parking: true,
      status: 'available',
      images: ['/placeholder-property.svg'],
      description: 'فيلا حديثة مع مسبح وحديقة في منطقة قدسيا الهادئة',
      views: 189,
      createdAt: 'منذ 3 أيام',
      featured: true
    }
  ];

  const popularAreas = [
    {
      name: 'دمشق الجديدة',
      properties: 245,
      averagePrice: '1.8 مليار',
      image: '/placeholder-property.svg',
      growth: '+12%'
    },
    {
      name: 'المالكي',
      properties: 189,
      averagePrice: '2.2 مليار',
      image: '/placeholder-property.svg',
      growth: '+8%'
    },
    {
      name: 'أبو رمانة',
      properties: 156,
      averagePrice: '3.1 مليار',
      image: '/placeholder-property.svg',
      growth: '+15%'
    },
    {
      name: 'المزة',
      properties: 134,
      averagePrice: '1.5 مليار',
      image: '/placeholder-property.svg',
      growth: '+6%'
    }
  ];

  const propertyTypes = [
    { name: 'شقق', count: 1245, icon: FiHome, color: 'bg-blue-500' },
    { name: 'فيلل', count: 456, icon: FiHome, color: 'bg-green-500' },
    { name: 'منازل', count: 789, icon: FiHome, color: 'bg-purple-500' },
    { name: 'مكاتب', count: 234, icon: FiHome, color: 'bg-orange-500' },
    { name: 'أراضي', count: 123, icon: FiHome, color: 'bg-red-500' },
    { name: 'تجاري', count: 89, icon: FiHome, color: 'bg-indigo-500' }
  ];

  useEffect(() => {
    // Simulate API call
    setTimeout(() => {
      setProperties(mockProperties);
      setLoading(false);
    }, 1000);
  }, []);

  const sortOptions = [
    { value: 'newest', label: 'الأحدث' },
    { value: 'price-low', label: 'السعر: من الأقل للأعلى' },
    { value: 'price-high', label: 'السعر: من الأعلى للأقل' },
    { value: 'area-large', label: 'المساحة: من الأكبر للأصغر' },
    { value: 'most-viewed', label: 'الأكثر مشاهدة' }
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Hero Section */}
      <HeroSection />

      {/* Featured Properties Section */}
      <section className="py-16 bg-white dark:bg-gray-800">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-display font-bold text-gray-900 dark:text-white mb-4">
              العقارات المميزة
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              اكتشف مجموعة مختارة من أفضل العقارات المتاحة في أرقى المناطق
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {featuredProperties.map((property, index) => (
              <motion.div
                key={property.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <PropertyCard property={property} featured={true} />
              </motion.div>
            ))}
          </div>

          <div className="text-center">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="btn btn-outline btn-lg group"
            >
              <span>عرض جميع العقارات المميزة</span>
              <FiArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" />
            </motion.button>
          </div>
        </div>
      </section>

      {/* Popular Areas Section */}
      <section className="py-16 bg-gray-50 dark:bg-gray-900">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-display font-bold text-gray-900 dark:text-white mb-4">
              المناطق الشائعة
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              استكشف أكثر المناطق طلباً في السوق العقاري السوري
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {popularAreas.map((area, index) => (
              <motion.div
                key={area.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ y: -5 }}
                className="bg-white dark:bg-gray-800 rounded-xl shadow-soft hover:shadow-medium transition-all duration-300 border border-gray-100 dark:border-gray-700 overflow-hidden group cursor-pointer"
              >
                <div className="relative h-40 bg-gray-200 dark:bg-gray-700">
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent z-10" />
                  <div className="absolute bottom-3 right-3 z-20 text-white">
                    <div className="flex items-center space-x-1 rtl:space-x-reverse text-sm">
                      <FiTrendingUp className="w-4 h-4" />
                      <span>{area.growth}</span>
                    </div>
                  </div>
                </div>
                
                <div className="p-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors duration-200">
                    {area.name}
                  </h3>
                  <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                    <div className="flex items-center justify-between">
                      <span>العقارات المتاحة:</span>
                      <span className="font-medium">{area.properties}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>متوسط السعر:</span>
                      <span className="font-medium text-primary-600 dark:text-primary-400">{area.averagePrice}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Property Types Section */}
      <section className="py-16 bg-white dark:bg-gray-800">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-display font-bold text-gray-900 dark:text-white mb-4">
              تصفح حسب نوع العقار
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              اختر نوع العقار الذي يناسب احتياجاتك
            </p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {propertyTypes.map((type, index) => (
              <motion.div
                key={type.name}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ scale: 1.05 }}
                className="bg-gray-50 dark:bg-gray-700 rounded-xl p-6 text-center hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-all duration-300 cursor-pointer group"
              >
                <div className={`w-12 h-12 ${type.color} rounded-lg flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform duration-200`}>
                  <type.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-1 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors duration-200">
                  {type.name}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {type.count} عقار
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Latest Properties Section */}
      <section className="py-16 bg-gray-50 dark:bg-gray-900">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-3xl md:text-4xl font-display font-bold text-gray-900 dark:text-white mb-2">
                أحدث العقارات
              </h2>
              <p className="text-lg text-gray-600 dark:text-gray-300">
                تصفح أحدث العقارات المضافة إلى المنصة
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="flex items-center space-x-4 rtl:space-x-reverse mt-4 md:mt-0"
            >
              {/* View Mode Toggle */}
              <div className="flex items-center bg-white dark:bg-gray-800 rounded-lg p-1 border border-gray-200 dark:border-gray-700">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-md transition-all duration-200 ${
                    viewMode === 'grid'
                      ? 'bg-primary-600 text-white'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <FiGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-md transition-all duration-200 ${
                    viewMode === 'list'
                      ? 'bg-primary-600 text-white'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <FiList className="w-4 h-4" />
                </button>
              </div>

              {/* Sort Dropdown */}
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="appearance-none bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  {sortOptions.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <FiChevronDown className="absolute left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </motion.div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, index) => (
                <div key={index} className="bg-white dark:bg-gray-800 rounded-xl shadow-soft border border-gray-100 dark:border-gray-700 overflow-hidden">
                  <div className="h-48 bg-gray-200 dark:bg-gray-700 animate-pulse" />
                  <div className="p-5 space-y-3">
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4 animate-pulse" />
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={`${
              viewMode === 'grid' 
                ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6' 
                : 'space-y-6'
            }`}>
              {properties.map((property, index) => (
                <motion.div
                  key={property.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                >
                  <PropertyCard property={property} layout={viewMode} />
                </motion.div>
              ))}
            </div>
          )}

          <div className="text-center mt-12">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="btn btn-primary btn-lg group"
            >
              <span>عرض المزيد من العقارات</span>
              <FiArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" />
            </motion.button>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-gradient-to-br from-primary-600 to-primary-700 text-white">
        <div className="container mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
              هل تريد بيع عقارك؟
            </h2>
            <p className="text-xl mb-8 max-w-2xl mx-auto opacity-90">
              انضم إلى آلاف الملاك الذين يثقون بمنصة مكان24 لبيع عقاراتهم بأفضل الأسعار
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="btn bg-white text-primary-600 hover:bg-gray-100 btn-lg"
              >
                <FiHome className="w-5 h-5" />
                <span>أضف عقارك الآن</span>
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="btn btn-outline border-white text-white hover:bg-white hover:text-primary-600 btn-lg"
              >
                <span>تواصل معنا</span>
              </motion.button>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;

