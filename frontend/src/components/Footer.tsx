'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { 
  FiHome,
  FiMail,
  FiPhone,
  FiMapPin,
  FiFacebook,
  FiTwitter,
  FiInstagram,
  FiLinkedin,
  FiYoutube,
  FiArrowUp,
  FiHeart,
  FiShield,
  FiAward,
  FiUsers,
  FiTrendingUp,
  FiClock,
  FiGlobe
} from 'react-icons/fi';
import { useState, useEffect } from 'react';

const Footer = () => {
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const footerLinks = {
    company: [
      { name: 'من نحن', href: '/about' },
      { name: 'فريق العمل', href: '/team' },
      { name: 'الوظائف', href: '/careers' },
      { name: 'المدونة', href: '/blog' },
      { name: 'الأخبار', href: '/news' },
      { name: 'تواصل معنا', href: '/contact' }
    ],
    services: [
      { name: 'بيع العقارات', href: '/sell' },
      { name: 'شراء العقارات', href: '/buy' },
      { name: 'تأجير العقارات', href: '/rent' },
      { name: 'التقييم العقاري', href: '/valuation' },
      { name: 'الاستشارات', href: '/consulting' },
      { name: 'إدارة العقارات', href: '/management' }
    ],
    support: [
      { name: 'مركز المساعدة', href: '/help' },
      { name: 'الأسئلة الشائعة', href: '/faq' },
      { name: 'الدعم الفني', href: '/support' },
      { name: 'دليل الاستخدام', href: '/guide' },
      { name: 'تقرير مشكلة', href: '/report' },
      { name: 'طلب ميزة', href: '/feature-request' }
    ],
    legal: [
      { name: 'الشروط والأحكام', href: '/terms' },
      { name: 'سياسة الخصوصية', href: '/privacy' },
      { name: 'سياسة الكوكيز', href: '/cookies' },
      { name: 'إخلاء المسؤولية', href: '/disclaimer' },
      { name: 'حقوق الطبع', href: '/copyright' },
      { name: 'التراخيص', href: '/licenses' }
    ]
  };

  const stats = [
    { icon: FiHome, value: '10,000+', label: 'عقار متاح' },
    { icon: FiUsers, value: '50,000+', label: 'عميل راضي' },
    { icon: FiAward, value: '15+', label: 'سنة خبرة' },
    { icon: FiTrendingUp, value: '95%', label: 'معدل النجاح' }
  ];

  const socialLinks = [
    { icon: FiFacebook, href: '#', label: 'Facebook', color: 'hover:text-blue-600' },
    { icon: FiTwitter, href: '#', label: 'Twitter', color: 'hover:text-blue-400' },
    { icon: FiInstagram, href: '#', label: 'Instagram', color: 'hover:text-pink-600' },
    { icon: FiLinkedin, href: '#', label: 'LinkedIn', color: 'hover:text-blue-700' },
    { icon: FiYoutube, href: '#', label: 'YouTube', color: 'hover:text-red-600' }
  ];

  return (
    <footer className="bg-gray-900 text-white relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`
        }} />
      </div>

      {/* Stats Section */}
      <div className="border-b border-gray-800">
        <div className="container mx-auto px-4 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="text-center"
              >
                <div className="inline-flex items-center justify-center w-12 h-12 bg-primary-600 rounded-lg mb-4">
                  <stat.icon className="w-6 h-6" />
                </div>
                <div className="text-2xl md:text-3xl font-bold text-white mb-2">
                  {stat.value}
                </div>
                <div className="text-gray-400 text-sm">
                  {stat.label}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Footer Content */}
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 lg:gap-12">
          {/* Company Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="lg:col-span-2"
          >
            <Link href="/" className="inline-flex items-center space-x-2 rtl:space-x-reverse mb-6">
              <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
                <FiHome className="w-6 h-6 text-white" />
              </div>
              <span className="text-2xl font-bold">مكان24</span>
            </Link>
            
            <p className="text-gray-300 mb-6 leading-relaxed">
              منصة مكان24 هي الوجهة الأولى للعقارات في سوريا. نوفر لك أفضل الخدمات العقارية 
              مع فريق من الخبراء المتخصصين لمساعدتك في العثور على العقار المثالي.
            </p>

            {/* Contact Info */}
            <div className="space-y-4">
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center">
                  <FiMapPin className="w-4 h-4 text-primary-400" />
                </div>
                <span className="text-gray-300">دمشق، سوريا - شارع الثورة</span>
              </div>
              
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center">
                  <FiPhone className="w-4 h-4 text-primary-400" />
                </div>
                <span className="text-gray-300" dir="ltr">+963 11 123 4567</span>
              </div>
              
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center">
                  <FiMail className="w-4 h-4 text-primary-400" />
                </div>
                <span className="text-gray-300">info@makaan24.com</span>
              </div>
              
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <div className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center">
                  <FiClock className="w-4 h-4 text-primary-400" />
                </div>
                <span className="text-gray-300">الأحد - الخميس: 9:00 - 18:00</span>
              </div>
            </div>

            {/* Social Links */}
            <div className="flex items-center space-x-4 rtl:space-x-reverse mt-8">
              {socialLinks.map((social) => (
                <motion.a
                  key={social.label}
                  href={social.href}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className={`w-10 h-10 bg-gray-800 rounded-lg flex items-center justify-center text-gray-400 transition-colors duration-200 ${social.color}`}
                  aria-label={social.label}
                >
                  <social.icon className="w-5 h-5" />
                </motion.a>
              ))}
            </div>
          </motion.div>

          {/* Links Sections */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
          >
            <h3 className="text-lg font-semibold mb-6">الشركة</h3>
            <ul className="space-y-3">
              {footerLinks.company.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-gray-400 hover:text-primary-400 transition-colors duration-200 text-sm"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
          >
            <h3 className="text-lg font-semibold mb-6">الخدمات</h3>
            <ul className="space-y-3">
              {footerLinks.services.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-gray-400 hover:text-primary-400 transition-colors duration-200 text-sm"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
          >
            <h3 className="text-lg font-semibold mb-6">الدعم</h3>
            <ul className="space-y-3">
              {footerLinks.support.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-gray-400 hover:text-primary-400 transition-colors duration-200 text-sm"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Newsletter Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-16 pt-8 border-t border-gray-800"
        >
          <div className="max-w-2xl mx-auto text-center">
            <h3 className="text-2xl font-bold mb-4">ابق على اطلاع بأحدث العروض</h3>
            <p className="text-gray-400 mb-6">
              اشترك في نشرتنا البريدية لتصلك أحدث العقارات والعروض الحصرية
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
              <input
                type="email"
                placeholder="أدخل بريدك الإلكتروني"
                className="flex-1 px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="btn btn-primary px-6 py-3 whitespace-nowrap"
              >
                اشتراك
              </motion.button>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-gray-800 bg-gray-950">
        <div className="container mx-auto px-4 py-6">
          <div className="flex flex-col md:flex-row items-center justify-between space-y-4 md:space-y-0">
            <div className="flex items-center space-x-6 rtl:space-x-reverse text-sm text-gray-400">
              <span>© 2024 مكان24. جميع الحقوق محفوظة.</span>
              <div className="flex items-center space-x-4 rtl:space-x-reverse">
                {footerLinks.legal.slice(0, 3).map((link) => (
                  <Link
                    key={link.name}
                    href={link.href}
                    className="hover:text-primary-400 transition-colors duration-200"
                  >
                    {link.name}
                  </Link>
                ))}
              </div>
            </div>

            <div className="flex items-center space-x-4 rtl:space-x-reverse text-sm text-gray-400">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <FiShield className="w-4 h-4 text-green-500" />
                <span>موقع آمن</span>
              </div>
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <FiGlobe className="w-4 h-4 text-blue-500" />
                <span>متاح عالمياً</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scroll to Top Button */}
      {showScrollTop && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          onClick={scrollToTop}
          className="fixed bottom-8 left-8 w-12 h-12 bg-primary-600 hover:bg-primary-700 text-white rounded-full shadow-lg flex items-center justify-center transition-colors duration-200 z-50"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
        >
          <FiArrowUp className="w-5 h-5" />
        </motion.button>
      )}
    </footer>
  );
};

export default Footer;

