/* ============================================================================
 * GeoRadar Native Built-In Multi-Language Engine (Zero Google Translate Widget)
 * Supports 25 World Languages — Instant 0ms Switch, Zero External Dependencies
 * ============================================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'gmaps_manual_lang_override';
  const RTL_LANGS = new Set(['ar', 'ur', 'fa']);

  const LANG_OPTIONS = [
    { code: 'ar', label: 'العربية (Arabic)' },
    { code: 'en', label: 'English' },
    { code: 'fr', label: 'Français' },
    { code: 'tr', label: 'Türkçe' },
    { code: 'es', label: 'Español' },
    { code: 'de', label: 'Deutsch' },
    { code: 'it', label: 'Italiano' },
    { code: 'pt', label: 'Português' },
    { code: 'ru', label: 'Русский' },
    { code: 'fa', label: 'فارسی (Persian)' },
    { code: 'ur', label: 'اردو (Urdu)' },
    { code: 'hi', label: 'हिन्दी (Hindi)' },
    { code: 'bn', label: 'বাংলা (Bengali)' },
    { code: 'id', label: 'Bahasa Indonesia' },
    { code: 'ms', label: 'Bahasa Melayu' },
    { code: 'zh-CN', label: '中文 (Chinese)' },
    { code: 'ja', label: '日本語 (Japanese)' },
    { code: 'ko', label: '한국어 (Korean)' },
    { code: 'nl', label: 'Nederlands' },
    { code: 'pl', label: 'Polski' },
    { code: 'uk', label: 'Українська' },
    { code: 'sw', label: 'Kiswahili' },
    { code: 'so', label: 'Soomaali' },
    { code: 'am', label: 'አማርኛ (Amharic)' },
    { code: 'vi', label: 'Tiếng Việt' }
  ];

  // Compact multi-language dictionary (Arabic source -> 24 target languages)
  const DICT = {
    'رجوع': { en:'Back', fr:'Retour', tr:'Geri', es:'Volver', de:'Zurück', it:'Indietro', pt:'Voltar', ru:'Назад', fa:'بازگشت', ur:'واپس', hi:'वापस', bn:'ফিরে যান', id:'Kembali', ms:'Kembali', 'zh-CN':'返回', ja:'戻る', ko:'뒤로', nl:'Terug', pl:'Wstecz', uk:'Назад', sw:'Rudi', so:'Noqo', am:'ተመለስ', vi:'Quay lại' },
    'البحث': { en:'Search', fr:'Recherche', tr:'Arama', es:'Buscar', de:'Suche', it:'Cerca', pt:'Buscar', ru:'Поиск', fa:'جستجو', ur:'تلاش', hi:'खोजें', bn:'খুঁজুন', id:'Cari', ms:'Cari', 'zh-CN':'搜索', ja:'検索', ko:'검색', nl:'Zoeken', pl:'Szukaj', uk:'Пошук', sw:'Tafuta', so:'Raadi', am:'ፈልግ', vi:'Tìm kiếm' },
    'النتائج': { en:'Results', fr:'Résultats', tr:'Sonuçlar', es:'Resultados', de:'Ergebnisse', it:'Risultati', pt:'Resultados', ru:'Результаты', fa:'نتایج', ur:'نتائج', hi:'परिणाम', bn:'ফলাফল', id:'Hasil', ms:'Keputusan', 'zh-CN':'结果', ja:'結果', ko:'결과', nl:'Resultaten', pl:'Wyniki', uk:'Результати', sw:'Matokeo', so:'Natiijooyin', am:'ውጤቶች', vi:'Kết quả' },
    'الخريطة': { en:'Map', fr:'Carte', tr:'Harita', es:'Mapa', de:'Karte', it:'Mappa', pt:'Mapa', ru:'Карта', fa:'نقشه', ur:'نقشہ', hi:'मानचित्र', bn:'মানচিত্র', id:'Peta', ms:'Peta', 'zh-CN':'地图', ja:'地図', ko:'지도', nl:'Kaart', pl:'Mapa', uk:'Карта', sw:'Ramani', so:'Khariidad', am:'ካርታ', vi:'Bản đồ' },
    'المواقع:': { en:'Places:', fr:'Lieux :', tr:'Yerler:', es:'Lugares:', de:'Orte:', it:'Luoghi:', pt:'Locais:', ru:'Места:', fa:'مکان‌ها:', ur:'مقامات:', hi:'स्थान:', bn:'স্থান:', id:'Lokasi:', ms:'Lokasi:', 'zh-CN':'地点:', ja:'場所:', ko:'장소:', nl:'Plaatsen:', pl:'Miejsca:', uk:'Місця:', sw:'Maeneo:', so:'Goobo:', am:'ቦታዎች:', vi:'Địa điểm:' },
    'الأرقام:': { en:'Phones:', fr:'Tél. :', tr:'Telefon:', es:'Teléfonos:', de:'Telefone:', it:'Telefoni:', pt:'Telefones:', ru:'Телефоны:', fa:'شماره‌ها:', ur:'نمبرز:', hi:'फ़ोन:', bn:'ফোন:', id:'Nomor:', ms:'Telefon:', 'zh-CN':'电话:', ja:'電話:', ko:'전화:', nl:'Telefoons:', pl:'Telefony:', uk:'Телефони:', sw:'Simu:', so:'Lambaro:', am:'ስልኮች:', vi:'Số ĐT:' },
    'القائمة': { en:'Menu', fr:'Menu', tr:'Menü', es:'Menú', de:'Menü', it:'Menu', pt:'Menu', ru:'Меню', fa:'منو', ur:'مینو', hi:'मेनू', bn:'মেনু', id:'Menu', ms:'Menu', 'zh-CN':'菜单', ja:'メニュー', ko:'메뉴', nl:'Menu', pl:'Menu', uk:'Меню', sw:'Menyu', so:'Liiska', am:'ዝርዝር', vi:'Menu' },
    'أدوات': { en:'Tools', fr:'Outils', tr:'Araçlar', es:'Herramientas', de:'Werkzeuge', it:'Strumenti', pt:'Ferramentas', ru:'Инструменты', fa:'ابزارها', ur:'ٹولز', hi:'टूल्स', bn:'টুলস', id:'Alat', ms:'Alatan', 'zh-CN':'工具', ja:'ツール', ko:'도구', nl:'Hulpmiddelen', pl:'Narzędzia', uk:'Інструменти', sw:'Zana', so:'Qalabka', am:'መሳሪያዎች', vi:'Công cụ' },
    'البحث والمسح': { en:'Search & Scan', fr:'Recherche & Scan', tr:'Arama ve Tarama', es:'Buscar y Escanear', de:'Suchen & Scannen', it:'Cerca e Scansiona', pt:'Buscar e Escanear', ru:'Поиск и скан', fa:'جستجو و اسکن', ur:'تلاش اور اسکین', hi:'खोज और स्कैन', bn:'খোঁজ ও স্ক্যান', id:'Cari & Pindai', ms:'Cari & Imbas', 'zh-CN':'搜索与扫描', ja:'検索とスキャン', ko:'검색 및 스캔', nl:'Zoeken & Scannen', pl:'Szukaj i Skanuj', uk:'Пошук і скан', sw:'Tafuta & Changanua', so:'Raadi & Baadh', am:'ፍለጋ እና ቅኝት', vi:'Tìm & Quét' },
    'الخريطة التفاعلية': { en:'Interactive Map', fr:'Carte interactive', tr:'Etkileşimli Harita', es:'Mapa interactivo', de:'Interaktive Karte', it:'Mappa interattiva', pt:'Mapa interativo', ru:'Интерактивная карта', fa:'نقشه تعاملی', ur:'انٹرایکٹو نقشہ', hi:'इंटरैक्टिव मैप', bn:'ইন্টারেক্টিভ ম্যাপ', id:'Peta Interaktif', ms:'Peta Interaktif', 'zh-CN':'交互地图', ja:'対話型マップ', ko:'인터랙티브 지도', nl:'Interactieve kaart', pl:'Mapa interaktywna', uk:'Інтерактивна карта', sw:'Ramani Hai', so:'Khariidad', am:'በይነተገናኝ ካርታ', vi:'Bản đồ tương tác' },
    'النتائج والجدول': { en:'Results & Table', fr:'Résultats & Tableau', tr:'Sonuçlar ve Tablo', es:'Resultados y Tabla', de:'Ergebnisse & Tabelle', it:'Risultati e Tabella', pt:'Resultados e Tabela', ru:'Результаты и таблица', fa:'نتایج و جدول', ur:'نتائج اور ٹیبل', hi:'परिणाम और तालिका', bn:'ফলাফল ও টেবিল', id:'Hasil & Tabel', ms:'Keputusan & Jadual', 'zh-CN':'结果与表格', ja:'結果とテーブル', ko:'결과 및 표', nl:'Resultaten & Tabel', pl:'Wyniki i Tabela', uk:'Результати і таблиця', sw:'Matokeo & Jedwali', so:'Natiijooyin & Jadwal', am:'ውጤቶች እና ሰንጠረዥ', vi:'Kết quả & Bảng' },
    'التصدير والملفات': { en:'Export & Files', fr:'Export & Fichiers', tr:'Dışa Aktar', es:'Exportar y Archivos', de:'Export & Dateien', it:'Esporta e File', pt:'Exportar e Arquivos', ru:'Экспорт и файлы', fa:'خروجی و فایل‌ها', ur:'ایکسپورٹ اور فائلیں', hi:'निर्यात और फ़ाइलें', bn:'এক্সপোর্ট ও ফাইল', id:'Ekspor & File', ms:'Eksport & Fail', 'zh-CN':'导出与文件', ja:'エクスポート', ko:'내보내기 및 파일', nl:'Export & Bestanden', pl:'Eksport i Pliki', uk:'Експорт і файли', sw:'Hamisha & Faili', so:'Dhoofi & Faylal', am:'ላክ እና ፋይሎች', vi:'Xuất & Tệp' },
    'مشاريعي المحفوظة': { en:'Saved Projects', fr:'Projets enregistrés', tr:'Kayıtlı Projeler', es:'Proyectos guardados', de:'Gespeicherte Projekte', it:'Progetti salvati', pt:'Projetos salvos', ru:'Сохранённые проекты', fa:'پروژه‌های ذخیره شده', ur:'محفوظ پروجیکٹس', hi:'सहेजे गए प्रोजेक्ट', bn:'সংরক্ষিত প্রজেক্ট', id:'Proyek Tersimpan', ms:'Projek Disimpan', 'zh-CN':'已保存项目', ja:'保存済みプロジェクト', ko:'저장된 프로젝트', nl:'Opgeslagen projecten', pl:'Zapisane projekty', uk:'Збережені проєкти', sw:'Miradi Iliyohifadhiwa', so:'Mashaariicda Kaydsan', am:'የተቀመጡ ፕሮጀክቶች', vi:'Dự án đã lưu' },
    'إعدادات الحساب واللغة': { en:'Account & Language', fr:'Compte et langue', tr:'Hesap ve Dil', es:'Cuenta e idioma', de:'Konto & Sprache', it:'Account e Lingua', pt:'Conta e Idioma', ru:'Аккаунт и язык', fa:'حساب و زبان', ur:'اکاؤنٹ اور زبان', hi:'खाता और भाषा', bn:'অ্যাকাউন্ট ও ভাষা', id:'Akun & Bahasa', ms:'Akaun & Bahasa', 'zh-CN':'账户与语言', ja:'アカウントと言語', ko:'계정 및 언어', nl:'Account & Taal', pl:'Konto i Język', uk:'Акаунт і мова', sw:'Akaunti & Lugha', so:'Akoonka & Luqadda', am:'መለያ እና ቋንቋ', vi:'Tài khoản & Ngôn ngữ' },
    'الشروط والأحكام': { en:'Terms & Conditions', fr:'Conditions', tr:'Şartlar', es:'Términos', de:'AGB', it:'Termini', pt:'Termos', ru:'Условия', fa:'قوانین و مقررات', ur:'شرائط و ضوابط', hi:'नियम व शर्तें', bn:'শর্তাবলী', id:'Syarat & Ketentuan', ms:'Terma & Syarat', 'zh-CN':'条款与条件', ja:'利用規約', ko:'이용약관', nl:'Voorwaarden', pl:'Regulamin', uk:'Умови', sw:'Masharti', so:'Shuruudaha', am:'ውሎች', vi:'Điều khoản' },
    'تعليمات الاستخدام': { en:'User Guide', fr:'Guide d’utilisation', tr:'Kullanım Kılavuzu', es:'Guía de uso', de:'Anleitung', it:'Guida', pt:'Guia de uso', ru:'Инструкция', fa:'راهنمای استفاده', ur:'استعمال کی ہدایات', hi:'उपयोग गाइड', bn:'ব্যবহারের নির্দেশিকা', id:'Panduan', ms:'Panduan', 'zh-CN':'使用指南', ja:'使い方ガイド', ko:'사용 가이드', nl:'Handleiding', pl:'Instrukcja', uk:'Інструкція', sw:'Mwongozo', so:'Hagaha', am:'መመሪያ', vi:'Hướng dẫn' },
    'مستخرج خرائط جوجل': { en:'Maps Data Extractor', fr:'Extracteur de cartes', tr:'Harita Veri Çıkarıcı', es:'Extractor de mapas', de:'Karten-Extraktor', it:'Estrattore Mappe', pt:'Extrator de Mapas', ru:'Экстрактор карт', fa:'استخراج‌گر نقشه', ur:'نقشہ ڈیٹا ایکسٹریکٹر', hi:'मैप डेटा एक्सट्रैक्टर', bn:'ম্যাপ ডেটা এক্সট্র্যাক্টর', id:'Ekstraktor Peta', ms:'Pengekstrak Peta', 'zh-CN':'地图数据提取器', ja:'マップデータ抽出', ko:'지도 데이터 추출기', nl:'Kaart-extractor', pl:'Ekstraktor map', uk:'Екстрактор карт', sw:'Kichimba Ramani', so:'Soo-saaraha Khariidadda', am:'የካርታ መረጃ አውጪ', vi:'Trình trích xuất bản đồ' },

    // Search & Categories
    'مسح شامل': { en:'Full Scan', fr:'Scan complet', tr:'Tam Tarama', es:'Escaneo completo', de:'Vollscan', it:'Scansione completa', pt:'Varredura completa', ru:'Полный скан', fa:'اسکن کامل', ur:'مکمل اسکین', hi:'पूर्ण स्कैन', bn:'সম্পূর্ণ স্ক্যান', id:'Pindai Penuh', ms:'Imbas Penuh', 'zh-CN':'全面扫描', ja:'フルスキャン', ko:'전체 스캔', nl:'Volledige scan', pl:'Pełne skanowanie', uk:'Повний скан', sw:'Changanua Yote', so:'Baadhitaan Buuxa', am:'ሙሉ ቅኝት', vi:'Quét toàn bộ' },
    'المسح السريع': { en:'Quick Scan', fr:'Scan rapide', tr:'Hızlı Tarama', es:'Escaneo rápido', de:'Schnellscan', it:'Scansione rapida', pt:'Varredura rápida', ru:'Быстрый скан', fa:'اسکن سریع', ur:'فوری اسکین', hi:'त्वरित स्कैन', bn:'দ্রুত স্ক্যান', id:'Pindai Cepat', ms:'Imbas Pantas', 'zh-CN':'快速扫描', ja:'クイックスキャン', ko:'빠른 스캔', nl:'Snelle scan', pl:'Szybkie skanowanie', uk:'Швидкий скан', sw:'Changanua Haraka', so:'Baadhitaan Degdeg ah', am:'ፈጣን ቅኝት', vi:'Quét nhanh' },
    'بقالات': { en:'Groceries', fr:'Épiceries', tr:'Marketler', es:'Tiendas', de:'Lebensmittel', it:'Alimentari', pt:'Mercearias', ru:'Продукты', fa:'سوپرمارکت', ur:'کریانہ', hi:'किराना', bn:'মুদি দোকান', id:'Toko Kelontong', ms:'Kedai Runcit', 'zh-CN':'杂货店', ja:'食料品店', ko:'식료품점', nl:'Supermarkten', pl:'Sklepy spożywcze', uk:'Продукти', sw:'Maduka', so:'Dukaamo', am:'ግሮሰሪዎች', vi:'Tạp hóa' },
    'صيدليات': { en:'Pharmacies', fr:'Pharmacies', tr:'Eczaneler', es:'Farmacias', de:'Apotheken', it:'Farmacie', pt:'Farmácias', ru:'Аптеки', fa:'داروخانه‌ها', ur:'فارمیسی', hi:'फार्मेसी', bn:'ফার্মেসি', id:'Apotek', ms:'Farmasi', 'zh-CN':'药店', ja:'薬局', ko:'약국', nl:'Apotheken', pl:'Apteki', uk:'Аптеки', sw:'Maduka ya Dawa', so:'Farmashiye', am:'ፋርማሲዎች', vi:'Nhà thuốc' },
    'مطاعم': { en:'Restaurants', fr:'Restaurants', tr:'Restoranlar', es:'Restaurantes', de:'Restaurants', it:'Ristoranti', pt:'Restaurantes', ru:'Рестораны', fa:'رستوران‌ها', ur:'ریستوران', hi:'रेस्तरां', bn:'রেস্তোরাঁ', id:'Restoran', ms:'Restoran', 'zh-CN':'餐厅', ja:'レストラン', ko:'레스토랑', nl:'Restaurants', pl:'Restauracje', uk:'Ресторани', sw:'Mikahawa', so:'Maqaayado', am:'ምግብ ቤቶች', vi:'Nhà hàng' },
    'شركات': { en:'Companies', fr:'Entreprises', tr:'Şirketler', es:'Empresas', de:'Unternehmen', it:'Aziende', pt:'Empresas', ru:'Компании', fa:'شرکت‌ها', ur:'کمپنیاں', hi:'कंपनियाँ', bn:'কোম্পানি', id:'Perusahaan', ms:'Syarikat', 'zh-CN':'公司', ja:'企業', ko:'기업', nl:'Bedrijven', pl:'Firmy', uk:'Компанії', sw:'Makampuni', so:'Shirkado', am:'ኩባንያዎች', vi:'Công ty' },
    'صرافة': { en:'Exchange', fr:'Change', tr:'Döviz', es:'Cambio', de:'Wechselstube', it:'Cambio valuta', pt:'Câmbio', ru:'Обмен валют', fa:'صرافی', ur:'منی ایکسچینج', hi:'मनी एक्सचेंज', bn:'মানি এক্সচেঞ্জ', id:'Penukaran Uang', ms:'Pengurup Wang', 'zh-CN':'货币兑换', ja:'両替', ko:'환전소', nl:'Geldwissel', pl:'Kantory', uk:'Обмін валют', sw:'Kubadili Fedha', so:'Sarifka', am:'ምንዛሬ', vi:'Đổi tiền' },
    'بنوك': { en:'Banks', fr:'Banques', tr:'Bankalar', es:'Bancos', de:'Banken', it:'Banche', pt:'Bancos', ru:'Банки', fa:'بانک‌ها', ur:'بینک', hi:'बैंक', bn:'ব্যাংক', id:'Bank', ms:'Bank', 'zh-CN':'银行', ja:'銀行', ko:'은행', nl:'Banken', pl:'Banki', uk:'Банки', sw:'Benki', so:'Bangiyo', am:'ባንኮች', vi:'Ngân hàng' },
    'فنادق': { en:'Hotels', fr:'Hôtels', tr:'Oteller', es:'Hoteles', de:'Hotels', it:'Hotel', pt:'Hotéis', ru:'Отели', fa:'هتل‌ها', ur:'ہوٹل', hi:'होटल', bn:'হোটেল', id:'Hotel', ms:'Hotel', 'zh-CN':'酒店', ja:'ホテル', ko:'호텔', nl:'Hotels', pl:'Hotele', uk:'Готелі', sw:'Hoteli', so:'Hoteelo', am:'ሆቴሎች', vi:'Khách sạn' },
    'مستشفيات': { en:'Hospitals', fr:'Hôpitaux', tr:'Hastaneler', es:'Hospitales', de:'Krankenhäuser', it:'Ospedali', pt:'Hospitais', ru:'Больницы', fa:'بیمارستان‌ها', ur:'ہسپتال', hi:'अस्पताल', bn:'হাসপাতাল', id:'Rumah Sakit', ms:'Hospital', 'zh-CN':'医院', ja:'病院', ko:'병원', nl:'Ziekenhuizen', pl:'Szpitale', uk:'Лікарні', sw:'Hospitali', so:'Isbitaalo', am:'ሆስፒታሎች', vi:'Bệnh viện' },
    'مولات': { en:'Malls', fr:'Centres comm.', tr:'AVM', es:'Centros com.', de:'Einkaufszentren', it:'Centri comm.', pt:'Shoppings', ru:'ТЦ', fa:'مراکز خرید', ur:'مالز', hi:'मॉल', bn:'শপিং মল', id:'Mal', ms:'Pusat Beli-belah', 'zh-CN':'商场', ja:'モール', ko:'쇼핑몰', nl:'Winkelcentra', pl:'Galerie', uk:'ТРЦ', sw:'Maduka Makubwa', so:'Suuqyo', am:'ሞሎች', vi:'Trung tâm TM' },
    'تلفونات': { en:'Phones', fr:'Téléphones', tr:'Telefonlar', es:'Teléfonos', de:'Handys', it:'Telefonia', pt:'Celulares', ru:'Телефоны', fa:'موبایل', ur:'موبائل شاپس', hi:'मोबाइल', bn:'মোবাইল', id:'Toko HP', ms:'Kedai Telefon', 'zh-CN':'手机店', ja:'携帯ショップ', ko:'휴대폰', nl:'Telefoons', pl:'Telefony', uk:'Телефони', sw:'Simu', so:'Taleefano', am:'ስልኮች', vi:'Điện thoại' },
    'صالات': { en:'Halls', fr:'Salles', tr:'Salonlar', es:'Salones', de:'Säle', it:'Sale', pt:'Salões', ru:'Залы', fa:'تالارها', ur:'ہالز', hi:'हॉल', bn:'হল', id:'Aula', ms:'Dewan', 'zh-CN':'大厅', ja:'ホール', ko:'홀', nl:'Zalen', pl:'Sale', uk:'Зали', sw:'Kumbi', so:'Hoolal', am:'አዳራሾች', vi:'Hội trường' },
    'جهات حكومية': { en:'Government', fr:'Gouvernement', tr:'Devlet', es:'Gobierno', de:'Behörden', it:'Enti pubblici', pt:'Governo', ru:'Госорганы', fa:'دولتی', ur:'سرکاری ادارے', hi:'सरकारी', bn:'সরকারি', id:'Pemerintah', ms:'Kerajaan', 'zh-CN':'政府机构', ja:'官公庁', ko:'공공기관', nl:'Overheid', pl:'Urzędy', uk:'Держустанови', sw:'Serikali', so:'Dowladda', am:'መንግስታዊ', vi:'Cơ quan nhà nước' },
    'محاكم': { en:'Courts', fr:'Tribunaux', tr:'Mahkemeler', es:'Tribunales', de:'Gerichte', it:'Tribunali', pt:'Tribunais', ru:'Суды', fa:'دادگاه‌ها', ur:'عدالتیں', hi:'अदालतें', bn:'আদালত', id:'Pengadilan', ms:'Mahkamah', 'zh-CN':'法院', ja:'裁判所', ko:'법원', nl:'Rechtbanken', pl:'Sądy', uk:'Суди', sw:'Mahakama', so:'Maxkamado', am:'ፍርድ ቤቶች', vi:'Tòa án' },
    'منافذ وفرز': { en:'Stations', fr:'Gares', tr:'Terminaller', es:'Estaciones', de:'Stationen', it:'Stazioni', pt:'Estações', ru:'Станции', fa:'ترمینال‌ها', ur:'اسٹیشنز', hi:'स्टेशन', bn:'স্টেশন', id:'Terminal', ms:'Stesen', 'zh-CN':'站点', ja:'駅・ターミナル', ko:'터미널', nl:'Stations', pl:'Stacje', uk:'Станції', sw:'Vituo', so:'Boosteejooyin', am:'ጣቢያዎች', vi:'Bến xe' },
    'مسابح': { en:'Pools', fr:'Piscines', tr:'Havuzlar', es:'Piscinas', de:'Schwimmbäder', it:'Piscine', pt:'Piscinas', ru:'Бассейны', fa:'استخرها', ur:'سوئمنگ پول', hi:'स्विमिंग पूल', bn:'সুইমিং পুল', id:'Kolam Renang', ms:'Kolam Renang', 'zh-CN':'游泳池', ja:'プール', ko:'수영장', nl:'Zwembaden', pl:'Baseny', uk:'Басейни', sw:'Mabwawa', so:'Barkado', am:'መዋኛ ገንዳዎች', vi:'Hồ bơi' },

    // Filters & Actions
    'الكل': { en:'All', fr:'Tout', tr:'Tümü', es:'Todo', de:'Alle', it:'Tutti', pt:'Todos', ru:'Все', fa:'همه', ur:'سب', hi:'सभी', bn:'সব', id:'Semua', ms:'Semua', 'zh-CN':'全部', ja:'すべて', ko:'전체', nl:'Alles', pl:'Wszystkie', uk:'Усі', sw:'Zote', so:'Dhammaan', am:'ሁሉም', vi:'Tất cả' },
    'مع هاتف': { en:'With Phone', fr:'Avec tél.', tr:'Telefonlu', es:'Con teléfono', de:'Mit Telefon', it:'Con telefono', pt:'Com telefone', ru:'С телефоном', fa:'دارای تلفن', ur:'فون کے ساتھ', hi:'फ़ोन सहित', bn:'ফোনসহ', id:'Dengan HP', ms:'Ada Telefon', 'zh-CN':'含电话', ja:'電話あり', ko:'전화번호 있음', nl:'Met telefoon', pl:'Z telefonem', uk:'З телефоном', sw:'Yenye Simu', so:'Leh Lambaro', am:'ስልክ ያለው', vi:'Có số ĐT' },
    'مفتوح': { en:'Open', fr:'Ouvert', tr:'Açık', es:'Abierto', de:'Geöffnet', it:'Aperto', pt:'Aberto', ru:'Открыто', fa:'باز', ur:'کھلا', hi:'खुला', bn:'খোলা', id:'Buka', ms:'Buka', 'zh-CN':'营业中', ja:'営業中', ko:'영업중', nl:'Open', pl:'Otwarte', uk:'Відкрито', sw:'Wazi', so:'Furan', am:'ክፍት', vi:'Đang mở' },
    'الحي': { en:'Neighborhood', fr:'Quartier', tr:'Mahalle', es:'Barrio', de:'Viertel', it:'Quartiere', pt:'Bairro', ru:'Район', fa:'محله', ur:'محلہ', hi:'मोहल्ला', bn:'এলাকা', id:'Area', ms:'Kawasan', 'zh-CN':'街区', ja:'エリア', ko:'구역', nl:'Wijk', pl:'Dzielnica', uk:'Район', sw:'Mtaa', so:'Xaafad', am:'ሰፈር', vi:'Khu phố' },
    'المدينة': { en:'City', fr:'Ville', tr:'Şehir', es:'Ciudad', de:'Stadt', it:'Città', pt:'Cidade', ru:'Город', fa:'شهر', ur:'شہر', hi:'शहर', bn:'শহর', id:'Kota', ms:'Bandar', 'zh-CN':'城市', ja:'都市', ko:'도시', nl:'Stad', pl:'Miasto', uk:'Місто', sw:'Mji', so:'Magaalo', am:'ከተማ', vi:'Thành phố' },
    'رسم دائرة': { en:'Draw Circle', fr:'Tracer cercle', tr:'Daire Çiz', es:'Dibujar círculo', de:'Kreis zeichnen', it:'Disegna cerchio', pt:'Desenhar círculo', ru:'Нарисовать круг', fa:'رسم دایره', ur:'دائرہ بنائیں', hi:'वृत्त बनाएं', bn:'বৃত্ত আঁকুন', id:'Gambar Lingkaran', ms:'Lukis Bulatan', 'zh-CN':'画圆', ja:'円を描く', ko:'원 그리기', nl:'Cirkel tekenen', pl:'Rysuj okrąg', uk:'Намалювати коло', sw:'Chora Duara', so:'Sawir Goobo', am:'ክብ ይሳሉ', vi:'Vẽ vòng tròn' },
    'خيارات': { en:'Options', fr:'Options', tr:'Seçenekler', es:'Opciones', de:'Optionen', it:'Opzioni', pt:'Opções', ru:'Опции', fa:'گزینه‌ها', ur:'آپشنز', hi:'विकल्प', bn:'বিকল্প', id:'Opsi', ms:'Pilihan', 'zh-CN':'选项', ja:'オプション', ko:'옵션', nl:'Opties', pl:'Opcje', uk:'Опції', sw:'Chaguo', so:'Ikhtiyaaro', am:'አማራጮች', vi:'Tùy chọn' },

    // Results & Cards
    'بطاقات': { en:'Cards', fr:'Cartes', tr:'Kartlar', es:'Tarjetas', de:'Karten', it:'Schede', pt:'Cartões', ru:'Карточки', fa:'کارت‌ها', ur:'کارڈز', hi:'कार्ड्स', bn:'কার্ড', id:'Kartu', ms:'Kad', 'zh-CN':'卡片', ja:'カード', ko:'카드', nl:'Kaarten', pl:'Karty', uk:'Картки', sw:'Kadi', so:'Kaarar', am:'ካርዶች', vi:'Thẻ' },
    'جدول': { en:'Table', fr:'Tableau', tr:'Tablo', es:'Tabla', de:'Tabelle', it:'Tabella', pt:'Tabela', ru:'Таблица', fa:'جدول', ur:'ٹیبل', hi:'तालिका', bn:'টেবিল', id:'Tabel', ms:'Jadual', 'zh-CN':'表格', ja:'テーブル', ko:'표', nl:'Tabel', pl:'Tabela', uk:'Таблиця', sw:'Jedwali', so:'Jadwal', am:'ሰንጠረዥ', vi:'Bảng' },
    'تصدير Excel': { en:'Export Excel', fr:'Exporter Excel', tr:'Excel İndir', es:'Exportar Excel', de:'Excel-Export', it:'Esporta Excel', pt:'Exportar Excel', ru:'Экспорт Excel', fa:'خروجی اکسل', ur:'ایکسل ایکسپورٹ', hi:'Excel निर्यात', bn:'এক্সেল এক্সপোর্ট', id:'Ekspor Excel', ms:'Eksport Excel', 'zh-CN':'导出 Excel', ja:'Excel出力', ko:'Excel 내보내기', nl:'Excel-export', pl:'Eksport Excel', uk:'Експорт Excel', sw:'Hamisha Excel', so:'Dhoofi Excel', am:'ወደ Excel ላክ', vi:'Xuất Excel' },
    'نسخ الأرقام': { en:'Copy Phones', fr:'Copier numéros', tr:'Numaraları Kopyala', es:'Copiar teléfonos', de:'Nummern kopieren', it:'Copia numeri', pt:'Copiar números', ru:'Копировать номера', fa:'کپی شماره‌ها', ur:'نمبرز کاپی کریں', hi:'नंबर कॉपी करें', bn:'নম্বর কপি', id:'Salin Nomor', ms:'Salin Nombor', 'zh-CN':'复制号码', ja:'番号コピー', ko:'번호 복사', nl:'Nummers kopiëren', pl:'Kopiuj numery', uk:'Копіювати номери', sw:'Nakili Namba', so:'Koobi Lambaro', am:'ቁጥሮችን ቅዳ', vi:'Sao chép SĐT' },
    'تصفية الشاشة': { en:'Clear Screen', fr:'Effacer', tr:'Ekranı Temizle', es:'Limpiar pantalla', de:'Bildschirm leeren', it:'Pulisci schermo', pt:'Limpar tela', ru:'Очистить экран', fa:'پاک کردن صفحه', ur:'اسکرین صاف کریں', hi:'स्क्रीन साफ करें', bn:'স্ক্রিন পরিষ্কার করুন', id:'Bersihkan Layar', ms:'Kosongkan Skrin', 'zh-CN':'清空屏幕', ja:'画面をクリア', ko:'화면 지우기', nl:'Scherm wissen', pl:'Wyczyść ekran', uk:'Очистити екран', sw:'Futa Skrini', so:'Nadiifi Shaashadda', am:'ማያ ገጽ አጽዳ', vi:'Xóa màn hình' },
    'التصدير': { en:'Export', fr:'Exporter', tr:'Dışa Aktar', es:'Exportar', de:'Exportieren', it:'Esporta', pt:'Exportar', ru:'Экспорт', fa:'خروجی', ur:'ایکسپورٹ', hi:'निर्यात', bn:'এক্সপোর্ট', id:'Ekspor', ms:'Eksport', 'zh-CN':'导出', ja:'出力', ko:'내보내기', nl:'Exporteren', pl:'Eksportuj', uk:'Експорт', sw:'Hamisha', so:'Dhoofi', am:'ላክ', vi:'Xuất' },
    'إيقاف مؤقت': { en:'Pause', fr:'Pause', tr:'Duraklat', es:'Pausar', de:'Pause', it:'Pausa', pt:'Pausar', ru:'Пауза', fa:'توقف موقت', ur:'روکیں', hi:'रोकें', bn:'বিরতি', id:'Jeda', ms:'Jeda', 'zh-CN':'暂停', ja:'一時停止', ko:'일시정지', nl:'Pauze', pl:'Pauza', uk:'Пауза', sw:'Simamisha', so:'Haki', am:'ለአፍታ አቁም', vi:'Tạm dừng' },
    'استئناف': { en:'Resume', fr:'Reprendre', tr:'Devam Et', es:'Reanudar', de:'Fortsetzen', it:'Riprendi', pt:'Retomar', ru:'Продолжить', fa:'ادامه', ur:'جاری رکھیں', hi:'जारी रखें', bn:'চালিয়ে যান', id:'Lanjutkan', ms:'Sambung', 'zh-CN':'继续', ja:'再開', ko:'재개', nl:'Hervatten', pl:'Wznów', uk:'Продовжити', sw:'Endelea', so:'Sii wad', am:'ቀጥል', vi:'Tiếp tục' },
    'جارِ استخراج المنطقة كاملة...': { en:'Scanning full area...', fr:'Analyse de la zone...', tr:'Tüm bölge taranıyor...', es:'Escaneando zona...', de:'Gebiet wird gescannt...', it:'Scansione area...', pt:'Escaneando área...', ru:'Сканирование области...', fa:'در حال اسکن منطقه...', ur:'پورا علاقہ اسکین ہو رہا ہے...', hi:'पूरा क्षेत्र स्कैन हो रहा है...', bn:'এলাকা স্ক্যান হচ্ছে...', id:'Memindai area...', ms:'Mengimbas kawasan...', 'zh-CN':'正在扫描整个区域...', ja:'エリアをスキャン中...', ko:'지역 스캔 중...', nl:'Gebied scannen...', pl:'Skanowanie obszaru...', uk:'Сканування області...', sw:'Inachanganua eneo...', so:'Baadhaya aagga...', am:'አካባቢን በመቃኘት ላይ...', vi:'Đang quét khu vực...' },
    'الترتيب: الأعلى تقييماً': { en:'Sort: Highest Rated', fr:'Tri : Mieux noté', tr:'Sırala: En Yüksek Puan', es:'Orden: Mejor valorado', de:'Sortieren: Beste Bewertung', it:'Ordina: Più votati', pt:'Ordenar: Melhor avaliação', ru:'Сорт.: Лучшие', fa:'مرتب‌سازی: بیشترین امتیاز', ur:'ترتیب: اعلیٰ درجہ بندی', hi:'क्रम: शीर्ष रेटेड', bn:'সাজান: শীর্ষ রেটেড', id:'Urut: Rating Tertinggi', ms:'Susun: Penilaian Tertinggi', 'zh-CN':'排序: 评分最高', ja:'並替: 評価順', ko:'정렬: 평점 높은순', nl:'Sort.: Hoogst beoordeeld', pl:'Sortuj: Najwyżej oceniane', uk:'Сорт.: Найкращі', sw:'Panga: Bora Zaidi', so:'Habee: Qiimeynta Sare', am:'ደርድር: ከፍተኛ ደረጃ', vi:'Sắp xếp: Đánh giá cao' },
    'الترتيب: الأقرب': { en:'Sort: Nearest', fr:'Tri : Plus proche', tr:'Sırala: En Yakın', es:'Orden: Más cercano', de:'Sortieren: Nächste', it:'Ordina: Più vicini', pt:'Ordenar: Mais próximo', ru:'Сорт.: Ближайшие', fa:'مرتب‌سازی: نزدیک‌ترین', ur:'ترتیب: قریب ترین', hi:'क्रम: निकटतम', bn:'সাজান: নিকটতম', id:'Urut: Terdekat', ms:'Susun: Terdekat', 'zh-CN':'排序: 距离最近', ja:'並替: 近い順', ko:'정렬: 가까운순', nl:'Sort.: Dichtstbij', pl:'Sortuj: Najbliższe', uk:'Сорт.: Найближчі', sw:'Panga: Karibu Zaidi', so:'Habee: Ugu dhow', am:'ደርድር: ቅርብ', vi:'Sắp xếp: Gần nhất' },
    'الترتيب: المتاح الآن': { en:'Sort: Open Now', fr:'Tri : Ouvert', tr:'Sırala: Şimdi Açık', es:'Orden: Abierto ahora', de:'Sortieren: Geöffnet', it:'Ordina: Aperti ora', pt:'Ordenar: Aberto agora', ru:'Сорт.: Открыто', fa:'مرتب‌سازی: باز اکنون', ur:'ترتیب: ابھی کھلا', hi:'क्रम: अभी खुला', bn:'সাজান: এখন খোলা', id:'Urut: Buka Sekarang', ms:'Susun: Buka Sekarang', 'zh-CN':'排序: 正在营业', ja:'並替: 営業中', ko:'정렬: 영업중', nl:'Sort.: Nu open', pl:'Sortuj: Otwarte teraz', uk:'Сорт.: Відкрито', sw:'Panga: Wazi Sasa', so:'Habee: Hadda Furan', am:'ደርድር: አሁን ክፍት', vi:'Sắp xếp: Đang mở' },
    'المنشأة': { en:'Business / Place', fr:'Établissement', tr:'İşletme', es:'Negocio', de:'Geschäft', it:'Attività', pt:'Estabelecimento', ru:'Организация', fa:'کسب‌وکار', ur:'کاروبار', hi:'व्यवसाय', bn:'প্রতিষ্ঠান', id:'Bisnis', ms:'Perniagaan', 'zh-CN':'商家名称', ja:'施設・店舗', ko:'업체명', nl:'Bedrijf', pl:'Firma', uk:'Заклад', sw:'Biashara', so:'Ganacsi', am:'ድርጅት', vi:'Doanh nghiệp' },
    'المدينة / الحي': { en:'City / Area', fr:'Ville / Quartier', tr:'Şehir / Mahalle', es:'Ciudad / Zona', de:'Stadt / Viertel', it:'Città / Zona', pt:'Cidade / Bairro', ru:'Город / Район', fa:'شهر / محله', ur:'شہر / علاقہ', hi:'शहर / क्षेत्र', bn:'শহর / এলাকা', id:'Kota / Area', ms:'Bandar / Kawasan', 'zh-CN':'城市 / 地区', ja:'都市・エリア', ko:'도시 / 지역', nl:'Stad / Wijk', pl:'Miasto / Dzielnica', uk:'Місто / Район', sw:'Mji / Eneo', so:'Magaalo / Xaafad', am:'ከተማ / አካባቢ', vi:'Thành phố / Khu vực' },
    'الإحداثيات': { en:'Coordinates', fr:'Coordonnées', tr:'Koordinatlar', es:'Coordenadas', de:'Koordinaten', it:'Coordinate', pt:'Coordenadas', ru:'Координаты', fa:'مختصات', ur:'کوآرڈینیٹس', hi:'निर्देशांक', bn:'স্থানাঙ্ক', id:'Koordinat', ms:'Koordinat', 'zh-CN':'坐标', ja:'座標', ko:'좌표', nl:'Coördinaten', pl:'Współrzędne', uk:'Координати', sw:'Kuratibu', so:'Isku-duwaha', am:'መጋጠሚያዎች', vi:'Tọa độ' },
    'الدوام': { en:'Hours', fr:'Horaires', tr:'Durum', es:'Horario', de:'Öffnungszeiten', it:'Orari', pt:'Horário', ru:'Статус', fa:'وضعیت', ur:'اوقات', hi:'समय', bn:'সময়সূচী', id:'Status', ms:'Waktu', 'zh-CN':'营业状态', ja:'営業時間', ko:'영업시간', nl:'Openingstijden', pl:'Godziny', uk:'Графік', sw:'Saa', so:'Saacadaha', am:'ሰዓታት', vi:'Giờ mở cửa' },
    'الهاتف': { en:'Phone', fr:'Téléphone', tr:'Telefon', es:'Teléfono', de:'Telefon', it:'Telefono', pt:'Telefone', ru:'Телефон', fa:'تلفن', ur:'فون', hi:'फ़ोन', bn:'ফোন', id:'Telepon', ms:'Telefon', 'zh-CN':'电话', ja:'電話', ko:'전화번호', nl:'Telefoon', pl:'Telefon', uk:'Телефон', sw:'Simu', so:'Taleefan', am:'ስልክ', vi:'Điện thoại' },
    'التقييم': { en:'Rating', fr:'Note', tr:'Puan', es:'Valoración', de:'Bewertung', it:'Valutazione', pt:'Avaliação', ru:'Рейтинг', fa:'امتیاز', ur:'ریٹنگ', hi:'रेटिंग', bn:'রেটিং', id:'Rating', ms:'Penilaian', 'zh-CN':'评分', ja:'評価', ko:'평점', nl:'Beoordeling', pl:'Ocena', uk:'Рейтинг', sw:'Ukadiriaji', so:'Qiimeyn', am:'ደረጃ', vi:'Đánh giá' },
    'غير متوفر': { en:'N/A', fr:'N/D', tr:'Yok', es:'No disponible', de:'N/V', it:'N/D', pt:'Indisponível', ru:'Нет', fa:'ناموجود', ur:'دستیاب نہیں', hi:'उपलब्ध नहीं', bn:'নেই', id:'Tidak ada', ms:'Tiada', 'zh-CN':'无', ja:'なし', ko:'없음', nl:'N.v.t.', pl:'Brak', uk:'Немає', sw:'Haipatikani', so:'Ma jiro', am:'የለም', vi:'Không có' },
    'حفظ النتائج': { en:'Save Results', fr:'Enregistrer', tr:'Sonuçları Kaydet', es:'Guardar resultados', de:'Ergebnisse speichern', it:'Salva risultati', pt:'Salvar resultados', ru:'Сохранить результаты', fa:'ذخیره نتایج', ur:'نتائج محفوظ کریں', hi:'परिणाम सहेजें', bn:'ফলাফল সংরক্ষণ', id:'Simpan Hasil', ms:'Simpan Keputusan', 'zh-CN':'保存结果', ja:'結果を保存', ko:'결과 저장', nl:'Resultaten opslaan', pl:'Zapisz wyniki', uk:'Зберегти результати', sw:'Hifadhi Matokeo', so:'Kaydi Natiijooyinka', am:'ውጤቶችን አስቀምጥ', vi:'Lưu kết quả' },
    'نظم نتائج بحثك في مجلدات خاصة بحسابك وصدّرها متى شئت': { en:'Organize your search results into folders and export anytime', fr:'Organisez vos résultats dans des dossiers et exportez à tout moment', tr:'Arama sonuçlarınızı klasörlere ayırın ve istediğiniz zaman dışa aktarın', es:'Organiza tus resultados en carpetas y expórtalos cuando quieras', de:'Organisieren Sie Ihre Ergebnisse in Ordnern und exportieren Sie sie jederzeit', it:'Organizza i risultati in cartelle ed esportali quando vuoi', pt:'Organize seus resultados em pastas e exporte quando quiser', ru:'Сохраняйте результаты поиска в папки и экспортируйте в любое время', fa:'نتایج جستجو را در پوشه‌ها ذخیره و هر زمان خروجی بگیرید', ur:'اپنے نتائج کو فولڈرز میں محفوظ کریں اور جب چاہیں ایکسپورٹ کریں', hi:'अपने परिणामों को फ़ोल्डर में सहेजें और कभी भी निर्यात करें', bn:'আপনার ফলাফল ফোল্ডারে সংরক্ষণ করুন এবং যেকোনো সময় এক্সপোর্ট করুন', id:'Atur hasil pencarian Anda dalam folder dan ekspor kapan saja', ms:'Susun hasil carian dalam folder dan eksport bila-bila masa', 'zh-CN':'将搜索结果整理到文件夹中并随时导出', ja:'検索結果をフォルダに整理していつでもエクスポート', ko:'검색 결과를 폴더에 정리하고 언제든지 내보내세요', nl:'Organiseer uw zoekresultaten in mappen en exporteer op elk moment', pl:'Organizuj wyniki w folderach i eksportuj w dowolnym momencie', uk:'Зберігайте результати у папки та експортуйте будь-коли', sw:'Panga matokeo yako kwenye folda na uhamishe wakati wowote', so:'Ku habeey natiijooyinka faylal oo dhoofi mar kasta', am:'ውጤቶችዎን በአቃፊዎች ያደራጁ እና በማንኛውም ጊዜ ይላኩ', vi:'Sắp xếp kết quả vào thư mục và xuất bất cứ lúc nào' },
    'اسم المجلد الجديد (مثال: صيدليات صنعاء - حدة)...': { en:'New folder name (e.g. Pharmacies - Downtown)...', fr:'Nom du dossier (ex : Pharmacies)...', tr:'Yeni klasör adı (örn: Eczaneler)...', es:'Nombre de carpeta (ej. Farmacias)...', de:'Neuer Ordnername (z. B. Apotheken)...', it:'Nome cartella (es. Farmacie)...', pt:'Nome da pasta (ex: Farmácias)...', ru:'Название папки (напр. Аптеки)...', fa:'نام پوشه جدید...', ur:'نئے فولڈر کا نام...', hi:'नए फ़ोल्डर का नाम...', bn:'নতুন ফোল্ডারের নাম...', id:'Nama folder baru...', ms:'Nama folder baharu...', 'zh-CN':'新文件夹名称...', ja:'新しいフォルダ名...', ko:'새 폴더 이름...', nl:'Nieuwe mapnaam...', pl:'Nazwa nowego folderu...', uk:'Назва нової папки...', sw:'Jina la folda mpya...', so:'Magaca galka cusub...', am:'አዲስ የአቃፊ ስም...', vi:'Tên thư mục mới...' },
    'لا توجد مشاريع محفوظة بعد — قم بالبحث ثم اضغط "حفظ في مشاريعي".': { en:'No saved projects yet — run a search then click "Save Results".', fr:'Aucun projet enregistré — lancez une recherche puis enregistrez.', tr:'Henüz kayıtlı proje yok — arama yapıp sonuçları kaydedin.', es:'Aún no hay proyectos guardados — busca y guarda resultados.', de:'Noch keine gespeicherten Projekte — starten Sie eine Suche.', it:'Nessun progetto salvato — avvia una ricerca e salva.', pt:'Nenhum projeto salvo ainda — faça uma busca e salve.', ru:'Пока нет сохранённых проектов — выполните поиск и сохраните.', fa:'هنوز پروژه‌ای ذخیره نشده است.', ur:'ابھی تک کوئی محفوظ پروجیکٹ نہیں ہے۔', hi:'अभी तक कोई सहेजा गया प्रोजेक्ट नहीं है।', bn:'এখনো কোনো প্রজেক্ট সংরক্ষিত নেই।', id:'Belum ada proyek tersimpan.', ms:'Tiada projek disimpan lagi.', 'zh-CN':'暂无已保存项目。', ja:'保存されたプロジェクトはまだありません。', ko:'저장된 프로젝트가 아직 없습니다.', nl:'Nog geen opgeslagen projecten.', pl:'Brak zapisanych projektów.', uk:'Поки немає збережених проєктів.', sw:'Hakuna miradi iliyohifadhiwa bado.', so:'Weli ma jiraan mashaariic la kaydiyay.', am:'እስካሁን የተቀመጠ ፕሮጀክት የለም።', vi:'Chưa có dự án nào được lưu.' },
    'الترتيب: الأحدث': { en:'Sort: Newest', fr:'Tri : Récent', tr:'Sırala: En Yeni', es:'Orden: Reciente', de:'Sortieren: Neueste', it:'Ordina: Recenti', pt:'Ordenar: Recentes', ru:'Сорт.: Новые', fa:'مرتب‌سازی: جدیدترین', ur:'ترتیب: تازہ ترین', hi:'क्रम: नवीनतम', bn:'সাজান: নতুন', id:'Urut: Terbaru', ms:'Susun: Terkini', 'zh-CN':'排序: 最新', ja:'並替: 新着順', ko:'정렬: 최신순', nl:'Sort.: Nieuwste', pl:'Sortuj: Najnowsze', uk:'Сорт.: Нові', sw:'Panga: Mpya', so:'Habee: Ugu cusub', am:'ደርድር: አዲስ', vi:'Sắp xếp: Mới nhất' },
    'واتساب': { en:'WhatsApp', fr:'WhatsApp', tr:'WhatsApp', es:'WhatsApp', de:'WhatsApp', it:'WhatsApp', pt:'WhatsApp', ru:'WhatsApp', fa:'واتساپ', ur:'واٹس ایپ', hi:'व्हाट्सऐप', bn:'হোয়াটসঅ্যাপ', id:'WhatsApp', ms:'WhatsApp', 'zh-CN':'WhatsApp', ja:'WhatsApp', ko:'WhatsApp', nl:'WhatsApp', pl:'WhatsApp', uk:'WhatsApp', sw:'WhatsApp', so:'WhatsApp', am:'WhatsApp', vi:'WhatsApp' },
    'اتصال': { en:'Call', fr:'Appeler', tr:'Ara', es:'Llamar', de:'Anrufen', it:'Chiama', pt:'Ligar', ru:'Позвонить', fa:'تماس', ur:'کال', hi:'कॉल', bn:'কল', id:'Telepon', ms:'Panggil', 'zh-CN':'致电', ja:'電話', ko:'전화', nl:'Bellen', pl:'Zadzwoń', uk:'Подзвонити', sw:'Piga', so:'Wac', am:'ደውል', vi:'Gọi' },
    'موقع': { en:'Location', fr:'Position', tr:'Konum', es:'Ubicación', de:'Standort', it:'Posizione', pt:'Localização', ru:'Локация', fa:'موقعیت', ur:'مقام', hi:'स्थान', bn:'অবস্থান', id:'Lokasi', ms:'Lokasi', 'zh-CN':'位置', ja:'位置', ko:'위치', nl:'Locatie', pl:'Lokalizacja', uk:'Локація', sw:'Eneo', so:'Goob', am:'ቦታ', vi:'Vị trí' },
    'خريطة': { en:'Map', fr:'Carte', tr:'Harita', es:'Mapa', de:'Karte', it:'Mappa', pt:'Mapa', ru:'Карта', fa:'نقشه', ur:'نقشہ', hi:'मैप', bn:'ম্যাপ', id:'Peta', ms:'Peta', 'zh-CN':'地图', ja:'地図', ko:'지도', nl:'Kaart', pl:'Mapa', uk:'Карта', sw:'Ramani', so:'Khariidad', am:'ካርታ', vi:'Bản đồ' },
    'موثّق بالخريطة': { en:'Map Verified', fr:'Vérifié', tr:'Doğrulandı', es:'Verificado', de:'Verifiziert', it:'Verificato', pt:'Verificado', ru:'Подтверждено', fa:'تایید شده', ur:'تصدیق شدہ', hi:'सत्यापित', bn:'যাচাইকৃত', id:'Terverifikasi', ms:'Disahkan', 'zh-CN':'已验证', ja:'確認済み', ko:'확인됨', nl:'Geverifieerd', pl:'Zweryfikowano', uk:'Підтверджено', sw:'Imethibitishwa', so:'La xaqiijiyay', am:'የተረጋገጠ', vi:'Đã xác minh' },
    'مفتوح الآن': { en:'Open Now', fr:'Ouvert', tr:'Şimdi Açık', es:'Abierto', de:'Geöffnet', it:'Aperto ora', pt:'Aberto agora', ru:'Открыто', fa:'اکنون باز است', ur:'ابھی کھلا ہے', hi:'अभी खुला', bn:'এখন খোলা', id:'Buka Sekarang', ms:'Buka Sekarang', 'zh-CN':'营业中', ja:'営業中', ko:'영업중', nl:'Nu open', pl:'Otwarte teraz', uk:'Зараз відкрито', sw:'Wazi Sasa', so:'Hadda Furan', am:'አሁን ክፍት', vi:'Đang mở cửa' },
    'مغلق الآن': { en:'Closed Now', fr:'Fermé', tr:'Kapalı', es:'Cerrado', de:'Geschlossen', it:'Chiuso ora', pt:'Fechado agora', ru:'Закрыто', fa:'بسته است', ur:'بند ہے', hi:'बंद है', bn:'এখন বন্ধ', id:'Tutup', ms:'Tutup', 'zh-CN':'已打烊', ja:'閉店中', ko:'영업종료', nl:'Gesloten', pl:'Zamknięte', uk:'Зачинено', sw:'Imefungwa', so:'Xiran Hadda', am:'አሁን ዝግ', vi:'Đã đóng cửa' },

    // Settings & Auth
    'إدارة حسابك، اللغة، وتفضيلات البحث': { en:'Manage account, language & search settings', fr:'Gérez compte, langue et paramètres', tr:'Hesap, dil ve arama ayarlarını yönetin', es:'Gestiona cuenta, idioma y ajustes', de:'Konto, Sprache & Einstellungen verwalten', it:'Gestisci account, lingua e preferenze', pt:'Gerencie conta, idioma e preferências', ru:'Управление аккаунтом, языком и настройками', fa:'مدیریت حساب، زبان و تنظیمات جستجو', ur:'اکاؤنٹ، زبان اور سیٹنگز منظم کریں', hi:'खाता, भाषा और सेटिंग्स प्रबंधित करें', bn:'অ্যাকাউন্ট, ভাষা ও সেটিংস পরিচালনা করুন', id:'Kelola akun, bahasa & pengaturan', ms:'Urus akaun, bahasa & tetapan', 'zh-CN':'管理账户、语言和搜索设置', ja:'アカウント・言語・検索設定の管理', ko:'계정, 언어 및 검색 설정 관리', nl:'Beheer account, taal en instellingen', pl:'Zarządzaj kontem, językiem i ustawieniami', uk:'Керуйте акаунтом, мовою та налаштуваннями', sw:'Dhibiti akaunti, lugha na mipangilio', so:'Maamul akoonka, luqadda iyo dejinta', am:'መለያ፣ ቋንቋ እና ቅንብሮችን ያስተዳድሩ', vi:'Quản lý tài khoản, ngôn ngữ & cài đặt' },
    'الحساب المسجل حالياً': { en:'Signed in as', fr:'Connecté en tant que', tr:'Giriş yapılan hesap', es:'Sesión iniciada', de:'Angemeldet als', it:'Connesso come', pt:'Conectado como', ru:'Текущий аккаунт', fa:'حساب فعلی', ur:'موجودہ اکاؤنٹ', hi:'वर्तमान खाता', bn:'বর্তমান অ্যাকাউন্ট', id:'Masuk sebagai', ms:'Log masuk sebagai', 'zh-CN':'当前账户', ja:'ログイン中', ko:'로그인됨', nl:'Ingelogd als', pl:'Zalogowano jako', uk:'Поточний акаунт', sw:'Umeingia kama', so:'Ku jira sida', am:'የገባው መለያ', vi:'Đăng nhập là' },
    'متصل': { en:'Online', fr:'En ligne', tr:'Çevrimiçi', es:'En línea', de:'Online', it:'Online', pt:'Online', ru:'В сети', fa:'آنلاین', ur:'آن لائن', hi:'ऑनलाइन', bn:'অনলাইন', id:'Online', ms:'Dalam talian', 'zh-CN':'在线', ja:'オンライン', ko:'온라인', nl:'Online', pl:'Online', uk:'Онлайн', sw:'Mtandaoni', so:'Online', am:'መስመር ላይ', vi:'Trực tuyến' },
    'الحساب والإعدادات': { en:'Account & Settings', fr:'Compte et paramètres', tr:'Hesap ve Ayarlar', es:'Cuenta y ajustes', de:'Konto & Einstellungen', it:'Account e impostazioni', pt:'Conta e configurações', ru:'Аккаунт и настройки', fa:'حساب و تنظیمات', ur:'اکاؤنٹ اور سیٹنگز', hi:'खाता और सेटिंग्स', bn:'অ্যাকাউন্ট ও সেটিংস', id:'Akun & Pengaturan', ms:'Akaun & Tetapan', 'zh-CN':'账户与设置', ja:'アカウントと設定', ko:'계정 및 설정', nl:'Account & Instellingen', pl:'Konto i ustawienia', uk:'Акаунт і налаштування', sw:'Akaunti na Mipangilio', so:'Akoonka iyo Dejinta', am:'መለያ እና ቅንብሮች', vi:'Tài khoản & Cài đặt' },
    'اضغط على الصورة لتخصيصها': { en:'Click photo to customize', fr:'Cliquez pour modifier', tr:'Fotoğrafı değiştirmek için tıklayın', es:'Toca la foto para cambiarla', de:'Foto zum Ändern anklicken', it:'Tocca la foto per cambiarla', pt:'Clique na foto para alterar', ru:'Нажмите, чтобы изменить фото', fa:'برای تغییر تصویر کلیک کنید', ur:'تصویر تبدیل کرنے کے لیے کلک کریں', hi:'फ़ोटो बदलने के लिए क्लिक करें', bn:'ছবি পরিবর্তন করতে ক্লিক করুন', id:'Klik foto untuk mengubah', ms:'Klik foto untuk ubah', 'zh-CN':'点击头像进行自定义', ja:'写真を変更するにはクリック', ko:'사진을 변경하려면 클릭', nl:'Klik op foto om aan te passen', pl:'Kliknij zdjęcie, aby zmienić', uk:'Натисніть, щоб змінити фото', sw:'Bofya picha kubadilisha', so:'Guji sawirka si aad u beddesho', am:'ፎቶ ለመቀየር ይጫኑ', vi:'Nhấn vào ảnh để tùy chỉnh' },
    'عرض الصورة': { en:'View Photo', fr:'Voir photo', tr:'Fotoğrafı Gör', es:'Ver foto', de:'Foto ansehen', it:'Vedi foto', pt:'Ver foto', ru:'Посмотреть', fa:'مشاهده تصویر', ur:'تصویر دیکھیں', hi:'फ़ोटो देखें', bn:'ছবি দেখুন', id:'Lihat Foto', ms:'Lihat Foto', 'zh-CN':'查看头像', ja:'写真を見る', ko:'사진 보기', nl:'Foto bekijken', pl:'Zobacz zdjęcie', uk:'Переглянути', sw:'Tazama Picha', so:'Eeg Sawirka', am:'ፎቶ ይመልከቱ', vi:'Xem ảnh' },
    'تغيير الصورة': { en:'Change Photo', fr:'Changer photo', tr:'Fotoğrafı Değiştir', es:'Cambiar foto', de:'Foto ändern', it:'Cambia foto', pt:'Alterar foto', ru:'Изменить фото', fa:'تغییر تصویر', ur:'تصویر بدلیں', hi:'फ़ोटो बदलें', bn:'ছবি পরিবর্তন', id:'Ganti Foto', ms:'Tukar Foto', 'zh-CN':'更换头像', ja:'写真を変更', ko:'사진 변경', nl:'Foto wijzigen', pl:'Zmień zdjęcie', uk:'Змінити фото', sw:'Badili Picha', so:'Beddel Sawirka', am:'ፎቶ ቀይር', vi:'Đổi ảnh' },
    'موقعي على الخريطة': { en:'My Location on Map', fr:'Ma position sur la carte', tr:'Haritada Konumum', es:'Mi ubicación en el mapa', de:'Mein Standort', it:'La mia posizione', pt:'Minha localização', ru:'Моё местоположение', fa:'موقعیت من روی نقشه', ur:'نقشے پر میرا مقام', hi:'मानचित्र पर मेरा स्थान', bn:'ম্যাপে আমার অবস্থান', id:'Lokasi Saya di Peta', ms:'Lokasi Saya di Peta', 'zh-CN':'我在地图上的位置', ja:'現在地を地図で表示', ko:'지도에서 내 위치', nl:'Mijn locatie op kaart', pl:'Moja lokalizacja', uk:'Моє місце на карті', sw:'Eneo Langu', so:'Goobtayda Khariidadda', am:'በካርታ ላይ ያለሁበት ቦታ', vi:'Vị trí của tôi' },
    'تسجيل الخروج': { en:'Sign Out', fr:'Déconnexion', tr:'Çıkış Yap', es:'Cerrar sesión', de:'Abmelden', it:'Esci', pt:'Sair', ru:'Выйти', fa:'خروج', ur:'لاگ آؤٹ', hi:'लॉग आउट', bn:'লগ আউট', id:'Keluar', ms:'Log Keluar', 'zh-CN':'退出', ja:'ログアウト', ko:'로그아웃', nl:'Uitloggen', pl:'Wyloguj', uk:'Вийти', sw:'Ondoka', so:'Ka bax', am:'ውጣ', vi:'Đăng xuất' },
    'تغيير الحساب': { en:'Switch Account', fr:'Changer compte', tr:'Hesap Değiştir', es:'Cambiar cuenta', de:'Konto wechseln', it:'Cambia account', pt:'Trocar conta', ru:'Сменить аккаунт', fa:'تغییر حساب', ur:'اکاؤنٹ بدلیں', hi:'खाता बदलें', bn:'অ্যাকাউন্ট বদলান', id:'Ganti Akun', ms:'Tukar Akaun', 'zh-CN':'切换账户', ja:'切替', ko:'계정 전환', nl:'Wissel account', pl:'Zmień konto', uk:'Змінити акаунт', sw:'Badili Akaunti', so:'Beddel Akoon', am:'መለያ ቀይር', vi:'Đổi tài khoản' },
    'حذف الحساب': { en:'Delete Account', fr:'Supprimer', tr:'Hesabı Sil', es:'Eliminar cuenta', de:'Konto löschen', it:'Elimina', pt:'Excluir conta', ru:'Удалить', fa:'حذف حساب', ur:'اکاؤنٹ حذف کریں', hi:'खाता हटाएं', bn:'মুছে ফেলুন', id:'Hapus Akun', ms:'Padam Akaun', 'zh-CN':'删除账户', ja:'削除', ko:'계정 삭제', nl:'Verwijderen', pl:'Usuń konto', uk:'Видалити', sw:'Futa Akaunti', so:'Tirtir Akoon', am:'መለያ ሰርዝ', vi:'Xóa tài khoản' },
    'لغة البرنامج / Language': { en:'App Language', fr:'Langue', tr:'Uygulama Dili', es:'Idioma', de:'Sprache', it:'Lingua', pt:'Idioma', ru:'Язык', fa:'زبان برنامه', ur:'ایپ کی زبان', hi:'ऐप की भाषा', bn:'অ্যাপের ভাষা', id:'Bahasa Aplikasi', ms:'Bahasa Aplikasi', 'zh-CN':'应用语言', ja:'アプリ言語', ko:'앱 언어', nl:'Taal', pl:'Język', uk:'Мова', sw:'Lugha ya App', so:'Luqadda', am:'የመተግበሪያ ቋንቋ', vi:'Ngôn ngữ' },
    'تغيير كلمة المرور': { en:'Change Password', fr:'Changer mot de passe', tr:'Şifre Değiştir', es:'Cambiar contraseña', de:'Passwort ändern', it:'Cambia password', pt:'Alterar senha', ru:'Изменить пароль', fa:'تغییر رمز عبور', ur:'پاس ورڈ تبدیل کریں', hi:'पासवर्ड बदलें', bn:'পাসওয়ার্ড পরিবর্তন', id:'Ubah Kata Sandi', ms:'Tukar Kata Laluan', 'zh-CN':'修改密码', ja:'パスワード変更', ko:'비밀번호 변경', nl:'Wachtwoord wijzigen', pl:'Zmień hasło', uk:'Змінити пароль', sw:'Badili Nenosiri', so:'Beddel Furaha', am:'የይለፍ ቃል ቀይር', vi:'Đổi mật khẩu' },
    'حفظ الرمز': { en:'Save', fr:'Enregistrer', tr:'Kaydet', es:'Guardar', de:'Speichern', it:'Salva', pt:'Salvar', ru:'Сохранить', fa:'ذخیره', ur:'محفوظ کریں', hi:'सहेजें', bn:'সংরক্ষণ', id:'Simpan', ms:'Simpan', 'zh-CN':'保存', ja:'保存', ko:'저장', nl:'Opslaan', pl:'Zapisz', uk:'Зберегти', sw:'Hifadhi', so:'Kaydi', am:'አስቀምጥ', vi:'Lưu' },
    'إعدادات البحث والخريطة': { en:'Search & Map Settings', fr:'Paramètres recherche', tr:'Arama ve Harita Ayarları', es:'Ajustes de búsqueda', de:'Sucheinstellungen', it:'Impostazioni ricerca', pt:'Configurações de busca', ru:'Настройки поиска', fa:'تنظیمات جستجو و نقشه', ur:'تلاش اور نقشہ سیٹنگز', hi:'खोज और मानचित्र सेटिंग्स', bn:'খোঁজ ও ম্যাপ সেটিংস', id:'Pengaturan Pencarian', ms:'Tetapan Carian', 'zh-CN':'搜索与地图设置', ja:'検索と地図の設定', ko:'검색 및 지도 설정', nl:'Zoekinstellingen', pl:'Ustawienia wyszukiwania', uk:'Налаштування пошуку', sw:'Mipangilio ya Utafutaji', so:'Dejinta Raadinta', am:'የፍለጋ እና ካርታ ቅንብሮች', vi:'Cài đặt tìm kiếm' },
    'المدينة الافتراضية': { en:'Default City', fr:'Ville par défaut', tr:'Varsayılan Şehir', es:'Ciudad predeterminada', de:'Standardstadt', it:'Città predefinita', pt:'Cidade padrão', ru:'Город по умолчанию', fa:'شهر پیش‌فرض', ur:'ڈیفالٹ شہر', hi:'डिफ़ॉल्ट शहर', bn:'ডিফল্ট শহর', id:'Kota Default', ms:'Bandar Lalai', 'zh-CN':'默认城市', ja:'デフォルト都市', ko:'기본 도시', nl:'Standaardstad', pl:'Domyślne miasto', uk:'Місто за замовчуванням', sw:'Mji Chaguo-msingi', so:'Magaalada Caadiga ah', am:'ነባሪ ከተማ', vi:'Thành phố mặc định' },
    'تلقائي حسب موقعي': { en:'Auto-detect my location', fr:'Détection automatique', tr:'Konumuma göre otomatik', es:'Detectar automáticamente', de:'Automatisch erkennen', it:'Rileva automaticamente', pt:'Detectar automaticamente', ru:'Автоопределение', fa:'تشخیص خودکار موقعیت', ur:'خودکار مقام', hi:'स्वतः स्थान पहचानें', bn:'স্বয়ংক্রিয় অবস্থান', id:'Deteksi lokasi otomatis', ms:'Kesan lokasi automatik', 'zh-CN':'自动检测位置', ja:'現在地を自動検出', ko:'내 위치 자동 감지', nl:'Locatie automatisch detecteren', pl:'Wykryj automatycznie', uk:'Автовизначення', sw:'Tambua eneo kiotomatiki', so:'Si toos ah u aqoonso', am:'ቦታዬን በራስ ፈልግ', vi:'Tự động phát hiện vị trí' },
    'نمط الخريطة': { en:'Map Style', fr:'Style de carte', tr:'Harita Stili', es:'Estilo de mapa', de:'Kartenstil', it:'Stile mappa', pt:'Estilo do mapa', ru:'Стиль карты', fa:'سبک نقشه', ur:'نقشے کا انداز', hi:'मैप शैली', bn:'ম্যাপ স্টাইল', id:'Gaya Peta', ms:'Gaya Peta', 'zh-CN':'地图样式', ja:'地図スタイル', ko:'지도 스타일', nl:'Kaartstijl', pl:'Styl mapy', uk:'Стиль карти', sw:'Mtindo wa Ramani', so:'Qaabka Khariidadda', am:'የካርታ ቅጥ', vi:'Kiểu bản đồ' },
    'شوارع (عادي)': { en:'Streets (Standard)', fr:'Rues (Standard)', tr:'Sokaklar (Standart)', es:'Calles (Estándar)', de:'Straßen (Standard)', it:'Strade (Standard)', pt:'Ruas (Padrão)', ru:'Улицы (Обычная)', fa:'خیابان‌ها (عادی)', ur:'سڑکیں (عام)', hi:'सड़कें (सामान्य)', bn:'রাস্তা (সাধারণ)', id:'Jalan (Standar)', ms:'Jalan (Standard)', 'zh-CN':'街道（标准）', ja:'地図（標準）', ko:'도로 (표준)', nl:'Straten (Standaard)', pl:'Ulice (Standard)', uk:'Вулиці (Звичайна)', sw:'Mitaa (Kawaida)', so:'Waddooyin (Caadi)', am:'መንገዶች (መደበኛ)', vi:'Đường phố (Chuẩn)' },
    'قمر صناعي': { en:'Satellite', fr:'Satellite', tr:'Uydu', es:'Satélite', de:'Satellit', it:'Satellite', pt:'Satélite', ru:'Спутник', fa:'ماهواره‌ای', ur:'سیٹلائٹ', hi:'सैटेलाइट', bn:'স্যাটেলাইট', id:'Satelit', ms:'Satelit', 'zh-CN':'卫星图', ja:'航空写真', ko:'위성', nl:'Satelliet', pl:'Satelita', uk:'Супутник', sw:'Setilaiti', so:'Dayax-gacmeed', am:'ሳተላይት', vi:'Vệ tinh' },
    'طريقة عرض النتائج': { en:'Results View', fr:'Affichage résultats', tr:'Sonuç Görünümü', es:'Vista de resultados', de:'Ergebnisansicht', it:'Vista risultati', pt:'Exibição dos resultados', ru:'Вид результатов', fa:'نحوه نمایش نتایج', ur:'نتائج کا منظر', hi:'परिणाम दृश्य', bn:'ফলাফল দৃশ্য', id:'Tampilan Hasil', ms:'Paparan Keputusan', 'zh-CN':'结果视图', ja:'結果の表示形式', ko:'결과 보기 방식', nl:'Resultaatweergave', pl:'Widok wyników', uk:'Вигляд результатів', sw:'Mwonekano wa Matokeo', so:'Muuqaalka Natiijooyinka', am:'የውጤት እይታ', vi:'Chế độ xem kết quả' },
    'بطاقات مصغرة': { en:'Compact Cards', fr:'Cartes compactes', tr:'Kompakt Kartlar', es:'Tarjetas compactas', de:'Kompakte Karten', it:'Schede compatte', pt:'Cartões compactos', ru:'Компактные карточки', fa:'کارت‌های فشرده', ur:'مختصر کارڈز', hi:'कॉम्पैक्ट कार्ड्स', bn:'কম্প্যাক্ট কার্ড', id:'Kartu Ringkas', ms:'Kad Ringkas', 'zh-CN':'紧凑卡片', ja:'コンパクトカード', ko:'컴팩트 카드', nl:'Compacte kaarten', pl:'Kompaktowe karty', uk:'Компактні картки', sw:'Kadi Fupi', so:'Kaarar Yaryar', am:'አጫጭር ካርዶች', vi:'Thẻ gọn' },
    'جدول بيانات': { en:'Data Table', fr:'Tableau de données', tr:'Veri Tablosu', es:'Tabla de datos', de:'Datentabelle', it:'Tabella dati', pt:'Tabela de dados', ru:'Таблица данных', fa:'جدول داده‌ها', ur:'ڈیٹا ٹیبل', hi:'डेटा तालिका', bn:'ডেটা টেবিল', id:'Tabel Data', ms:'Jadual Data', 'zh-CN':'数据表', ja:'データテーブル', ko:'데이터 표', nl:'Gegevenstabel', pl:'Tabela danych', uk:'Таблиця даних', sw:'Jedwali la Data', so:'Jadwalka Xogta', am:'የመረጃ ሰንጠረዥ', vi:'Bảng dữ liệu' },
    'فلترة الهواتف': { en:'Phone Filter', fr:'Filtre téléphone', tr:'Telefon Filtresi', es:'Filtro de teléfonos', de:'Telefonfilter', it:'Filtro telefoni', pt:'Filtro de telefones', ru:'Фильтр телефонов', fa:'فیلتر تلفن‌ها', ur:'فون فلٹر', hi:'फ़ोन फ़िल्टर', bn:'ফোন ফিল্টার', id:'Filter Telepon', ms:'Penapis Telefon', 'zh-CN':'电话筛选', ja:'電話番号フィルター', ko:'전화번호 필터', nl:'Telefoonfilter', pl:'Filtr telefonów', uk:'Фільтр телефонів', sw:'Kichujio cha Simu', so:'Shaandhaynta Taleefanka', am:'የስልክ ማጣሪያ', vi:'Lọc số điện thoại' },
    'عرض كل المواقع': { en:'Show all places', fr:'Afficher tous les lieux', tr:'Tüm yerleri göster', es:'Mostrar todos los lugares', de:'Alle Orte anzeigen', it:'Mostra tutti i luoghi', pt:'Mostrar todos os locais', ru:'Показать все места', fa:'نمایش همه مکان‌ها', ur:'تمام مقامات دکھائیں', hi:'सभी स्थान दिखाएं', bn:'সব স্থান দেখান', id:'Tampilkan semua lokasi', ms:'Papar semua lokasi', 'zh-CN':'显示所有地点', ja:'すべての場所を表示', ko:'모든 장소 표시', nl:'Alle plaatsen tonen', pl:'Pokaż wszystkie miejsca', uk:'Показати всі місця', sw:'Onyesha maeneo yote', so:'Muuji goobaha oo dhan', am:'ሁሉንም ቦታዎች አሳይ', vi:'Hiển thị tất cả' },
    'برقم هاتف فقط': { en:'With phone only', fr:'Avec téléphone uniquement', tr:'Sadece telefonlu', es:'Solo con teléfono', de:'Nur mit Telefon', it:'Solo con telefono', pt:'Apenas com telefone', ru:'Только с телефоном', fa:'فقط با شماره تلفن', ur:'صرف فون نمبر والے', hi:'केवल फ़ोन वाले', bn:'শুধুমাত্র ফোনসহ', id:'Hanya dengan nomor HP', ms:'Dengan telefon sahaja', 'zh-CN':'仅含电话', ja:'電話番号ありのみ', ko:'전화번호 있는 곳만', nl:'Alleen met telefoon', pl:'Tylko z telefonem', uk:'Тільки з телефоном', sw:'Yenye simu tu', so:'Leh lambar kaliya', am:'ስልክ ያላቸው ብቻ', vi:'Chỉ có số ĐT' },
    'أرقام دولية موثقة فقط': { en:'Verified international only', fr:'Numéros vérifiés uniquement', tr:'Sadece doğrulanmış numaralar', es:'Solo números verificados', de:'Nur verifizierte Nummern', it:'Solo numeri verificati', pt:'Apenas verificados', ru:'Только проверенные номера', fa:'فقط شماره‌های معتبر بین‌المللی', ur:'صرف تصدیق شدہ نمبرز', hi:'केवल सत्यापित नंबर', bn:'শুধুমাত্র যাচাইকৃত নম্বর', id:'Hanya nomor terverifikasi', ms:'Nombor disahkan sahaja', 'zh-CN':'仅限已验证国际号码', ja:'確認済み番号のみ', ko:'인증된 번호만', nl:'Alleen geverifieerde nummers', pl:'Tylko zweryfikowane numery', uk:'Тільки перевірені номери', sw:'Namba zilizothibitishwa tu', so:'Lambaro la xaqiijiyay kaliya', am:'የተረጋገጡ ቁጥሮች ብቻ', vi:'Chỉ số đã xác minh' },
    'الشروط والأحكام والخصوصية': { en:'Terms & Privacy', fr:'Conditions et confidentialité', tr:'Şartlar ve Gizlilik', es:'Términos y privacidad', de:'AGB & Datenschutz', it:'Termini e privacy', pt:'Termos e privacidade', ru:'Условия и конфиденциальность', fa:'قوانین و حریم خصوصی', ur:'شرائط اور رازداری', hi:'नियम और गोपनीयता', bn:'শর্তাবলী ও গোপনীয়তা', id:'Syarat & Privasi', ms:'Terma & Privasi', 'zh-CN':'条款与隐私', ja:'利用規約とプライバシー', ko:'이용약관 및 개인정보', nl:'Voorwaarden & Privacy', pl:'Regulamin i prywatność', uk:'Умови та конфіденційність', sw:'Masharti na Faragha', so:'Shuruudaha iyo Asturnaanta', am:'ውሎች እና ግላዊነት', vi:'Điều khoản & Bảo mật' },
    'حفظ إعدادات المستخرج': { en:'Save Settings', fr:'Enregistrer', tr:'Ayarları Kaydet', es:'Guardar ajustes', de:'Speichern', it:'Salva impostazioni', pt:'Salvar configurações', ru:'Сохранить настройки', fa:'ذخیره تنظیمات', ur:'سیٹنگز محفوظ کریں', hi:'सेटिंग्स सहेजें', bn:'সেটিংস সংরক্ষণ', id:'Simpan Pengaturan', ms:'Simpan Tetapan', 'zh-CN':'保存设置', ja:'設定を保存', ko:'설정 저장', nl:'Instellingen opslaan', pl:'Zapisz ustawienia', uk:'Зберегти налаштування', sw:'Hifadhi Mipangilio', so:'Kaydi Dejinta', am:'ቅንብሮችን አስቀምጥ', vi:'Lưu cài đặt' },
    'تسجيل الدخول': { en:'Sign In', fr:'Connexion', tr:'Giriş Yap', es:'Iniciar sesión', de:'Anmelden', it:'Accedi', pt:'Entrar', ru:'Войти', fa:'ورود', ur:'لاگ ان', hi:'लॉग इन', bn:'লগ ইন', id:'Masuk', ms:'Log Masuk', 'zh-CN':'登录', ja:'ログイン', ko:'로그인', nl:'Inloggen', pl:'Zaloguj', uk:'Увійти', sw:'Ingia', so:'Gal', am:'ግባ', vi:'Đăng nhập' },
    'إنشاء حساب جديد': { en:'Create Account', fr:'Créer un compte', tr:'Hesap Oluştur', es:'Crear cuenta', de:'Konto erstellen', it:'Crea account', pt:'Criar conta', ru:'Создать аккаунт', fa:'ایجاد حساب', ur:'نیا اکاؤنٹ بنائیں', hi:'नया खाता बनाएं', bn:'নতুন অ্যাকাউন্ট', id:'Buat Akun', ms:'Daftar Akaun', 'zh-CN':'创建账户', ja:'新規登録', ko:'계정 만들기', nl:'Account aanmaken', pl:'Utwórz konto', uk:'Створити акаунт', sw:'Fungua Akaunti', so:'Samee Akoon', am:'መለያ ፍጠር', vi:'Tạo tài khoản' },
    'السماح بالوصول إلى الموقع': { en:'Allow Location Access', fr:'Autoriser localisation', tr:'Konum İznini Ver', es:'Permitir ubicación', de:'Standort erlauben', it:'Consenti posizione', pt:'Permitir localização', ru:'Разрешить геолокацию', fa:'اجازه دسترسی به موقعیت', ur:'مقام کی اجازت دیں', hi:'लोकेशन की अनुमति दें', bn:'অবস্থানের অনুমতি দিন', id:'Izinkan Lokasi', ms:'Benarkan Lokasi', 'zh-CN':'允许访问位置', ja:'位置情報を許可', ko:'위치 권한 허용', nl:'Locatie toestaan', pl:'Zezwól na lokalizację', uk:'Дозволити геолокацію', sw:'Ruhusu Eneo', so:'Oggolow Goobta', am:'ቦታን ፍቀድ', vi:'Cho phép vị trí' },
    'السماح بالموقع والدخول': { en:'Allow & Enter', fr:'Autoriser et entrer', tr:'İzin Ver ve Gir', es:'Permitir y entrar', de:'Erlauben & Eintreten', it:'Consenti ed entra', pt:'Permitir e entrar', ru:'Разрешить и войти', fa:'اجازه و ورود', ur:'اجازت دیں اور داخل ہوں', hi:'अनुमति दें और प्रवेश करें', bn:'অনুমতি দিন ও প্রবেশ করুন', id:'Izinkan & Masuk', ms:'Benarkan & Masuk', 'zh-CN':'允许并进入', ja:'許可して入る', ko:'허용 및 입장', nl:'Toestaan & Binnen', pl:'Zezwól i wejdź', uk:'Дозволити і увійти', sw:'Ruhusu na Ingia', so:'Oggolow oo Gal', am:'ፍቀድ እና ግባ', vi:'Cho phép & Vào' },

    // Placeholders
    'ابحث عن أي نشاط يدوياً (بقالة، صيدلية، مطعم، شركة...)': { en:'Search any business (grocery, pharmacy, restaurant...)', fr:'Rechercher une activité (épicerie, pharmacie, restaurant...)', tr:'İşletme arayın (market, eczane, restoran...)', es:'Buscar negocio (tienda, farmacia, restaurante...)', de:'Geschäft suchen (Apotheke, Restaurant...)', it:'Cerca attività (farmacia, ristorante, negozio...)', pt:'Buscar negócio (farmácia, restaurante, loja...)', ru:'Поиск бизнеса (магазин, аптека, ресторан...)', fa:'جستجوی کسب‌وکار (داروخانه، رستوران، شرکت...)', ur:'کوئی بھی کاروبار تلاش کریں...', hi:'कोई भी व्यवसाय खोजें...', bn:'যেকোনো ব্যবসা খুঁজুন...', id:'Cari bisnis apa saja...', ms:'Cari sebarang perniagaan...', 'zh-CN':'搜索任何商家（药店、餐厅、公司...）', ja:'お店や企業を検索...', ko:'업체 검색 (약국, 식당, 회사...)', nl:'Zoek een bedrijf...', pl:'Szukaj firmy...', uk:'Пошук бізнесу...', sw:'Tafuta biashara yoyote...', so:'Raadi ganacsi kasta...', am:'ማንኛውንም ንግድ ፈልግ...', vi:'Tìm kiếm doanh nghiệp...' },
    'ابحث بالاسم، الحي، أو رقم الهاتف...': { en:'Search by name, area, or phone...', fr:'Rechercher par nom, quartier ou tél...', tr:'İsim, mahalle veya telefonla arayın...', es:'Buscar por nombre, barrio o teléfono...', de:'Nach Name, Viertel oder Telefon suchen...', it:'Cerca per nome, zona o telefono...', pt:'Buscar por nome, bairro ou telefone...', ru:'Поиск по названию, району или телефону...', fa:'جستجو با نام، محله یا شماره تلفن...', ur:'نام، محلے یا فون نمبر سے تلاش کریں...', hi:'नाम, क्षेत्र या फ़ोन से खोजें...', bn:'নাম, এলাকা বা ফোন দিয়ে খুঁজুন...', id:'Cari nama, area, atau nomor HP...', ms:'Cari nama, kawasan atau telefon...', 'zh-CN':'按名称、地区或电话搜索...', ja:'名前・地域・電話番号で検索...', ko:'이름, 지역 또는 전화번호 검색...', nl:'Zoek op naam, wijk of telefoon...', pl:'Szukaj po nazwie, dzielnicy lub telefonie...', uk:'Пошук за назвою, районом або телефоном...', sw:'Tafuta kwa jina, eneo au simu...', so:'Ku raadi magac, xaafad ama lambar...', am:'በስም፣ አካባቢ ወይም ስልክ ፈልግ...', vi:'Tìm theo tên, khu vực hoặc SĐT...' }
  };

  const CITY_LATIN_MAP = {
    'صنعاء': "Sana'a", 'عدن': 'Aden', 'تعز': 'Taiz', 'إب': 'Ibb', 'ذمار': 'Dhamar',
    'الحديدة': 'Al Hudaydah', 'حضرموت': 'Hadhramaut', 'المكلا': 'Mukalla', 'مأرب': 'Marib',
    'عمران': 'Amran', 'صعدة': 'Saada', 'حجة': 'Hajjah', 'البيضاء': 'Al Bayda',
    'اليمن': 'Yemen', 'الرياض': 'Riyadh', 'جدة': 'Jeddah', 'دبي': 'Dubai', 'القاهرة': 'Cairo'
  };

  const DYNAMIC_REPLACEMENTS = [
    { re: /استعادة الجلسة السابقة/g, map: { en:'Restore previous session', fr:'Restaurer la session', tr:'Önceki oturumu geri yükle', es:'Restaurar sesión anterior', de:'Vorherige Sitzung wiederherstellen', it:'Ripristina sessione', pt:'Restaurar sessão anterior', ru:'Восстановить сессию', fa:'بازیابی جلسه قبلی', ur:'پچھلا سیشن بحال کریں', hi:'पिछला सत्र बहाल करें', bn:'আগের সেশন ফিরিয়ে আনুন', id:'Pulihkan sesi sebelumnya', ms:'Pulihkan sesi terdahulu', 'zh-CN':'恢复上次会话', ja:'前回のセッションを復元', ko:'이전 세션 복원', nl:'Vorige sessie herstellen', pl:'Przywróć poprzednią sesję', uk:'Відновити попередню сесію', sw:'Rejesha kipindi kilichopita', so:'Soo celi fadhigii hore', am:'ቀዳሚውን ክፍለ ጊዜ መልስ', vi:'Khôi phục phiên trước' } },
    { re: /\bموقع\b/g, map: { en:'places', fr:'lieux', tr:'yer', es:'lugares', de:'Orte', it:'luoghi', pt:'locais', ru:'мест', fa:'مکان', ur:'مقامات', hi:'स्थान', bn:'স্থান', id:'lokasi', ms:'lokasi', 'zh-CN':'个地点', ja:'件', ko:'곳', nl:'plaatsen', pl:'miejsc', uk:'місць', sw:'maeneo', so:'goobood', am:'ቦታዎች', vi:'địa điểm' } },
    { re: /الإعدادات(?=\s*\()/g, map: { en:'Settings', fr:'Paramètres', tr:'Ayarlar', es:'Ajustes', de:'Einstellungen', it:'Impostazioni', pt:'Configurações', ru:'Настройки', fa:'تنظیمات', ur:'سیٹنگز', hi:'सेटिंग्स', bn:'সেটিংস', id:'Pengaturan', ms:'Tetapan', 'zh-CN':'设置', ja:'設定', ko:'설정', nl:'Instellingen', pl:'Ustawienia', uk:'Налаштування', sw:'Mipangilio', so:'Dejinta', am:'ቅንብሮች', vi:'Cài đặt' } },
    { re: /تفرع\s*:/g, map: { en:'Sub:', fr:'Sous :', tr:'Alt:', es:'Sub:', de:'Sub:', it:'Sub:', pt:'Sub:', ru:'Под:', fa:'زیر:', ur:'ذیلی:', hi:'उप:', bn:'উপ:', id:'Sub:', ms:'Sub:', 'zh-CN':'细分:', ja:'細分:', ko:'세분:', nl:'Sub:', pl:'Pod:', uk:'Під:', sw:'Ndogo:', so:'Hoos:', am:'ንዑስ:', vi:'Nhánh:' } },
    { re: /جارِ البحث السريع عن/g, map: { en:'Quick searching for', fr:'Recherche rapide :', tr:'Hızlı aranıyor:', es:'Buscando rápido:', de:'Schnellsuche:', it:'Ricerca rapida:', pt:'Busca rápida:', ru:'Быстрый поиск:', fa:'جستجوی سریع:', ur:'فوری تلاش:', hi:'त्वरित खोज:', bn:'দ্রুত খোঁজ:', id:'Mencari cepat:', ms:'Carian pantas:', 'zh-CN':'正在快速搜索', ja:'クイック検索中:', ko:'빠른 검색:', nl:'Snel zoeken:', pl:'Szybkie wyszukiwanie:', uk:'Швидкий пошук:', sw:'Inatafuta haraka:', so:'Raadin degdeg ah:', am:'ፈጣን ፍለጋ:', vi:'Đang tìm nhanh' } },
    { re: /\bفي\s+صنعاء\b/g, map: { en:"in Sana'a", fr:"à Sana'a", tr:"Sana'a içinde", es:"en Sana'a", de:"in Sana'a", it:"a Sana'a", pt:"em Sana'a", ru:"в Сане", fa:'در صنعا', ur:'صنعاء میں', hi:"सआना में", bn:"সানা'আ-তে", id:"di Sana'a", ms:"di Sana'a", 'zh-CN':'在萨那', ja:'サナアで', ko:'사나에서', nl:"in Sana'a", pl:'w Sanie', uk:'у Сані', sw:"katika Sana'a", so:"Sana'a", am:'በሰንዓ', vi:"tại Sana'a" } },
    { re: /(\d+)\s*م\b/g, map: { en:'$1 m', fr:'$1 m', tr:'$1 m', es:'$1 m', de:'$1 m', it:'$1 m', pt:'$1 m', ru:'$1 м', fa:'$1 متر', ur:'$1 میٹر', hi:'$1 मी', bn:'$1 মি', id:'$1 m', ms:'$1 m', 'zh-CN':'$1 米', ja:'$1 m', ko:'$1 m', nl:'$1 m', pl:'$1 m', uk:'$1 м', sw:'$1 m', so:'$1 m', am:'$1 ሜ', vi:'$1 m' } },
    { re: /الخلايا\s*:/g, map: { en:'Cells:', fr:'Cellules :', tr:'Hücre:', es:'Celdas:', de:'Zellen:', it:'Celle:', pt:'Células:', ru:'Ячейки:', fa:'سلول‌ها:', ur:'سیلز:', hi:'सेल्स:', bn:'সেল:', id:'Sel:', ms:'Sel:', 'zh-CN':'网格:', ja:'セル:', ko:'셀:', nl:'Cellen:', pl:'Komórki:', uk:'Комірки:', sw:'Seli:', so:'Unugyo:', am:'ሴሎች:', vi:'Ô:' } },
    { re: /صافي بدون تكرار\s*:/g, map: { en:'Unique places:', fr:'Lieux uniques :', tr:'Benzersiz:', es:'Únicos:', de:'Eindeutig:', it:'Unici:', pt:'Únicos:', ru:'Уникальных:', fa:'نتایج یکتا:', ur:'خالص مقامات:', hi:'अद्वितीय:', bn:'ইউনিক:', id:'Unik:', ms:'Unik:', 'zh-CN':'去重结果:', ja:'重複なし:', ko:'고유 결과:', nl:'Uniek:', pl:'Unikalne:', uk:'Унікальних:', sw:'Maeneo halisi:', so:'Goobo gaar ah:', am:'ልዩ ቦታዎች:', vi:'Kết quả duy nhất:' } }
  ];

  let currentLang = 'ar';
  let observer = null;
  let isApplying = false;

  const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;
  const runtimeCache = {};
  const pendingNodesByLang = new Map();
  let batchTimer = null;

  function loadRuntimeLangCache(lang) {
    if (runtimeCache[lang]) return runtimeCache[lang];
    try {
      runtimeCache[lang] = JSON.parse(localStorage.getItem('georadar_i18n_cache_' + lang) || '{}') || {};
    } catch (_) {
      runtimeCache[lang] = {};
    }
    return runtimeCache[lang];
  }

  function saveRuntimeLangCache(lang) {
    try {
      const obj = runtimeCache[lang] || {};
      const keys = Object.keys(obj);
      if (keys.length > 600) {
        const trimmed = {};
        keys.slice(-500).forEach(k => { trimmed[k] = obj[k]; });
        runtimeCache[lang] = trimmed;
      }
      localStorage.setItem('georadar_i18n_cache_' + lang, JSON.stringify(runtimeCache[lang]));
    } catch (_) {}
  }

  function scheduleBatchServerTranslate(lang) {
    if (batchTimer || lang === 'ar') return;
    batchTimer = setTimeout(async () => {
      batchTimer = null;
      const set = pendingNodesByLang.get(lang);
      if (!set || set.size === 0) return;
      const batch = Array.from(set).slice(0, 45);
      batch.forEach(t => set.delete(t));
      try {
        const res = await fetch('/api/translate-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lang, texts: batch })
        });
        if (!res.ok) return;
        const data = await res.json();
        const map = (data && data.translations) || {};
        const cache = loadRuntimeLangCache(lang);
        let anyNew = false;
        for (const [k, v] of Object.entries(map)) {
          if (v && v !== k) {
            cache[k] = v;
            anyNew = true;
          }
        }
        if (anyNew) {
          saveRuntimeLangCache(lang);
          if (currentLang === lang) {
            isApplying = true;
            try { walkAndTranslate(document.body, lang); } finally { isApplying = false; }
          }
        }
      } catch (_) {}
      if (set.size > 0 && currentLang === lang) scheduleBatchServerTranslate(lang);
    }, 180);
  }

  function translateText(raw, lang) {
    if (!raw || lang === 'ar') return raw;
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    if (DICT[trimmed] && DICT[trimmed][lang]) {
      return raw.replace(trimmed, DICT[trimmed][lang]);
    }
    // Strip leading/trailing emojis, bullets, or arrows (e.g. "⏸ إيقاف مؤقت", "📍 خريطة ↗") and match DICT!
    const coreMatch = trimmed.match(/^([^\u0600-\u06FFa-zA-Z0-9]*)(.+?)([^\u0600-\u06FFa-zA-Z0-9]*)$/);
    if (coreMatch) {
      const coreText = coreMatch[2].trim();
      if (coreText && DICT[coreText] && DICT[coreText][lang]) {
        return raw.replace(coreText, DICT[coreText][lang]);
      }
    }
    if (CITY_LATIN_MAP[trimmed] && lang !== 'ar' && lang !== 'ur' && lang !== 'fa') {
      return raw.replace(trimmed, CITY_LATIN_MAP[trimmed]);
    }
    const cache = loadRuntimeLangCache(lang);
    if (cache[trimmed]) {
      return raw.replace(trimmed, cache[trimmed]);
    }
    let out = raw;
    for (const rule of DYNAMIC_REPLACEMENTS) {
      if (rule.re.test(out) && rule.map[lang]) {
        out = out.replace(rule.re, rule.map[lang]);
      }
    }
    // If any Arabic text still remains (e.g. dynamic messages/toasts/instructions), queue for silent server batch translation!
    if (ARABIC_CHAR_RE.test(out) && trimmed.length >= 2 && trimmed.length <= 260) {
      if (!pendingNodesByLang.has(lang)) pendingNodesByLang.set(lang, new Set());
      pendingNodesByLang.get(lang).add(trimmed);
      scheduleBatchServerTranslate(lang);
    }
    return out;
  }

  function walkAndTranslate(root, lang) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return NodeFilter.FILTER_REJECT;
        if (p.closest('#settingsLanguageSelect, .native-lang-select, [data-i18n-skip="1"]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);

    for (const node of nodes) {
      // If app JS dynamically overwrote this text node with new Arabic text, refresh __i18nOrig!
      if (node.__i18nOrig === undefined || (node.nodeValue !== node.__i18nLastApplied && ARABIC_CHAR_RE.test(node.nodeValue || ''))) {
        node.__i18nOrig = node.nodeValue;
      }
      const base = node.__i18nOrig;
      const target = lang === 'ar' ? base : translateText(base, lang);
      node.__i18nLastApplied = target;
      if (node.nodeValue !== target) node.nodeValue = target;
    }

    if (root.querySelectorAll) {
      root.querySelectorAll('select:not(#settingsLanguageSelect):not(.native-lang-select) option').forEach((opt) => {
        if (opt.dataset.i18nOrigOpt === undefined) opt.dataset.i18nOrigOpt = opt.textContent || '';
        const origOpt = opt.dataset.i18nOrigOpt;
        const nextOpt = lang === 'ar' ? origOpt : translateText(origOpt, lang);
        if (opt.textContent !== nextOpt) opt.textContent = nextOpt;
      });
      root.querySelectorAll('input[placeholder], textarea[placeholder]').forEach((el) => {
        if (el.dataset.i18nOrigPh === undefined) el.dataset.i18nOrigPh = el.getAttribute('placeholder') || '';
        const origPh = el.dataset.i18nOrigPh;
        const nextPh = lang === 'ar' ? origPh : translateText(origPh, lang);
        if (el.getAttribute('placeholder') !== nextPh) el.setAttribute('placeholder', nextPh);
      });
    }
  }

  function populateSelectOptions(sel) {
    if (!sel) return;
    sel.innerHTML = '';
    for (const opt of LANG_OPTIONS) {
      const o = document.createElement('option');
      o.value = opt.code;
      o.textContent = opt.label;
      sel.appendChild(o);
    }
    sel.value = currentLang;
  }

  function syncAllLanguageSelects(lang) {
    document.querySelectorAll('#settingsLanguageSelect, .native-lang-select').forEach((sel) => {
      if (sel.options.length !== LANG_OPTIONS.length) populateSelectOptions(sel);
      if (sel.value !== lang) sel.value = lang;
    });
  }

  function mountNativeSelectIntoSlot(slotId) {
    const slot = document.getElementById(slotId);
    if (!slot || slot.querySelector('.native-lang-select')) return;
    slot.innerHTML = '';
    const sel = document.createElement('select');
    sel.className = 'native-lang-select w-full bg-[#0f1c30] border border-slate-600/70 focus:border-emerald-500 rounded-xl px-2.5 py-2 text-xs font-bold text-white focus:outline-none cursor-pointer';
    sel.setAttribute('aria-label', 'Language / اللغة');
    sel.setAttribute('data-i18n-skip', '1');
    populateSelectOptions(sel);
    sel.addEventListener('change', () => window.applyNativeAppLanguage(sel.value));
    slot.appendChild(sel);
  }

  window.applyNativeAppLanguage = function (langCode) {
    const code = LANG_OPTIONS.some((l) => l.code === langCode) ? langCode : 'ar';
    currentLang = code;
    try {
      localStorage.setItem(STORAGE_KEY, code);
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; domain=' + window.location.hostname + '; path=/';
    } catch (_) {}

    document.documentElement.lang = code;
    document.documentElement.dir = RTL_LANGS.has(code) ? 'rtl' : 'ltr';
    syncAllLanguageSelects(code);

    isApplying = true;
    try {
      if (!window.__origDocTitle) window.__origDocTitle = document.title;
      document.title = code === 'ar' ? window.__origDocTitle : translateText(window.__origDocTitle, code);
      walkAndTranslate(document.body, code);
    } finally {
      isApplying = false;
    }
  };

  window.applySettingsLanguageSelection = function (langCode) {
    window.applyNativeAppLanguage(langCode);
  };

  function startObserver() {
    if (observer || !document.body) return;
    let raf = null;
    observer = new MutationObserver(() => {
      if (isApplying || currentLang === 'ar') return;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        isApplying = true;
        try {
          walkAndTranslate(document.body, currentLang);
        } finally {
          isApplying = false;
        }
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function detectDeviceSystemLanguage() {
    try {
      const list = (Array.isArray(navigator.languages) && navigator.languages.length > 0)
        ? navigator.languages
        : [navigator.language || navigator.userLanguage || 'ar'];
      for (const raw of list) {
        const norm = String(raw || '').trim();
        if (!norm) continue;
        const lower = norm.toLowerCase();
        if (lower.startsWith('zh')) return 'zh-CN';
        const base = lower.split('-')[0];
        const exact = LANG_OPTIONS.find((l) => l.code.toLowerCase() === lower || l.code.toLowerCase() === base);
        if (exact) return exact.code;
      }
    } catch (_) {}
    return 'ar';
  }

  function initNativeI18n() {
    let saved = '';
    try {
      const s = localStorage.getItem(STORAGE_KEY);
      if (s && LANG_OPTIONS.some((l) => l.code === s)) saved = s;
    } catch (_) {}
    if (!saved) {
      saved = detectDeviceSystemLanguage();
    }
    currentLang = saved;
    const settingsSel = document.getElementById('settingsLanguageSelect');
    if (settingsSel) populateSelectOptions(settingsSel);
    mountNativeSelectIntoSlot('sidebarTranslateSlot');
    mountNativeSelectIntoSlot('loginTranslateSlot');
    window.applyNativeAppLanguage(saved);
    startObserver();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNativeI18n);
  } else {
    initNativeI18n();
  }
})();
