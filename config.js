/* ===== إعدادات التطبيق / App settings (عدّل هذا الملف فقط) ===== */
window.APP_CONFIG = {
  appNameAr: "قيمة",
  appNameEn: "Qeema",
  tagline: { ar: "قارن أسعار عقارات دبي وأبوظبي", en: "Compare Dubai & Abu Dhabi property prices" },

  // 1) وضع محلي (الافتراضي): البيانات تُحفظ في متصفح الجهاز فقط، مناسب للتجربة.
  // 2) للمزامنة الحقيقية بين الزوار والإدارة: أنشئ مشروع Firebase جديد (خاص بهذا التطبيق)
  //    وألصق إعداداته هنا بدل null، ثم اتبع README.md (قواعد الأمان + حساب المدير).
  firebase: null,
  /* مثال:
  firebase: {
    apiKey: "...", authDomain: "...", databaseURL: "https://xxxx-default-rtdb.firebaseio.com",
    projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..."
  }, */

  adminPin: "1234",          // يُستخدم فقط في الوضع المحلي. غيّره قبل أي عرض لأحد!
  defaultWhatsApp: "",       // رقم واتساب افتراضي بالصيغة الدولية بدون + مثل 9715XXXXXXXX
  demoDataOnFirstRun: true,  // تحميل البيانات التجريبية عند أول تشغيل في الوضع المحلي
  staleDays: 30              // الإعلان الأقدم من هذه المدة يُعتبر قديماً في لوحة الإدارة
};
