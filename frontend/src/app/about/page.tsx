'use client';

import { motion } from 'framer-motion';
import { 
  FiUsers, 
  FiTarget, 
  FiAward, 
  FiHeart,
  FiTrendingUp,
  FiShield,
  FiGlobe,
  FiStar
} from 'react-icons/fi';

const AboutPage = () => {
  const values = [
    {
      icon: FiHeart,
      title: 'الشغف',
      description: 'نحن متحمسون لمساعدة الناس في العثور على منازل أحلامهم'
    },
    {
      icon: FiShield,
      title: 'الثقة',
      description: 'نبني علاقات طويلة الأمد مع عملائنا على أساس الثقة والشفافية'
    },
    {
      icon: FiAward,
      title: 'التميز',
      description: 'نسعى دائماً لتقديم أفضل الخدمات وأعلى معايير الجودة'
    },
    {
      icon: FiGlobe,
      title: 'الابتكار',
      description: 'نستخدم أحدث التقنيات لتحسين تجربة العملاء'
    }
  ];

  const stats = [
    { number: '15+', label: 'سنة خبرة' },
    { number: '10,000+', label: 'عقار متاح' },
    { number: '50,000+', label: 'عميل راضي' },
    { number: '95%', label: 'معدل النجاح' }
  ];

  const team = [
    {
      name: 'أحمد محمد',
      position: 'المدير التنفيذي',
      image: '/team/ceo.jpg',
      description: 'خبرة 20 سنة في مجال العقارات'
    },
    {
      name: 'فاطمة أحمد',
      position: 'مديرة المبيعات',
      image: '/team/sales.jpg',
      description: 'متخصصة في العقارات السكنية'
    },
    {
      name: 'محمد علي',
      position: 'مدير التسويق',
      image: '/team/marketing.jpg',
      description: 'خبير في التسويق الرقمي'
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-r from-primary-600 to-primary-800 text-white py-20">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-4xl mx-auto text-center"
          >
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              من نحن
            </h1>
            <p className="text-xl md:text-2xl text-primary-100 leading-relaxed">
              منصة مكان24 هي الوجهة الأولى للعقارات في سوريا، نوفر لك أفضل الخدمات العقارية 
              مع فريق من الخبراء المتخصصين
            </p>
          </motion.div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="bg-white dark:bg-gray-800 rounded-2xl p-8 shadow-lg"
            >
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center mr-4">
                  <FiTarget className="w-6 h-6 text-primary-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">رؤيتنا</h2>
              </div>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                أن نكون المنصة الرائدة في مجال العقارات في المنطقة، ونوفر تجربة استثنائية 
                لعملائنا من خلال الابتكار والتكنولوجيا المتقدمة.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="bg-white dark:bg-gray-800 rounded-2xl p-8 shadow-lg"
            >
              <div className="flex items-center mb-6">
                <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center mr-4">
                  <FiStar className="w-6 h-6 text-primary-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">مهمتنا</h2>
              </div>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                تسهيل عملية البحث عن العقارات وتوفير منصة موثوقة تربط بين المشترين والبائعين 
                والوكلاء العقاريين بطريقة آمنة وفعالة.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20 bg-white dark:bg-gray-800">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              قيمنا
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
              نؤمن بمجموعة من القيم الأساسية التي توجه عملنا وتحدد هويتنا
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {values.map((value, index) => (
              <motion.div
                key={value.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="text-center"
              >
                <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <value.icon className="w-8 h-8 text-primary-600" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                  {value.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  {value.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="text-center"
              >
                <div className="text-4xl md:text-5xl font-bold text-primary-600 mb-2">
                  {stat.number}
                </div>
                <div className="text-gray-600 dark:text-gray-300">
                  {stat.label}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="py-20 bg-white dark:bg-gray-800">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              فريق العمل
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
              تعرف على الفريق المتخصص الذي يعمل بجد لتقديم أفضل الخدمات لك
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {team.map((member, index) => (
              <motion.div
                key={member.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="bg-gray-50 dark:bg-gray-700 rounded-2xl p-8 text-center"
              >
                <div className="w-24 h-24 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto mb-6"></div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                  {member.name}
                </h3>
                <p className="text-primary-600 font-medium mb-4">
                  {member.position}
                </p>
                <p className="text-gray-600 dark:text-gray-300">
                  {member.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default AboutPage;

