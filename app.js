"use strict";
const { useState, useEffect, useMemo, useRef, useCallback } = React;
const CFG = Object.assign({
    appNameAr: "قيمة", appNameEn: "Qeema", tagline: { ar: "قارن أسعار عقارات دبي وأبوظبي", en: "Compare Dubai & Abu Dhabi property prices" },
    firebase: null, adminPin: "1234", defaultWhatsApp: "", demoDataOnFirstRun: true, staleDays: 30,
}, (typeof window !== "undefined" && window.APP_CONFIG) || {});
const C = {
    ink: "#0E1B2C", sub: "#5C6B7C", surface: "#F4F7FA", card: "#FFFFFF", line: "#E3E8EE",
    primary: "#0B6E6E", primaryDark: "#084F52", primarySoft: "#DDF1EF",
    accent: "#E8A23B", accentSoft: "#FCEFD6",
    good: "#1F9D6B", goodSoft: "#DFF4EA", bad: "#D64545", badSoft: "#FBE3E3", warn: "#B7791F", warnSoft: "#FDF0D5",
    navy: "#0E2238",
};
const AED_PER_USD = 3.6725;
const SQFT_PER_SQM = 10.7639;
const WA_CLEAN = (p) => String(p || "").replace(/[^\d]/g, "").replace(/^00/, "");
/* ============================== المناطق ============================== */
const COMMUNITIES = [
    { emirate: "dubai", en: "Downtown Dubai", ar: "وسط مدينة دبي", lat: 25.197, lng: 55.274 },
    { emirate: "dubai", en: "Dubai Marina", ar: "دبي مارينا", lat: 25.080, lng: 55.140 },
    { emirate: "dubai", en: "Jumeirah Village Circle", ar: "قرية جميرا الدائرية", lat: 25.060, lng: 55.209 },
    { emirate: "dubai", en: "Palm Jumeirah", ar: "نخلة جميرا", lat: 25.112, lng: 55.138 },
    { emirate: "dubai", en: "Business Bay", ar: "الخليج التجاري", lat: 25.185, lng: 55.262 },
    { emirate: "dubai", en: "Dubai Hills Estate", ar: "دبي هيلز إستيت", lat: 25.115, lng: 55.250 },
    { emirate: "dubai", en: "Jumeirah Beach Residence", ar: "جميرا بيتش ريزيدنس", lat: 25.078, lng: 55.133 },
    { emirate: "dubai", en: "Arabian Ranches", ar: "المرابع العربية", lat: 25.052, lng: 55.265 },
    { emirate: "dubai", en: "Dubai Creek Harbour", ar: "ميناء خور دبي", lat: 25.205, lng: 55.345 },
    { emirate: "dubai", en: "Al Barsha", ar: "البرشاء", lat: 25.100, lng: 55.200 },
    { emirate: "dubai", en: "Jumeirah Lake Towers", ar: "أبراج بحيرات جميرا", lat: 25.070, lng: 55.150 },
    { emirate: "dubai", en: "Dubai Silicon Oasis", ar: "واحة دبي للسيليكون", lat: 25.121, lng: 55.380 },
    { emirate: "dubai", en: "Mirdif", ar: "مردف", lat: 25.220, lng: 55.420 },
    { emirate: "dubai", en: "Deira", ar: "ديرة", lat: 25.270, lng: 55.310 },
    { emirate: "abudhabi", en: "Yas Island", ar: "جزيرة ياس", lat: 24.490, lng: 54.605 },
    { emirate: "abudhabi", en: "Saadiyat Island", ar: "جزيرة السعديات", lat: 24.540, lng: 54.430 },
    { emirate: "abudhabi", en: "Al Reem Island", ar: "جزيرة الريم", lat: 24.500, lng: 54.405 },
    { emirate: "abudhabi", en: "Al Raha Beach", ar: "شاطئ الراحة", lat: 24.440, lng: 54.600 },
    { emirate: "abudhabi", en: "Khalifa City", ar: "مدينة خليفة", lat: 24.420, lng: 54.580 },
    { emirate: "abudhabi", en: "Al Maryah Island", ar: "جزيرة المارية", lat: 24.500, lng: 54.390 },
    { emirate: "abudhabi", en: "Masdar City", ar: "مدينة مصدر", lat: 24.427, lng: 54.617 },
    { emirate: "abudhabi", en: "Al Reef", ar: "الريف", lat: 24.350, lng: 54.680 },
    { emirate: "abudhabi", en: "Corniche", ar: "الكورنيش", lat: 24.475, lng: 54.350 },
    { emirate: "abudhabi", en: "Mohammed Bin Zayed City", ar: "مدينة محمد بن زايد", lat: 24.350, lng: 54.540 },
];
const normKey = (s) => String(s == null ? "" : s).toLowerCase().replace(/[\s\-_.،,/()]+/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
const COMM_INDEX = {};
COMMUNITIES.forEach((c) => { COMM_INDEX[normKey(c.en)] = c; COMM_INDEX[normKey(c.ar)] = c; });
["jvc:Jumeirah Village Circle", "jbr:Jumeirah Beach Residence", "jlt:Jumeirah Lake Towers", "dso:Dubai Silicon Oasis", "downtown:Downtown Dubai", "dubaihills:Dubai Hills Estate", "palm:Palm Jumeirah", "marina:Dubai Marina", "creekharbour:Dubai Creek Harbour", "reem:Al Reem Island", "yas:Yas Island", "saadiyat:Saadiyat Island", "maryah:Al Maryah Island", "raha:Al Raha Beach", "mbz:Mohammed Bin Zayed City"].forEach((p) => {
    const [k, v] = p.split(":");
    COMM_INDEX[normKey(k)] = COMMUNITIES.find((c) => c.en === v);
});
const communityInfo = (name) => COMM_INDEX[normKey(name)] || null;
const communityLabel = (name, lang) => { const c = communityInfo(name); return c ? (lang === "ar" ? c.ar : c.en) : name; };
const canonCommunity = (name) => { const c = communityInfo(name); return c ? c.en : String(name || "").trim(); };
/* ============================== التسميات ============================== */
const TYPES = ["apartment", "villa", "townhouse", "penthouse", "land", "office", "retail", "warehouse"];
const TYPE_LABEL = {
    apartment: { ar: "شقة", en: "Apartment" }, villa: { ar: "فيلا", en: "Villa" }, townhouse: { ar: "تاون هاوس", en: "Townhouse" },
    penthouse: { ar: "بنتهاوس", en: "Penthouse" }, land: { ar: "أرض", en: "Land" }, office: { ar: "مكتب", en: "Office" },
    retail: { ar: "محل تجاري", en: "Retail" }, warehouse: { ar: "مستودع", en: "Warehouse" },
};
const EMIRATES = ["dubai", "abudhabi"];
const EMIRATE_LABEL = { dubai: { ar: "دبي", en: "Dubai" }, abudhabi: { ar: "أبوظبي", en: "Abu Dhabi" } };
const SOURCES = ["propertyfinder", "bayut", "dubizzle", "agency", "direct", "other"];
const SOURCE_LABEL = {
    propertyfinder: { ar: "Property Finder", en: "Property Finder" }, bayut: { ar: "Bayut", en: "Bayut" }, dubizzle: { ar: "Dubizzle", en: "Dubizzle" },
    agency: { ar: "وكالة عقارية", en: "Agency" }, direct: { ar: "مباشر", en: "Direct" }, other: { ar: "مصدر آخر", en: "Other" },
};
const SOURCE_COLOR = { propertyfinder: "#E4572E", bayut: "#1F8A4C", dubizzle: "#D9342B", agency: "#0B6E6E", direct: "#5C6B7C", other: "#7A5AF8" };
const FURN_LABEL = { furnished: { ar: "مفروش", en: "Furnished" }, unfurnished: { ar: "غير مفروش", en: "Unfurnished" }, partly: { ar: "مفروش جزئياً", en: "Partly furnished" } };
const COMPLETION_LABEL = { ready: { ar: "جاهز", en: "Ready" }, offplan: { ar: "على الخارطة", en: "Off-plan" } };
const GRADIENTS = {
    apartment: "linear-gradient(135deg,#0B6E6E,#0E2238)", villa: "linear-gradient(135deg,#E8A23B,#B5651D)", townhouse: "linear-gradient(135deg,#3B7DD8,#0E2238)",
    penthouse: "linear-gradient(135deg,#7A5AF8,#0E2238)", land: "linear-gradient(135deg,#6BA36B,#2E5E3E)", office: "linear-gradient(135deg,#5C6B7C,#0E1B2C)",
    retail: "linear-gradient(135deg,#D9342B,#7A1F1A)", warehouse: "linear-gradient(135deg,#8A7B66,#3F362A)",
};
/* ============================== الترجمة ============================== */
const S = {
    tabHome: ["الرئيسية", "Home"], tabMarket: ["أسعار المناطق", "Area prices"], tabMap: ["الخريطة", "Map"], tabFav: ["المفضلة", "Saved"],
    buy: ["للبيع", "Buy"], rent: ["للإيجار", "Rent"], all: ["الكل", "All"], search: ["ابحث عن منطقة أو مبنى أو رقم مرجعي…", "Search area, building or reference…"],
    filters: ["الفلاتر", "Filters"], sort: ["الترتيب", "Sort"], apply: ["تطبيق", "Apply"], reset: ["مسح الكل", "Clear all"], close: ["إغلاق", "Close"], cancel: ["إلغاء", "Cancel"], save: ["حفظ", "Save"],
    results: ["نتيجة", "results"], loadMore: ["عرض المزيد", "Show more"], noResults: ["لا توجد نتائج مطابقة", "No matching listings"], noResultsSub: ["جرّب تغيير الفلاتر أو البحث", "Try changing filters or search"],
    emptyDb: ["لا توجد عقارات بعد", "No listings yet"], emptyDbSub: ["أضف عقارات من لوحة الإدارة أو استورد ملف Excel", "Add listings from the admin panel or import an Excel file"],
    emirate: ["الإمارة", "Emirate"], community: ["المنطقة", "Community"], type: ["النوع", "Type"], beds: ["غرف النوم", "Bedrooms"], baths: ["حمامات", "Baths"], studio: ["استوديو", "Studio"],
    price: ["السعر", "Price"], minPrice: ["أدنى سعر", "Min price"], maxPrice: ["أعلى سعر", "Max price"], size: ["المساحة", "Size"], minSize: ["أدنى مساحة", "Min size"], maxSize: ["أعلى مساحة", "Max size"],
    furnished: ["الأثاث", "Furnishing"], completion: ["الجاهزية", "Completion"], source: ["المصدر", "Source"], permit: ["رقم التصريح", "Permit no."], hasPermit: ["يحمل رقم تصريح", "Has permit number"],
    sortNew: ["الأحدث", "Newest"], sortPriceAsc: ["السعر: الأقل أولاً", "Price: low to high"], sortPriceDesc: ["السعر: الأعلى أولاً", "Price: high to low"], sortPpsfAsc: ["سعر المتر: الأقل أولاً", "Price per area: low to high"], sortSizeDesc: ["المساحة: الأكبر أولاً", "Size: largest first"],
    perYear: ["/ سنة", "/ yr"], perMonth: ["/ شهر", "/ mo"], aed: ["د.إ", "AED"], usd: ["دولار", "USD"], sqft: ["قدم²", "sqft"], sqm: ["م²", "m²"],
    priceVsArea: ["السعر مقارنة بالمنطقة", "Price vs. area"], below: ["أقل من متوسط المنطقة بـ", "below area median by"], above: ["أعلى من متوسط المنطقة بـ", "above area median by"], aboutMedian: ["قريب من متوسط المنطقة", "In line with the area median"],
    basedOn: ["بناءً على", "Based on"], similarListings: ["إعلانات مماثلة في التطبيق", "similar listings in the app"], notValuation: ["مقارنة إرشادية من بيانات التطبيق وليست تقييماً رسمياً.", "Indicative comparison from app data, not an official valuation."], notEnough: ["لا توجد بيانات كافية للمقارنة بعد", "Not enough data to compare yet"],
    medianPrice: ["الوسيط", "Median"], avg: ["المتوسط", "Average"], min: ["الأدنى", "Min"], max: ["الأعلى", "Max"], listingsCount: ["عدد الإعلانات", "Listings"], pricePerArea: ["سعر الوحدة", "Price per unit"],
    marketTitle: ["مقارنة أسعار المناطق", "Compare area prices"], marketSub: ["اختر نوع العقار وعدد الغرف لترى أرخص وأغلى المناطق", "Pick a type and bedrooms to see cheaper and pricier areas"],
    sortAreas: ["ترتيب المناطق", "Sort areas"], byPpsfAsc: ["الأرخص أولاً", "Cheapest first"], byPpsfDesc: ["الأغلى أولاً", "Priciest first"], byCount: ["الأكثر إعلانات", "Most listings"],
    compareAreas: ["قارن المناطق", "Compare areas"], selectUpTo3: ["اختر حتى 3 مناطق للمقارنة", "Select up to 3 areas to compare"], viewListings: ["عرض الإعلانات", "View listings"], smallSample: ["عينة صغيرة", "Small sample"],
    mapNote: ["خريطة تخطيطية، المواقع تقريبية", "Schematic map, locations are approximate"], inArea: ["إعلان في هذه المنطقة", "listings in this area"],
    favEmpty: ["لا توجد عقارات محفوظة", "No saved listings"], favEmptySub: ["اضغط على القلب في أي إعلان لحفظه", "Tap the heart on any listing to save it"], exportFav: ["تصدير المفضلة", "Export saved"],
    compare: ["قارن", "Compare"], addCompare: ["أضف للمقارنة", "Add to compare"], inCompare: ["في المقارنة", "In compare"], compareTitle: ["مقارنة العقارات", "Compare listings"], max3: ["الحد الأقصى 3 عقارات", "Maximum 3 listings"], clear: ["مسح", "Clear"],
    requestViewing: ["اطلب معاينة / تواصل", "Request viewing / contact"], whatsapp: ["واتساب", "WhatsApp"], call: ["اتصال", "Call"], viewOriginal: ["عرض الإعلان الأصلي", "View original ad"], share: ["مشاركة", "Share"], copied: ["تم نسخ الرابط", "Link copied"],
    agent: ["المعلن", "Advertiser"], description: ["الوصف", "Description"], amenities: ["المرافق", "Amenities"], details: ["التفاصيل", "Details"], reference: ["الرقم المرجعي", "Reference"], updated: ["آخر تحديث", "Updated"], daysAgo: ["يوم", "d ago"], today: ["اليوم", "Today"],
    mortgage: ["حاسبة التمويل", "Mortgage calculator"], downPayment: ["الدفعة الأولى %", "Down payment %"], years: ["المدة (سنوات)", "Term (years)"], rate: ["الفائدة السنوية %", "Annual rate %"], monthlyPay: ["القسط الشهري التقريبي", "Estimated monthly payment"],
    yourName: ["الاسم الكامل", "Full name"], yourPhone: ["رقم الهاتف / واتساب", "Phone / WhatsApp"], yourEmail: ["البريد الإلكتروني (اختياري)", "Email (optional)"], prefDate: ["الموعد المفضل (اختياري)", "Preferred date (optional)"], yourMsg: ["رسالة (اختياري)", "Message (optional)"],
    send: ["إرسال الطلب", "Send request"], sent: ["تم إرسال طلبك", "Request sent"], sentSub: ["سيتواصل معك المعلن أو فريقنا قريباً.", "The advertiser or our team will contact you shortly."], sendWa: ["تواصل عبر واتساب", "Continue on WhatsApp"], needNamePhone: ["الاسم ورقم الهاتف مطلوبان", "Name and phone are required"], badPhone: ["رقم الهاتف غير صحيح", "Invalid phone number"], sendFail: ["تعذر الإرسال، حاول مرة أخرى", "Could not send, please try again"],
    settings: ["الإعدادات", "Settings"], currency: ["العملة", "Currency"], unit: ["وحدة المساحة", "Area unit"],
    demoBanner: ["بيانات تجريبية للعرض فقط وليست إعلانات حقيقية", "Demo data for preview only, not real listings"], demoTag: ["تجريبي", "Demo"], verifiedPermit: ["تصريح", "Permit"],
    adminTitle: ["لوحة الإدارة", "Admin panel"], login: ["تسجيل الدخول", "Sign in"], email: ["البريد الإلكتروني", "Email"], password: ["كلمة المرور", "Password"], pin: ["الرمز السري", "PIN"], logout: ["خروج", "Sign out"], loginFail: ["بيانات الدخول غير صحيحة", "Incorrect sign-in details"], localMode: ["وضع محلي: البيانات تُحفظ في هذا المتصفح فقط. فعّل Firebase للمزامنة.", "Local mode: data is stored in this browser only. Enable Firebase to sync."], weakPin: ["الرمز التجريبي 1234 غير آمن، غيّره من config.js", "Default PIN 1234 is not secure, change it in config.js"], notAdmin: ["هذا الحساب ليس مدير. أضف الـ UID إلى admins في Firebase.", "This account is not an admin. Add its UID under admins in Firebase."],
    dash: ["الإحصائيات", "Dashboard"], listings: ["الإعلانات", "Listings"], addListing: ["إضافة إعلان", "Add listing"], importExport: ["استيراد / تصدير", "Import / Export"], leads: ["الطلبات", "Leads"],
    total: ["الإجمالي", "Total"], active: ["نشط", "Active"], hidden: ["مخفي", "Hidden"], expired: ["منتهي", "Expired"], stale: ["قديم (+30 يوم)", "Stale (30+ days)"], bySource: ["حسب المصدر", "By source"], byEmirate: ["حسب الإمارة", "By emirate"],
    demoCount: ["إعلانات تجريبية", "Demo listings"], deleteDemo: ["حذف البيانات التجريبية", "Delete demo data"], loadDemo: ["تحميل بيانات تجريبية", "Load demo data"], expireStale: ["إخفاء الإعلانات القديمة", "Expire stale listings"], confirmDelete: ["حذف نهائي؟ لا يمكن التراجع.", "Delete permanently? This cannot be undone."],
    edit: ["تعديل", "Edit"], hide: ["إخفاء", "Hide"], show: ["إظهار", "Show"], del: ["حذف", "Delete"], selectAll: ["تحديد الكل", "Select all"], selected: ["محدد", "selected"], saved: ["تم الحفظ", "Saved"], deleted: ["تم الحذف", "Deleted"], updatedMsg: ["تم التحديث", "Updated"],
    fTitle: ["العنوان", "Title"], fTitleAr: ["العنوان بالعربية", "Arabic title"], fBuilding: ["المبنى / المشروع", "Building / project"], fDesc: ["الوصف", "Description"], fAmenities: ["المرافق (مفصولة بفاصلة)", "Amenities (comma separated)"], fImages: ["روابط الصور (مفصولة بفاصلة)", "Image URLs (comma separated)"], fAgent: ["اسم المعلن", "Advertiser name"], fAgency: ["الشركة", "Agency"], fPhone: ["الهاتف", "Phone"], fWa: ["واتساب", "WhatsApp"], fSourceRef: ["رقم الإعلان في المصدر", "Source ad reference"], fSourceUrl: ["رابط الإعلان الأصلي", "Original ad URL"], fRentPeriod: ["فترة الإيجار", "Rent period"], year: ["سنوي", "Yearly"], month: ["شهري", "Monthly"], fPurpose: ["الغرض", "Purpose"], fStatus: ["الحالة", "Status"], required: ["أكمل الحقول المطلوبة (المنطقة، السعر)", "Fill required fields (community, price)"],
    imagesNote: ["استخدم صوراً تملك حق نشرها فقط.", "Only use images you have the right to publish."],
    downloadTemplate: ["تنزيل نموذج Excel", "Download Excel template"], chooseFile: ["اختر ملف Excel أو CSV", "Choose Excel or CSV file"], exportAll: ["تصدير كل الإعلانات", "Export all listings"], importMode: ["طريقة الاستيراد", "Import mode"],
    modeMerge: ["دمج: تحديث الموجود وإضافة الجديد", "Merge: update existing and add new"], modeSources: ["استبدال المصادر الموجودة بالملف فقط", "Replace only the sources in the file"], modeAll: ["استبدال كل الإعلانات", "Replace all listings"],
    preview: ["معاينة الاستيراد", "Import preview"], willAdd: ["إضافة", "to add"], willUpdate: ["تحديث", "to update"], willRemove: ["حذف", "to remove"], rowErrors: ["صفوف بها أخطاء", "rows with errors"], confirmImport: ["تأكيد الاستيراد", "Confirm import"], importDone: ["تم الاستيراد", "Import complete"], importFail: ["تعذر قراءة الملف", "Could not read the file"],
    importHelp: ["الأعمدة المطلوبة: purpose, emirate, community, type, price. أي ملف تحصل عليه من وسيط أو مصدر مرخّص ضعه بهذا الشكل.", "Required columns: purpose, emirate, community, type, price. Put any file from an agency or licensed source into this shape."],
    legalNote: ["استورد فقط بيانات تملك حق استخدامها (وسطاء متعاونون أو مصادر مرخّصة). لا تنسخ إعلانات المواقع الأخرى دون إذن.", "Import only data you have the right to use (cooperating agencies or licensed sources). Do not copy other portals' ads without permission."],
    leadsEmpty: ["لا توجد طلبات بعد", "No leads yet"], leadNew: ["جديد", "New"], leadContacted: ["تم التواصل", "Contacted"], leadClosed: ["مغلق", "Closed"], reply: ["رد عبر واتساب", "Reply on WhatsApp"],
    fav: ["حفظ", "Save"],
};
const useT = (lang) => (k) => (S[k] ? S[k][lang === "en" ? 1 : 0] : k);
const L2 = (obj, lang) => (obj ? obj[lang === "en" ? "en" : "ar"] : "");
/* ============================== تنسيق ============================== */
const nfmt = (n) => Math.round(Number(n) || 0).toLocaleString("en-US");
function fmtMoney(aed, cur, lang) {
    const v = cur === "USD" ? aed / AED_PER_USD : aed;
    const s = nfmt(v);
    if (cur === "USD")
        return "$" + s;
    return lang === "en" ? "AED " + s : s + " د.إ";
}
function fmtShort(aed, cur) {
    const v = cur === "USD" ? aed / AED_PER_USD : aed;
    const pre = cur === "USD" ? "$" : "";
    if (v >= 1e6)
        return pre + (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, "") + "M";
    if (v >= 1e3)
        return pre + Math.round(v / 1e3) + "K";
    return pre + Math.round(v);
}
const areaIn = (sqft, unit) => (unit === "sqm" ? sqft / SQFT_PER_SQM : sqft);
const unitLabel = (unit, lang) => S[unit === "sqm" ? "sqm" : "sqft"][lang === "en" ? 1 : 0];
const fmtArea = (sqft, unit, lang) => nfmt(areaIn(sqft, unit)) + " " + unitLabel(unit, lang);
const fmtPPU = (ppsf, cur, unit, lang, rent) => fmtMoney(ppsf * (unit === "sqm" ? SQFT_PER_SQM : 1), cur, lang) + " / " + unitLabel(unit, lang) + (rent ? (lang === "en" ? " / yr" : " / سنة") : "");
const annual = (l) => (l.purpose === "rent" && l.rentPeriod === "month" ? l.price * 12 : l.price);
const ppsfOf = (l) => (l.size > 0 && l.price > 0 ? annual(l) / l.size : null);
function autoTitle(l, lang) {
    const apt = l.type === "apartment", land = l.type === "land", b = Number(l.beds) || 0;
    if (lang === "ar")
        return TYPE_LABEL[l.type].ar + (apt && b === 0 ? " استوديو" : !land && b > 0 ? " " + b + " غرف" : "") + " في " + communityLabel(l.community, "ar");
    return (apt && b === 0 ? "Studio " : !land && b > 0 ? b + "BR " : "") + TYPE_LABEL[l.type].en + " in " + communityLabel(l.community, "en");
}
const listingTitle = (l, lang) => (lang === "ar" ? l.titleAr || autoTitle(l, "ar") : l.title || autoTitle(l, "en"));
const bedsLabel = (b, lang) => (Number(b) === 0 ? S.studio[lang === "en" ? 1 : 0] : String(b));
const daysSince = (iso) => { const t = Date.parse(iso); return isNaN(t) ? 0 : Math.max(0, Math.floor((Date.now() - t) / 86400000)); };
const median = (arr) => { if (!arr.length)
    return null; const a = [...arr].sort((x, y) => x - y); const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const avg = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null);
const sanitizeId = (s) => String(s).replace(/[.#$\[\]\/\s]+/g, "_").replace(/_+/g, "_").slice(0, 80);
const hash36 = (s) => { let h = 5381; for (let i = 0; i < s.length; i++)
    h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
function normalizeStored(l) {
    return Object.assign({ amenities: [], images: [], agent: {}, status: "active", rentPeriod: l.purpose === "rent" ? "year" : null, beds: 0, baths: 1, size: 0, price: 0, furnished: "", completion: "", permit: "", building: "", sourceUrl: "", sourceRef: "" }, l, { amenities: Array.isArray(l.amenities) ? l.amenities : [], images: Array.isArray(l.images) ? l.images : [], agent: l.agent || {} });
}
/* ============================== الفلترة والترتيب ============================== */
const EMPTY_FILTERS = { emirate: "", community: "", types: [], beds: [], minPrice: "", maxPrice: "", minSize: "", maxSize: "", furnished: "", completion: "", sources: [], permitOnly: false };
function applyFilters(list, purpose, f, q) {
    const qq = normKey(q);
    const minP = Number(f.minPrice) || 0, maxP = Number(f.maxPrice) || Infinity, minS = Number(f.minSize) || 0, maxS = Number(f.maxSize) || Infinity;
    return list.filter((l) => {
        if (l.status !== "active" || l.purpose !== purpose)
            return false;
        if (f.emirate && l.emirate !== f.emirate)
            return false;
        if (f.community && l.community !== f.community)
            return false;
        if (f.types.length && !f.types.includes(l.type))
            return false;
        if (f.beds.length && !f.beds.some((b) => (b === 5 ? l.beds >= 5 : l.beds === b)))
            return false;
        const p = annual(l);
        if (p < minP || p > maxP)
            return false;
        if (l.size < minS || l.size > maxS)
            return false;
        if (f.furnished && l.furnished !== f.furnished)
            return false;
        if (f.completion && l.completion !== f.completion)
            return false;
        if (f.sources.length && !f.sources.includes(l.source))
            return false;
        if (f.permitOnly && !l.permit)
            return false;
        if (qq) {
            const hay = normKey([l.title, l.titleAr, l.community, communityLabel(l.community, "ar"), l.building, l.sourceRef, l.permit, l.id].join(" "));
            if (!hay.includes(qq))
                return false;
        }
        return true;
    });
}
function sortListings(list, key) {
    const a = [...list];
    const pp = (l) => { const v = ppsfOf(l); return v == null ? Infinity : v; };
    if (key === "priceAsc")
        a.sort((x, y) => annual(x) - annual(y));
    else if (key === "priceDesc")
        a.sort((x, y) => annual(y) - annual(x));
    else if (key === "ppsfAsc")
        a.sort((x, y) => pp(x) - pp(y));
    else if (key === "sizeDesc")
        a.sort((x, y) => y.size - x.size);
    else
        a.sort((x, y) => Date.parse(y.updatedAt || 0) - Date.parse(x.updatedAt || 0));
    return a;
}
const activeFilterCount = (f) => ["emirate", "community", "minPrice", "maxPrice", "minSize", "maxSize", "furnished", "completion"].filter((k) => f[k]).length + (f.types.length ? 1 : 0) + (f.beds.length ? 1 : 0) + (f.sources.length ? 1 : 0) + (f.permitOnly ? 1 : 0);
/* ============================== إحصاءات السوق ============================== */
function communityStats(list, { purpose, emirate, type, beds }) {
    const groups = {};
    list.forEach((l) => {
        if (l.status !== "active" || l.purpose !== purpose)
            return;
        if (emirate && l.emirate !== emirate)
            return;
        if (type && l.type !== type)
            return;
        if (beds !== "" && beds != null && (beds === 5 ? l.beds < 5 : l.beds !== beds))
            return;
        (groups[l.community] = groups[l.community] || []).push(l);
    });
    return Object.keys(groups).map((community) => {
        const ls = groups[community];
        const prices = ls.map(annual);
        const pp = ls.map(ppsfOf).filter((v) => v != null);
        return { community, emirate: ls[0].emirate, count: ls.length, medPrice: median(prices), avgPrice: avg(prices), minPrice: Math.min(...prices), maxPrice: Math.max(...prices), medPpsf: median(pp), nPpsf: pp.length };
    });
}
function buildBenchIndex(list) {
    const idx = {};
    list.forEach((l) => {
        if (l.status !== "active")
            return;
        const v = ppsfOf(l);
        if (v == null)
            return;
        const k1 = [l.purpose, l.community, l.type].join("|"), k2 = k1 + "|" + l.beds;
        (idx[k1] = idx[k1] || []).push(v);
        (idx[k2] = idx[k2] || []).push(v);
    });
    return idx;
}
function benchmark(l, idx) {
    const v = ppsfOf(l);
    if (v == null)
        return null;
    const without = (arr) => { const a = [...arr]; const i = a.findIndex((x) => Math.abs(x - v) < 1e-9); if (i >= 0)
        a.splice(i, 1); return a; };
    const k1 = [l.purpose, l.community, l.type].join("|"), k2 = k1 + "|" + l.beds;
    let arr = without(idx[k2] || []), scope = "beds";
    if (arr.length < 3) {
        arr = without(idx[k1] || []);
        scope = "type";
    }
    if (arr.length < 3)
        return null;
    const med = median(arr);
    return { median: med, n: arr.length, scope, diffPct: ((v - med) / med) * 100 };
}
const DEMO_LISTINGS = [{ "id": "demo-001", "demo": true, "source": "agency", "sourceRef": "DEMO-1", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 645, "price": 1885000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "2BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Central A/C", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-002", "demo": true, "source": "agency", "sourceRef": "DEMO-2", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1475, "price": 3240000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Covered parking", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-15T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-003", "demo": true, "source": "agency", "sourceRef": "DEMO-3", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 3, "baths": 3, "size": 1020, "price": 2625000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Gym", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-004", "demo": true, "source": "agency", "sourceRef": "DEMO-4", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 595, "price": 1420000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Sea view", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-02T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-005", "demo": true, "source": "agency", "sourceRef": "DEMO-5", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 1005, "price": 2445000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-006", "demo": true, "source": "agency", "sourceRef": "DEMO-6", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 525, "price": 86000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "3BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Gym", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-15T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-007", "demo": true, "source": "agency", "sourceRef": "DEMO-7", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 610, "price": 100000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Kids play area", "Concierge", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-008", "demo": true, "source": "agency", "sourceRef": "DEMO-8", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1140, "price": 219000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Gym", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-009", "demo": true, "source": "agency", "sourceRef": "DEMO-9", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 675, "price": 100000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "Kids play area", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-010", "demo": true, "source": "agency", "sourceRef": "DEMO-10", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Downtown Dubai", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 825, "price": 143000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Downtown Dubai (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Sea view", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-011", "demo": true, "source": "agency", "sourceRef": "DEMO-11", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 785, "price": 1255000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "1BR apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Swimming pool", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-012", "demo": true, "source": "agency", "sourceRef": "DEMO-12", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1300, "price": 2645000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-013", "demo": true, "source": "agency", "sourceRef": "DEMO-13", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 660, "price": 1230000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "1BR apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "City view", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-014", "demo": true, "source": "agency", "sourceRef": "DEMO-14", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 940, "price": 1630000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "City view", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-015", "demo": true, "source": "agency", "sourceRef": "DEMO-15", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 665, "price": 1215000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-04T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-016", "demo": true, "source": "agency", "sourceRef": "DEMO-16", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 515, "price": 72000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "Studio apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Built-in wardrobes", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-017", "demo": true, "source": "agency", "sourceRef": "DEMO-17", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1205, "price": 165000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Covered parking", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-15T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-018", "demo": true, "source": "agency", "sourceRef": "DEMO-18", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1550, "price": 225000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "3BR apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-03T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-019", "demo": true, "source": "agency", "sourceRef": "DEMO-19", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1285, "price": 131000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Balcony", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-020", "demo": true, "source": "agency", "sourceRef": "DEMO-20", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Marina", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 865, "price": 128000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Dubai Marina (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Gym", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-021", "demo": true, "source": "agency", "sourceRef": "DEMO-21", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1195, "price": 1560000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-04T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-022", "demo": true, "source": "agency", "sourceRef": "DEMO-22", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 605, "price": 755000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "Studio apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-023", "demo": true, "source": "agency", "sourceRef": "DEMO-23", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 610, "price": 690000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Balcony", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-024", "demo": true, "source": "agency", "sourceRef": "DEMO-24", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 550, "price": 710000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Parking", "Covered parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-025", "demo": true, "source": "agency", "sourceRef": "DEMO-25", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1135, "price": 1225000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Kids play area", "Parking", "City view"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-15T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-026", "demo": true, "source": "agency", "sourceRef": "DEMO-26", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 495, "price": 39000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Parking", "Balcony"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-027", "demo": true, "source": "agency", "sourceRef": "DEMO-27", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 3, "baths": 3, "size": 510, "price": 45000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "3BR apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Kids play area", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-028", "demo": true, "source": "agency", "sourceRef": "DEMO-28", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1110, "price": 106000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Gym", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-029", "demo": true, "source": "agency", "sourceRef": "DEMO-29", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1060, "price": 103000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Balcony", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-030", "demo": true, "source": "agency", "sourceRef": "DEMO-30", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Village Circle", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 665, "price": 46000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Jumeirah Village Circle (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Sea view", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-031", "demo": true, "source": "agency", "sourceRef": "DEMO-31", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "villa", "beds": 3, "baths": 4, "size": 4450, "price": 8100000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR villa in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Sea view", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-032", "demo": true, "source": "agency", "sourceRef": "DEMO-32", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 460, "price": 1390000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "3BR apartment in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-033", "demo": true, "source": "agency", "sourceRef": "DEMO-33", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 755, "price": 2040000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Swimming pool", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-03T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-034", "demo": true, "source": "agency", "sourceRef": "DEMO-34", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 605, "price": 1805000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Central A/C", "Gym", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-035", "demo": true, "source": "agency", "sourceRef": "DEMO-35", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 940, "price": 2635000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Sea view", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-01T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-036", "demo": true, "source": "agency", "sourceRef": "DEMO-36", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1315, "price": 282000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Balcony", "City view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-03T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-037", "demo": true, "source": "agency", "sourceRef": "DEMO-37", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 890, "price": 162000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-01T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-038", "demo": true, "source": "agency", "sourceRef": "DEMO-38", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 580, "price": 133000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "Studio apartment in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "City view", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-039", "demo": true, "source": "agency", "sourceRef": "DEMO-39", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 830, "price": 171000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Swimming pool", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-040", "demo": true, "source": "agency", "sourceRef": "DEMO-40", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Palm Jumeirah", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1240, "price": 238000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Palm Jumeirah (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-041", "demo": true, "source": "agency", "sourceRef": "DEMO-41", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 600, "price": 1245000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "1BR apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-042", "demo": true, "source": "agency", "sourceRef": "DEMO-42", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1140, "price": 1935000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Parking", "Built-in wardrobes"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-043", "demo": true, "source": "agency", "sourceRef": "DEMO-43", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 625, "price": 1135000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "Studio apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "City view", "Balcony"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-044", "demo": true, "source": "agency", "sourceRef": "DEMO-44", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 990, "price": 1900000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Central A/C", "Parking", "Built-in wardrobes"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-045", "demo": true, "source": "agency", "sourceRef": "DEMO-45", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 470, "price": 1035000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "Studio apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Concierge", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-046", "demo": true, "source": "agency", "sourceRef": "DEMO-46", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 575, "price": 72000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Parking", "Central A/C"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-02T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-047", "demo": true, "source": "agency", "sourceRef": "DEMO-47", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 610, "price": 72000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "Studio apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-02T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-048", "demo": true, "source": "agency", "sourceRef": "DEMO-48", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 505, "price": 58000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Parking", "Sea view"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-049", "demo": true, "source": "agency", "sourceRef": "DEMO-49", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 970, "price": 108000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-050", "demo": true, "source": "agency", "sourceRef": "DEMO-50", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Business Bay", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 905, "price": 105000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Business Bay (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-15T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-051", "demo": true, "source": "agency", "sourceRef": "DEMO-51", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "townhouse", "beds": 4, "baths": 5, "size": 4150, "price": 6710000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "4BR townhouse in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-052", "demo": true, "source": "agency", "sourceRef": "DEMO-52", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "villa", "beds": 3, "baths": 3, "size": 5050, "price": 6740000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR villa in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Covered parking", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-053", "demo": true, "source": "agency", "sourceRef": "DEMO-53", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 510, "price": 975000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Swimming pool", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-054", "demo": true, "source": "agency", "sourceRef": "DEMO-54", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1505, "price": 3595000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR apartment in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-055", "demo": true, "source": "agency", "sourceRef": "DEMO-55", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "villa", "beds": 3, "baths": 3, "size": 2650, "price": 4180000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR villa in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Kids play area", "Balcony", "Sea view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-056", "demo": true, "source": "agency", "sourceRef": "DEMO-56", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 970, "price": 113000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Balcony", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-057", "demo": true, "source": "agency", "sourceRef": "DEMO-57", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 740, "price": 100000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Kids play area", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-058", "demo": true, "source": "agency", "sourceRef": "DEMO-58", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 630, "price": 83000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Swimming pool", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-059", "demo": true, "source": "agency", "sourceRef": "DEMO-59", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 760, "price": 107000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-060", "demo": true, "source": "agency", "sourceRef": "DEMO-60", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Hills Estate", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 640, "price": 83000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Dubai Hills Estate (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-061", "demo": true, "source": "agency", "sourceRef": "DEMO-61", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 440, "price": 990000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "Studio apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-062", "demo": true, "source": "agency", "sourceRef": "DEMO-62", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 465, "price": 1010000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-063", "demo": true, "source": "agency", "sourceRef": "DEMO-63", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1030, "price": 1810000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "2BR apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Swimming pool", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-03T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-064", "demo": true, "source": "agency", "sourceRef": "DEMO-64", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 615, "price": 1195000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Concierge", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-01T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-065", "demo": true, "source": "agency", "sourceRef": "DEMO-65", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 3, "baths": 3, "size": 1130, "price": 2080000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "City view", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-066", "demo": true, "source": "agency", "sourceRef": "DEMO-66", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 490, "price": 76000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-067", "demo": true, "source": "agency", "sourceRef": "DEMO-67", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1410, "price": 220000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Central A/C", "Security", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-068", "demo": true, "source": "agency", "sourceRef": "DEMO-68", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1310, "price": 190000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "Balcony"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-01T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-069", "demo": true, "source": "agency", "sourceRef": "DEMO-69", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 555, "price": 77000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "Studio apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Central A/C", "Kids play area", "Sea view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-070", "demo": true, "source": "agency", "sourceRef": "DEMO-70", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Beach Residence", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 550, "price": 71000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "Studio apartment in Jumeirah Beach Residence (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-071", "demo": true, "source": "agency", "sourceRef": "DEMO-71", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 790, "price": 1110000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "1BR apartment in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Concierge", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-02T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-072", "demo": true, "source": "agency", "sourceRef": "DEMO-72", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 595, "price": 985000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "2BR apartment in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-073", "demo": true, "source": "agency", "sourceRef": "DEMO-73", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "townhouse", "beds": 4, "baths": 4, "size": 4450, "price": 5860000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "4BR townhouse in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Central A/C", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-074", "demo": true, "source": "agency", "sourceRef": "DEMO-74", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 610, "price": 870000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "Studio apartment in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Gym", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-075", "demo": true, "source": "agency", "sourceRef": "DEMO-75", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 435, "price": 755000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "1BR apartment in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Kids play area", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-076", "demo": true, "source": "agency", "sourceRef": "DEMO-76", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 490, "price": 53000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Central A/C", "City view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-077", "demo": true, "source": "agency", "sourceRef": "DEMO-77", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 945, "price": 92000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Swimming pool", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-078", "demo": true, "source": "agency", "sourceRef": "DEMO-78", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 545, "price": 55000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "Central A/C", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-079", "demo": true, "source": "agency", "sourceRef": "DEMO-79", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 550, "price": 49000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "Studio apartment in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Security", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-080", "demo": true, "source": "agency", "sourceRef": "DEMO-80", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Arabian Ranches", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 955, "price": 95000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Arabian Ranches (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Parking", "Built-in wardrobes"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-081", "demo": true, "source": "agency", "sourceRef": "DEMO-81", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 575, "price": 1135000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "Studio apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Kids play area", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-15T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-082", "demo": true, "source": "agency", "sourceRef": "DEMO-82", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 635, "price": 1475000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Sea view", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-083", "demo": true, "source": "agency", "sourceRef": "DEMO-83", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 790, "price": 1925000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Kids play area", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-084", "demo": true, "source": "agency", "sourceRef": "DEMO-84", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 990, "price": 2415000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "1BR apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Swimming pool", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-085", "demo": true, "source": "agency", "sourceRef": "DEMO-85", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 455, "price": 1040000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Central A/C", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-086", "demo": true, "source": "agency", "sourceRef": "DEMO-86", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 945, "price": 169000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Gym", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-087", "demo": true, "source": "agency", "sourceRef": "DEMO-87", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 900, "price": 149000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Gym", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-04T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-088", "demo": true, "source": "agency", "sourceRef": "DEMO-88", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 965, "price": 119000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Sea view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-089", "demo": true, "source": "agency", "sourceRef": "DEMO-89", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1155, "price": 191000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Gym", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-090", "demo": true, "source": "agency", "sourceRef": "DEMO-90", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Creek Harbour", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 600, "price": 91000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "Studio apartment in Dubai Creek Harbour (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Covered parking", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-091", "demo": true, "source": "agency", "sourceRef": "DEMO-91", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 895, "price": 990000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Central A/C", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-092", "demo": true, "source": "agency", "sourceRef": "DEMO-92", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 795, "price": 1135000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Gym", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-093", "demo": true, "source": "agency", "sourceRef": "DEMO-93", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 520, "price": 570000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "2BR apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-094", "demo": true, "source": "agency", "sourceRef": "DEMO-94", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 580, "price": 850000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "Studio apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "Sea view", "Central A/C"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-095", "demo": true, "source": "agency", "sourceRef": "DEMO-95", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1335, "price": 2030000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "Central A/C"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-096", "demo": true, "source": "agency", "sourceRef": "DEMO-96", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 625, "price": 51000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "3BR apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Central A/C", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-15T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-097", "demo": true, "source": "agency", "sourceRef": "DEMO-97", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 945, "price": 80000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Parking", "Security"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-098", "demo": true, "source": "agency", "sourceRef": "DEMO-98", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 740, "price": 72000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "3BR apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Sea view", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-04T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-099", "demo": true, "source": "agency", "sourceRef": "DEMO-99", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 630, "price": 57000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Security", "City view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-02T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-100", "demo": true, "source": "agency", "sourceRef": "DEMO-100", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Al Barsha", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 635, "price": 48000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Al Barsha (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-02T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-101", "demo": true, "source": "agency", "sourceRef": "DEMO-101", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 800, "price": 1305000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Built-in wardrobes", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-04T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-102", "demo": true, "source": "agency", "sourceRef": "DEMO-102", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1010, "price": 1260000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "City view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-103", "demo": true, "source": "agency", "sourceRef": "DEMO-103", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 880, "price": 1285000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Security", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-104", "demo": true, "source": "agency", "sourceRef": "DEMO-104", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 455, "price": 765000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "2BR apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "City view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-105", "demo": true, "source": "agency", "sourceRef": "DEMO-105", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 725, "price": 985000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Balcony", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-01T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-106", "demo": true, "source": "agency", "sourceRef": "DEMO-106", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 530, "price": 51000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "Studio apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Concierge", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-107", "demo": true, "source": "agency", "sourceRef": "DEMO-107", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 820, "price": 70000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Sea view", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-108", "demo": true, "source": "agency", "sourceRef": "DEMO-108", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 975, "price": 110000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Kids play area", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-109", "demo": true, "source": "agency", "sourceRef": "DEMO-109", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 905, "price": 75000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-110", "demo": true, "source": "agency", "sourceRef": "DEMO-110", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Jumeirah Lake Towers", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 730, "price": 74000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Jumeirah Lake Towers (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Central A/C", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-111", "demo": true, "source": "agency", "sourceRef": "DEMO-111", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 3, "baths": 3, "size": 950, "price": 990000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Kids play area", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-112", "demo": true, "source": "agency", "sourceRef": "DEMO-112", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 525, "price": 510000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "Central A/C", "Kids play area"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-113", "demo": true, "source": "agency", "sourceRef": "DEMO-113", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 580, "price": 530000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-114", "demo": true, "source": "agency", "sourceRef": "DEMO-114", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 575, "price": 605000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "Studio apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Swimming pool", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-115", "demo": true, "source": "agency", "sourceRef": "DEMO-115", "sourceUrl": "", "purpose": "sale", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 800, "price": 695000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Covered parking", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-116", "demo": true, "source": "agency", "sourceRef": "DEMO-116", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 955, "price": 64000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Covered parking", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-117", "demo": true, "source": "agency", "sourceRef": "DEMO-117", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 455, "price": 23000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "Studio apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Parking", "Security"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-118", "demo": true, "source": "agency", "sourceRef": "DEMO-118", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 615, "price": 34000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-119", "demo": true, "source": "agency", "sourceRef": "DEMO-119", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 905, "price": 45000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Gym", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-120", "demo": true, "source": "agency", "sourceRef": "DEMO-120", "sourceUrl": "", "purpose": "rent", "emirate": "dubai", "community": "Dubai Silicon Oasis", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 435, "price": 21000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "Studio apartment in Dubai Silicon Oasis (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Gym", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-121", "demo": true, "source": "agency", "sourceRef": "DEMO-121", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "townhouse", "beds": 3, "baths": 3, "size": 4200, "price": 5220000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "3BR townhouse in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Kids play area", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-01T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-122", "demo": true, "source": "agency", "sourceRef": "DEMO-122", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "villa", "beds": 5, "baths": 5, "size": 5150, "price": 5225000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "5BR villa in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-15T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-123", "demo": true, "source": "agency", "sourceRef": "DEMO-123", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 645, "price": 1095000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "1BR apartment in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Gym", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-124", "demo": true, "source": "agency", "sourceRef": "DEMO-124", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 645, "price": 825000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Swimming pool", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-125", "demo": true, "source": "agency", "sourceRef": "DEMO-125", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 705, "price": 1200000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Gym", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-01T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-126", "demo": true, "source": "agency", "sourceRef": "DEMO-126", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1045, "price": 108000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "City view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-127", "demo": true, "source": "agency", "sourceRef": "DEMO-127", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 500, "price": 49000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "Studio apartment in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-128", "demo": true, "source": "agency", "sourceRef": "DEMO-128", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 590, "price": 49000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "Covered parking", "Gym"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-129", "demo": true, "source": "agency", "sourceRef": "DEMO-129", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "townhouse", "beds": 4, "baths": 5, "size": 3050, "price": 252000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "4BR townhouse in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Kids play area", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-130", "demo": true, "source": "agency", "sourceRef": "DEMO-130", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Yas Island", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 890, "price": 98000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Yas Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-131", "demo": true, "source": "agency", "sourceRef": "DEMO-131", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "apartment", "beds": 3, "baths": 3, "size": 460, "price": 1140000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR apartment in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Sea view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-132", "demo": true, "source": "agency", "sourceRef": "DEMO-132", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "townhouse", "beds": 4, "baths": 5, "size": 4250, "price": 8155000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "4BR townhouse in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Swimming pool", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-04T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-133", "demo": true, "source": "agency", "sourceRef": "DEMO-133", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 680, "price": 1725000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Sea view", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-134", "demo": true, "source": "agency", "sourceRef": "DEMO-134", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 860, "price": 2005000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Built-in wardrobes", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-135", "demo": true, "source": "agency", "sourceRef": "DEMO-135", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "villa", "beds": 3, "baths": 3, "size": 2250, "price": 4280000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR villa in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Kids play area", "Covered parking", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-136", "demo": true, "source": "agency", "sourceRef": "DEMO-136", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1045, "price": 140000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "3BR apartment in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "City view", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-137", "demo": true, "source": "agency", "sourceRef": "DEMO-137", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1750, "price": 318000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "3BR apartment in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Built-in wardrobes", "City view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-138", "demo": true, "source": "agency", "sourceRef": "DEMO-138", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "villa", "beds": 5, "baths": 5, "size": 3900, "price": 462000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "5BR villa in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Parking", "Balcony"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-139", "demo": true, "source": "agency", "sourceRef": "DEMO-139", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "villa", "beds": 3, "baths": 4, "size": 3050, "price": 347000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "3BR villa in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Gym", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-140", "demo": true, "source": "agency", "sourceRef": "DEMO-140", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Saadiyat Island", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1265, "price": 190000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Saadiyat Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Concierge", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-141", "demo": true, "source": "agency", "sourceRef": "DEMO-141", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 955, "price": 1135000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "1BR apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-142", "demo": true, "source": "agency", "sourceRef": "DEMO-142", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 630, "price": 725000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Security", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-143", "demo": true, "source": "agency", "sourceRef": "DEMO-143", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 680, "price": 1025000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Kids play area", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-144", "demo": true, "source": "agency", "sourceRef": "DEMO-144", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 3, "baths": 3, "size": 1625, "price": 2400000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "3BR apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-145", "demo": true, "source": "agency", "sourceRef": "DEMO-145", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 855, "price": 1125000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Central A/C", "Sea view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-03T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-146", "demo": true, "source": "agency", "sourceRef": "DEMO-146", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 795, "price": 71000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Parking", "Swimming pool"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-03T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-147", "demo": true, "source": "agency", "sourceRef": "DEMO-147", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 3, "baths": 3, "size": 1555, "price": 137000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "3BR apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-148", "demo": true, "source": "agency", "sourceRef": "DEMO-148", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 640, "price": 53000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "Studio apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-149", "demo": true, "source": "agency", "sourceRef": "DEMO-149", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 620, "price": 50000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Kids play area", "Sea view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-150", "demo": true, "source": "agency", "sourceRef": "DEMO-150", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reem Island", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 635, "price": 61000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "Studio apartment in Al Reem Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "City view", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-15T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-151", "demo": true, "source": "agency", "sourceRef": "DEMO-151", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 900, "price": 1030000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Central A/C", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-152", "demo": true, "source": "agency", "sourceRef": "DEMO-152", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 560, "price": 690000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "Studio apartment in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-153", "demo": true, "source": "agency", "sourceRef": "DEMO-153", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "townhouse", "beds": 5, "baths": 5, "size": 4050, "price": 3850000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "5BR townhouse in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "City view", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-154", "demo": true, "source": "agency", "sourceRef": "DEMO-154", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 580, "price": 810000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Sea view", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-155", "demo": true, "source": "agency", "sourceRef": "DEMO-155", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 560, "price": 640000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "Studio apartment in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Covered parking", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-156", "demo": true, "source": "agency", "sourceRef": "DEMO-156", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 995, "price": 87000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-157", "demo": true, "source": "agency", "sourceRef": "DEMO-157", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "townhouse", "beds": 3, "baths": 4, "size": 4350, "price": 318000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "3BR townhouse in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Swimming pool", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-158", "demo": true, "source": "agency", "sourceRef": "DEMO-158", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 900, "price": 92000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "Built-in wardrobes", "Balcony"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-159", "demo": true, "source": "agency", "sourceRef": "DEMO-159", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1290, "price": 115000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "3BR apartment in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Central A/C", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-160", "demo": true, "source": "agency", "sourceRef": "DEMO-160", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Raha Beach", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1175, "price": 111000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Al Raha Beach (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Concierge", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-161", "demo": true, "source": "agency", "sourceRef": "DEMO-161", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 835, "price": 770000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-162", "demo": true, "source": "agency", "sourceRef": "DEMO-162", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 615, "price": 525000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Central A/C", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-163", "demo": true, "source": "agency", "sourceRef": "DEMO-163", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 835, "price": 725000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Kids play area", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-164", "demo": true, "source": "agency", "sourceRef": "DEMO-164", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 560, "price": 445000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "City view", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-165", "demo": true, "source": "agency", "sourceRef": "DEMO-165", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 645, "price": 675000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "2BR apartment in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Built-in wardrobes", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-166", "demo": true, "source": "agency", "sourceRef": "DEMO-166", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 930, "price": 53000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-17T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-167", "demo": true, "source": "agency", "sourceRef": "DEMO-167", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 505, "price": 29000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Balcony", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-168", "demo": true, "source": "agency", "sourceRef": "DEMO-168", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "apartment", "beds": 3, "baths": 3, "size": 510, "price": 38000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "3BR apartment in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-169", "demo": true, "source": "agency", "sourceRef": "DEMO-169", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "villa", "beds": 4, "baths": 4, "size": 3500, "price": 176000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "4BR villa in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Built-in wardrobes", "Central A/C", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-170", "demo": true, "source": "agency", "sourceRef": "DEMO-170", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Khalifa City", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1245, "price": 84000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Khalifa City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-171", "demo": true, "source": "agency", "sourceRef": "DEMO-171", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 0, "baths": 1, "size": 495, "price": 1540000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "Studio apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "Swimming pool"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-06T00:00:00.000Z", "updatedAt": "2026-12-17T00:00:00.000Z" }, { "id": "demo-172", "demo": true, "source": "agency", "sourceRef": "DEMO-172", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 905, "price": 2110000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "2BR apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Parking", "Sea view"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-09T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-173", "demo": true, "source": "agency", "sourceRef": "DEMO-173", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 605, "price": 1720000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Kids play area", "City view", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-05T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-174", "demo": true, "source": "agency", "sourceRef": "DEMO-174", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 885, "price": 2240000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Covered parking", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-175", "demo": true, "source": "agency", "sourceRef": "DEMO-175", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 650, "price": 1505000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "Kids play area", "Sea view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-176", "demo": true, "source": "agency", "sourceRef": "DEMO-176", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 1005, "price": 186000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Central A/C", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-177", "demo": true, "source": "agency", "sourceRef": "DEMO-177", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 715, "price": 119000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Parking", "Balcony"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-178", "demo": true, "source": "agency", "sourceRef": "DEMO-178", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 3, "baths": 3, "size": 1085, "price": 217000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "3BR apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-04T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-179", "demo": true, "source": "agency", "sourceRef": "DEMO-179", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 915, "price": 185000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-18T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-180", "demo": true, "source": "agency", "sourceRef": "DEMO-180", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Maryah Island", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 1000, "price": 178000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Al Maryah Island (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "City view", "Balcony"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-181", "demo": true, "source": "agency", "sourceRef": "DEMO-181", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 725, "price": 1135000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "2BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Covered parking", "Parking", "Balcony"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-04T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-182", "demo": true, "source": "agency", "sourceRef": "DEMO-182", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1320, "price": 2120000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Parking", "Concierge", "City view"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-183", "demo": true, "source": "agency", "sourceRef": "DEMO-183", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1635, "price": 2685000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "3BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Balcony", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-184", "demo": true, "source": "agency", "sourceRef": "DEMO-184", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1405, "price": 1985000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "Concierge", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-14T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-185", "demo": true, "source": "agency", "sourceRef": "DEMO-185", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 1, "baths": 2, "size": 775, "price": 960000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "1BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Kids play area", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-04T00:00:00.000Z", "updatedAt": "2026-12-14T00:00:00.000Z" }, { "id": "demo-186", "demo": true, "source": "agency", "sourceRef": "DEMO-186", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 810, "price": 71000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Built-in wardrobes", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-16T00:00:00.000Z" }, { "id": "demo-187", "demo": true, "source": "agency", "sourceRef": "DEMO-187", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 965, "price": 86000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "2BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Central A/C", "Sea view", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-188", "demo": true, "source": "agency", "sourceRef": "DEMO-188", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 495, "price": 44000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "1BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Central A/C", "Sea view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-02T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }, { "id": "demo-189", "demo": true, "source": "agency", "sourceRef": "DEMO-189", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 730, "price": 69000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "2BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Sea view", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-10T00:00:00.000Z" }, { "id": "demo-190", "demo": true, "source": "agency", "sourceRef": "DEMO-190", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Masdar City", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1080, "price": 116000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "3BR apartment in Masdar City (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Covered parking", "Security", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-19T00:00:00.000Z" }, { "id": "demo-191", "demo": true, "source": "agency", "sourceRef": "DEMO-191", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 760, "price": 680000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "City view", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-11T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-192", "demo": true, "source": "agency", "sourceRef": "DEMO-192", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "apartment", "beds": 2, "baths": 2, "size": 1130, "price": 1100000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "2BR apartment in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Gym", "Balcony", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-13T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-193", "demo": true, "source": "agency", "sourceRef": "DEMO-193", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 940, "price": 960000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "1BR apartment in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Concierge", "Kids play area", "Covered parking", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-10T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-194", "demo": true, "source": "agency", "sourceRef": "DEMO-194", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "apartment", "beds": 2, "baths": 3, "size": 1260, "price": 1220000, "rentPeriod": null, "furnished": "", "completion": "ready", "title": "2BR apartment in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Balcony", "City view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-18T00:00:00.000Z" }, { "id": "demo-195", "demo": true, "source": "agency", "sourceRef": "DEMO-195", "sourceUrl": "", "purpose": "sale", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "apartment", "beds": 3, "baths": 4, "size": 1095, "price": 975000, "rentPeriod": null, "furnished": "", "completion": "offplan", "title": "3BR apartment in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Swimming pool", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-08T00:00:00.000Z", "updatedAt": "2026-12-11T00:00:00.000Z" }, { "id": "demo-196", "demo": true, "source": "agency", "sourceRef": "DEMO-196", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "townhouse", "beds": 3, "baths": 4, "size": 2850, "price": 122000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "3BR townhouse in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Gym", "Parking", "Kids play area"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-16T00:00:00.000Z", "updatedAt": "2026-12-15T00:00:00.000Z" }, { "id": "demo-197", "demo": true, "source": "agency", "sourceRef": "DEMO-197", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "apartment", "beds": 1, "baths": 1, "size": 560, "price": 37000, "rentPeriod": "year", "furnished": "furnished", "completion": "ready", "title": "1BR apartment in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Kids play area", "Balcony", "City view", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-03T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-198", "demo": true, "source": "agency", "sourceRef": "DEMO-198", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "townhouse", "beds": 5, "baths": 5, "size": 4000, "price": 205000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "5BR townhouse in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["City view", "Concierge", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-01T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-199", "demo": true, "source": "agency", "sourceRef": "DEMO-199", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "townhouse", "beds": 4, "baths": 5, "size": 5050, "price": 245000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "4BR townhouse in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Security", "Central A/C", "Swimming pool", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-12T00:00:00.000Z", "updatedAt": "2026-12-12T00:00:00.000Z" }, { "id": "demo-200", "demo": true, "source": "agency", "sourceRef": "DEMO-200", "sourceUrl": "", "purpose": "rent", "emirate": "abudhabi", "community": "Al Reef", "building": "", "type": "villa", "beds": 3, "baths": 3, "size": 3200, "price": 134000, "rentPeriod": "year", "furnished": "unfurnished", "completion": "ready", "title": "3BR villa in Al Reef (demo)", "desc": "Demo listing for design preview only. Replace with real listings from licensed agencies.", "amenities": ["Sea view", "Gym", "Parking"], "images": [], "permit": "", "agent": { "name": "Demo Agent", "agency": "Sample Realty (demo)", "phone": "", "whatsapp": "" }, "status": "active", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-13T00:00:00.000Z" }];
/* ============================== Firebase (اختياري) ============================== */
const FB = (() => {
    try {
        if (typeof window === "undefined" || !CFG.firebase || !window.firebase)
            return null;
        if (!window.firebase.apps.length)
            window.firebase.initializeApp(CFG.firebase);
        return window.firebase;
    }
    catch (e) {
        console.error("Firebase init failed", e);
        return null;
    }
})();
const fdb = () => FB.database();
const clean = (o) => JSON.parse(JSON.stringify(o));
function usePersistent(key, initial) {
    const [v, setV] = useState(() => { try {
        const r = localStorage.getItem(key);
        return r ? JSON.parse(r) : initial;
    }
    catch (e) {
        return initial;
    } });
    useEffect(() => { try {
        localStorage.setItem(key, JSON.stringify(v));
    }
    catch (e) { } }, [key, v]);
    return [v, setV];
}
/* ============================== الإعلانات ============================== */
const LS_L = "qeema_listings_v1", LS_LEADS = "qeema_leads_v1";
function initialLocalMap() {
    try {
        const raw = localStorage.getItem(LS_L);
        if (raw)
            return JSON.parse(raw);
    }
    catch (e) { }
    const m = {};
    if (CFG.demoDataOnFirstRun)
        DEMO_LISTINGS.forEach((l) => { m[l.id] = l; });
    return m;
}
function useListings() {
    const [map, setMap] = useState(() => (FB ? {} : initialLocalMap()));
    const [ready, setReady] = useState(!FB);
    const [error, setError] = useState("");
    const mapRef = useRef(map);
    mapRef.current = map;
    useEffect(() => {
        if (!FB)
            return;
        const ref = fdb().ref("listings");
        const cb = ref.on("value", (s) => { setMap(s.val() || {}); setReady(true); }, (e) => { setError(String((e && e.message) || e)); setReady(true); });
        return () => ref.off("value", cb);
    }, []);
    useEffect(() => { if (FB)
        return; try {
        localStorage.setItem(LS_L, JSON.stringify(map));
    }
    catch (e) { } }, [map]);
    const list = useMemo(() => Object.keys(map).map((k) => normalizeStored(Object.assign({ id: k }, map[k]))), [map]);
    const applyPatch = useCallback((patch) => {
        setMap((m) => { const n = Object.assign({}, m); Object.keys(patch).forEach((k) => { if (patch[k] === null)
            delete n[k];
        else
            n[k] = patch[k]; }); return n; });
        return FB ? fdb().ref("listings").update(clean(patch)) : Promise.resolve();
    }, []);
    const api = useMemo(() => ({
        applyPatch,
        upsertMany: (arr) => { const p = {}; arr.forEach((l) => { p[l.id] = l; }); return applyPatch(p); },
        remove: (ids) => { const p = {}; ids.forEach((id) => { p[id] = null; }); return applyPatch(p); },
        setStatus: (ids, status) => { const p = {}; ids.forEach((id) => { if (mapRef.current[id])
            p[id] = Object.assign({}, mapRef.current[id], { status }); }); return applyPatch(p); },
        replaceAll: (arr) => { const m = {}; arr.forEach((l) => { m[l.id] = l; }); setMap(m); return FB ? fdb().ref("listings").set(clean(m)) : Promise.resolve(); },
    }), [applyPatch]);
    return { list, ready, error, api };
}
/* ============================== الطلبات (Leads) ============================== */
function useLeads(enabled) {
    const [map, setMap] = useState(() => { if (FB)
        return {}; try {
        return JSON.parse(localStorage.getItem(LS_LEADS) || "{}");
    }
    catch (e) {
        return {};
    } });
    useEffect(() => {
        if (!FB || !enabled)
            return;
        const ref = fdb().ref("leads");
        const cb = ref.on("value", (s) => setMap(s.val() || {}), (e) => console.error(e));
        return () => ref.off("value", cb);
    }, [enabled]);
    useEffect(() => { if (FB)
        return; try {
        localStorage.setItem(LS_LEADS, JSON.stringify(map));
    }
    catch (e) { } }, [map]);
    const list = useMemo(() => Object.keys(map).map((k) => Object.assign({ id: k }, map[k])).sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)), [map]);
    const api = {
        add: (lead) => {
            if (FB)
                return fdb().ref("leads").push(clean(lead)).then(() => { });
            const id = "L" + Date.now().toString(36);
            setMap((m) => Object.assign({}, m, { [id]: lead }));
            return Promise.resolve();
        },
        setStatus: (id, status) => {
            if (FB)
                return fdb().ref("leads/" + id + "/status").set(status);
            setMap((m) => Object.assign({}, m, { [id]: Object.assign({}, m[id], { status }) }));
            return Promise.resolve();
        },
        remove: (id) => {
            if (FB)
                return fdb().ref("leads/" + id).remove();
            setMap((m) => { const n = Object.assign({}, m); delete n[id]; return n; });
            return Promise.resolve();
        },
    };
    return { list, api };
}
/* ============================== دخول الإدارة ============================== */
function useAdminAuth() {
    const [st, setSt] = useState({ ready: !FB, user: null, isAdmin: false });
    useEffect(() => {
        if (!FB) {
            try {
                if (sessionStorage.getItem("qeema_admin") === "1")
                    setSt({ ready: true, user: { email: "local" }, isAdmin: true });
            }
            catch (e) { }
            return;
        }
        return FB.auth().onAuthStateChanged(async (u) => {
            if (!u) {
                setSt({ ready: true, user: null, isAdmin: false });
                return;
            }
            let isAdmin = false;
            try {
                isAdmin = (await fdb().ref("admins/" + u.uid).once("value")).val() === true;
            }
            catch (e) { }
            setSt({ ready: true, user: u, isAdmin });
        });
    }, []);
    const signIn = async (a, b) => {
        if (!FB) {
            if (a && a === CFG.adminPin) {
                try {
                    sessionStorage.setItem("qeema_admin", "1");
                }
                catch (e) { }
                setSt({ ready: true, user: { email: "local" }, isAdmin: true });
                return true;
            }
            return false;
        }
        try {
            await FB.auth().signInWithEmailAndPassword(a, b);
            return true;
        }
        catch (e) {
            return false;
        }
    };
    const signOut = () => {
        if (!FB) {
            try {
                sessionStorage.removeItem("qeema_admin");
            }
            catch (e) { }
            setSt({ ready: true, user: null, isAdmin: false });
            return;
        }
        FB.auth().signOut();
    };
    return Object.assign({}, st, { mode: FB ? "firebase" : "local", signIn, signOut });
}
/* ============================== استيراد Excel ============================== */
const ALIASES = {
    purpose: ["purpose", "listingtype", "for", "الغرض", "نوع الاعلان"], emirate: ["emirate", "city", "الامارة", "الإمارة", "المدينة"],
    community: ["community", "neighborhood", "neighbourhood", "location", "district", "المنطقة", "الحي"], building: ["building", "project", "tower", "المبنى", "المشروع", "البرج"],
    type: ["type", "propertytype", "property_type", "النوع", "نوع العقار"], beds: ["beds", "bedrooms", "bedroom", "br", "غرف", "غرف النوم", "عدد الغرف"],
    baths: ["baths", "bathrooms", "bathroom", "حمامات", "دورات المياه"], size: ["size_sqft", "size", "sqft", "builtuparea", "bua", "areasqft", "المساحة"], sizeSqm: ["size_sqm", "sqm", "m2", "areasqm", "المساحة متر"],
    price: ["price", "amount", "rent", "السعر"], rentPeriod: ["rent_period", "rentperiod", "period", "frequency", "فترة الايجار", "فترة الإيجار"],
    furnished: ["furnished", "furnishing", "الاثاث", "الأثاث", "مفروش"], completion: ["completion", "completion_status", "الجاهزية"],
    title: ["title", "name", "العنوان"], titleAr: ["title_ar", "العنوان بالعربية"], desc: ["description", "desc", "details", "الوصف"],
    amenities: ["amenities", "features", "المرافق", "المميزات"], images: ["images", "image", "photos", "image_urls", "الصور"],
    permit: ["permit", "permit_number", "permitno", "trakheesi", "dldpermit", "adrecpermit", "رقم التصريح", "تصريح"],
    agentName: ["agent_name", "agent", "المعلن", "اسم المعلن", "الوسيط"], agency: ["agency", "company", "brokerage", "الشركة"],
    phone: ["phone", "mobile", "tel", "الهاتف", "رقم الهاتف"], whatsapp: ["whatsapp", "wa", "واتساب"], source: ["source", "portal", "المصدر"],
    sourceRef: ["source_ref", "sourceref", "reference", "ref", "adid", "listingid", "refno", "الرقم المرجعي", "رقم الاعلان"],
    sourceUrl: ["source_url", "sourceurl", "url", "link", "adurl", "listingurl", "رابط الاعلان", "الرابط"], lat: ["lat", "latitude"], lng: ["lng", "lon", "longitude"],
    status: ["status", "الحالة"],
};
const HEADER_MAP = {};
Object.keys(ALIASES).forEach((k) => ALIASES[k].forEach((a) => { HEADER_MAP[normKey(a)] = k; }));
const has = (s, ...words) => words.some((w) => s.includes(normKey(w)));
const toNum = (v) => {
    if (typeof v === "number")
        return v;
    if (v == null)
        return NaN;
    const s = String(v).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,،\s]|aed|د\.إ/gi, "");
    const m = s.match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
};
const mapPurpose = (v) => { const s = normKey(v); if (has(s, "rent", "ايجار", "اجار"))
    return "rent"; if (has(s, "sale", "buy", "بيع"))
    return "sale"; return ""; };
const mapEmirate = (v) => { const s = normKey(v); if (has(s, "abudhabi", "ابوظبي"))
    return "abudhabi"; if (has(s, "dubai", "دبي"))
    return "dubai"; return ""; };
const mapType = (v) => {
    const s = normKey(v);
    if (has(s, "townhouse", "تاونهاوس"))
        return "townhouse";
    if (has(s, "penthouse", "بنتهاوس"))
        return "penthouse";
    if (has(s, "villa", "فيلا"))
        return "villa";
    if (has(s, "apartment", "flat", "studio", "شقه", "شقة"))
        return "apartment";
    if (has(s, "land", "plot", "ارض"))
        return "land";
    if (has(s, "office", "مكتب"))
        return "office";
    if (has(s, "retail", "shop", "showroom", "محل"))
        return "retail";
    if (has(s, "warehouse", "مستودع"))
        return "warehouse";
    return "";
};
const mapSource = (v) => {
    const s = normKey(v);
    if (!s)
        return "agency";
    if (has(s, "propertyfinder") || s === "pf")
        return "propertyfinder";
    if (has(s, "bayut"))
        return "bayut";
    if (has(s, "dubizzle"))
        return "dubizzle";
    if (has(s, "agency", "وكاله", "وسيط"))
        return "agency";
    if (has(s, "direct", "مباشر"))
        return "direct";
    return "other";
};
const mapFurn = (v) => { const s = normKey(v); if (has(s, "unfurnished", "غيرمفروش"))
    return "unfurnished"; if (has(s, "partly", "جزئي"))
    return "partly"; if (has(s, "furnished", "مفروش", "yes", "نعم"))
    return "furnished"; return ""; };
const mapCompletion = (v) => { const s = normKey(v); if (has(s, "offplan", "عليالخارطه", "قيدالانشاء"))
    return "offplan"; if (has(s, "ready", "جاهز"))
    return "ready"; return ""; };
const mapBeds = (v) => { if (v == null || v === "")
    return 0; const s = normKey(v); if (has(s, "studio", "استوديو", "ستوديو"))
    return 0; const n = toNum(v); return isNaN(n) ? 0 : Math.round(n); };
const splitList = (v) => String(v == null ? "" : v).split(/[,;|،\n]+/).map((x) => x.trim()).filter(Boolean);
const httpOnly = (v) => { const s = String(v == null ? "" : v).trim(); return /^https?:\/\//i.test(s) ? s : ""; };
function mapRowKeys(row) {
    const out = {};
    Object.keys(row).forEach((k) => { const c = HEADER_MAP[normKey(k)]; if (c && out[c] == null && row[k] !== null && row[k] !== "")
        out[c] = row[k]; });
    return out;
}
function rowToListing(raw, nowIso) {
    const r = mapRowKeys(raw);
    const missing = [];
    const purpose = mapPurpose(r.purpose);
    if (!purpose)
        missing.push("purpose");
    const community = canonCommunity(r.community);
    if (!community)
        missing.push("community");
    let emirate = mapEmirate(r.emirate);
    if (!emirate) {
        const ci = communityInfo(community);
        if (ci)
            emirate = ci.emirate;
    }
    if (!emirate)
        missing.push("emirate");
    const type = mapType(r.type);
    if (!type)
        missing.push("type");
    const price = toNum(r.price);
    if (!(price > 0))
        missing.push("price");
    if (missing.length)
        return { error: "missing/invalid: " + missing.join(", ") };
    let size = toNum(r.size);
    if (isNaN(size)) {
        const sm = toNum(r.sizeSqm);
        size = isNaN(sm) ? 0 : Math.round(sm * SQFT_PER_SQM);
    }
    let rentPeriod = null;
    if (purpose === "rent") {
        const p = normKey(r.rentPeriod);
        rentPeriod = has(p, "month", "شهر") ? "month" : has(p, "year", "annual", "سنه", "سنو") ? "year" : price < 15000 ? "month" : "year";
    }
    const source = mapSource(r.source), sourceRef = r.sourceRef == null ? "" : String(r.sourceRef).trim();
    const beds = mapBeds(r.beds), baths = isNaN(toNum(r.baths)) ? 1 : Math.round(toNum(r.baths));
    const agent = { name: r.agentName ? String(r.agentName) : "", agency: r.agency ? String(r.agency) : "", phone: r.phone ? String(r.phone) : "", whatsapp: r.whatsapp ? String(r.whatsapp) : "" };
    const id = sourceRef ? sanitizeId(source + "-" + sourceRef) : "i-" + hash36([purpose, emirate, community, r.building || "", type, beds, size, price, agent.name, agent.phone].join("|"));
    const st = normKey(r.status);
    const l = {
        id, demo: false, source, sourceRef, sourceUrl: httpOnly(r.sourceUrl), purpose, emirate, community, building: r.building ? String(r.building) : "", type, beds, baths, size, price, rentPeriod,
        furnished: mapFurn(r.furnished), completion: mapCompletion(r.completion), title: r.title ? String(r.title) : "", titleAr: r.titleAr ? String(r.titleAr) : "", desc: r.desc ? String(r.desc) : "",
        amenities: splitList(r.amenities), images: splitList(r.images).filter((u) => /^https?:\/\//i.test(u)), permit: r.permit ? String(r.permit) : "", agent,
        status: has(st, "hidden", "مخفي") ? "hidden" : has(st, "expired", "منتهي") ? "expired" : "active", createdAt: nowIso, updatedAt: nowIso,
    };
    const lat = toNum(r.lat), lng = toNum(r.lng);
    if (!isNaN(lat) && !isNaN(lng)) {
        l.lat = lat;
        l.lng = lng;
    }
    if (!l.title)
        l.title = `${l.beds === 0 && l.type === "apartment" ? "Studio" : l.beds ? l.beds + "BR" : ""} ${TYPE_LABEL[l.type].en} in ${l.community}`.trim();
    return { listing: l };
}
function normalizeRows(rows) {
    const now = new Date().toISOString(), byId = {}, errors = [];
    rows.forEach((raw, i) => { const res = rowToListing(raw, now); if (res.error)
        errors.push({ row: i + 2, msg: res.error });
    else
        byId[res.listing.id] = res.listing; });
    return { valid: Object.keys(byId).map((k) => byId[k]), errors };
}
function planImport(valid, existing, mode) {
    const byId = {};
    existing.forEach((l) => { byId[l.id] = l; });
    const incoming = new Set(valid.map((l) => l.id));
    let toRemove = [];
    if (mode === "all")
        toRemove = existing.map((l) => l.id).filter((id) => !incoming.has(id));
    else if (mode === "sources") {
        const srcs = new Set(valid.map((l) => l.source));
        toRemove = existing.filter((l) => srcs.has(l.source) && !incoming.has(l.id)).map((l) => l.id);
    }
    return { add: valid.filter((l) => !byId[l.id]), upd: valid.filter((l) => byId[l.id]), toRemove };
}
function buildImportPatch(plan, existing) {
    const byId = {};
    existing.forEach((l) => { byId[l.id] = l; });
    const patch = {};
    plan.add.concat(plan.upd).forEach((l) => { const old = byId[l.id]; patch[l.id] = old ? Object.assign({}, l, { createdAt: old.createdAt || l.createdAt }) : l; });
    plan.toRemove.forEach((id) => { if (!patch[id])
        patch[id] = null; });
    return patch;
}
async function readRowsFromFile(file) {
    if (typeof XLSX === "undefined" || !XLSX.read)
        throw new Error("XLSX library not loaded");
    const name = file.name.toLowerCase();
    const wb = name.endsWith(".csv") ? XLSX.read(await file.text(), { type: "string" }) : XLSX.read(await file.arrayBuffer(), { type: "array" });
    for (const sn of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { defval: null, raw: true });
        if (rows.length && Object.keys(rows[0]).filter((k) => HEADER_MAP[normKey(k)]).length >= 3)
            return rows;
    }
    return [];
}
/* ============================== تصدير Excel ============================== */
const TEMPLATE_HEADERS = ["purpose", "emirate", "community", "building", "type", "beds", "baths", "size_sqft", "price", "rent_period", "furnished", "completion", "title", "description", "amenities", "images", "permit", "agent_name", "agency", "phone", "whatsapp", "source", "source_ref", "source_url", "lat", "lng"];
function listingToRow(l) {
    const a = l.agent || {}, pp = ppsfOf(l);
    return [l.purpose, l.emirate, l.community, l.building || "", l.type, l.beds, l.baths, l.size, l.price, l.rentPeriod || "", l.furnished || "", l.completion || "", l.title || "", l.desc || "", (l.amenities || []).join(", "), (l.images || []).join(", "), l.permit || "", a.name || "", a.agency || "", a.phone || "", a.whatsapp || "", l.source, l.sourceRef || "", l.sourceUrl || "", l.lat == null ? "" : l.lat, l.lng == null ? "" : l.lng, pp ? Math.round(pp) : "", l.status, l.updatedAt || ""];
}
const xlsxOk = () => { if (typeof XLSX === "undefined" || !XLSX.utils) {
    alert("تعذر تحميل مكتبة Excel (تحتاج اتصالاً بالإنترنت). / Excel library not loaded (internet connection required).");
    return false;
} return true; };
function exportListingsXlsx(list, filename) {
    if (!xlsxOk())
        return;
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS.concat(["price_per_sqft_aed", "status", "updated_at"])].concat(list.map(listingToRow)));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Listings");
    XLSX.writeFile(wb, filename);
}
function downloadTemplate() {
    if (!xlsxOk())
        return;
    const ex1 = ["sale", "dubai", "Dubai Marina", "Marina Gate", "apartment", 2, 3, 1350, 2450000, "", "", "ready", "EXAMPLE - delete this row", "", "Balcony, Gym, Pool", "", "", "Agent Name", "Agency Name", "+971500000000", "+971500000000", "agency", "EX-1", "", "", ""];
    const ex2 = ["rent", "abudhabi", "Yas Island", "", "villa", 4, 5, 3200, 220000, "year", "unfurnished", "ready", "EXAMPLE - delete this row", "", "Garden, Maid room", "", "", "", "", "", "", "agency", "EX-2", "", "", ""];
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, ex1, ex2]);
    const help = XLSX.utils.aoa_to_sheet([
        ["Column", "Allowed values / notes"], ["purpose", "sale | rent  (بيع | إيجار)"], ["emirate", "dubai | abudhabi  (دبي | أبوظبي)"], ["community", "e.g. Dubai Marina, Yas Island (English or Arabic name)"],
        ["type", "apartment, villa, townhouse, penthouse, land, office, retail, warehouse"], ["beds", "0 or 'studio' for studio"], ["size_sqft", "area in square feet (or use a size_sqm column)"],
        ["price", "AED. For rent: use rent_period"], ["rent_period", "year | month  (default year)"], ["source", "propertyfinder | bayut | dubizzle | agency | direct | other"],
        ["source_ref", "the ad reference in the source; re-importing the same ref UPDATES the listing"], ["images", "URLs separated by comma. Only images you have the right to publish"],
        ["REQUIRED", "purpose, emirate (or a known community), community, type, price"],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Listings");
    XLSX.utils.book_append_sheet(wb, help, "Help");
    XLSX.writeFile(wb, "listings-template.xlsx");
}
/* ============================== الأيقونات ============================== */
function LucideIcon({ name, size = 16, color = "currentColor", strokeWidth = 2, fill, className, style }) {
    const ref = useRef(null);
    useEffect(() => {
        if (!ref.current || !window.lucide)
            return;
        ref.current.innerHTML = "";
        const node = window.lucide.icons[name];
        if (!node)
            return;
        const svg = window.lucide.createElement(node);
        svg.setAttribute("width", size);
        svg.setAttribute("height", size);
        svg.setAttribute("stroke", color);
        svg.setAttribute("stroke-width", strokeWidth);
        svg.setAttribute("fill", fill && fill !== "none" ? fill : "none");
        if (className)
            svg.setAttribute("class", className);
        ref.current.appendChild(svg);
    });
    return React.createElement("span", { ref: ref, style: Object.assign({ display: "inline-flex", lineHeight: 0, flexShrink: 0 }, style) });
}
const IconProxy = new Proxy({}, { get: (_, name) => (props) => React.createElement(LucideIcon, { name: name, ...props }) });
const { Home, Search, Heart, MapPin, SlidersHorizontal, ExternalLink, BedDouble, Bath, Maximize2, X, TrendingUp, TrendingDown, BarChart3, Scale, Map: MapIcon, ChevronDown, ChevronRight, Phone, MessageCircle, Share2, Plus, Trash2, Pencil, Eye, EyeOff, Upload, Download, FileSpreadsheet, Lock, LogOut, Check, CheckCircle2, AlertTriangle, Building2, Users, Calendar, Globe, Calculator, ShieldCheck, ArrowUpDown, Settings, Inbox, Sofa, } = IconProxy;
/* ============================== عناصر عامة ============================== */
const waUrl = (phone, msg) => "https://wa.me/" + WA_CLEAN(phone) + (msg ? "?text=" + encodeURIComponent(msg) : "");
function Chip({ active, onClick, children, color }) {
    return (React.createElement("button", { onClick: onClick, className: "f-body text-xs px-3 py-1.5 rounded-full whitespace-nowrap flex-shrink-0", style: { background: active ? (color || C.primary) : C.card, color: active ? "#fff" : C.ink, border: `1px solid ${active ? (color || C.primary) : C.line}` } }, children));
}
function Segmented({ value, options, onChange }) {
    return (React.createElement("div", { className: "flex p-1 rounded-xl", style: { background: "rgba(255,255,255,0.14)" } }, options.map(([k, label]) => (React.createElement("button", { key: k, onClick: () => onChange(k), className: "flex-1 f-display font-bold text-sm py-2 rounded-lg", style: { background: value === k ? "#fff" : "transparent", color: value === k ? C.primaryDark : "rgba(255,255,255,0.85)" } }, label)))));
}
function Sheet({ title, onClose, children, wide }) {
    return (React.createElement("div", { className: "fixed inset-0 z-50 flex flex-col justify-end items-center" },
        React.createElement("div", { className: "absolute inset-0", style: { background: "rgba(14,27,44,0.55)" }, onClick: onClose }),
        React.createElement("div", { className: "rise relative z-10 w-full overflow-y-auto no-scrollbar", style: { background: C.card, borderRadius: "22px 22px 0 0", maxHeight: "88vh", maxWidth: wide ? 720 : 520 } },
            React.createElement("div", { className: "sticky top-0 flex items-center justify-between px-5 pt-4 pb-3", style: { background: C.card, zIndex: 2 } },
                React.createElement("span", { className: "f-display font-bold text-base", style: { color: C.ink } }, title),
                React.createElement("button", { onClick: onClose, "aria-label": "close" },
                    React.createElement(X, { size: 20, color: C.sub }))),
            React.createElement("div", { className: "px-5 pb-8" }, children))));
}
function Field({ label, children }) {
    return (React.createElement("label", { className: "block mb-3" },
        React.createElement("div", { className: "f-body text-xs mb-1.5", style: { color: C.sub } }, label),
        children));
}
const inputStyle = { background: C.surface, borderRadius: 12, border: `1px solid ${C.line}`, color: C.ink, width: "100%", padding: "10px 12px", fontSize: 14, outline: "none" };
function Toast({ msg }) {
    if (!msg)
        return null;
    return React.createElement("div", { className: "rise fixed left-1/2 z-[60] px-4 py-2 rounded-full f-body text-sm text-center", style: { bottom: 90, transform: "translateX(-50%)", background: C.ink, color: "#fff", maxWidth: "88%" } }, msg);
}
function useToast() {
    const [msg, setMsg] = useState("");
    const show = useCallback((m) => { setMsg(m); setTimeout(() => setMsg(""), 2300); }, []);
    return [msg, show];
}
function Empty({ icon: Ic, title, sub }) {
    return (React.createElement("div", { className: "flex flex-col items-center text-center py-14 px-8" },
        React.createElement(Ic, { size: 38, color: C.line }),
        React.createElement("div", { className: "f-display font-bold text-sm mt-3", style: { color: C.ink } }, title),
        sub ? React.createElement("div", { className: "f-body text-xs mt-1", style: { color: C.sub } }, sub) : null));
}
function SourceBadge({ source, lang }) {
    return React.createElement("span", { className: "f-body text-[10px] font-semibold px-2 py-0.5 rounded-full", style: { background: SOURCE_COLOR[source] + "1A", color: SOURCE_COLOR[source] } }, L2(SOURCE_LABEL[source] || SOURCE_LABEL.other, lang));
}
function LangToggle({ lang, setLang, dark }) {
    return (React.createElement("div", { className: "flex p-0.5 rounded-full", style: { background: dark ? "rgba(255,255,255,0.16)" : C.surface } }, ["ar", "en"].map((l) => (React.createElement("button", { key: l, onClick: () => setLang(l), className: "f-body text-[11px] px-2.5 py-1 rounded-full", style: { background: lang === l ? (dark ? "#fff" : C.primary) : "transparent", color: lang === l ? (dark ? C.primaryDark : "#fff") : (dark ? "#fff" : C.ink) } }, l === "ar" ? "عربي" : "EN")))));
}
/* ============================== بطاقة الإعلان ============================== */
function PriceText({ l, cur, lang, t, size }) {
    const main = fmtMoney(l.price, cur, lang);
    const suffix = l.purpose === "rent" ? (l.rentPeriod === "month" ? t("perMonth") : t("perYear")) : "";
    return (React.createElement("span", { className: "f-display font-extrabold", style: { color: C.ink, fontSize: size || 18 } },
        main,
        React.createElement("span", { className: "f-body font-medium text-xs", style: { color: C.sub } },
            " ",
            suffix)));
}
function BenchChip({ b, lang, t }) {
    if (!b)
        return null;
    const d = Math.round(b.diffPct);
    const near = Math.abs(d) < 5;
    const good = d <= -5;
    const color = near ? C.warn : good ? C.good : C.bad, bg = near ? C.warnSoft : good ? C.goodSoft : C.badSoft;
    const Ic = near ? Scale : good ? TrendingDown : TrendingUp;
    return (React.createElement("span", { className: "inline-flex items-center gap-1 f-body text-[10px] font-semibold px-2 py-0.5 rounded-full", style: { background: bg, color } },
        React.createElement(Ic, { size: 11, color: color }),
        near ? t("aboutMedian") : (good ? "-" : "+") + Math.abs(d) + "%"));
}
function ListingImage({ l, height, children }) {
    const img = l.images && l.images[0];
    return (React.createElement("div", { style: { height, background: img ? `center/cover no-repeat url("${img}"), ${GRADIENTS[l.type]}` : GRADIENTS[l.type] || GRADIENTS.apartment, position: "relative" } },
        !img ? React.createElement("div", { className: "absolute inset-0 flex items-center justify-center" },
            React.createElement(Building2, { size: 42, color: "rgba(255,255,255,0.35)" })) : null,
        children));
}
function ListingCard({ l, onOpen, isFav, onFav, bench, cur, unit, lang, t }) {
    const pp = ppsfOf(l);
    return (React.createElement("div", { className: "rise cursor-pointer overflow-hidden", onClick: () => onOpen(l), style: { background: C.card, borderRadius: 18, border: `1px solid ${C.line}` } },
        React.createElement(ListingImage, { l: l, height: 150 },
            React.createElement("div", { className: "absolute top-2.5 flex gap-1.5", style: { insetInlineStart: 10 } },
                React.createElement("span", { className: "f-body text-[10px] font-bold px-2 py-1 rounded-full", style: { background: l.purpose === "sale" ? C.accent : C.primary, color: "#fff" } }, l.purpose === "sale" ? t("buy") : t("rent")),
                l.demo ? React.createElement("span", { className: "f-body text-[10px] font-bold px-2 py-1 rounded-full", style: { background: "rgba(255,255,255,0.92)", color: C.warn } }, t("demoTag")) : null),
            React.createElement("button", { onClick: (e) => { e.stopPropagation(); onFav(l.id); }, className: "absolute top-2 w-8 h-8 rounded-full flex items-center justify-center", style: { insetInlineEnd: 10, background: "rgba(255,255,255,0.92)" }, "aria-label": "save" },
                React.createElement(Heart, { size: 15, fill: isFav ? C.bad : "none", color: isFav ? C.bad : C.sub }))),
        React.createElement("div", { className: "p-3.5" },
            React.createElement("div", { className: "flex items-start justify-between gap-2" },
                React.createElement(PriceText, { l: l, cur: cur, lang: lang, t: t }),
                React.createElement(BenchChip, { b: bench, lang: lang, t: t })),
            pp ? React.createElement("div", { className: "f-body text-[11px] mb-1", style: { color: C.sub } }, fmtPPU(pp, cur, unit, lang, l.purpose === "rent")) : null,
            React.createElement("div", { className: "f-display font-bold text-sm truncate mt-1", style: { color: C.ink } }, listingTitle(l, lang)),
            React.createElement("div", { className: "f-body flex items-center gap-1 text-xs mt-0.5", style: { color: C.sub } },
                React.createElement(MapPin, { size: 12 }),
                communityLabel(l.community, lang),
                "\u060C ",
                L2(EMIRATE_LABEL[l.emirate], lang)),
            React.createElement("div", { className: "flex items-center gap-3 mt-2.5 f-body text-xs", style: { color: C.ink } },
                l.type !== "land" ? React.createElement("span", { className: "flex items-center gap-1" },
                    React.createElement(BedDouble, { size: 14, color: C.sub }),
                    bedsLabel(l.beds, lang)) : null,
                l.type !== "land" ? React.createElement("span", { className: "flex items-center gap-1" },
                    React.createElement(Bath, { size: 14, color: C.sub }),
                    l.baths) : null,
                l.size ? React.createElement("span", { className: "flex items-center gap-1" },
                    React.createElement(Maximize2, { size: 13, color: C.sub }),
                    fmtArea(l.size, unit, lang)) : null),
            React.createElement("div", { className: "flex items-center justify-between mt-2.5" },
                React.createElement(SourceBadge, { source: l.source, lang: lang }),
                l.permit ? React.createElement("span", { className: "flex items-center gap-1 f-body text-[10px]", style: { color: C.good } },
                    React.createElement(ShieldCheck, { size: 12, color: C.good }),
                    t("verifiedPermit")) : null))));
}
/* ============================== الفلاتر والترتيب والإعدادات ============================== */
function FiltersSheet({ filters, onApply, onClose, purpose, communities, lang, t }) {
    const [f, setF] = useState(filters);
    const set = (k, v) => setF((o) => Object.assign({}, o, { [k]: v }));
    const toggle = (k, v) => setF((o) => Object.assign({}, o, { [k]: o[k].includes(v) ? o[k].filter((x) => x !== v) : o[k].concat([v]) }));
    const comms = communities.filter((c) => !f.emirate || c.emirate === f.emirate);
    return (React.createElement(Sheet, { title: t("filters"), onClose: onClose },
        React.createElement("div", { className: "f-body text-xs mb-2", style: { color: C.sub } }, t("emirate")),
        React.createElement("div", { className: "flex flex-wrap gap-2 mb-4" },
            React.createElement(Chip, { active: !f.emirate, onClick: () => setF((o) => Object.assign({}, o, { emirate: "", community: "" })) }, t("all")),
            EMIRATES.map((e) => React.createElement(Chip, { key: e, active: f.emirate === e, onClick: () => setF((o) => Object.assign({}, o, { emirate: e, community: "" })) }, L2(EMIRATE_LABEL[e], lang)))),
        React.createElement(Field, { label: t("community") },
            React.createElement("select", { value: f.community, onChange: (e) => set("community", e.target.value), style: inputStyle },
                React.createElement("option", { value: "" }, t("all")),
                comms.map((c) => React.createElement("option", { key: c.en, value: c.en }, lang === "ar" ? c.ar : c.en)))),
        React.createElement("div", { className: "f-body text-xs mb-2", style: { color: C.sub } }, t("type")),
        React.createElement("div", { className: "flex flex-wrap gap-2 mb-4" }, TYPES.map((x) => React.createElement(Chip, { key: x, active: f.types.includes(x), onClick: () => toggle("types", x) }, L2(TYPE_LABEL[x], lang)))),
        React.createElement("div", { className: "f-body text-xs mb-2", style: { color: C.sub } }, t("beds")),
        React.createElement("div", { className: "flex flex-wrap gap-2 mb-4" }, [0, 1, 2, 3, 4, 5].map((b) => React.createElement(Chip, { key: b, active: f.beds.includes(b), onClick: () => toggle("beds", b) }, b === 0 ? t("studio") : b === 5 ? "5+" : b))),
        React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            React.createElement(Field, { label: t("minPrice") + " (AED)" },
                React.createElement("input", { type: "number", inputMode: "numeric", value: f.minPrice, onChange: (e) => set("minPrice", e.target.value), style: inputStyle })),
            React.createElement(Field, { label: t("maxPrice") + " (AED)" },
                React.createElement("input", { type: "number", inputMode: "numeric", value: f.maxPrice, onChange: (e) => set("maxPrice", e.target.value), style: inputStyle })),
            React.createElement(Field, { label: t("minSize") + " (sqft)" },
                React.createElement("input", { type: "number", inputMode: "numeric", value: f.minSize, onChange: (e) => set("minSize", e.target.value), style: inputStyle })),
            React.createElement(Field, { label: t("maxSize") + " (sqft)" },
                React.createElement("input", { type: "number", inputMode: "numeric", value: f.maxSize, onChange: (e) => set("maxSize", e.target.value), style: inputStyle }))),
        purpose === "rent" ? (React.createElement(React.Fragment, null,
            React.createElement("div", { className: "f-body text-xs mb-2", style: { color: C.sub } }, t("furnished")),
            React.createElement("div", { className: "flex flex-wrap gap-2 mb-4" },
                React.createElement(Chip, { active: !f.furnished, onClick: () => set("furnished", "") }, t("all")),
                Object.keys(FURN_LABEL).map((k) => React.createElement(Chip, { key: k, active: f.furnished === k, onClick: () => set("furnished", k) }, L2(FURN_LABEL[k], lang)))))) : (React.createElement(React.Fragment, null,
            React.createElement("div", { className: "f-body text-xs mb-2", style: { color: C.sub } }, t("completion")),
            React.createElement("div", { className: "flex flex-wrap gap-2 mb-4" },
                React.createElement(Chip, { active: !f.completion, onClick: () => set("completion", "") }, t("all")),
                Object.keys(COMPLETION_LABEL).map((k) => React.createElement(Chip, { key: k, active: f.completion === k, onClick: () => set("completion", k) }, L2(COMPLETION_LABEL[k], lang)))))),
        React.createElement("div", { className: "f-body text-xs mb-2", style: { color: C.sub } }, t("source")),
        React.createElement("div", { className: "flex flex-wrap gap-2 mb-4" }, SOURCES.map((s) => React.createElement(Chip, { key: s, active: f.sources.includes(s), onClick: () => toggle("sources", s) }, L2(SOURCE_LABEL[s], lang)))),
        React.createElement("div", { className: "mb-5" },
            React.createElement(Chip, { active: f.permitOnly, onClick: () => set("permitOnly", !f.permitOnly) }, t("hasPermit"))),
        React.createElement("div", { className: "flex gap-2" },
            React.createElement("button", { onClick: () => setF(EMPTY_FILTERS), className: "flex-1 py-3 f-body text-sm font-medium", style: { background: C.surface, color: C.ink, borderRadius: 14, border: `1px solid ${C.line}` } }, t("reset")),
            React.createElement("button", { onClick: () => { onApply(f); onClose(); }, className: "flex-[2] py-3 f-display font-bold text-sm", style: { background: C.primary, color: "#fff", borderRadius: 14 } }, t("apply")))));
}
function SortSheet({ value, onPick, onClose, t }) {
    const opts = [["new", "sortNew"], ["priceAsc", "sortPriceAsc"], ["priceDesc", "sortPriceDesc"], ["ppsfAsc", "sortPpsfAsc"], ["sizeDesc", "sortSizeDesc"]];
    return (React.createElement(Sheet, { title: t("sort"), onClose: onClose }, opts.map(([k, lab]) => (React.createElement("button", { key: k, onClick: () => { onPick(k); onClose(); }, className: "w-full flex items-center justify-between px-4 py-3 mb-2 f-body text-sm", style: { background: value === k ? C.primarySoft : C.surface, borderRadius: 12, border: `1px solid ${value === k ? C.primary : C.line}`, color: C.ink } },
        t(lab),
        value === k ? React.createElement(Check, { size: 16, color: C.primary }) : null)))));
}
function SettingsSheet({ cur, setCur, unit, setUnit, lang, setLang, onClose, t }) {
    return (React.createElement(Sheet, { title: t("settings"), onClose: onClose },
        React.createElement("div", { className: "f-body text-xs mb-2", style: { color: C.sub } }, t("currency")),
        React.createElement("div", { className: "flex gap-2 mb-4" },
            React.createElement(Chip, { active: cur === "AED", onClick: () => setCur("AED") }, "AED"),
            React.createElement(Chip, { active: cur === "USD", onClick: () => setCur("USD") }, "USD ($)")),
        React.createElement("div", { className: "f-body text-xs mb-2", style: { color: C.sub } }, t("unit")),
        React.createElement("div", { className: "flex gap-2 mb-4" },
            React.createElement(Chip, { active: unit === "sqft", onClick: () => setUnit("sqft") }, "sqft"),
            React.createElement(Chip, { active: unit === "sqm", onClick: () => setUnit("sqm") }, "m\u00B2")),
        React.createElement("div", { className: "f-body text-xs mb-2", style: { color: C.sub } }, "Language / \u0627\u0644\u0644\u063A\u0629"),
        React.createElement("div", { className: "mb-5" },
            React.createElement(LangToggle, { lang: lang, setLang: setLang })),
        React.createElement("div", { className: "f-body text-[11px] leading-5 p-3", style: { background: C.surface, borderRadius: 12, color: C.sub } }, lang === "ar" ? "الإعلانات والأسعار مقدّمة من المعلنين وقد تتغير دون إشعار. تحقق من رقم التصريح والمعلومات مباشرة مع الوسيط قبل أي قرار." : "Listings and prices are provided by advertisers and may change without notice. Verify the permit number and details with the agent before deciding.")));
}
/* ============================== حاسبة التمويل ============================== */
function MortgageCalc({ price, cur, lang, t }) {
    const [down, setDown] = useState(20), [years, setYears] = useState(25), [rate, setRate] = useState(4.5);
    const P = price * (1 - down / 100), r = rate / 1200, n = years * 12;
    const pay = r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n));
    return (React.createElement("div", { className: "p-4 mb-4", style: { background: C.card, borderRadius: 16, border: `1px solid ${C.line}` } },
        React.createElement("div", { className: "flex items-center gap-2 mb-3 f-display font-bold text-sm", style: { color: C.ink } },
            React.createElement(Calculator, { size: 16, color: C.primary }),
            t("mortgage")),
        React.createElement("div", { className: "grid grid-cols-3 gap-2" },
            React.createElement(Field, { label: t("downPayment") },
                React.createElement("input", { type: "number", value: down, min: "0", max: "90", onChange: (e) => setDown(Math.min(90, Math.max(0, Number(e.target.value) || 0))), style: inputStyle })),
            React.createElement(Field, { label: t("years") },
                React.createElement("input", { type: "number", value: years, min: "1", max: "30", onChange: (e) => setYears(Math.min(30, Math.max(1, Number(e.target.value) || 1))), style: inputStyle })),
            React.createElement(Field, { label: t("rate") },
                React.createElement("input", { type: "number", step: "0.1", value: rate, min: "0", max: "20", onChange: (e) => setRate(Math.min(20, Math.max(0, Number(e.target.value) || 0))), style: inputStyle }))),
        React.createElement("div", { className: "f-body text-xs", style: { color: C.sub } }, t("monthlyPay")),
        React.createElement("div", { className: "f-display font-extrabold text-xl", style: { color: C.primary } }, fmtMoney(pay, cur, lang))));
}
/* ============================== طلب معاينة ============================== */
function LeadSheet({ l, onClose, onSubmit, lang, t }) {
    const [f, setF] = useState({ name: "", phone: "", email: "", date: "", message: "" });
    const [done, setDone] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
    const set = (k) => (e) => setF((o) => Object.assign({}, o, { [k]: e.target.value }));
    const wa = (l.agent && (l.agent.whatsapp || l.agent.phone)) || CFG.defaultWhatsApp;
    const link = (typeof location !== "undefined" ? location.href.split("#")[0] : "") + "#l=" + encodeURIComponent(l.id);
    const submit = async () => {
        setErr("");
        if (!f.name.trim() || !f.phone.trim()) {
            setErr(t("needNamePhone"));
            return;
        }
        if (f.phone.replace(/\D/g, "").length < 7 || f.phone.replace(/\D/g, "").length > 15) {
            setErr(t("badPhone"));
            return;
        }
        setBusy(true);
        try {
            await onSubmit({ listingId: l.id, listingTitle: listingTitle(l, "en"), listingRef: l.sourceRef || l.id, purpose: l.purpose, community: l.community, name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), prefDate: f.date, message: f.message.trim(), status: "new", createdAt: new Date().toISOString(), lang });
            setDone(true);
        }
        catch (e) {
            setErr(t("sendFail"));
        }
        setBusy(false);
    };
    const msg = (lang === "ar" ? "مرحباً، أرغب بالاستفسار عن هذا العقار: " : "Hello, I'd like to ask about this property: ") + listingTitle(l, lang) + " - " + link;
    return (React.createElement(Sheet, { title: t("requestViewing"), onClose: onClose }, done ? (React.createElement("div", { className: "text-center py-4" },
        React.createElement(CheckCircle2, { size: 44, color: C.good, className: "mx-auto" }),
        React.createElement("div", { className: "f-display font-extrabold text-base mt-3", style: { color: C.ink } }, t("sent")),
        React.createElement("div", { className: "f-body text-xs mt-1 mb-5", style: { color: C.sub } }, t("sentSub")),
        wa ? React.createElement("a", { href: waUrl(wa, msg), target: "_blank", rel: "noreferrer", className: "flex items-center justify-center gap-2 w-full py-3 f-display font-bold text-sm mb-2", style: { background: "#25D366", color: "#fff", borderRadius: 14 } },
            React.createElement(MessageCircle, { size: 16, fill: "#fff" }),
            t("sendWa")) : null,
        React.createElement("button", { onClick: onClose, className: "w-full py-3 f-body text-sm", style: { background: C.surface, borderRadius: 14, color: C.ink } }, t("close")))) : (React.createElement("div", null,
        React.createElement("div", { className: "f-body text-xs mb-3 truncate", style: { color: C.sub } }, listingTitle(l, lang)),
        React.createElement(Field, { label: t("yourName") },
            React.createElement("input", { value: f.name, onChange: set("name"), style: inputStyle })),
        React.createElement(Field, { label: t("yourPhone") },
            React.createElement("input", { type: "tel", value: f.phone, onChange: set("phone"), placeholder: "+971 5X XXX XXXX", style: Object.assign({}, inputStyle, { direction: "ltr", textAlign: lang === "ar" ? "right" : "left" }) })),
        React.createElement(Field, { label: t("yourEmail") },
            React.createElement("input", { type: "email", value: f.email, onChange: set("email"), style: Object.assign({}, inputStyle, { direction: "ltr" }) })),
        React.createElement(Field, { label: t("prefDate") },
            React.createElement("input", { type: "date", value: f.date, onChange: set("date"), style: inputStyle })),
        React.createElement(Field, { label: t("yourMsg") },
            React.createElement("textarea", { rows: 2, value: f.message, onChange: set("message"), style: inputStyle })),
        err ? React.createElement("div", { className: "f-body text-xs mb-3", style: { color: C.bad } }, err) : null,
        React.createElement("button", { disabled: busy, onClick: submit, className: "w-full py-3.5 f-display font-bold text-sm", style: { background: C.primary, color: "#fff", borderRadius: 14, opacity: busy ? 0.6 : 1 } }, t("send"))))));
}
/* ============================== تفاصيل الإعلان ============================== */
function ListingDetail({ l, all, benchIdx, isFav, onFav, inCmp, onCmp, onOpen, onClose, onLead, cur, unit, lang, t, showToast }) {
    const b = benchmark(l, benchIdx), pp = ppsfOf(l), a = l.agent || {};
    const wa = a.whatsapp || a.phone || CFG.defaultWhatsApp;
    const similar = all.filter((x) => x.id !== l.id && x.status === "active" && x.purpose === l.purpose && x.community === l.community && x.type === l.type).slice(0, 4);
    const share = async () => {
        const url = location.href.split("#")[0] + "#l=" + encodeURIComponent(l.id);
        try {
            if (navigator.share) {
                await navigator.share({ title: listingTitle(l, lang), url });
                return;
            }
            await navigator.clipboard.writeText(url);
            showToast(t("copied"));
        }
        catch (e) { }
    };
    const spec = [[t("type"), L2(TYPE_LABEL[l.type], lang)], [t("beds"), l.type === "land" ? "-" : bedsLabel(l.beds, lang)], [t("baths"), l.type === "land" ? "-" : l.baths], [t("size"), l.size ? fmtArea(l.size, unit, lang) : "-"],
        [l.purpose === "rent" ? t("furnished") : t("completion"), l.purpose === "rent" ? (l.furnished ? L2(FURN_LABEL[l.furnished], lang) : "-") : (l.completion ? L2(COMPLETION_LABEL[l.completion], lang) : "-")],
        [t("permit"), l.permit || "-"], [t("reference"), l.sourceRef || l.id], [t("source"), L2(SOURCE_LABEL[l.source] || SOURCE_LABEL.other, lang)]];
    const age = daysSince(l.updatedAt);
    const marker = b ? Math.min(96, Math.max(4, 50 + b.diffPct * 1.25)) : 50;
    return (React.createElement("div", { className: "fixed inset-0 z-40 overflow-y-auto no-scrollbar", style: { background: C.surface } },
        React.createElement("div", { className: "mx-auto max-w-3xl pb-28" },
            React.createElement(ListingImage, { l: l, height: 250 },
                React.createElement("button", { onClick: onClose, className: "absolute top-4 w-10 h-10 rounded-full flex items-center justify-center", style: { insetInlineStart: 14, background: "rgba(255,255,255,0.95)" }, "aria-label": "back" },
                    React.createElement(ChevronRight, { size: 20, color: C.ink, style: { transform: lang === "ar" ? "none" : "scaleX(-1)" } })),
                React.createElement("div", { className: "absolute top-4 flex gap-2", style: { insetInlineEnd: 14 } },
                    React.createElement("button", { onClick: share, className: "w-10 h-10 rounded-full flex items-center justify-center", style: { background: "rgba(255,255,255,0.95)" }, "aria-label": "share" },
                        React.createElement(Share2, { size: 17, color: C.ink })),
                    React.createElement("button", { onClick: () => onFav(l.id), className: "w-10 h-10 rounded-full flex items-center justify-center", style: { background: "rgba(255,255,255,0.95)" }, "aria-label": "save" },
                        React.createElement(Heart, { size: 17, fill: isFav ? C.bad : "none", color: isFav ? C.bad : C.ink })))),
            l.images && l.images.length > 1 ? React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar px-4 pt-3" }, l.images.slice(1, 8).map((u, i) => React.createElement("div", { key: i, style: { width: 84, height: 60, borderRadius: 10, flexShrink: 0, background: `center/cover no-repeat url("${u}")` } }))) : null,
            React.createElement("div", { className: "px-4 pt-4" },
                React.createElement("div", { className: "flex items-center gap-2 mb-2" },
                    React.createElement("span", { className: "f-body text-[10px] font-bold px-2 py-1 rounded-full", style: { background: l.purpose === "sale" ? C.accent : C.primary, color: "#fff" } }, l.purpose === "sale" ? t("buy") : t("rent")),
                    React.createElement(SourceBadge, { source: l.source, lang: lang }),
                    l.demo ? React.createElement("span", { className: "f-body text-[10px] font-bold px-2 py-1 rounded-full", style: { background: C.warnSoft, color: C.warn } }, t("demoTag")) : null),
                React.createElement(PriceText, { l: l, cur: cur, lang: lang, t: t, size: 26 }),
                pp ? React.createElement("div", { className: "f-body text-xs mt-0.5", style: { color: C.sub } }, fmtPPU(pp, cur, unit, lang, l.purpose === "rent")) : null,
                l.purpose === "rent" && l.rentPeriod !== "month" ? React.createElement("div", { className: "f-body text-xs", style: { color: C.sub } },
                    "\u2248 ",
                    fmtMoney(l.price / 12, cur, lang),
                    " ",
                    t("perMonth")) : null,
                React.createElement("h1", { className: "f-display font-extrabold text-lg mt-2", style: { color: C.ink } }, listingTitle(l, lang)),
                React.createElement("div", { className: "f-body flex items-center gap-1 text-sm mt-0.5", style: { color: C.sub } },
                    React.createElement(MapPin, { size: 14 }),
                    l.building ? l.building + "، " : "",
                    communityLabel(l.community, lang),
                    "\u060C ",
                    L2(EMIRATE_LABEL[l.emirate], lang)),
                React.createElement("div", { className: "mt-4 p-4", style: { background: C.card, borderRadius: 16, border: `1px solid ${C.line}` } },
                    React.createElement("div", { className: "f-display font-bold text-sm mb-2", style: { color: C.ink } }, t("priceVsArea")),
                    b ? (React.createElement(React.Fragment, null,
                        React.createElement("div", { className: "flex items-center gap-2 mb-2" },
                            React.createElement(BenchChip, { b: b, lang: lang, t: t }),
                            React.createElement("span", { className: "f-body text-xs", style: { color: C.ink } }, Math.abs(b.diffPct) < 5 ? t("aboutMedian") : (b.diffPct < 0 ? t("below") : t("above")) + " " + Math.abs(Math.round(b.diffPct)) + "%")),
                        React.createElement("div", { className: "relative h-2 rounded-full mb-2", style: { background: `linear-gradient(90deg, ${C.good}, ${C.warn} 50%, ${C.bad})` } },
                            React.createElement("div", { className: "absolute -top-1 w-4 h-4 rounded-full", style: { left: marker + "%", transform: "translateX(-50%)", background: "#fff", border: `3px solid ${C.ink}` } })),
                        React.createElement("div", { className: "f-body text-[11px]", style: { color: C.sub } },
                            t("basedOn"),
                            " ",
                            b.n,
                            " ",
                            t("similarListings"),
                            " \u00B7 ",
                            fmtPPU(b.median, cur, unit, lang, l.purpose === "rent")),
                        React.createElement("div", { className: "f-body text-[10px] mt-1", style: { color: C.sub } }, t("notValuation")))) : React.createElement("div", { className: "f-body text-xs", style: { color: C.sub } }, t("notEnough"))),
                React.createElement("div", { className: "grid grid-cols-2 gap-2 mt-4" }, spec.map(([k, v], i) => (React.createElement("div", { key: i, className: "p-3", style: { background: C.card, borderRadius: 12, border: `1px solid ${C.line}` } },
                    React.createElement("div", { className: "f-body text-[10px]", style: { color: C.sub } }, k),
                    React.createElement("div", { className: "f-display font-bold text-sm truncate", style: { color: C.ink } }, v))))),
                l.desc ? React.createElement(React.Fragment, null,
                    React.createElement("div", { className: "f-display font-bold text-sm mt-5 mb-1", style: { color: C.ink } }, t("description")),
                    React.createElement("p", { className: "f-body text-sm leading-6", style: { color: C.sub } }, l.desc)) : null,
                l.amenities.length ? React.createElement(React.Fragment, null,
                    React.createElement("div", { className: "f-display font-bold text-sm mt-5 mb-2", style: { color: C.ink } }, t("amenities")),
                    React.createElement("div", { className: "flex flex-wrap gap-2" }, l.amenities.map((x, i) => React.createElement("span", { key: i, className: "f-body text-xs px-3 py-1.5 rounded-full", style: { background: C.primarySoft, color: C.primaryDark } }, x)))) : null,
                l.purpose === "sale" ? React.createElement("div", { className: "mt-5" },
                    React.createElement(MortgageCalc, { price: l.price, cur: cur, lang: lang, t: t })) : null,
                (a.name || a.agency) ? React.createElement("div", { className: "mt-5 p-4 flex items-center gap-3", style: { background: C.card, borderRadius: 16, border: `1px solid ${C.line}` } },
                    React.createElement("div", { className: "w-11 h-11 rounded-full flex items-center justify-center f-display font-bold", style: { background: C.primary, color: "#fff" } }, (a.name || a.agency || "?")[0]),
                    React.createElement("div", { className: "min-w-0" },
                        React.createElement("div", { className: "f-body text-[10px]", style: { color: C.sub } }, t("agent")),
                        React.createElement("div", { className: "f-display font-bold text-sm truncate", style: { color: C.ink } }, a.name || a.agency),
                        a.name && a.agency ? React.createElement("div", { className: "f-body text-xs truncate", style: { color: C.sub } }, a.agency) : null)) : null,
                React.createElement("div", { className: "f-body text-[11px] mt-3", style: { color: C.sub } },
                    t("updated"),
                    ": ",
                    age === 0 ? t("today") : age + " " + t("daysAgo")),
                similar.length ? React.createElement(React.Fragment, null,
                    React.createElement("div", { className: "f-display font-bold text-sm mt-5 mb-2", style: { color: C.ink } }, t("similarListings")),
                    similar.map((x) => (React.createElement("button", { key: x.id, onClick: () => onOpen(x), className: "w-full flex items-center justify-between p-3 mb-2 text-start", style: { background: C.card, borderRadius: 12, border: `1px solid ${C.line}` } },
                        React.createElement("span", { className: "f-body text-xs truncate", style: { color: C.ink } }, listingTitle(x, lang)),
                        React.createElement("span", { className: "f-display font-bold text-xs flex-shrink-0", style: { color: C.primary } }, fmtShort(x.price, cur)))))) : null)),
        React.createElement("div", { className: "fixed bottom-0 inset-x-0 z-50 p-3", style: { background: "rgba(244,247,250,0.96)", borderTop: `1px solid ${C.line}` } },
            React.createElement("div", { className: "mx-auto max-w-3xl flex gap-2" },
                React.createElement("button", { onClick: () => onCmp(l.id), className: "px-3 f-body text-xs font-medium flex items-center gap-1", style: { borderRadius: 12, background: inCmp ? C.ink : C.card, color: inCmp ? "#fff" : C.ink, border: `1px solid ${C.line}` } },
                    React.createElement(Scale, { size: 14 }),
                    inCmp ? t("inCompare") : t("addCompare")),
                l.sourceUrl ? React.createElement("a", { href: l.sourceUrl, target: "_blank", rel: "noreferrer", className: "px-3 flex items-center gap-1 f-body text-xs font-medium", style: { borderRadius: 12, background: C.card, color: C.ink, border: `1px solid ${C.line}` } },
                    React.createElement(ExternalLink, { size: 14 }),
                    t("viewOriginal")) : null,
                a.phone ? React.createElement("a", { href: "tel:" + a.phone.replace(/\s/g, ""), className: "w-11 flex items-center justify-center", style: { borderRadius: 12, background: C.card, border: `1px solid ${C.line}` }, "aria-label": "call" },
                    React.createElement(Phone, { size: 16, color: C.ink })) : null,
                wa ? React.createElement("a", { href: waUrl(wa, (lang === "ar" ? "مرحباً، أستفسر عن: " : "Hello, I'm interested in: ") + listingTitle(l, lang) + " (" + (l.sourceRef || l.id) + ")"), target: "_blank", rel: "noreferrer", className: "w-11 flex items-center justify-center", style: { borderRadius: 12, background: "#25D366" }, "aria-label": "whatsapp" },
                    React.createElement(MessageCircle, { size: 18, color: "#fff", fill: "#fff" })) : null,
                React.createElement("button", { onClick: () => onLead(l), className: "flex-1 py-3 f-display font-bold text-sm", style: { background: C.primary, color: "#fff", borderRadius: 12 } }, t("requestViewing"))))));
}
/* ============================== مقارنة أسعار المناطق ============================== */
function MarketTab({ list, purpose, cur, unit, lang, t, onViewCommunity }) {
    const [emirate, setEmirate] = useState(""), [type, setType] = useState("apartment"), [beds, setBeds] = useState(""), [sortKey, setSortKey] = useState("ppsfAsc");
    const [picked, setPicked] = useState([]), [open, setOpen] = useState("");
    const stats = useMemo(() => {
        const s = communityStats(list, { purpose, emirate, type, beds });
        const key = (x) => (x.medPpsf == null ? Infinity : x.medPpsf);
        if (sortKey === "ppsfAsc")
            s.sort((a, b) => key(a) - key(b));
        else if (sortKey === "ppsfDesc")
            s.sort((a, b) => (b.medPpsf || 0) - (a.medPpsf || 0));
        else
            s.sort((a, b) => b.count - a.count);
        return s;
    }, [list, purpose, emirate, type, beds, sortKey]);
    const maxP = Math.max.apply(null, [1].concat(stats.map((s) => s.medPpsf || 0)));
    const total = stats.reduce((n, s) => n + s.count, 0);
    const togglePick = (c) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : p.length >= 3 ? p : p.concat([c])));
    const cmp = picked.map((c) => stats.find((s) => s.community === c)).filter(Boolean);
    return (React.createElement("div", { className: "px-4 pt-4 pb-32" },
        React.createElement("div", { className: "f-display font-extrabold text-lg", style: { color: C.ink } }, t("marketTitle")),
        React.createElement("div", { className: "f-body text-xs mb-3", style: { color: C.sub } }, t("marketSub")),
        React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar pb-2" },
            React.createElement(Chip, { active: !emirate, onClick: () => setEmirate("") }, t("all")),
            EMIRATES.map((e) => React.createElement(Chip, { key: e, active: emirate === e, onClick: () => setEmirate(e) }, L2(EMIRATE_LABEL[e], lang)))),
        React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar pb-2" }, TYPES.filter((x) => x !== "land").map((x) => React.createElement(Chip, { key: x, active: type === x, onClick: () => setType(x) }, L2(TYPE_LABEL[x], lang)))),
        React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar pb-3" },
            React.createElement(Chip, { active: beds === "", onClick: () => setBeds("") }, t("all")),
            [0, 1, 2, 3, 4, 5].map((b) => React.createElement(Chip, { key: b, active: beds === b, onClick: () => setBeds(b) }, b === 0 ? t("studio") : b === 5 ? "5+" : b + " " + (lang === "ar" ? "غرف" : "BR")))),
        React.createElement("div", { className: "flex items-center justify-between mb-2" },
            React.createElement("span", { className: "f-body text-xs", style: { color: C.sub } },
                stats.length,
                " ",
                lang === "ar" ? "منطقة" : "areas",
                " \u00B7 ",
                total,
                " ",
                t("results")),
            React.createElement("select", { value: sortKey, onChange: (e) => setSortKey(e.target.value), className: "f-body text-xs px-2 py-1.5", style: { borderRadius: 10, border: `1px solid ${C.line}`, background: C.card, color: C.ink } },
                React.createElement("option", { value: "ppsfAsc" }, t("byPpsfAsc")),
                React.createElement("option", { value: "ppsfDesc" }, t("byPpsfDesc")),
                React.createElement("option", { value: "count" }, t("byCount")))),
        cmp.length >= 2 ? (React.createElement("div", { className: "mb-4 p-3 overflow-x-auto", style: { background: C.card, borderRadius: 16, border: `1px solid ${C.primary}` } },
            React.createElement("div", { className: "f-display font-bold text-sm mb-2", style: { color: C.primaryDark } }, t("compareAreas")),
            React.createElement("table", { className: "w-full f-body text-xs", style: { minWidth: 260 } },
                React.createElement("thead", null,
                    React.createElement("tr", null,
                        React.createElement("td", null),
                        cmp.map((s) => React.createElement("th", { key: s.community, className: "px-2 pb-2 text-center f-display", style: { color: C.ink } }, communityLabel(s.community, lang))))),
                React.createElement("tbody", null, [[t("medianPrice"), (s) => fmtMoney(s.medPrice, cur, lang)], [t("pricePerArea"), (s) => (s.medPpsf ? fmtPPU(s.medPpsf, cur, unit, lang, purpose === "rent") : "-")],
                    [lang === "ar" ? "الفرق عن الأولى" : "vs first", (s, i) => (i === 0 || !s.medPpsf || !cmp[0].medPpsf ? "-" : (s.medPpsf >= cmp[0].medPpsf ? "+" : "") + Math.round(((s.medPpsf - cmp[0].medPpsf) / cmp[0].medPpsf) * 100) + "%")],
                    [t("min") + " – " + t("max"), (s) => fmtShort(s.minPrice, cur) + " – " + fmtShort(s.maxPrice, cur)], [t("listingsCount"), (s) => s.count]].map(([lab, fn], r) => (React.createElement("tr", { key: r, style: { borderTop: `1px solid ${C.line}` } },
                    React.createElement("td", { className: "py-2 pe-2", style: { color: C.sub } }, lab),
                    cmp.map((s, i) => React.createElement("td", { key: s.community, className: "py-2 px-2 text-center font-semibold", style: { color: C.ink } }, fn(s, i)))))))))) : React.createElement("div", { className: "f-body text-[11px] mb-3", style: { color: C.sub } }, t("selectUpTo3")),
        stats.length === 0 ? React.createElement(Empty, { icon: BarChart3, title: t("noResults"), sub: t("noResultsSub") }) : stats.map((s) => {
            const isPick = picked.includes(s.community), isOpen = open === s.community;
            return (React.createElement("div", { key: s.community, className: "mb-2 p-3", style: { background: C.card, borderRadius: 14, border: `1px solid ${isPick ? C.primary : C.line}` } },
                React.createElement("div", { className: "flex items-center gap-2" },
                    React.createElement("button", { onClick: () => togglePick(s.community), className: "w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0", style: { border: `1.5px solid ${isPick ? C.primary : C.line}`, background: isPick ? C.primary : "#fff" }, "aria-label": "pick" }, isPick ? React.createElement(Check, { size: 14, color: "#fff" }) : null),
                    React.createElement("button", { onClick: () => setOpen(isOpen ? "" : s.community), className: "flex-1 min-w-0 text-start" },
                        React.createElement("div", { className: "flex items-center justify-between gap-2" },
                            React.createElement("span", { className: "f-display font-bold text-sm truncate", style: { color: C.ink } }, communityLabel(s.community, lang)),
                            React.createElement("span", { className: "f-display font-bold text-sm flex-shrink-0", style: { color: C.primary } }, fmtShort(s.medPrice, cur))),
                        React.createElement("div", { className: "h-1.5 rounded-full my-1.5", style: { background: C.surface } },
                            React.createElement("div", { className: "h-1.5 rounded-full", style: { width: Math.max(4, ((s.medPpsf || 0) / maxP) * 100) + "%", background: `linear-gradient(90deg, ${C.primary}, ${C.accent})` } })),
                        React.createElement("div", { className: "flex items-center justify-between f-body text-[11px]", style: { color: C.sub } },
                            React.createElement("span", null, s.medPpsf ? fmtPPU(s.medPpsf, cur, unit, lang, purpose === "rent") : "-"),
                            React.createElement("span", null,
                                s.count,
                                " ",
                                lang === "ar" ? "إعلان" : "ads",
                                s.count < 3 ? " · " + t("smallSample") : "")))),
                isOpen ? (React.createElement("div", { className: "mt-3 pt-3", style: { borderTop: `1px solid ${C.line}` } },
                    React.createElement("div", { className: "grid grid-cols-3 gap-2 text-center f-body text-[11px] mb-3", style: { color: C.sub } },
                        React.createElement("div", null,
                            t("min"),
                            React.createElement("div", { className: "f-display font-bold text-sm", style: { color: C.ink } }, fmtShort(s.minPrice, cur))),
                        React.createElement("div", null,
                            t("avg"),
                            React.createElement("div", { className: "f-display font-bold text-sm", style: { color: C.ink } }, fmtShort(s.avgPrice, cur))),
                        React.createElement("div", null,
                            t("max"),
                            React.createElement("div", { className: "f-display font-bold text-sm", style: { color: C.ink } }, fmtShort(s.maxPrice, cur)))),
                    React.createElement("button", { onClick: () => onViewCommunity(s.community, s.emirate, type, beds), className: "w-full py-2.5 f-display font-bold text-xs", style: { background: C.primary, color: "#fff", borderRadius: 12 } }, t("viewListings")))) : null));
        })));
}
/* ============================== الخريطة ============================== */
const MAP_BOX = { dubai: { lat: [24.98, 25.30], lng: [55.10, 55.45] }, abudhabi: { lat: [24.32, 24.57], lng: [54.32, 54.72] } };
function MapTab({ list, purpose, cur, lang, t, onViewCommunity, onOpen }) {
    const [emirate, setEmirate] = useState("dubai"), [sel, setSel] = useState("");
    const box = MAP_BOX[emirate];
    const stats = useMemo(() => communityStats(list, { purpose, emirate, type: "", beds: "" }), [list, purpose, emirate]);
    const placed = useMemo(() => {
        const W = 340, H = 420, BW = 130, BH = 34;
        const pts = [];
        stats.forEach((s) => { const ci = communityInfo(s.community); if (!ci)
            return; pts.push({ s, x: ((ci.lng - box.lng[0]) / (box.lng[1] - box.lng[0])) * W, y: ((box.lat[1] - ci.lat) / (box.lat[1] - box.lat[0])) * H }); });
        const clamp = () => pts.forEach((p) => { p.x = Math.min(W - BW / 2, Math.max(BW / 2, p.x)); p.y = Math.min(H - BH / 2, Math.max(BH / 2, p.y)); });
        clamp();
        for (let it = 0; it < 120; it++) {
            let moved = false;
            for (let i = 0; i < pts.length; i++)
                for (let j = i + 1; j < pts.length; j++) {
                    const a = pts[i], b = pts[j], dx = b.x - a.x, dy = b.y - a.y;
                    if (Math.abs(dx) < BW && Math.abs(dy) < BH) {
                        const push = (BH - Math.abs(dy)) / 2 + 1, dir = dy >= 0 ? 1 : -1;
                        a.y -= push * dir;
                        b.y += push * dir;
                        moved = true;
                    }
                }
            clamp();
            if (!moved)
                break;
        }
        return pts.map((p) => ({ s: p.s, left: (p.x / W) * 100, top: (p.y / H) * 100 }));
    }, [stats, emirate]);
    const selListings = sel ? sortListings(list.filter((l) => l.status === "active" && l.purpose === purpose && l.community === sel), "priceAsc").slice(0, 5) : [];
    return (React.createElement("div", { className: "px-4 pt-4 pb-32" },
        React.createElement("div", { className: "flex gap-2 mb-3" }, EMIRATES.map((e) => React.createElement(Chip, { key: e, active: emirate === e, onClick: () => { setEmirate(e); setSel(""); } }, L2(EMIRATE_LABEL[e], lang)))),
        React.createElement("div", { className: "relative overflow-hidden", style: { height: 420, borderRadius: 18, background: "linear-gradient(135deg,#CFE6EC 0%,#E8F0EA 55%,#F3EFE2 100%)", border: `1px solid ${C.line}` } },
            React.createElement("svg", { width: "100%", height: "100%", style: { position: "absolute", inset: 0 } },
                React.createElement("defs", null,
                    React.createElement("pattern", { id: "g", width: "36", height: "36", patternUnits: "userSpaceOnUse" },
                        React.createElement("path", { d: "M36 0H0V36", fill: "none", stroke: "rgba(14,34,56,0.07)", strokeWidth: "1" }))),
                React.createElement("rect", { width: "100%", height: "100%", fill: "url(#g)" })),
            placed.map(({ s, left, top }) => {
                const on = sel === s.community;
                return (React.createElement("button", { key: s.community, onClick: () => setSel(on ? "" : s.community), className: "absolute f-display font-bold text-xs px-2.5 py-1.5 rounded-full", style: { left: left + "%", top: top + "%", transform: "translate(-50%,-50%)", background: on ? C.accent : C.primary, color: "#fff", boxShadow: "0 4px 12px rgba(14,34,56,0.3)", zIndex: on ? 5 : 1, whiteSpace: "nowrap" } },
                    fmtShort(s.medPrice, cur),
                    " ",
                    React.createElement("span", { style: { opacity: 0.75 } },
                        "\u00B7 ",
                        communityLabel(s.community, lang).split(" ").slice(0, 2).join(" "))));
            })),
        React.createElement("div", { className: "f-body text-[11px] mt-2", style: { color: C.sub } },
            t("mapNote"),
            " \u00B7 ",
            t("medianPrice")),
        sel ? (React.createElement("div", { className: "rise mt-3 p-3", style: { background: C.card, borderRadius: 16, border: `1px solid ${C.line}` } },
            React.createElement("div", { className: "flex items-center justify-between mb-2" },
                React.createElement("span", { className: "f-display font-bold text-sm", style: { color: C.ink } }, communityLabel(sel, lang)),
                React.createElement("button", { onClick: () => onViewCommunity(sel, emirate, "", ""), className: "f-body text-xs font-semibold", style: { color: C.primary } }, t("viewListings"))),
            selListings.map((l) => (React.createElement("button", { key: l.id, onClick: () => onOpen(l), className: "w-full flex items-center justify-between py-2 text-start", style: { borderTop: `1px solid ${C.line}` } },
                React.createElement("span", { className: "f-body text-xs truncate", style: { color: C.ink } }, listingTitle(l, lang)),
                React.createElement("span", { className: "f-display font-bold text-xs flex-shrink-0", style: { color: C.primary } }, fmtShort(l.price, cur))))))) : null));
}
/* ============================== مقارنة العقارات ============================== */
function CompareSheet({ items, onRemove, cur, unit, lang, t, onClose }) {
    const rows = [[t("price"), (l) => fmtMoney(l.price, cur, lang) + (l.purpose === "rent" ? " " + (l.rentPeriod === "month" ? t("perMonth") : t("perYear")) : "")],
        [t("pricePerArea"), (l) => (ppsfOf(l) ? fmtPPU(ppsfOf(l), cur, unit, lang, l.purpose === "rent") : "-")], [t("size"), (l) => (l.size ? fmtArea(l.size, unit, lang) : "-")], [t("beds"), (l) => bedsLabel(l.beds, lang)], [t("baths"), (l) => l.baths],
        [t("community"), (l) => communityLabel(l.community, lang)], [t("type"), (l) => L2(TYPE_LABEL[l.type], lang)], [t("source"), (l) => L2(SOURCE_LABEL[l.source] || SOURCE_LABEL.other, lang)], [t("permit"), (l) => l.permit || "-"]];
    return (React.createElement(Sheet, { title: t("compareTitle"), onClose: onClose, wide: true },
        React.createElement("div", { className: "overflow-x-auto" },
            React.createElement("table", { className: "w-full f-body text-xs", style: { minWidth: 300 } },
                React.createElement("thead", null,
                    React.createElement("tr", null,
                        React.createElement("td", null),
                        items.map((l) => (React.createElement("th", { key: l.id, className: "px-2 pb-2 align-top text-center" },
                            React.createElement("div", { className: "f-display font-bold truncate", style: { color: C.ink, maxWidth: 120 } }, listingTitle(l, lang)),
                            React.createElement("button", { onClick: () => onRemove(l.id), className: "f-body text-[10px]", style: { color: C.bad } }, t("del"))))))),
                React.createElement("tbody", null, rows.map(([lab, fn], i) => (React.createElement("tr", { key: i, style: { borderTop: `1px solid ${C.line}` } },
                    React.createElement("td", { className: "py-2 pe-2", style: { color: C.sub } }, lab),
                    items.map((l) => React.createElement("td", { key: l.id, className: "py-2 px-2 text-center font-semibold", style: { color: C.ink } }, fn(l)))))))))));
}
/* ============================== تطبيق العميل ============================== */
function ClientApp() {
    const [lang, setLang] = usePersistent("qeema_lang", "ar");
    const [cur, setCur] = usePersistent("qeema_cur", "AED");
    const [unit, setUnit] = usePersistent("qeema_unit", "sqft");
    const [favs, setFavs] = usePersistent("qeema_favs", []);
    const [tab, setTab] = useState("home");
    const [purpose, setPurpose] = useState("sale");
    const [q, setQ] = useState("");
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [sortKey, setSortKey] = useState("new");
    const [visible, setVisible] = useState(12);
    const [selId, setSelId] = useState(() => { try {
        const m = location.hash.match(/l=([^&]+)/);
        return m ? decodeURIComponent(m[1]) : "";
    }
    catch (e) {
        return "";
    } });
    const [sheet, setSheet] = useState("");
    const [leadFor, setLeadFor] = useState(null);
    const [cmp, setCmp] = useState([]);
    const [toast, showToast] = useToast();
    const { list, ready, error } = useListings();
    const leads = useLeads(false);
    const t = useT(lang), dir = lang === "en" ? "ltr" : "rtl";
    useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = dir; document.title = (lang === "ar" ? CFG.appNameAr : CFG.appNameEn) + " | " + L2(CFG.tagline, lang); }, [lang]);
    useEffect(() => { try {
        history.replaceState(null, "", selId ? "#l=" + encodeURIComponent(selId) : location.pathname + location.search);
    }
    catch (e) { } }, [selId]);
    useEffect(() => { setVisible(12); }, [purpose, filters, q, sortKey]);
    const active = useMemo(() => list.filter((l) => l.status === "active"), [list]);
    const benchIdx = useMemo(() => buildBenchIndex(active), [active]);
    const filtered = useMemo(() => sortListings(applyFilters(active, purpose, filters, q), sortKey), [active, purpose, filters, q, sortKey]);
    const communities = useMemo(() => { const seen = {}, out = COMMUNITIES.slice(); out.forEach((c) => { seen[c.en] = 1; }); active.forEach((l) => { if (!seen[l.community]) {
        seen[l.community] = 1;
        out.push({ en: l.community, ar: l.community, emirate: l.emirate });
    } }); return out; }, [active]);
    const sel = selId ? list.find((l) => l.id === selId) : null;
    const hasDemo = active.some((l) => l.demo);
    const toggleFav = (id) => setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : f.concat([id])));
    const toggleCmp = (id) => setCmp((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 3 ? (showToast(t("max3")), c) : c.concat([id])));
    const favItems = list.filter((l) => favs.includes(l.id) && l.status === "active");
    const cmpItems = cmp.map((id) => list.find((l) => l.id === id)).filter(Boolean);
    const viewCommunity = (community, emirate, type, beds) => { setFilters(Object.assign({}, EMPTY_FILTERS, { emirate, community, types: type ? [type] : [], beds: beds === "" ? [] : [beds] })); setQ(""); setTab("home"); window.scrollTo(0, 0); };
    const fCount = activeFilterCount(filters);
    const quickTypes = ["apartment", "villa", "townhouse", "penthouse", "land"];
    const navTabs = [["home", Home, t("tabHome")], ["market", BarChart3, t("tabMarket")], ["map", MapIcon, t("tabMap")], ["fav", Heart, t("tabFav")]];
    const card = (l) => React.createElement(ListingCard, { key: l.id, l: l, bench: benchmark(l, benchIdx), isFav: favs.includes(l.id), onFav: toggleFav, onOpen: (x) => setSelId(x.id), cur: cur, unit: unit, lang: lang, t: t });
    return (React.createElement("div", { dir: dir, style: { background: C.surface, minHeight: "100vh" } },
        React.createElement("div", { className: "mx-auto max-w-3xl pb-32" },
            tab === "home" || tab === "market" || tab === "map" || tab === "fav" ? (React.createElement("div", { style: { background: `linear-gradient(160deg, ${C.navy}, ${C.primaryDark} 60%, ${C.primary})`, borderRadius: "0 0 26px 26px" }, className: "px-4 pt-4 pb-4" },
                React.createElement("div", { className: "flex items-center justify-between mb-3" },
                    React.createElement("div", null,
                        React.createElement("div", { className: "f-display font-extrabold text-xl", style: { color: "#fff" } }, lang === "ar" ? CFG.appNameAr : CFG.appNameEn),
                        React.createElement("div", { className: "f-body text-[11px]", style: { color: "rgba(255,255,255,0.75)" } }, L2(CFG.tagline, lang))),
                    React.createElement("div", { className: "flex items-center gap-2" },
                        React.createElement(LangToggle, { lang: lang, setLang: setLang, dark: true }),
                        React.createElement("button", { onClick: () => setSheet("settings"), className: "w-9 h-9 rounded-full flex items-center justify-center", style: { background: "rgba(255,255,255,0.16)" }, "aria-label": "settings" },
                            React.createElement(Settings, { size: 16, color: "#fff" })))),
                React.createElement(Segmented, { value: purpose, options: [["sale", t("buy")], ["rent", t("rent")]], onChange: setPurpose }),
                tab === "home" ? (React.createElement("div", { className: "flex items-center gap-2 mt-3 p-2", style: { background: "#fff", borderRadius: 14 } },
                    React.createElement(Search, { size: 16, color: C.sub, className: "mx-1" }),
                    React.createElement("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: t("search"), className: "flex-1 outline-none f-body text-sm bg-transparent min-w-0", style: { color: C.ink } }),
                    React.createElement("button", { onClick: () => setSheet("sort"), className: "w-9 h-9 rounded-lg flex items-center justify-center", style: { background: C.surface }, "aria-label": "sort" },
                        React.createElement(ArrowUpDown, { size: 15, color: C.primaryDark })),
                    React.createElement("button", { onClick: () => setSheet("filters"), className: "relative w-9 h-9 rounded-lg flex items-center justify-center", style: { background: C.accentSoft }, "aria-label": "filters" },
                        React.createElement(SlidersHorizontal, { size: 15, color: C.warn }),
                        fCount ? React.createElement("span", { className: "absolute -top-1 -end-1 w-4 h-4 rounded-full f-body text-[9px] font-bold flex items-center justify-center", style: { background: C.bad, color: "#fff" } }, fCount) : null))) : null)) : null,
            hasDemo ? React.createElement("div", { className: "mx-4 mt-3 px-3 py-2 f-body text-[11px] flex items-center gap-2", style: { background: C.warnSoft, color: C.warn, borderRadius: 10 } },
                React.createElement(AlertTriangle, { size: 13, color: C.warn }),
                t("demoBanner")) : null,
            error ? React.createElement("div", { className: "mx-4 mt-3 px-3 py-2 f-body text-[11px]", style: { background: C.badSoft, color: C.bad, borderRadius: 10 } }, error) : null,
            tab === "home" ? (React.createElement("div", { className: "px-4 pt-3" },
                React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar pb-2" },
                    React.createElement(Chip, { active: !filters.emirate, onClick: () => setFilters((f) => Object.assign({}, f, { emirate: "", community: "" })) }, t("all")),
                    EMIRATES.map((e) => React.createElement(Chip, { key: e, active: filters.emirate === e, onClick: () => setFilters((f) => Object.assign({}, f, { emirate: e, community: "" })) }, L2(EMIRATE_LABEL[e], lang))),
                    React.createElement("span", { style: { width: 1, background: C.line, flexShrink: 0 } }),
                    quickTypes.map((x) => React.createElement(Chip, { key: x, active: filters.types.length === 1 && filters.types[0] === x, onClick: () => setFilters((f) => Object.assign({}, f, { types: f.types.length === 1 && f.types[0] === x ? [] : [x] })) }, L2(TYPE_LABEL[x], lang)))),
                React.createElement("div", { className: "flex items-center justify-between my-2" },
                    React.createElement("span", { className: "f-display font-bold text-sm", style: { color: C.ink } },
                        filtered.length,
                        " ",
                        t("results")),
                    fCount ? React.createElement("button", { onClick: () => setFilters(EMPTY_FILTERS), className: "f-body text-xs", style: { color: C.bad } }, t("reset")) : null),
                !ready ? React.createElement(Empty, { icon: Building2, title: "\u2026" }) : list.length === 0 ? React.createElement(Empty, { icon: Inbox, title: t("emptyDb"), sub: t("emptyDbSub") }) : filtered.length === 0 ? React.createElement(Empty, { icon: Search, title: t("noResults"), sub: t("noResultsSub") }) : (React.createElement("div", { className: "grid gap-3 sm:grid-cols-2" }, filtered.slice(0, visible).map(card))),
                visible < filtered.length ? React.createElement("button", { onClick: () => setVisible((v) => v + 12), className: "w-full mt-4 py-3 f-body text-sm font-medium", style: { background: C.card, color: C.primary, borderRadius: 14, border: `1px solid ${C.line}` } },
                    t("loadMore"),
                    " (",
                    filtered.length - visible,
                    ")") : null)) : null,
            tab === "market" ? React.createElement(MarketTab, { list: active, purpose: purpose, cur: cur, unit: unit, lang: lang, t: t, onViewCommunity: viewCommunity }) : null,
            tab === "map" ? React.createElement(MapTab, { list: active, purpose: purpose, cur: cur, lang: lang, t: t, onViewCommunity: viewCommunity, onOpen: (l) => setSelId(l.id) }) : null,
            tab === "fav" ? (React.createElement("div", { className: "px-4 pt-4" }, favItems.length === 0 ? React.createElement(Empty, { icon: Heart, title: t("favEmpty"), sub: t("favEmptySub") }) : (React.createElement(React.Fragment, null,
                React.createElement("div", { className: "flex items-center justify-between mb-3" },
                    React.createElement("span", { className: "f-display font-bold text-sm", style: { color: C.ink } },
                        t("tabFav"),
                        " (",
                        favItems.length,
                        ")"),
                    React.createElement("button", { onClick: () => exportListingsXlsx(favItems, "saved-listings.xlsx"), className: "flex items-center gap-1 f-body text-xs px-3 py-1.5 rounded-full", style: { background: C.card, border: `1px solid ${C.line}`, color: C.primary } },
                        React.createElement(Download, { size: 13 }),
                        t("exportFav"))),
                React.createElement("div", { className: "grid gap-3 sm:grid-cols-2" }, favItems.map(card)))))) : null),
        cmp.length > 0 ? (React.createElement("div", { className: "fixed z-40 inset-x-0 flex justify-center", style: { bottom: 86 } },
            React.createElement("div", { className: "flex items-center gap-2 px-3 py-2 rise", style: { background: C.ink, borderRadius: 999, boxShadow: "0 8px 24px rgba(0,0,0,0.25)" } },
                React.createElement(Scale, { size: 15, color: "#fff" }),
                React.createElement("button", { onClick: () => setSheet("compare"), className: "f-display font-bold text-xs", style: { color: "#fff" } },
                    t("compare"),
                    " (",
                    cmp.length,
                    ")"),
                React.createElement("button", { onClick: () => setCmp([]), className: "f-body text-[11px]", style: { color: "rgba(255,255,255,0.7)" } }, t("clear"))))) : null,
        React.createElement("div", { className: "fixed bottom-3 inset-x-3 z-30 flex justify-center" },
            React.createElement("div", { className: "flex justify-around items-center w-full py-1.5 px-2", style: { maxWidth: 440, background: C.navy, borderRadius: 999, boxShadow: "0 10px 26px rgba(14,34,56,0.35)" } }, navTabs.map(([k, Ic, label]) => (React.createElement("button", { key: k, onClick: () => { setTab(k); window.scrollTo(0, 0); }, className: "flex flex-col items-center px-3 py-1.5 rounded-full", style: { background: tab === k ? "rgba(255,255,255,0.14)" : "transparent" } },
                React.createElement(Ic, { size: 19, color: tab === k ? C.accent : "rgba(255,255,255,0.6)" }),
                React.createElement("span", { className: "f-body text-[10px] mt-0.5", style: { color: tab === k ? "#fff" : "rgba(255,255,255,0.6)" } }, label)))))),
        sheet === "filters" ? React.createElement(FiltersSheet, { filters: filters, onApply: setFilters, onClose: () => setSheet(""), purpose: purpose, communities: communities, lang: lang, t: t }) : null,
        sheet === "sort" ? React.createElement(SortSheet, { value: sortKey, onPick: setSortKey, onClose: () => setSheet(""), t: t }) : null,
        sheet === "settings" ? React.createElement(SettingsSheet, { cur: cur, setCur: setCur, unit: unit, setUnit: setUnit, lang: lang, setLang: setLang, onClose: () => setSheet(""), t: t }) : null,
        sheet === "compare" ? React.createElement(CompareSheet, { items: cmpItems, onRemove: (id) => setCmp((c) => c.filter((x) => x !== id)), cur: cur, unit: unit, lang: lang, t: t, onClose: () => setSheet("") }) : null,
        sel ? React.createElement(ListingDetail, { l: sel, all: list, benchIdx: benchIdx, isFav: favs.includes(sel.id), onFav: toggleFav, inCmp: cmp.includes(sel.id), onCmp: toggleCmp, onOpen: (x) => setSelId(x.id), onClose: () => setSelId(""), onLead: setLeadFor, cur: cur, unit: unit, lang: lang, t: t, showToast: showToast }) : null,
        leadFor ? React.createElement(LeadSheet, { l: leadFor, onClose: () => setLeadFor(null), onSubmit: (lead) => leads.api.add(lead), lang: lang, t: t }) : null,
        React.createElement(Toast, { msg: toast })));
}
/* ============================== نموذج إضافة / تعديل إعلان ============================== */
const BLANK = { purpose: "sale", emirate: "dubai", community: "", building: "", type: "apartment", beds: 1, baths: 1, size: "", price: "", rentPeriod: "year", furnished: "", completion: "ready", title: "", titleAr: "", desc: "", amenities: "", images: "", permit: "", agentName: "", agency: "", phone: "", whatsapp: "", source: "agency", sourceRef: "", sourceUrl: "", lat: "", lng: "", status: "active" };
function listingToForm(l) {
    const a = l.agent || {};
    return Object.assign({}, BLANK, { purpose: l.purpose, emirate: l.emirate, community: l.community, building: l.building || "", type: l.type, beds: l.beds, baths: l.baths, size: l.size || "", price: l.price, rentPeriod: l.rentPeriod || "year", furnished: l.furnished || "", completion: l.completion || "", title: l.title || "", titleAr: l.titleAr || "", desc: l.desc || "", amenities: (l.amenities || []).join(", "), images: (l.images || []).join(", "), permit: l.permit || "", agentName: a.name || "", agency: a.agency || "", phone: a.phone || "", whatsapp: a.whatsapp || "", source: l.source, sourceRef: l.sourceRef || "", sourceUrl: l.sourceUrl || "", lat: l.lat == null ? "" : l.lat, lng: l.lng == null ? "" : l.lng, status: l.status });
}
function formToListing(f, initial) {
    const now = new Date().toISOString();
    const community = canonCommunity(f.community);
    const ci = communityInfo(community);
    const l = {
        id: initial ? initial.id : (f.sourceRef ? sanitizeId(f.source + "-" + f.sourceRef) : "m-" + Date.now().toString(36)),
        demo: false, source: f.source, sourceRef: String(f.sourceRef || "").trim(), sourceUrl: httpOnly(f.sourceUrl), purpose: f.purpose, emirate: f.emirate || (ci ? ci.emirate : "dubai"), community, building: f.building, type: f.type,
        beds: Number(f.beds) || 0, baths: Number(f.baths) || 1, size: Number(f.size) || 0, price: Number(f.price) || 0, rentPeriod: f.purpose === "rent" ? f.rentPeriod : null,
        furnished: f.purpose === "rent" ? f.furnished : "", completion: f.purpose === "sale" ? f.completion : "", title: f.title, titleAr: f.titleAr, desc: f.desc,
        amenities: splitList(f.amenities), images: splitList(f.images).filter((u) => /^https?:\/\//i.test(u)), permit: f.permit,
        agent: { name: f.agentName, agency: f.agency, phone: f.phone, whatsapp: f.whatsapp }, status: f.status, createdAt: initial ? initial.createdAt : now, updatedAt: now,
    };
    if (f.lat !== "" && f.lng !== "" && !isNaN(Number(f.lat)) && !isNaN(Number(f.lng))) {
        l.lat = Number(f.lat);
        l.lng = Number(f.lng);
    }
    if (!l.title)
        l.title = `${TYPE_LABEL[l.type].en} in ${l.community}`;
    return l;
}
function ListingForm({ initial, onSave, onCancel, lang, t }) {
    const [f, setF] = useState(initial ? listingToForm(initial) : BLANK);
    const [err, setErr] = useState("");
    const set = (k) => (e) => setF((o) => Object.assign({}, o, { [k]: e.target.value }));
    const opt = (obj, keys) => keys.map((k) => React.createElement("option", { key: k, value: k }, L2(obj[k], lang)));
    const submit = () => { if (!f.community.trim() || !(Number(f.price) > 0)) {
        setErr(t("required"));
        return;
    } onSave(formToListing(f, initial)); };
    const isLand = f.type === "land";
    return (React.createElement("div", null,
        React.createElement("datalist", { id: "comms" }, COMMUNITIES.map((c) => React.createElement("option", { key: c.en, value: c.en }))),
        React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            React.createElement(Field, { label: t("fPurpose") },
                React.createElement("select", { value: f.purpose, onChange: set("purpose"), style: inputStyle },
                    React.createElement("option", { value: "sale" }, t("buy")),
                    React.createElement("option", { value: "rent" }, t("rent")))),
            React.createElement(Field, { label: t("emirate") },
                React.createElement("select", { value: f.emirate, onChange: set("emirate"), style: inputStyle }, opt(EMIRATE_LABEL, EMIRATES))),
            React.createElement(Field, { label: t("community") + " *" },
                React.createElement("input", { list: "comms", value: f.community, onChange: set("community"), style: inputStyle })),
            React.createElement(Field, { label: t("fBuilding") },
                React.createElement("input", { value: f.building, onChange: set("building"), style: inputStyle })),
            React.createElement(Field, { label: t("type") },
                React.createElement("select", { value: f.type, onChange: set("type"), style: inputStyle }, opt(TYPE_LABEL, TYPES))),
            React.createElement(Field, { label: t("price") + " (AED) *" },
                React.createElement("input", { type: "number", value: f.price, onChange: set("price"), style: inputStyle })),
            f.purpose === "rent" ? React.createElement(Field, { label: t("fRentPeriod") },
                React.createElement("select", { value: f.rentPeriod, onChange: set("rentPeriod"), style: inputStyle },
                    React.createElement("option", { value: "year" }, t("year")),
                    React.createElement("option", { value: "month" }, t("month")))) : null,
            f.purpose === "rent" ? React.createElement(Field, { label: t("furnished") },
                React.createElement("select", { value: f.furnished, onChange: set("furnished"), style: inputStyle },
                    React.createElement("option", { value: "" }, "-"),
                    opt(FURN_LABEL, Object.keys(FURN_LABEL)))) : null,
            f.purpose === "sale" ? React.createElement(Field, { label: t("completion") },
                React.createElement("select", { value: f.completion, onChange: set("completion"), style: inputStyle },
                    React.createElement("option", { value: "" }, "-"),
                    opt(COMPLETION_LABEL, Object.keys(COMPLETION_LABEL)))) : null,
            !isLand ? React.createElement(Field, { label: t("beds") + " (0 = " + t("studio") + ")" },
                React.createElement("input", { type: "number", value: f.beds, onChange: set("beds"), style: inputStyle })) : null,
            !isLand ? React.createElement(Field, { label: t("baths") },
                React.createElement("input", { type: "number", value: f.baths, onChange: set("baths"), style: inputStyle })) : null,
            React.createElement(Field, { label: t("size") + " (sqft)" },
                React.createElement("input", { type: "number", value: f.size, onChange: set("size"), style: inputStyle })),
            React.createElement(Field, { label: t("permit") },
                React.createElement("input", { value: f.permit, onChange: set("permit"), style: inputStyle }))),
        React.createElement(Field, { label: t("fTitle") },
            React.createElement("input", { value: f.title, onChange: set("title"), style: inputStyle })),
        React.createElement(Field, { label: t("fTitleAr") },
            React.createElement("input", { value: f.titleAr, onChange: set("titleAr"), style: inputStyle })),
        React.createElement(Field, { label: t("fDesc") },
            React.createElement("textarea", { rows: 3, value: f.desc, onChange: set("desc"), style: inputStyle })),
        React.createElement(Field, { label: t("fAmenities") },
            React.createElement("input", { value: f.amenities, onChange: set("amenities"), style: inputStyle })),
        React.createElement(Field, { label: t("fImages") },
            React.createElement("input", { value: f.images, onChange: set("images"), style: inputStyle }),
            React.createElement("div", { className: "f-body text-[10px] mt-1", style: { color: C.warn } }, t("imagesNote"))),
        React.createElement("div", { className: "grid grid-cols-2 gap-3" },
            React.createElement(Field, { label: t("fAgent") },
                React.createElement("input", { value: f.agentName, onChange: set("agentName"), style: inputStyle })),
            React.createElement(Field, { label: t("fAgency") },
                React.createElement("input", { value: f.agency, onChange: set("agency"), style: inputStyle })),
            React.createElement(Field, { label: t("fPhone") },
                React.createElement("input", { value: f.phone, onChange: set("phone"), style: Object.assign({}, inputStyle, { direction: "ltr" }) })),
            React.createElement(Field, { label: t("fWa") },
                React.createElement("input", { value: f.whatsapp, onChange: set("whatsapp"), style: Object.assign({}, inputStyle, { direction: "ltr" }) })),
            React.createElement(Field, { label: t("source") },
                React.createElement("select", { value: f.source, onChange: set("source"), style: inputStyle }, opt(SOURCE_LABEL, SOURCES))),
            React.createElement(Field, { label: t("fSourceRef") },
                React.createElement("input", { value: f.sourceRef, onChange: set("sourceRef"), style: inputStyle })),
            React.createElement(Field, { label: "Lat" },
                React.createElement("input", { value: f.lat, onChange: set("lat"), style: inputStyle })),
            React.createElement(Field, { label: "Lng" },
                React.createElement("input", { value: f.lng, onChange: set("lng"), style: inputStyle }))),
        React.createElement(Field, { label: t("fSourceUrl") },
            React.createElement("input", { value: f.sourceUrl, onChange: set("sourceUrl"), style: Object.assign({}, inputStyle, { direction: "ltr" }) })),
        React.createElement(Field, { label: t("fStatus") },
            React.createElement("select", { value: f.status, onChange: set("status"), style: inputStyle },
                React.createElement("option", { value: "active" }, t("active")),
                React.createElement("option", { value: "hidden" }, t("hidden")),
                React.createElement("option", { value: "expired" }, t("expired")))),
        err ? React.createElement("div", { className: "f-body text-xs mb-3", style: { color: C.bad } }, err) : null,
        React.createElement("div", { className: "flex gap-2" },
            onCancel ? React.createElement("button", { onClick: onCancel, className: "flex-1 py-3 f-body text-sm", style: { background: C.surface, borderRadius: 14, border: `1px solid ${C.line}`, color: C.ink } }, t("cancel")) : null,
            React.createElement("button", { onClick: submit, className: "flex-[2] py-3 f-display font-bold text-sm", style: { background: C.primary, color: "#fff", borderRadius: 14 } }, t("save")))));
}
/* ============================== تبويبات الإدارة ============================== */
const statusColor = (s) => (s === "active" ? [C.goodSoft, C.good] : s === "hidden" ? [C.warnSoft, C.warn] : [C.badSoft, C.bad]);
function StatCard({ label, value, color }) {
    return (React.createElement("div", { className: "p-4", style: { background: C.card, borderRadius: 14, border: `1px solid ${C.line}` } },
        React.createElement("div", { className: "f-display font-extrabold text-2xl", style: { color: color || C.ink } }, value),
        React.createElement("div", { className: "f-body text-xs", style: { color: C.sub } }, label)));
}
function DashTab({ list, leads, api, showToast, lang, t }) {
    const stale = list.filter((l) => l.status === "active" && daysSince(l.updatedAt) > CFG.staleDays);
    const demo = list.filter((l) => l.demo);
    const count = (fn) => { const m = {}; list.forEach((l) => { const k = fn(l); m[k] = (m[k] || 0) + 1; }); return Object.keys(m).map((k) => [k, m[k]]).sort((a, b) => b[1] - a[1]); };
    const bySource = count((l) => l.source), byEm = count((l) => l.emirate);
    const med = (em, p) => median(list.filter((l) => l.status === "active" && l.emirate === em && l.purpose === p).map(ppsfOf).filter((v) => v != null));
    const bar = (rows, labelFn) => rows.map(([k, n]) => (React.createElement("div", { key: k, className: "flex items-center gap-2 mb-1.5" },
        React.createElement("div", { className: "w-28 f-body text-xs truncate", style: { color: C.sub } }, labelFn(k)),
        React.createElement("div", { className: "flex-1 h-2 rounded-full", style: { background: C.line } },
            React.createElement("div", { className: "h-2 rounded-full", style: { width: (n / rows[0][1]) * 100 + "%", background: C.primary } })),
        React.createElement("div", { className: "w-8 f-display font-bold text-xs", style: { color: C.ink } }, n))));
    return (React.createElement("div", null,
        React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5" },
            React.createElement(StatCard, { label: t("total"), value: list.length }),
            React.createElement(StatCard, { label: t("active"), value: list.filter((l) => l.status === "active").length, color: C.good }),
            React.createElement(StatCard, { label: t("hidden") + " / " + t("expired"), value: list.filter((l) => l.status !== "active").length, color: C.warn }),
            React.createElement(StatCard, { label: t("leads") + " (" + t("leadNew") + ")", value: leads.filter((x) => x.status === "new").length, color: C.primary })),
        React.createElement("div", { className: "grid sm:grid-cols-2 gap-4 mb-5" },
            React.createElement("div", { className: "p-4", style: { background: C.card, borderRadius: 14, border: `1px solid ${C.line}` } },
                React.createElement("div", { className: "f-display font-bold text-sm mb-3", style: { color: C.ink } }, t("bySource")),
                bySource.length ? bar(bySource, (k) => L2(SOURCE_LABEL[k] || SOURCE_LABEL.other, lang)) : "-"),
            React.createElement("div", { className: "p-4", style: { background: C.card, borderRadius: 14, border: `1px solid ${C.line}` } },
                React.createElement("div", { className: "f-display font-bold text-sm mb-3", style: { color: C.ink } }, t("byEmirate")),
                byEm.length ? bar(byEm, (k) => L2(EMIRATE_LABEL[k] || { ar: k, en: k }, lang)) : "-",
                React.createElement("div", { className: "f-body text-[11px] mt-3", style: { color: C.sub } }, EMIRATES.map((e) => { const s = med(e, "sale"), r = med(e, "rent"); return React.createElement("div", { key: e },
                    L2(EMIRATE_LABEL[e], lang),
                    ": ",
                    s ? fmtPPU(s, "AED", "sqft", lang) : "-",
                    " \u00B7 ",
                    r ? fmtPPU(r, "AED", "sqft", lang) : "-"); })))),
        React.createElement("div", { className: "flex flex-wrap gap-2" },
            demo.length ? React.createElement("button", { onClick: () => { if (window.confirm(t("confirmDelete"))) {
                    api.remove(demo.map((l) => l.id));
                    showToast(t("deleted"));
                } }, className: "px-4 py-2.5 f-body text-xs font-medium", style: { background: C.badSoft, color: C.bad, borderRadius: 12 } },
                t("deleteDemo"),
                " (",
                demo.length,
                ")")
                : React.createElement("button", { onClick: () => { api.upsertMany(DEMO_LISTINGS); showToast(t("saved")); }, className: "px-4 py-2.5 f-body text-xs font-medium", style: { background: C.surface, color: C.ink, borderRadius: 12, border: `1px solid ${C.line}` } }, t("loadDemo")),
            stale.length ? React.createElement("button", { onClick: () => { api.setStatus(stale.map((l) => l.id), "expired"); showToast(t("updatedMsg")); }, className: "px-4 py-2.5 f-body text-xs font-medium", style: { background: C.warnSoft, color: C.warn, borderRadius: 12 } },
                t("expireStale"),
                " (",
                stale.length,
                ")") : null)));
}
function ListingsTab({ list, api, showToast, lang, t }) {
    const [q, setQ] = useState(""), [st, setSt] = useState(""), [src, setSrc] = useState(""), [pur, setPur] = useState(""), [sel, setSel] = useState([]), [edit, setEdit] = useState(null), [limit, setLimit] = useState(30);
    const rows = useMemo(() => { const nq = normKey(q); return sortListings(list.filter((l) => (!st || l.status === st) && (!src || l.source === src) && (!pur || l.purpose === pur) && (!nq || normKey([l.title, l.community, l.building, l.sourceRef, l.id, l.permit].join(" ")).includes(nq))), "new"); }, [list, q, st, src, pur]);
    const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.concat([id])));
    const bulk = (status) => { api.setStatus(sel, status); setSel([]); showToast(t("updatedMsg")); };
    const del = (ids) => { if (window.confirm(t("confirmDelete"))) {
        api.remove(ids);
        setSel([]);
        showToast(t("deleted"));
    } };
    return (React.createElement("div", null,
        React.createElement("div", { className: "grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3" },
            React.createElement("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: t("search"), style: Object.assign({}, inputStyle, { gridColumn: "span 2" }) }),
            React.createElement("select", { value: st, onChange: (e) => setSt(e.target.value), style: inputStyle },
                React.createElement("option", { value: "" },
                    t("fStatus"),
                    ": ",
                    t("all")),
                React.createElement("option", { value: "active" }, t("active")),
                React.createElement("option", { value: "hidden" }, t("hidden")),
                React.createElement("option", { value: "expired" }, t("expired"))),
            React.createElement("select", { value: src, onChange: (e) => setSrc(e.target.value), style: inputStyle },
                React.createElement("option", { value: "" },
                    t("source"),
                    ": ",
                    t("all")),
                SOURCES.map((s) => React.createElement("option", { key: s, value: s }, L2(SOURCE_LABEL[s], lang)))),
            React.createElement("select", { value: pur, onChange: (e) => setPur(e.target.value), style: inputStyle },
                React.createElement("option", { value: "" },
                    t("fPurpose"),
                    ": ",
                    t("all")),
                React.createElement("option", { value: "sale" }, t("buy")),
                React.createElement("option", { value: "rent" }, t("rent")))),
        React.createElement("div", { className: "flex flex-wrap items-center gap-2 mb-3 f-body text-xs" },
            React.createElement("button", { onClick: () => setSel(rows.map((l) => l.id)), className: "px-3 py-1.5 rounded-full", style: { background: C.card, border: `1px solid ${C.line}`, color: C.ink } },
                t("selectAll"),
                " (",
                rows.length,
                ")"),
            sel.length ? (React.createElement(React.Fragment, null,
                React.createElement("span", { style: { color: C.sub } },
                    sel.length,
                    " ",
                    t("selected")),
                React.createElement("button", { onClick: () => bulk("hidden"), className: "px-3 py-1.5 rounded-full", style: { background: C.warnSoft, color: C.warn } }, t("hide")),
                React.createElement("button", { onClick: () => bulk("active"), className: "px-3 py-1.5 rounded-full", style: { background: C.goodSoft, color: C.good } }, t("show")),
                React.createElement("button", { onClick: () => bulk("expired"), className: "px-3 py-1.5 rounded-full", style: { background: C.surface, color: C.ink, border: `1px solid ${C.line}` } }, t("expired")),
                React.createElement("button", { onClick: () => del(sel), className: "px-3 py-1.5 rounded-full", style: { background: C.badSoft, color: C.bad } }, t("del")))) : null),
        rows.length === 0 ? React.createElement(Empty, { icon: Inbox, title: t("noResults") }) : rows.slice(0, limit).map((l) => {
            const [bg, fg] = statusColor(l.status), age = daysSince(l.updatedAt);
            return (React.createElement("div", { key: l.id, className: "flex items-center gap-3 p-3 mb-2", style: { background: sel.includes(l.id) ? C.primarySoft : C.card, borderRadius: 12, border: `1px solid ${C.line}` } },
                React.createElement("input", { type: "checkbox", checked: sel.includes(l.id), onChange: () => toggle(l.id) }),
                React.createElement("div", { className: "flex-1 min-w-0" },
                    React.createElement("div", { className: "f-display font-bold text-xs truncate", style: { color: C.ink } }, listingTitle(l, lang)),
                    React.createElement("div", { className: "f-body text-[11px] truncate", style: { color: C.sub } },
                        fmtMoney(l.price, "AED", "en"),
                        " \u00B7 ",
                        communityLabel(l.community, lang),
                        " \u00B7 ",
                        L2(SOURCE_LABEL[l.source] || SOURCE_LABEL.other, lang),
                        " \u00B7 ",
                        age,
                        "d",
                        l.demo ? " · " + t("demoTag") : "")),
                React.createElement("span", { className: "f-body text-[10px] font-semibold px-2 py-1 rounded-full flex-shrink-0", style: { background: bg, color: fg } }, t(l.status === "active" ? "active" : l.status)),
                React.createElement("button", { onClick: () => setEdit(l), "aria-label": "edit" },
                    React.createElement(Pencil, { size: 15, color: C.sub })),
                React.createElement("button", { onClick: () => { api.setStatus([l.id], l.status === "active" ? "hidden" : "active"); }, "aria-label": "toggle" }, l.status === "active" ? React.createElement(EyeOff, { size: 15, color: C.sub }) : React.createElement(Eye, { size: 15, color: C.good })),
                React.createElement("button", { onClick: () => del([l.id]), "aria-label": "delete" },
                    React.createElement(Trash2, { size: 15, color: C.bad }))));
        }),
        rows.length > limit ? React.createElement("button", { onClick: () => setLimit((n) => n + 30), className: "w-full mt-2 py-3 f-body text-sm", style: { background: C.card, borderRadius: 12, border: `1px solid ${C.line}`, color: C.primary } }, t("loadMore")) : null,
        edit ? React.createElement(Sheet, { title: t("edit"), onClose: () => setEdit(null), wide: true },
            React.createElement(ListingForm, { initial: edit, lang: lang, t: t, onCancel: () => setEdit(null), onSave: (l) => { api.upsertMany([l]); setEdit(null); showToast(t("saved")); } })) : null));
}
function ImportTab({ list, api, showToast, lang, t }) {
    const [mode, setMode] = useState("merge"), [res, setRes] = useState(null), [busy, setBusy] = useState(false);
    const fileRef = useRef(null);
    const onFile = async (e) => {
        const file = e.target.files[0];
        e.target.value = "";
        if (!file)
            return;
        try {
            const rows = await readRowsFromFile(file);
            if (!rows.length) {
                showToast(t("importFail"));
                return;
            }
            setRes(normalizeRows(rows));
        }
        catch (err) {
            console.error(err);
            showToast(t("importFail"));
        }
    };
    const plan = res ? planImport(res.valid, list, mode) : null;
    const run = async () => {
        setBusy(true);
        try {
            await api.applyPatch(buildImportPatch(plan, list));
            showToast(t("importDone"));
            setRes(null);
        }
        catch (err) {
            console.error(err);
            showToast(t("sendFail"));
        }
        setBusy(false);
    };
    const Btn = ({ onClick, icon: Ic, children, primary }) => (React.createElement("button", { onClick: onClick, className: "flex items-center justify-center gap-2 px-4 py-3 f-display font-bold text-sm", style: { background: primary ? C.primary : C.card, color: primary ? "#fff" : C.primary, borderRadius: 14, border: `1px solid ${primary ? C.primary : C.line}` } },
        React.createElement(Ic, { size: 16 }),
        children));
    return (React.createElement("div", null,
        React.createElement("div", { className: "p-4 mb-4", style: { background: C.accentSoft, borderRadius: 14 } },
            React.createElement("div", { className: "f-body text-xs leading-5", style: { color: C.warn } }, t("legalNote"))),
        React.createElement("div", { className: "f-body text-xs mb-4", style: { color: C.sub } }, t("importHelp")),
        React.createElement("div", { className: "flex flex-wrap gap-2 mb-5" },
            React.createElement(Btn, { onClick: downloadTemplate, icon: Download }, t("downloadTemplate")),
            React.createElement(Btn, { onClick: () => exportListingsXlsx(list, "all-listings.xlsx"), icon: FileSpreadsheet }, t("exportAll")),
            React.createElement("input", { ref: fileRef, type: "file", accept: ".xlsx,.xls,.csv", onChange: onFile, className: "hidden" }),
            React.createElement(Btn, { onClick: () => fileRef.current && fileRef.current.click(), icon: Upload, primary: true }, t("chooseFile"))),
        res ? (React.createElement("div", { className: "p-4", style: { background: C.card, borderRadius: 14, border: `1px solid ${C.primary}` } },
            React.createElement("div", { className: "f-display font-bold text-sm mb-3", style: { color: C.ink } }, t("preview")),
            [["merge", "modeMerge"], ["sources", "modeSources"], ["all", "modeAll"]].map(([k, lab]) => (React.createElement("label", { key: k, className: "flex items-center gap-2 mb-2 f-body text-xs", style: { color: C.ink } },
                React.createElement("input", { type: "radio", name: "mode", checked: mode === k, onChange: () => setMode(k) }),
                t(lab)))),
            React.createElement("div", { className: "grid grid-cols-3 gap-2 my-3 text-center" },
                React.createElement(StatCard, { label: t("willAdd"), value: plan.add.length, color: C.good }),
                React.createElement(StatCard, { label: t("willUpdate"), value: plan.upd.length, color: C.primary }),
                React.createElement(StatCard, { label: t("willRemove"), value: plan.toRemove.length, color: C.bad })),
            res.errors.length ? React.createElement("div", { className: "mb-3 p-3 f-body text-[11px]", style: { background: C.badSoft, color: C.bad, borderRadius: 10 } },
                React.createElement("b", null,
                    res.errors.length,
                    " ",
                    t("rowErrors")),
                res.errors.slice(0, 6).map((er, i) => React.createElement("div", { key: i },
                    "#",
                    er.row,
                    ": ",
                    er.msg))) : null,
            React.createElement("div", { className: "flex gap-2" },
                React.createElement("button", { onClick: () => setRes(null), className: "flex-1 py-3 f-body text-sm", style: { background: C.surface, borderRadius: 12, color: C.ink } }, t("cancel")),
                React.createElement("button", { disabled: busy || !res.valid.length, onClick: () => { if (mode !== "merge" && plan.toRemove.length && !window.confirm(t("confirmDelete")))
                        return; run(); }, className: "flex-[2] py-3 f-display font-bold text-sm", style: { background: C.primary, color: "#fff", borderRadius: 12, opacity: busy ? 0.6 : 1 } }, t("confirmImport"))))) : null));
}
function LeadsTab({ leads, api, showToast, lang, t }) {
    if (!leads.length)
        return React.createElement(Empty, { icon: Inbox, title: t("leadsEmpty") });
    const labels = { new: t("leadNew"), contacted: t("leadContacted"), closed: t("leadClosed") };
    return (React.createElement("div", null, leads.map((x) => (React.createElement("div", { key: x.id, className: "p-3 mb-2", style: { background: C.card, borderRadius: 12, border: `1px solid ${C.line}` } },
        React.createElement("div", { className: "flex items-center justify-between gap-2" },
            React.createElement("div", { className: "f-display font-bold text-sm", style: { color: C.ink } }, x.name),
            React.createElement("select", { value: x.status || "new", onChange: (e) => api.setStatus(x.id, e.target.value), className: "f-body text-[11px] px-2 py-1", style: { borderRadius: 8, border: `1px solid ${C.line}` } }, Object.keys(labels).map((k) => React.createElement("option", { key: k, value: k }, labels[k])))),
        React.createElement("div", { className: "f-body text-xs mt-1", style: { color: C.sub, direction: "ltr", textAlign: lang === "ar" ? "right" : "left" } },
            x.phone,
            x.email ? " · " + x.email : ""),
        React.createElement("div", { className: "f-body text-xs mt-1", style: { color: C.ink } },
            x.listingTitle,
            " (",
            x.listingRef,
            ")",
            x.prefDate ? " · " + x.prefDate : ""),
        x.message ? React.createElement("div", { className: "f-body text-xs mt-1 p-2", style: { background: C.surface, borderRadius: 8, color: C.sub } }, x.message) : null,
        React.createElement("div", { className: "flex gap-2 mt-2" },
            React.createElement("a", { href: waUrl(x.phone, (lang === "ar" ? "مرحباً " : "Hello ") + x.name + "، " + (lang === "ar" ? "بخصوص طلبك: " : "regarding your request: ") + x.listingTitle), target: "_blank", rel: "noreferrer", className: "flex items-center gap-1 f-body text-[11px] px-3 py-1.5 rounded-full", style: { background: "#25D366", color: "#fff" } },
                React.createElement(MessageCircle, { size: 12, fill: "#fff" }),
                t("reply")),
            React.createElement("button", { onClick: () => { if (window.confirm(t("confirmDelete"))) {
                    api.remove(x.id);
                    showToast(t("deleted"));
                } }, className: "flex items-center gap-1 f-body text-[11px] px-3 py-1.5 rounded-full", style: { background: C.badSoft, color: C.bad } },
                React.createElement(Trash2, { size: 12 }),
                t("del"))))))));
}
/* ============================== الدخول والتطبيق ============================== */
function LoginScreen({ auth, lang, setLang, t }) {
    const [a, setA] = useState(""), [b, setB] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
    const go = async () => { setBusy(true); setErr(""); const ok = await auth.signIn(a, b); setBusy(false); if (!ok)
        setErr(t("loginFail")); };
    const local = auth.mode === "local";
    return (React.createElement("div", { className: "min-h-screen flex items-center justify-center p-5", style: { background: C.navy } },
        React.createElement("div", { className: "w-full", style: { maxWidth: 380 } },
            React.createElement("div", { className: "flex justify-end mb-3" },
                React.createElement(LangToggle, { lang: lang, setLang: setLang, dark: true })),
            React.createElement("div", { className: "p-6", style: { background: C.card, borderRadius: 22 } },
                React.createElement("div", { className: "w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3", style: { background: C.primarySoft } },
                    React.createElement(Lock, { size: 24, color: C.primary })),
                React.createElement("div", { className: "f-display font-extrabold text-lg text-center mb-4", style: { color: C.ink } },
                    t("adminTitle"),
                    " \u00B7 ",
                    lang === "ar" ? CFG.appNameAr : CFG.appNameEn),
                local ? React.createElement(Field, { label: t("pin") },
                    React.createElement("input", { type: "password", value: a, onChange: (e) => setA(e.target.value), onKeyDown: (e) => e.key === "Enter" && go(), style: inputStyle }))
                    : (React.createElement(React.Fragment, null,
                        React.createElement(Field, { label: t("email") },
                            React.createElement("input", { type: "email", value: a, onChange: (e) => setA(e.target.value), style: Object.assign({}, inputStyle, { direction: "ltr" }) })),
                        React.createElement(Field, { label: t("password") },
                            React.createElement("input", { type: "password", value: b, onChange: (e) => setB(e.target.value), onKeyDown: (e) => e.key === "Enter" && go(), style: Object.assign({}, inputStyle, { direction: "ltr" }) })))),
                err ? React.createElement("div", { className: "f-body text-xs mb-3", style: { color: C.bad } }, err) : null,
                auth.user && !auth.isAdmin ? React.createElement("div", { className: "f-body text-xs mb-3", style: { color: C.bad } }, t("notAdmin")) : null,
                React.createElement("button", { disabled: busy, onClick: go, className: "w-full py-3 f-display font-bold text-sm", style: { background: C.primary, color: "#fff", borderRadius: 14 } }, t("login")),
                local ? React.createElement("div", { className: "f-body text-[11px] mt-4 p-3", style: { background: C.warnSoft, color: C.warn, borderRadius: 10 } },
                    t("localMode"),
                    CFG.adminPin === "1234" ? React.createElement("div", { className: "mt-1" }, t("weakPin")) : null) : null))));
}
function AdminPanel({ auth, lang, setLang, t }) {
    const [tab, setTab] = useState("dash"), [toast, showToast] = useToast();
    const { list, ready, error, api } = useListings();
    const leads = useLeads(true);
    const tabs = [["dash", t("dash")], ["listings", t("listings") + " (" + list.length + ")"], ["add", t("addListing")], ["io", t("importExport")], ["leads", t("leads") + " (" + leads.list.filter((x) => x.status === "new").length + ")"]];
    return (React.createElement("div", { style: { background: C.surface, minHeight: "100vh" } },
        React.createElement("div", { style: { background: C.navy }, className: "px-4 py-3 flex items-center justify-between" },
            React.createElement("div", { className: "f-display font-extrabold text-base", style: { color: "#fff" } },
                t("adminTitle"),
                " \u00B7 ",
                lang === "ar" ? CFG.appNameAr : CFG.appNameEn),
            React.createElement("div", { className: "flex items-center gap-2" },
                React.createElement(LangToggle, { lang: lang, setLang: setLang, dark: true }),
                React.createElement("button", { onClick: auth.signOut, className: "flex items-center gap-1 f-body text-xs px-3 py-1.5 rounded-full", style: { background: "rgba(255,255,255,0.16)", color: "#fff" } },
                    React.createElement(LogOut, { size: 13 }),
                    t("logout")))),
        React.createElement("div", { className: "mx-auto max-w-5xl px-4 py-4" },
            auth.mode === "local" ? React.createElement("div", { className: "f-body text-[11px] mb-3 p-2.5", style: { background: C.warnSoft, color: C.warn, borderRadius: 10 } }, t("localMode")) : null,
            error ? React.createElement("div", { className: "f-body text-[11px] mb-3 p-2.5", style: { background: C.badSoft, color: C.bad, borderRadius: 10 } }, error) : null,
            React.createElement("div", { className: "flex gap-2 overflow-x-auto no-scrollbar pb-3" }, tabs.map(([k, lab]) => React.createElement(Chip, { key: k, active: tab === k, onClick: () => setTab(k) }, lab))),
            !ready ? React.createElement(Empty, { icon: Building2, title: "\u2026" }) : tab === "dash" ? React.createElement(DashTab, { list: list, leads: leads.list, api: api, showToast: showToast, lang: lang, t: t })
                : tab === "listings" ? React.createElement(ListingsTab, { list: list, api: api, showToast: showToast, lang: lang, t: t })
                    : tab === "add" ? React.createElement("div", { className: "p-4", style: { background: C.card, borderRadius: 16, border: `1px solid ${C.line}` } },
                        React.createElement(ListingForm, { key: list.length, lang: lang, t: t, onSave: (l) => { api.upsertMany([l]); showToast(t("saved")); setTab("listings"); } }))
                        : tab === "io" ? React.createElement(ImportTab, { list: list, api: api, showToast: showToast, lang: lang, t: t })
                            : React.createElement(LeadsTab, { leads: leads.list, api: leads.api, showToast: showToast, lang: lang, t: t })),
        React.createElement(Toast, { msg: toast })));
}
function AdminApp() {
    const [lang, setLang] = usePersistent("qeema_lang", "ar");
    const auth = useAdminAuth();
    const t = useT(lang);
    useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === "en" ? "ltr" : "rtl"; }, [lang]);
    if (!auth.ready)
        return React.createElement("div", { className: "min-h-screen flex items-center justify-center", style: { background: C.navy, color: "#fff" } }, "\u2026");
    if (!auth.isAdmin)
        return React.createElement(LoginScreen, { auth: auth, lang: lang, setLang: setLang, t: t });
    return React.createElement(AdminPanel, { auth: auth, lang: lang, setLang: setLang, t: t });
}
if (typeof window !== "undefined")
    window.QEEMA = { normalizeRows, planImport, buildImportPatch, communityStats, benchmark, buildBenchIndex, applyFilters, sortListings, formToListing, listingToForm, normKey, communityInfo, ppsfOf, annual, fmtMoney, fmtShort, DEMO_LISTINGS, S, ListingForm, MarketTab, MapTab, ListingDetail, ListingCard, LeadSheet, DashTab, ListingsTab, ImportTab, LeadsTab, LoginScreen, FiltersSheet, CompareSheet };
