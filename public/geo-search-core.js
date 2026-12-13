/* GeoRadar Production-Grade Global Search, Strict Category & Relevance Engine
 * - 100% Real OpenStreetMap (Overpass / Nominatim / Photon) Data Only
 * - Strict Arabic & English Category Tag Mapping + Negative Exclusion Filters
 * - Custom Free-Text Strict Name/Tag Relevance Validator
 * - Worldwide Dynamic Overlapping Sub-Grid Planner (Up to 10,000 Real Places)
 * - Strict Deduplication by OSM ID + Coordinates + Normalized Name
 */
(function (global) {
  'use strict';

  var MAX_RESULTS_CAP = 10000;

  function normalizeText(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizePhoneDigits(phone) {
    var d = String(phone || '').replace(/[^\d]/g, '');
    return d.length >= 9 ? d.slice(-9) : d;
  }

  var STRICT_CATEGORIES = [
    {
      key: 'grocery',
      triggerRe: /بقال|تموين|سوبر\s*ماركت|سوبرماركت|ميني\s*ماركت|مواد\s*غذائ|ماركت|دكان|grocery|supermarket|convenience|mini\s*market/i,
      synonyms: ['بقالة', 'تموينات', 'سوبر ماركت', 'ميني ماركت', 'مواد غذائية', 'grocery', 'supermarket'],
      osmFilters: [
        'nwr["shop"~"^(convenience|supermarket|grocery|general|greengrocer|mini_market|food)$"]',
        'nwr["name"~"بقال|تموين|سوبر\\s*ماركت|سوبرماركت|ميني\\s*ماركت|مواد\\s*غذائ|grocery|supermarket",i]'
      ],
      allowedTags: ['convenience', 'supermarket', 'grocery', 'general', 'greengrocer', 'mini_market', 'food'],
      includeNameRe: /بقال|تموين|سوبر\s*ماركت|سوبرماركت|ميني\s*ماركت|غذائ|ماركت|دكان|grocery|supermarket|minimarket|mini\s*market|food\s*mart/i,
      excludeTags: ['bag', 'bags', 'luggage', 'clothes', 'shoes', 'tobacco', 'e-cigarette', 'jewelry', 'beauty', 'hairdresser', 'furniture', 'car', 'car_repair', 'books', 'stationery', 'mobile_phone', 'electronics', 'tailor', 'laundry', 'dry_cleaning', 'perfumery', 'cosmetics', 'optician', 'watches', 'toys', 'gift', 'florist', 'pharmacy'],
      excludeNameRe: /شنط|حقائب|حقيب|أحذي|احذي|ملابس|أزياء|ازياء|قات|مقوت|دخان|تبغ|شيشة|معسل|عطور|تجميل|حلاق|خياط|مغسل|ورشة|بنشر|مجوهرات|ذهب|أثاث|اثاث|مكتبة|قرطاسي|جوال|موبايل|هواتف|صيدل|مطعم|كافيه|فندق|بنك|صراف|bag|luggage|tobacco|qat|khat|clothes|shoes|barber|tailor|jewelry|furniture|salon/i
    },
    {
      key: 'pharmacy',
      triggerRe: /صيدل|دواء|أدوي|ادوي|pharmacy|drugstore|chemist/i,
      synonyms: ['صيدلية', 'صيدليات', 'pharmacy'],
      osmFilters: [
        'nwr["amenity"="pharmacy"]',
        'nwr["healthcare"="pharmacy"]',
        'nwr["name"~"صيدل|pharmacy|drugstore",i]'
      ],
      allowedTags: ['pharmacy', 'chemist'],
      includeNameRe: /صيدل|أدوي|ادوي|دواء|pharmacy|drugstore|chemist/i,
      excludeTags: ['restaurant', 'cafe', 'supermarket', 'convenience', 'clothes', 'hotel'],
      excludeNameRe: /مطعم|بقال|فندق|ملابس|حلاق/i
    },
    {
      key: 'restaurant',
      triggerRe: /مطعم|مطاعم|كافيه|مقهى|مطبخ|بوفيه|وجبات\s*سريع|مشويات|شاورما|بيتزا|مخبز|restaurant|cafe|fast\s*food|coffee|bakery/i,
      synonyms: ['مطعم', 'كافيه', 'مقهى', 'وجبات سريعة', 'restaurant', 'cafe'],
      osmFilters: [
        'nwr["amenity"~"^(restaurant|fast_food|cafe|food_court)$"]',
        'nwr["shop"="bakery"]',
        'nwr["name"~"مطعم|بوفيه|كافيه|مقهى|مطبخ|شاورما|مشويات|بيتزا|restaurant|cafe|coffee|bakery",i]'
      ],
      allowedTags: ['restaurant', 'fast_food', 'cafe', 'food_court', 'bakery', 'ice_cream'],
      includeNameRe: /مطعم|بوفيه|كافيه|مقهى|مطبخ|شاورما|مشويات|بيتزا|برجر|مخبز|restaurant|cafe|coffee|bakery|bistro|grill|pizza|burger/i,
      excludeTags: ['pharmacy', 'hospital', 'bank', 'clothes', 'bag', 'car_repair'],
      excludeNameRe: /صيدل|مستشف|بنك|صراف|ملابس|شنط|ورشة/i
    },
    {
      key: 'medical',
      triggerRe: /مستشف|عياد|طبي|مستوصف|مختبر|أسنان|اسنان|دكتور|صحي|hospital|clinic|doctor|dentist|medical/i,
      synonyms: ['مستشفى', 'عيادة', 'مركز طبي', 'مستوصف', 'hospital', 'clinic'],
      osmFilters: [
        'nwr["amenity"~"^(hospital|clinic|doctors|dentist)$"]',
        'nwr["healthcare"~"^(hospital|clinic|doctor|dentist|laboratory|centre)$"]',
        'nwr["name"~"مستشف|عياد|مركز\\s*طبي|مستوصف|مختبر|أسنان|اسنان|hospital|clinic|medical|dental",i]'
      ],
      allowedTags: ['hospital', 'clinic', 'doctors', 'doctor', 'dentist', 'laboratory', 'centre', 'healthcare'],
      includeNameRe: /مستشف|عياد|طبي|مستوصف|مختبر|أسنان|اسنان|دكتور|صحي|hospital|clinic|doctor|dentist|medical|health/i,
      excludeTags: ['restaurant', 'cafe', 'hotel', 'supermarket', 'clothes'],
      excludeNameRe: /مطعم|فندق|بقال|ملابس|شنط/i
    },
    {
      key: 'hotel',
      triggerRe: /فندق|فنادق|أجنحة|اجنحة|شقق\s*مفروش|استراح|نزل|hotel|guest\s*house|motel|resort|hostel/i,
      synonyms: ['فندق', 'فنادق', 'أجنحة فندقية', 'hotel', 'guest house'],
      osmFilters: [
        'nwr["tourism"~"^(hotel|guest_house|hostel|motel|apartment|resort|chalet)$"]',
        'nwr["name"~"فندق|أجنحة|اجنحة|شقق\\s*مفروش|hotel|resort|motel|hostel|inn",i]'
      ],
      allowedTags: ['hotel', 'guest_house', 'hostel', 'motel', 'apartment', 'resort', 'chalet'],
      includeNameRe: /فندق|أجنحة|اجنحة|شقق\s*مفروش|استراح|نزل|hotel|resort|motel|hostel|suites|inn/i,
      excludeTags: ['pharmacy', 'bank', 'supermarket', 'car_repair'],
      excludeNameRe: /صيدل|بنك|صراف|بقال|ورشة/i
    },
    {
      key: 'finance',
      triggerRe: /بنك|بنوك|صراف|مصرف|حوالات|تحويل\s*أموال|bank|exchange|bureau_de_change|atm/i,
      synonyms: ['بنك', 'شركة صرافة', 'صرافة', 'bank', 'currency exchange'],
      osmFilters: [
        'nwr["amenity"~"^(bank|bureau_de_change|atm)$"]',
        'nwr["name"~"بنك|صراف|مصرف|حوالات|bank|exchange",i]'
      ],
      allowedTags: ['bank', 'bureau_de_change', 'atm'],
      includeNameRe: /بنك|صراف|مصرف|حوالات|تحويل|bank|exchange|atm/i,
      excludeTags: ['restaurant', 'hotel', 'pharmacy', 'clothes'],
      excludeNameRe: /مطعم|فندق|صيدل|ملابس|بقال/i
    },
    {
      key: 'company',
      triggerRe: /شرك|مؤسس|مكتب|مقاولات|عقار|تجار|استيراد|company|office|agency|corp/i,
      synonyms: ['شركة', 'مؤسسة', 'مكتب', 'company', 'office'],
      osmFilters: [
        'nwr["office"]',
        'nwr["name"~"شرك|مؤسس|مكتب|مقاولات|عقار|company|office|agency|group|corp",i]'
      ],
      allowedTags: ['company', 'office', 'estate_agent', 'lawyer', 'accountant', 'architect', 'consulting', 'it', 'insurance', 'ngo', 'telecommunication', 'travel_agent'],
      includeNameRe: /شرك|مؤسس|مكتب|مقاولات|عقار|تجار|استيراد|مجموعة|company|office|agency|corp|ltd|llc|group/i,
      excludeTags: ['restaurant', 'cafe', 'fast_food', 'bakery', 'hairdresser'],
      excludeNameRe: /مطعم|بقال|حلاق|مخبز/i
    },
    {
      key: 'mall',
      triggerRe: /مول|مولات|مركز\s*تجاري|سوق|mall|department\s*store|shopping\s*center|marketplace/i,
      synonyms: ['مول', 'مركز تجاري', 'سوق', 'mall', 'shopping center'],
      osmFilters: [
        'nwr["shop"~"^(mall|department_store)$"]',
        'nwr["amenity"="marketplace"]',
        'nwr["name"~"مول|مركز\\s*تجاري|سوق|mall|plaza|center|centre|market",i]'
      ],
      allowedTags: ['mall', 'department_store', 'marketplace'],
      includeNameRe: /مول|مركز\s*تجاري|سوق|بلازا|mall|plaza|shopping|marketplace|center|centre/i,
      excludeTags: ['pharmacy', 'hospital', 'bank'],
      excludeNameRe: /صيدل|مستشف|بنك/i
    },
    {
      key: 'electronics',
      triggerRe: /جوال|تلفون|هاتف|موبايل|كمبيوتر|إلكترون|الكترون|لابتوب|mobile|phone|electronics|computer/i,
      synonyms: ['محل جوالات', 'تلفونات', 'إلكترونيات', 'mobile phone', 'electronics'],
      osmFilters: [
        'nwr["shop"~"^(mobile_phone|electronics|computer|telecommunication|appliance)$"]',
        'nwr["name"~"جوال|تلفون|موبايل|كمبيوتر|إلكترون|الكترون|هاتف|mobile|phone|electronics|computer|tech",i]'
      ],
      allowedTags: ['mobile_phone', 'electronics', 'computer', 'telecommunication', 'appliance'],
      includeNameRe: /جوال|تلفون|موبايل|كمبيوتر|إلكترون|الكترون|لابتوب|هاتف|mobile|phone|electronics|computer|tech/i,
      excludeTags: ['restaurant', 'pharmacy', 'hotel', 'supermarket'],
      excludeNameRe: /مطعم|صيدل|فندق|بقال/i
    },
    {
      key: 'government',
      triggerRe: /حكوم|وزار|محكم|نياب|جمرك|منفذ|شرط|بلدي|government|court|townhall|ministry|police|public_building/i,
      synonyms: ['جهة حكومية', 'وزارة', 'محكمة', 'government', 'townhall'],
      osmFilters: [
        'nwr["office"="government"]',
        'nwr["amenity"~"^(townhall|public_building|courthouse|police|post_office)$"]',
        'nwr["name"~"وزار|محكم|نياب|جمرك|بلدي|شرط|مصلح|حكوم|ministry|court|police|government|municipality",i]'
      ],
      allowedTags: ['government', 'townhall', 'public_building', 'courthouse', 'police', 'post_office'],
      includeNameRe: /وزار|محكم|نياب|جمرك|بلدي|شرط|مصلح|حكوم|هيئة|ministry|court|police|government|townhall|municipality/i,
      excludeTags: ['restaurant', 'cafe', 'shop', 'hotel'],
      excludeNameRe: /مطعم|فندق|بقال/i
    },
    {
      key: 'education',
      triggerRe: /مدرس|جامع|معهد|أكاديم|اكاديم|روض|كلي|تعليم|school|university|college|institute|academy/i,
      synonyms: ['مدرسة', 'جامعة', 'معهد', 'school', 'university'],
      osmFilters: [
        'nwr["amenity"~"^(school|university|college|kindergarten|language_school)$"]',
        'nwr["name"~"مدرس|جامع|معهد|أكاديم|اكاديم|روض|كلي|school|university|college|academy|institute",i]'
      ],
      allowedTags: ['school', 'university', 'college', 'kindergarten', 'language_school'],
      includeNameRe: /مدرس|جامع|معهد|أكاديم|اكاديم|روض|كلي|school|university|college|academy|institute/i,
      excludeTags: ['restaurant', 'hotel', 'pharmacy'],
      excludeNameRe: /مطعم|فندق|صيدل|بقال/i
    },
    {
      key: 'auto_fuel',
      triggerRe: /محط.*وقود|بنزين|ورش|بنشر|قطع\s*غيار|سيارات|fuel|gas\s*station|garage|car\s*repair/i,
      synonyms: ['محطة وقود', 'ورشة سيارات', 'قطع غيار', 'fuel', 'car repair'],
      osmFilters: [
        'nwr["amenity"~"^(fuel|car_wash|car_rental)$"]',
        'nwr["shop"~"^(car|car_repair|car_parts|tyres)$"]',
        'nwr["name"~"محط.*وقود|بنزين|ورش|بنشر|قطع\\s*غيار|سيارات|fuel|gas|garage|auto|motors",i]'
      ],
      allowedTags: ['fuel', 'car_wash', 'car_rental', 'car', 'car_repair', 'car_parts', 'tyres'],
      includeNameRe: /محط|وقود|بنزين|ورش|بنشر|قطع\s*غيار|سيارات|fuel|gas|petrol|garage|auto|motors|tyre|tire/i,
      excludeTags: ['restaurant', 'pharmacy', 'hotel', 'clothes'],
      excludeNameRe: /مطعم|صيدل|فندق|ملابس/i
    },
    {
      key: 'hall_leisure',
      triggerRe: /مسبح|مسابح|نادي|نوادي|صالة|صالات|قاعة|قاعات|أفراح|افراح|رياض|جيم|pool|club|hall|gym|fitness/i,
      synonyms: ['صالة أفراح', 'قاعة', 'نادي رياضي', 'مسبح', 'gym', 'swimming pool'],
      osmFilters: [
        'nwr["leisure"~"^(swimming_pool|sports_centre|fitness_centre|stadium)$"]',
        'nwr["amenity"~"^(events_venue|community_centre)$"]',
        'nwr["name"~"مسبح|نادي|صالة|قاعة|جيم|رياض|pool|club|hall|gym|fitness",i]'
      ],
      allowedTags: ['swimming_pool', 'sports_centre', 'fitness_centre', 'stadium', 'events_venue', 'community_centre'],
      includeNameRe: /مسبح|نادي|صالة|قاعة|جيم|رياض|أفراح|افراح|pool|club|hall|gym|fitness|venue/i,
      excludeTags: ['pharmacy', 'bank', 'hospital'],
      excludeNameRe: /صيدل|بنك|مستشف/i
    },
    {
      key: 'fashion',
      triggerRe: /ملابس|أحذي|احذي|شنط|حقائب|عطور|تجميل|أزياء|ازياء|clothes|shoes|bag|bags|fashion|perfume|boutique/i,
      synonyms: ['ملابس', 'أحذية', 'حقائب', 'عطور', 'clothes', 'shoes', 'fashion'],
      osmFilters: [
        'nwr["shop"~"^(clothes|shoes|bag|boutique|perfumery|cosmetics|fashion)$"]',
        'nwr["name"~"ملابس|أحذي|احذي|شنط|حقائب|عطور|تجميل|أزياء|ازياء|clothes|shoes|bag|fashion|boutique",i]'
      ],
      allowedTags: ['clothes', 'shoes', 'bag', 'boutique', 'perfumery', 'cosmetics', 'fashion'],
      includeNameRe: /ملابس|أحذي|احذي|شنط|حقائب|عطور|تجميل|أزياء|ازياء|بوتيك|clothes|shoes|bag|fashion|boutique|perfume/i,
      excludeTags: ['pharmacy', 'hospital', 'bank', 'supermarket', 'convenience'],
      excludeNameRe: /صيدل|مستشف|بنك|بقال|سوبر\s*ماركت/i
    }
  ];

  function buildQueryPlan(rawQuery) {
    var q = String(rawQuery || '').trim();
    if (!q) {
      return {
        mode: 'comprehensive',
        category: null,
        synonyms: [],
        osmFilters: [
          'nwr["name"]["shop"]',
          'nwr["name"]["amenity"]',
          'nwr["name"]["office"]',
          'nwr["name"]["tourism"]',
          'nwr["name"]["healthcare"]',
          'nwr["name"]["leisure"]'
        ]
      };
    }

    for (var i = 0; i < STRICT_CATEGORIES.length; i++) {
      var cat = STRICT_CATEGORIES[i];
      if (cat.triggerRe.test(q)) {
        var syns = [q];
        for (var j = 0; j < cat.synonyms.length; j++) {
          if (syns.indexOf(cat.synonyms[j]) === -1) syns.push(cat.synonyms[j]);
        }
        return {
          mode: 'category',
          category: cat,
          synonyms: syns,
          osmFilters: cat.osmFilters.slice()
        };
      }
    }

    // Custom free-text query: strict regex matching real name + normalized Arabic root
    var safeEsc = q.replace(/["\\]/g, '').slice(0, 60);
    var norm = normalizeText(q);
    var stripped = norm.replace(/^ال/, '').trim();
    var regexParts = [safeEsc];
    if (stripped && stripped.length >= 2 && stripped !== safeEsc.toLowerCase()) {
      regexParts.push(stripped.replace(/["\\]/g, ''));
    }
    var rx = regexParts.join('|');
    return {
      mode: 'custom',
      category: null,
      synonyms: stripped && stripped !== q.toLowerCase() ? [q, stripped] : [q],
      osmFilters: [
        'nwr["name"~"' + rx + '",i]'
      ]
    };
  }

  function isPlaceStrictlyRelevant(place, rawQuery, osmTags) {
    if (!place || !place.name || !isFinite(place.lat) || !isFinite(place.lng)) return false;
    var normName = normalizeText(place.name);
    if (!normName || normName.length < 2) return false;
    if (/^(unknown|unnamed|null|undefined|test|fake|ghost|بدون اسم|غير معروف|موقع غير مسمى|\d+)$/i.test(normName)) {
      return false;
    }

    var q = String(rawQuery || '').trim();
    if (!q) return true; // Comprehensive full-area scan accepts all real named POIs

    var plan = buildQueryPlan(q);
    var tags = osmTags || {};
    var tagVals = [
      tags.shop, tags.amenity, tags.office, tags.tourism, tags.healthcare, tags.leisure,
      place.category
    ].filter(Boolean).map(function (v) { return String(v).toLowerCase().trim(); });

    if (plan.mode === 'category' && plan.category) {
      var cat = plan.category;
      // 1. Hard negative exclusion first (prevents bag shops, qat markets, tobacco, etc. from polluting groceries!)
      if (cat.excludeTags && tagVals.some(function (tv) { return cat.excludeTags.indexOf(tv) !== -1; })) {
        return false;
      }
      if (cat.excludeNameRe && cat.excludeNameRe.test(place.name)) {
        return false;
      }
      // 2. Must match EITHER verified OSM category tag OR strict category name regex
      var hasAllowedTag = cat.allowedTags && tagVals.some(function (tv) { return cat.allowedTags.indexOf(tv) !== -1; });
      var hasMatchingName = cat.includeNameRe && cat.includeNameRe.test(place.name);
      return Boolean(hasAllowedTag || hasMatchingName);
    }

    // Custom free-text query: strictly require token match in real name or verified category tags
    var normQ = normalizeText(q);
    var tokens = normQ.split(' ').filter(function (t) {
      return t.length >= 2 && ['في', 'من', 'على', 'الى', 'عن', 'محل', 'محلات', 'in', 'at', 'of', 'the', 'and'].indexOf(t) === -1;
    });
    if (tokens.length === 0) tokens = [normQ];
    var searchable = normName + ' ' + normalizeText(tagVals.join(' '));
    return tokens.some(function (tok) {
      var stem = tok.replace(/^ال/, '');
      return searchable.indexOf(tok) !== -1 || (stem.length >= 2 && searchable.indexOf(stem) !== -1);
    });
  }

  function createStrictDeduplicator() {
    var byId = new Set();
    var byCoordName = new Set();
    var byPhoneName = new Set();
    return {
      checkAndAdd: function (item) {
        if (!item || !item.name || !isFinite(item.lat) || !isFinite(item.lng)) return false;
        var pid = String(item.id || '').trim();
        var nName = normalizeText(item.name);
        if (!nName) return false;
        var k4 = nName + '|' + Number(item.lat).toFixed(4) + '|' + Number(item.lng).toFixed(4);
        var k3 = nName + '|' + Number(item.lat).toFixed(3) + '|' + Number(item.lng).toFixed(3);
        var ph = normalizePhoneDigits(item.phone);
        var pk = ph.length >= 7 ? (ph + '|' + nName.slice(0, 18)) : '';

        if (pid && pid.indexOf('osm_') === 0 && byId.has(pid)) return false;
        if (byCoordName.has(k4) || byCoordName.has(k3)) return false;
        if (pk && byPhoneName.has(pk)) return false;

        if (pid && pid.indexOf('osm_') === 0) byId.add(pid);
        byCoordName.add(k4);
        byCoordName.add(k3);
        if (pk) byPhoneName.add(pk);
        return true;
      }
    };
  }

  function planGlobalGrid(bbox, options) {
    var isMobile = Boolean(options && options.isMobile);
    var isComprehensive = Boolean(options && options.isComprehensive);
    var latSpan = Math.max(0.01, Math.abs(bbox[2] - bbox[0]));
    var lngSpan = Math.max(0.01, Math.abs(bbox[3] - bbox[1]));
    var areaDeg = latSpan * lngSpan;

    var rows, cols, maxCells, maxDepth;
    if (areaDeg > 0.12) {
      rows = isMobile ? 5 : 7;
      cols = isMobile ? 5 : 7;
      maxCells = isMobile ? 120 : 200;
      maxDepth = 3;
    } else if (areaDeg > 0.025) {
      rows = isMobile ? 4 : 6;
      cols = isMobile ? 4 : 6;
      maxCells = isMobile ? 96 : 160;
      maxDepth = 3;
    } else {
      rows = isMobile ? 4 : 5;
      cols = isMobile ? 4 : 5;
      maxCells = isMobile ? 72 : 120;
      maxDepth = isComprehensive ? 3 : 2;
    }

    var stepLat = (bbox[2] - bbox[0]) / rows;
    var stepLng = (bbox[3] - bbox[1]) / cols;
    var padLat = stepLat * 0.10;
    var padLng = stepLng * 0.10;
    var cLat = (bbox[0] + bbox[2]) / 2;
    var cLng = (bbox[1] + bbox[3]) / 2;
    var cells = [];
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var s = bbox[0] + r * stepLat - padLat;
        var w = bbox[1] + c * stepLng - padLng;
        var n = bbox[0] + (r + 1) * stepLat + padLat;
        var e = bbox[1] + (c + 1) * stepLng + padLng;
        var dSq = Math.pow(((s + n) / 2) - cLat, 2) + Math.pow(((w + e) / 2) - cLng, 2);
        cells.push({ bbox: [s, w, n, e], depth: 0, distSq: dSq });
      }
    }
    cells.sort(function (a, b) { return a.distSq - b.distSq; });
    return { cells: cells, rows: rows, cols: cols, maxCells: maxCells, maxDepth: maxDepth };
  }

  global.GeoRadarCore = {
    MAX_RESULTS_CAP: MAX_RESULTS_CAP,
    STRICT_CATEGORIES: STRICT_CATEGORIES,
    normalizeText: normalizeText,
    buildQueryPlan: buildQueryPlan,
    isPlaceStrictlyRelevant: isPlaceStrictlyRelevant,
    createStrictDeduplicator: createStrictDeduplicator,
    planGlobalGrid: planGlobalGrid
  };
})(window);
