/* ============================================================
   إعدادات الموقع — كل حاجة بتتغير من هنا وبس
   ============================================================ */
window.SITE_CONFIG = {

  // ١) الاسم (الاسم المؤقت) — غيّره هنا وهيتغير في كل الموقع
  brand: "BARAA GYM",
  tagline: "صالة رياضية — كفر منصور",

  // ٢) رقم واتساب الصالة (دولي من غير + ومن غير مسافات)
  whatsapp: "201000000000",
  phone: "+20 100 000 0000",

  // ٣) بيانات المكان
  area: "كفر منصور — بني سويف",
  address: "مدخل كفر منصور — فرعين",
  hours: "شباب: ٦ ص – ٤ م · بنات: ٤ م – ١٠ م (السبت–الخميس)",
  currency: "ج.م",

  // فرعين: فرع الشباب وفرع البنات
  branches: ["فرع الشباب", "فرع البنات"],

  // ٤) جوجل شيت البيانات (للقراءة بس)
  sheets: {
    settings: "https://docs.google.com/spreadsheets/d/1Ca2PBPqNCvg5lOTdapP1ADhNJ3e4U27-qOuOjp7PNiE/export?format=csv&gid=608206380",
    packages: "https://docs.google.com/spreadsheets/d/1Ca2PBPqNCvg5lOTdapP1ADhNJ3e4U27-qOuOjp7PNiE/export?format=csv&gid=259480357",
    classes: "https://docs.google.com/spreadsheets/d/1Ca2PBPqNCvg5lOTdapP1ADhNJ3e4U27-qOuOjp7PNiE/export?format=csv&gid=635799154",
    trainers: "https://docs.google.com/spreadsheets/d/1Ca2PBPqNCvg5lOTdapP1ADhNJ3e4U27-qOuOjp7PNiE/export?format=csv&gid=1376142184"
  },

  // ٤ب) خدمة الاشتراكات (Apps Script) — رابط الـ /exec بعد النشر
  apiUrl: "https://script.google.com/macros/s/AKfycbyacU0T_i58vQon6JjnX6ZOSXR7ol31RNHBQnYGYWJhiFr6HmSAwzZXiptPA1uzY4RF/exec",

  // ٤ج) كود صفحة الإدارة (بيتأكد في السكربت نفسه: ADMIN_CODE)
  adminCode: "MASAR2027",

  // بادئة رقم الاشتراك
  orderPrefix: "GYM-",

  // ٥) البانر
  hero: {
    eyebrow: "صالة رياضية",
    title: "BARAA GYM — اتمرن في مكان نضيف وقريب",
    text: "فرعين في كفر منصور، مواعيد منفصلة للشباب والبنات، وأجهزة حديد وكارديو وحصص جماعية. اختار باقتك وابعتلنا على واتساب.",
    cta: "شوف الباقات",
    chip: "أول حصة تجريبية مجانًا"
  },

  // ٦) الشريط الصغير تحت البانر
  features: [
    { icon: "clock", title: "فرعين", sub: "كفر منصور — شباب وبنات" },
    { icon: "coach", title: "مواعيد منفصلة", sub: "شباب الصبح وبنات بعد العصر" },
    { icon: "chat", title: "احجز على واتساب", sub: "الاشتراك بيوصلك في دقيقة" }
  ],

  // ٧) ملاحظة الفوتر
  deliveryNote: "الاشتراك بيبدأ من التاريخ اللي تختاره، والدفع في الصالة أو على واتساب. أول حصة تجريبية مجانًا."
};
