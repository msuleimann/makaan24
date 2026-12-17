'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiSearch, 
  FiMenu, 
  FiX, 
  FiUser, 
  FiLogIn, 
  FiUserPlus,
  FiHome,
  FiPhone,
  FiSun,
  FiMoon,
  FiMapPin,
  FiDollarSign,
  FiFilter
} from 'react-icons/fi';
import { FaBuilding } from 'react-icons/fa';
import { useTheme } from '../contexts/ThemeContext';

const Header = () => {
  const router = useRouter();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilters, setSearchFilters] = useState({
    city: '',
    type: '',
    minPrice: '',
    maxPrice: ''
  });
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchFilters.city) params.set('city', searchFilters.city);
    const types: Record<string, string> = { 'شقة': 'APARTMENT', 'فيلا': 'VILLA', 'منزل': 'HOUSE', 'مكتب': 'OFFICE', 'أرض': 'LAND', 'تجاري': 'COMMERCIAL' };
    if (searchFilters.type) params.set('type', types[searchFilters.type] || searchFilters.type);
    if (searchFilters.minPrice) params.set('minPrice', searchFilters.minPrice);
    if (searchFilters.maxPrice) params.set('maxPrice', searchFilters.maxPrice);
    setIsSearchOpen(false);
    router.push(`/search?${params.toString()}`);
  };

  const navItems = [
    { href: '/', label: 'الرئيسية', icon: FiHome },
    { href: '/search', label: 'العقارات', icon: FaBuilding },
    { href: '/contact', label: 'تواصل معنا', icon: FiPhone },
  ];

  const propertyTypes = [
    'شقة',
    'فيلا',
    'منزل',
    'مكتب',
    'أرض',
    'تجاري'
  ];

  const cities = [
    'دمشق',
    'حلب',
    'اللاذقية',
    'حمص',
    'حماة',
    'طرطوس'
  ];

  return (
    <>
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled 
            ? 'bg-white/95 backdrop-blur-md shadow-medium border-b border-gray-100' 
            : 'bg-transparent'
        }`}
      >
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16 lg:h-20">
            {/* Logo */}
            <motion.div
              whileHover={{ scale: 1.05 }}
              className="flex items-center space-x-2 rtl:space-x-reverse"
            >
              <Link href="/" className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-10 h-10 bg-gradient-to-br from-primary-600 to-primary-700 rounded-xl flex items-center justify-center shadow-lg">
                  <FiHome className="w-5 h-5 text-white" />
                </div>
                <div className="hidden sm:block">
                  <h1 className="text-xl lg:text-2xl font-display font-bold text-gray-900 dark:text-white">
                    مكان<span className="text-primary-600">24</span>
                  </h1>
                  <p className="text-xs text-gray-500 dark:text-gray-400 -mt-1">منصة العقارات</p>
                </div>
              </Link>
            </motion.div>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center space-x-8 rtl:space-x-reverse">
              {navItems.map((item) => (
                <motion.div
                  key={item.href}
                  whileHover={{ y: -2 }}
                  whileTap={{ y: 0 }}
                >
                  <Link
                    href={item.href}
                    className="flex items-center space-x-2 rtl:space-x-reverse text-gray-700 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors duration-200 font-medium"
                  >
                    <item.icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                </motion.div>
              ))}
            </nav>

            {/* Search Button & Actions */}
            <div className="flex items-center space-x-4 rtl:space-x-reverse">
              {/* Search Toggle */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsSearchOpen(true)}
                className="hidden md:flex items-center space-x-2 rtl:space-x-reverse bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 px-4 py-2 rounded-lg transition-colors duration-200"
              >
                <FiSearch className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                <span className="text-sm text-gray-600 dark:text-gray-400">ابحث عن عقار...</span>
              </motion.button>

              {/* Theme Toggle */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={toggleTheme}
                className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors duration-200"
              >
                {theme === 'dark' ? (
                  <FiSun className="w-5 h-5 text-yellow-500" />
                ) : (
                  <FiMoon className="w-5 h-5 text-gray-600" />
                )}
              </motion.button>

              {/* Auth Buttons */}
              <div className="hidden lg:flex items-center space-x-3 rtl:space-x-reverse">
                <Link
                  href="/auth/login"
                  className="flex items-center space-x-2 rtl:space-x-reverse text-gray-700 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors duration-200"
                >
                  <FiLogIn className="w-4 h-4" />
                  <span className="text-sm font-medium">تسجيل الدخول</span>
                </Link>
                <Link
                  href="/auth/register"
                  className="btn btn-primary btn-sm"
                >
                  <FiUserPlus className="w-4 h-4" />
                  <span>إنشاء حساب</span>
                </Link>
              </div>

              {/* Mobile Menu Toggle */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="lg:hidden p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors duration-200"
              >
                {isMenuOpen ? (
                  <FiX className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                ) : (
                  <FiMenu className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                )}
              </motion.button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800"
            >
              <div className="container mx-auto px-4 py-4">
                <nav className="space-y-4">
                  {navItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center space-x-3 rtl:space-x-reverse text-gray-700 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors duration-200 py-2"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <item.icon className="w-5 h-5" />
                      <span className="font-medium">{item.label}</span>
                    </Link>
                  ))}
                  
                  <div className="border-t border-gray-100 dark:border-gray-800 pt-4 space-y-3">
                    <Link
                      href="/auth/login"
                      className="flex items-center space-x-3 rtl:space-x-reverse text-gray-700 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors duration-200 py-2"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <FiLogIn className="w-5 h-5" />
                      <span className="font-medium">تسجيل الدخول</span>
                    </Link>
                    <Link
                      href="/auth/register"
                      className="flex items-center space-x-3 rtl:space-x-reverse bg-primary-600 text-white hover:bg-primary-700 transition-colors duration-200 py-3 px-4 rounded-lg"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <FiUserPlus className="w-5 h-5" />
                      <span className="font-medium">إنشاء حساب</span>
                    </Link>
                  </div>
                </nav>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      {/* Advanced Search Modal */}
      <AnimatePresence>
        {isSearchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-60 bg-black/50 backdrop-blur-sm"
            onClick={() => setIsSearchOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: -50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -50 }}
              className="absolute top-20 left-1/2 transform -translate-x-1/2 w-full max-w-4xl mx-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-strong border border-gray-100 dark:border-gray-800 overflow-hidden">
                {/* Search Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-800">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    البحث المتقدم عن العقارات
                  </h3>
                  <button
                    onClick={() => setIsSearchOpen(false)}
                    className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors duration-200"
                  >
                    <FiX className="w-5 h-5 text-gray-500" />
                  </button>
                </div>

                {/* Search Form */}
                <form onSubmit={handleSearch} className="p-6">
                  {/* Main Search */}
                  <div className="relative mb-6">
                    <FiSearch className="absolute right-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث عن عقار، منطقة، أو كلمة مفتاحية..."
                      className="w-full pr-12 pl-4 py-4 text-lg border border-gray-300 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    />
                  </div>

                  {/* Filters Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                    {/* City Filter */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        <FiMapPin className="inline w-4 h-4 ml-1" />
                        المدينة
                      </label>
                      <select
                        value={searchFilters.city}
                        onChange={(e) => setSearchFilters(prev => ({ ...prev, city: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      >
                        <option value="">جميع المدن</option>
                        {cities.map(city => (
                          <option key={city} value={city}>{city}</option>
                        ))}
                      </select>
                    </div>

                    {/* Property Type Filter */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        <FiBuilding className="inline w-4 h-4 ml-1" />
                        نوع العقار
                      </label>
                      <select
                        value={searchFilters.type}
                        onChange={(e) => setSearchFilters(prev => ({ ...prev, type: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      >
                        <option value="">جميع الأنواع</option>
                        {propertyTypes.map(type => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                    </div>

                    {/* Min Price */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        <FiDollarSign className="inline w-4 h-4 ml-1" />
                        السعر الأدنى
                      </label>
                      <input
                        type="number"
                        value={searchFilters.minPrice}
                        onChange={(e) => setSearchFilters(prev => ({ ...prev, minPrice: e.target.value }))}
                        placeholder="0"
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      />
                    </div>

                    {/* Max Price */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        <FiDollarSign className="inline w-4 h-4 ml-1" />
                        السعر الأعلى
                      </label>
                      <input
                        type="number"
                        value={searchFilters.maxPrice}
                        onChange={(e) => setSearchFilters(prev => ({ ...prev, maxPrice: e.target.value }))}
                        placeholder="∞"
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Search Actions */}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSearchFilters({ city: '', type: '', minPrice: '', maxPrice: '' });
                      }}
                      className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors duration-200"
                    >
                      مسح الفلاتر
                    </button>
                    
                    <div className="flex items-center space-x-3 rtl:space-x-reverse">
                      <button
                        type="button"
                        onClick={() => setIsSearchOpen(false)}
                        className="px-6 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors duration-200"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary"
                      >
                        <FiSearch className="w-4 h-4" />
                        <span>بحث</span>
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Header;

