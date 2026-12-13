'use strict';

const fs = require('fs');
const path = require('path');
const { parsePhoneNumberFromString } = require('libphonenumber-js');
const turfPointInPolygonPkg = require('@turf/boolean-point-in-polygon');
const booleanPointInPolygon = turfPointInPolygonPkg.default || turfPointInPolygonPkg;

// ==================== 1. COUNTRY & PHONE NORMALIZATION / VERIFICATION ====================

const COUNTRY_NAME_TO_ISO = [
  [/اليمن|yemen|صنعاء|عدن|تعز|الحديدة|اب|إب|المكلا|حضرموت|مأرب|ذمار|عمران|صعدة/i, 'YE'],
  [/السعودية|المملكة|saudi|الرياض|جدة|مكة|المدينة|الدمام|الخبر|أبها|تبوك/i, 'SA'],
  [/مصر|egypt|القاهرة|الاسكندرية|الإسكندرية|الجيزة|المنصورة/i, 'EG'],
  [/الإمارات|الامارات|uae|emirates|دبي|ابوظبي|أبوظبي|الشارقة|عجمان/i, 'AE'],
  [/الأردن|الاردن|jordan|عمان|إربد|الزرقاء/i, 'JO'],
  [/الكويت|kuwait/i, 'KW'],
  [/قطر|qatar|الدوحة/i, 'QA'],
  [/عمان|عُمان|oman|مسقط|صلالة/i, 'OM'],
  [/البحرين|bahrain|المنامة/i, 'BH'],
  [/العراق|iraq|بغداد|البصرة|أربيل/i, 'IQ'],
  [/لبنان|lebanon|بيروت/i, 'LB'],
  [/سوريا|syria|دمشق|حلب/i, 'SY'],
  [/المغرب|morocco|الرباط|الدار البيضاء|مراكش/i, 'MA'],
  [/الجزائر|algeria/i, 'DZ'],
  [/تونس|tunisia/i, 'TN'],
  [/السودان|sudan|الخرطوم/i, 'SD'],
  [/تركيا|turkey|türkiye|اسطنبول|إسطنبول|أنقرة/i, 'TR'],
  [/united states|usa|\bus\b|new york|california/i, 'US'],
  [/united kingdom|\buk\b|britain|london/i, 'GB'],
  [/germany|deutschland|berlin|munich/i, 'DE'],
  [/france|paris|lyon/i, 'FR']
];

function resolveCountryIso(country = '', city = '', fallback = 'YE') {
  const combined = `${String(country || '').trim()} ${String(city || '').trim()}`.trim();
  if (/^[A-Z]{2}$/i.test(String(country || '').trim())) {
    return String(country).trim().toUpperCase();
  }
  for (const [rx, iso] of COUNTRY_NAME_TO_ISO) {
    if (rx.test(combined)) return iso;
  }
  return fallback || 'YE';
}

function isFakeOrPlaceholderPhone(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 15) return true;
  if (/(\d)\1{5,}/.test(digits)) return true;
  if (/1234567|7654321|0123456|771250000|000000/.test(digits)) return true;
  if (/^(19|20)\d{6}$/.test(digits)) return true;
  return false;
}

/**
 * Normalizes and structurally validates a raw phone number using libphonenumber-js.
 * NEVER fabricates numbers and NEVER claims a number is "active/working" based on format alone.
 */
function normalizeAndValidatePhone(rawVal = '', defaultCountryIso = 'YE') {
  const raw = String(rawVal || '').trim();
  if (!raw) {
    return {
      raw: null,
      normalized: null,
      e164: null,
      country: defaultCountryIso || null,
      validStructure: false,
      verificationState: 'missing',
      verificationLabel: 'لا يوجد رقم',
      reason: 'لم يُعثر على رقم عام'
    };
  }
  if (isFakeOrPlaceholderPhone(raw)) {
    return {
      raw,
      normalized: null,
      e164: null,
      country: defaultCountryIso || null,
      validStructure: false,
      verificationState: 'invalid',
      verificationLabel: 'رقم غير صالح أو تجريبي',
      reason: 'تم استبعاد رقم غير صالح البنية'
    };
  }

  let candidate = raw.replace(/[\u200E\u200F\u202A-\u202E]/g, '').trim();
  if (candidate.startsWith('00')) {
    candidate = '+' + candidate.slice(2);
  }

  try {
    const parsed = parsePhoneNumberFromString(candidate, defaultCountryIso || 'YE');
    if (parsed && parsed.isValid()) {
      const national = parsed.nationalNumber || '';
      if (isFakeOrPlaceholderPhone(national)) {
        return {
          raw,
          normalized: null,
          e164: null,
          country: parsed.country || defaultCountryIso || null,
          validStructure: false,
          verificationState: 'invalid',
          verificationLabel: 'رقم غير صالح',
          reason: 'تم استبعاد رقم غير صالح البنية'
        };
      }
      return {
        raw,
        normalized: parsed.formatInternational(),
        e164: parsed.number,
        country: parsed.country || defaultCountryIso || null,
        validStructure: true,
        verificationState: 'structure_valid_only',
        verificationLabel: 'صالح البنية فقط (غير مختبر بالاتصال)',
        reason: null
      };
    }
  } catch (_) {}

  return {
    raw,
    normalized: null,
    e164: null,
    country: defaultCountryIso || null,
    validStructure: false,
    verificationState: 'invalid',
    verificationLabel: 'صيغة غير مطابقة',
    reason: 'توجد نتائج غير مؤكدة'
  };
}

function extractValidatedPhonesFromHtmlOrText(rawText = '', defaultCountryIso = 'YE') {
  const text = String(rawText || '');
  if (!text) return [];
  const candidates = [];

  // 1. Explicit tel: / WhatsApp links (highest signal on official business websites)
  const linkMatches = text.matchAll(/(?:tel:|wa\.me\/|api\.whatsapp\.com\/send\?phone=)(\+?[0-9\s\-().]{7,22})/gi);
  for (const m of linkMatches) {
    if (m && m[1]) candidates.push(m[1]);
  }

  // 2. JSON-LD "telephone" fields
  const ldMatches = text.matchAll(/"telephone"\s*:\s*"([^"]{6,30})"/gi);
  for (const m of ldMatches) {
    if (m && m[1]) candidates.push(m[1]);
  }

  // 3. International (+CCC ...) and regional local patterns
  const intlMatches = text.matchAll(/(?:\+|00)[1-9][0-9]{0,2}[\s\-().]*[0-9][\s\-().0-9]{6,14}/g);
  for (const m of intlMatches) {
    if (m && m[0]) candidates.push(m[0]);
  }
  if (defaultCountryIso === 'YE') {
    const yeLocal = text.matchAll(/(?<![0-9])(?:77|78|73|71|70)[0-9]{7}(?![0-9])|(?<![0-9])0[1-7][\s\-]?[0-9]{6}(?![0-9])/g);
    for (const m of yeLocal) {
      if (m && m[0]) candidates.push(m[0]);
    }
  }

  const seenE164 = new Set();
  const validated = [];
  for (const c of candidates) {
    const info = normalizeAndValidatePhone(c, defaultCountryIso);
    if (info.validStructure && info.e164 && !seenE164.has(info.e164)) {
      seenE164.add(info.e164);
      validated.push(info);
      if (validated.length >= 4) break;
    }
  }
  return validated;
}

// ==================== 2. ENTITY NORMALIZATION, MATCHING & MERGING ====================

function normalizeEntityName(str = '') {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Arabic diacritics
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanWebsiteDomain(rawUrl = '') {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  try {
    const withProto = /^https?:\/\//i.test(s) ? s : `https://${s}`;
    const u = new URL(withProto);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (!host || /^(google|goo|maps\.app|facebook|instagram|twitter|x|tiktok|youtube|wa|whatsapp)\./i.test(host)) {
      return '';
    }
    return host;
  } catch (_) {
    return '';
  }
}

function diceSimilarity(a = '', b = '') {
  const s1 = normalizeEntityName(a);
  const s2 = normalizeEntityName(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s1.length < 2 || s2.length < 2) return 0;
  const bigrams = new Map();
  for (let i = 0; i < s1.length - 1; i++) {
    const bg = s1.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
  }
  let inter = 0;
  for (let i = 0; i < s2.length - 1; i++) {
    const bg = s2.slice(i, i + 2);
    const c = bigrams.get(bg) || 0;
    if (c > 0) {
      bigrams.set(bg, c - 1);
      inter++;
    }
  }
  return (2 * inter) / (s1.length - 1 + (s2.length - 1));
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const a1 = Number(lat1);
  const o1 = Number(lng1);
  const a2 = Number(lat2);
  const o2 = Number(lng2);
  if (!Number.isFinite(a1) || !Number.isFinite(o1) || !Number.isFinite(a2) || !Number.isFinite(o2)) {
    return Infinity;
  }
  if ((a1 === 0 && o1 === 0) || (a2 === 0 && o2 === 0)) return Infinity;
  const R = 6371000;
  const dLat = ((a2 - a1) * Math.PI) / 180;
  const dLon = ((o2 - o1) * Math.PI) / 180;
  const sa =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((a1 * Math.PI) / 180) * Math.cos((a2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(sa), Math.sqrt(1 - sa));
}

/**
 * Multi-signal entity matcher with branch-separation protection.
 * Returns { isMatch, confidence (0..1), level, reasons[], likelyDifferentBranch }
 */
function scoreEntityMatch(recA, recB) {
  if (!recA || !recB) {
    return { isMatch: false, confidence: 0, level: 'low', reasons: [], likelyDifferentBranch: false };
  }
  const reasons = [];

  // Tier 1: Exact provider place ID match
  const idA = String(recA.sourcePlaceId || recA.googlePlaceId || recA.osmId || '').trim();
  const idB = String(recB.sourcePlaceId || recB.googlePlaceId || recB.osmId || '').trim();
  if (idA && idB && idA === idB) {
    return { isMatch: true, confidence: 1.0, level: 'high', reasons: ['exact_source_id'], likelyDifferentBranch: false };
  }

  const distM = haversineMeters(recA.lat, recA.lng, recB.lat, recB.lng);
  const hasBothCoords = Number.isFinite(distM);
  const nameSim = diceSimilarity(recA.name || '', recB.name || '');
  const addrSim = (recA.address && recB.address) ? diceSimilarity(recA.address, recB.address) : 0;
  const domA = cleanWebsiteDomain(recA.website || '');
  const domB = cleanWebsiteDomain(recB.website || '');
  const sameDomain = Boolean(domA && domB && domA === domB);

  const e164A = String(recA.phoneE164 || '').trim();
  const e164B = String(recB.phoneE164 || '').trim();
  const samePhone = Boolean(e164A && e164B && e164A === e164B);

  // Branch-separation guard: two records with valid coordinates > 220m apart are treated as distinct branches
  if (hasBothCoords && distM > 220) {
    return {
      isMatch: false,
      confidence: Math.min(0.45, nameSim * 0.45),
      level: 'low',
      reasons: ['distinct_branch_distance'],
      likelyDifferentBranch: nameSim >= 0.7 || sameDomain || samePhone
    };
  }

  const normA = normalizeEntityName(recA.name || '');
  const normB = normalizeEntityName(recB.name || '');
  const nameContains = Boolean(
    normA && normB &&
    ((normA.length >= 6 && normB.includes(normA)) || (normB.length >= 6 && normA.includes(normB)))
  );

  let score = 0;
  if (nameSim >= 0.92) {
    score += 0.46;
    reasons.push('exact_normalized_name');
  } else if (nameSim >= 0.78 || (nameContains && hasBothCoords && distM <= 45)) {
    score += 0.38;
    reasons.push(nameSim >= 0.78 ? 'strong_name_similarity' : 'contained_name_same_spot');
  } else if (nameSim >= 0.62) {
    score += 0.18;
    reasons.push('moderate_name_similarity');
  }

  if (hasBothCoords) {
    if (distM <= 35) {
      score += 0.36;
      reasons.push('very_close_coords');
    } else if (distM <= 90) {
      score += 0.25;
      reasons.push('close_coords');
    } else if (distM <= 180) {
      score += 0.12;
      reasons.push('nearby_coords');
    }
  }

  if (samePhone) {
    score += 0.35;
    reasons.push('same_e164_phone');
  }
  if (sameDomain) {
    score += 0.28;
    reasons.push('same_website_domain');
  }
  if (addrSim >= 0.7) {
    score += 0.2;
    reasons.push('matching_address');
  }

  // Never match on proximity alone when names strongly disagree (unless exact phone + domain agree)
  if (nameSim < 0.45 && !(samePhone && sameDomain)) {
    return { isMatch: false, confidence: Math.min(0.4, score), level: 'low', reasons, likelyDifferentBranch: false };
  }

  // Never match on name alone without at least one corroborating signal (coords, phone, domain, or strong address)
  const hasCorroboration = (hasBothCoords && distM <= 180) || samePhone || sameDomain || addrSim >= 0.7;
  const clamped = Math.min(1, Number(score.toFixed(2)));
  const isMatch = hasCorroboration && clamped >= 0.72;
  const level = clamped >= 0.85 ? 'high' : (clamped >= 0.72 ? 'medium' : 'low');

  return { isMatch, confidence: clamped, level, reasons, likelyDifferentBranch: false };
}

/**
 * Losslessly merges an incoming record into an existing canonical record.
 * Keeps richest/freshest fields, preserves all contributing sources, altNames, and phone provenance.
 */
function mergePlaceRecords(existing, incoming) {
  const nowIso = new Date().toISOString();
  const sourcesMap = new Map();
  const addSourceEntry = (src) => {
    if (!src) return;
    if (typeof src === 'string') {
      const k = src.trim();
      if (k && !sourcesMap.has(k)) sourcesMap.set(k, { name: k, url: null, fetchedAt: nowIso });
      return;
    }
    const name = String(src.name || '').trim();
    if (!name) return;
    const key = `${name}|${src.url || ''}`;
    sourcesMap.set(key, {
      name,
      url: src.url || null,
      fetchedAt: src.fetchedAt || nowIso
    });
  };

  (Array.isArray(existing.sources) ? existing.sources : []).forEach(addSourceEntry);
  if (existing.placeSource || existing.source) {
    addSourceEntry({ name: existing.placeSource || existing.source, url: existing.placeSourceUrl || null, fetchedAt: existing.fetchedAt || nowIso });
  }
  (Array.isArray(incoming.sources) ? incoming.sources : []).forEach(addSourceEntry);
  if (incoming.placeSource || incoming.source) {
    addSourceEntry({ name: incoming.placeSource || incoming.source, url: incoming.placeSourceUrl || null, fetchedAt: incoming.fetchedAt || nowIso });
  }

  // Alternate names
  const altNamesSet = new Set(Array.isArray(existing.altNames) ? existing.altNames : []);
  if (existing.name && incoming.name && normalizeEntityName(existing.name) !== normalizeEntityName(incoming.name)) {
    altNamesSet.add(incoming.name);
  }
  (Array.isArray(incoming.altNames) ? incoming.altNames : []).forEach(n => { if (n) altNamesSet.add(n); });

  // Phone selection: prefer verified structure, keep official website / map priority, collect all distinct phones
  const phonesSet = new Set();
  const collectPhones = (r) => {
    if (r.phoneNormalized) phonesSet.add(r.phoneNormalized);
    if (r.phone) phonesSet.add(r.phone);
    if (Array.isArray(r.phones)) r.phones.forEach(p => { if (p) phonesSet.add(p); });
  };
  collectPhones(existing);
  collectPhones(incoming);

  const existingHasPhone = Boolean(existing.phoneNormalized || existing.phone);
  const incomingHasPhone = Boolean(incoming.phoneNormalized || incoming.phone);
  const useIncomingPhone = incomingHasPhone && (!existingHasPhone || (incoming.phonePriority || 0) > (existing.phonePriority || 0));

  const primaryPhone = useIncomingPhone
    ? (incoming.phoneNormalized || incoming.phone || null)
    : (existing.phoneNormalized || existing.phone || null);
  const primaryPhoneRaw = useIncomingPhone
    ? (incoming.phoneRaw || incoming.phone || null)
    : (existing.phoneRaw || existing.phone || null);
  const primaryPhoneE164 = useIncomingPhone
    ? (incoming.phoneE164 || null)
    : (existing.phoneE164 || null);
  const phoneSource = useIncomingPhone
    ? (incoming.phoneSource || null)
    : (existing.phoneSource || null);
  const phoneSourceUrl = useIncomingPhone
    ? (incoming.phoneSourceUrl || null)
    : (existing.phoneSourceUrl || null);
  const phoneVerificationState = primaryPhone
    ? (useIncomingPhone ? (incoming.phoneVerificationState || 'structure_valid_only') : (existing.phoneVerificationState || 'structure_valid_only'))
    : (incoming.phoneVerificationState || existing.phoneVerificationState || 'missing');
  const phoneStatusReason = primaryPhone
    ? null
    : (incoming.phoneStatusReason || existing.phoneStatusReason || 'لم يُعثر على رقم عام');

  const pickRicher = (a, b) => {
    const sa = String(a || '').trim();
    const sb = String(b || '').trim();
    if (!sa) return sb;
    if (!sb) return sa;
    return sb.length > sa.length ? sb : sa;
  };

  const merged = {
    ...existing,
    id: existing.id || incoming.id,
    sourcePlaceId: existing.sourcePlaceId || incoming.sourcePlaceId || null,
    name: pickRicher(existing.name, incoming.name),
    altNames: Array.from(altNamesSet),
    category: pickRicher(existing.category, incoming.category),
    address: pickRicher(existing.address, incoming.address),
    district: pickRicher(existing.district, incoming.district),
    city: pickRicher(existing.city, incoming.city),
    country: pickRicher(existing.country, incoming.country),
    lat: Number.isFinite(Number(existing.lat)) && Number(existing.lat) !== 0 ? Number(existing.lat) : Number(incoming.lat),
    lng: Number.isFinite(Number(existing.lng)) && Number(existing.lng) !== 0 ? Number(existing.lng) : Number(incoming.lng),
    website: existing.website || incoming.website || null,
    rating: existing.rating || incoming.rating || null,
    reviews: Math.max(Number(existing.reviews || 0), Number(incoming.reviews || 0)) || null,
    hours: pickRicher(existing.hours, incoming.hours) || null,
    openState: pickRicher(existing.openState, incoming.openState) || null,
    phone: primaryPhone,
    phoneRaw: primaryPhoneRaw,
    phoneNormalized: primaryPhone,
    phoneE164: primaryPhoneE164,
    phones: Array.from(phonesSet),
    phoneSource,
    phoneSourceUrl,
    phonePriority: useIncomingPhone ? (incoming.phonePriority || 0) : (existing.phonePriority || 0),
    phoneVerificationState,
    phoneStatusReason,
    placeSource: existing.placeSource || existing.source || incoming.placeSource || incoming.source || 'Unknown',
    placeSourceUrl: existing.placeSourceUrl || incoming.placeSourceUrl || null,
    source: existing.placeSource || existing.source || incoming.placeSource || incoming.source || 'Unknown',
    sources: Array.from(sourcesMap.values()),
    matchConfidence: Math.max(Number(existing.matchConfidence || 0), Number(incoming.matchConfidence || 0)) || 1.0,
    fetchedAt: existing.fetchedAt || incoming.fetchedAt || nowIso,
    updatedAt: nowIso
  };

  const changed =
    (!existingHasPhone && incomingHasPhone) ||
    (!existing.website && Boolean(incoming.website)) ||
    (String(merged.address || '').length > String(existing.address || '').length) ||
    (merged.sources.length > (Array.isArray(existing.sources) ? existing.sources.length : 1));

  return { merged, changed };
}

// ==================== 3. DEDUPLICATED SPATIAL ENTITY STORE ====================

class CityPlaceStore {
  constructor() {
    this.records = [];
    this.byId = new Map();
    this.bySourcePlaceId = new Map();
    this.byPhoneE164 = new Map();
    this.spatialGrid = new Map(); // ~250m grid cells for fast O(1) neighbor lookup
  }

  _gridKey(lat, lng) {
    const la = Number(lat);
    const ln = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(ln) || (la === 0 && ln === 0)) return null;
    // ~0.0025 deg ~ 270m
    return `${Math.floor(la / 0.0025)}:${Math.floor(ln / 0.0025)}`;
  }

  _getNeighborCandidates(rec) {
    const candidates = new Set();
    const spId = String(rec.sourcePlaceId || '').trim();
    if (spId && this.bySourcePlaceId.has(spId)) {
      candidates.add(this.bySourcePlaceId.get(spId));
    }
    const e164 = String(rec.phoneE164 || '').trim();
    if (e164 && this.byPhoneE164.has(e164)) {
      for (const idx of this.byPhoneE164.get(e164)) candidates.add(idx);
    }
    const la = Number(rec.lat);
    const ln = Number(rec.lng);
    if (Number.isFinite(la) && Number.isFinite(ln) && !(la === 0 && ln === 0)) {
      const gx = Math.floor(la / 0.0025);
      const gy = Math.floor(ln / 0.0025);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = this.spatialGrid.get(`${gx + dx}:${gy + dy}`);
          if (bucket) {
            for (const idx of bucket) candidates.add(idx);
          }
        }
      }
    }
    return candidates;
  }

  _indexRecord(idx, rec) {
    if (rec.id) this.byId.set(String(rec.id), idx);
    if (rec.sourcePlaceId) this.bySourcePlaceId.set(String(rec.sourcePlaceId), idx);
    if (rec.phoneE164) {
      if (!this.byPhoneE164.has(rec.phoneE164)) this.byPhoneE164.set(rec.phoneE164, new Set());
      this.byPhoneE164.get(rec.phoneE164).add(idx);
    }
    const gk = this._gridKey(rec.lat, rec.lng);
    if (gk) {
      if (!this.spatialGrid.has(gk)) this.spatialGrid.set(gk, new Set());
      this.spatialGrid.get(gk).add(idx);
    }
  }

  upsert(incoming) {
    const candidates = this._getNeighborCandidates(incoming);
    let bestIdx = -1;
    let bestScore = 0;

    for (const idx of candidates) {
      const existing = this.records[idx];
      const m = scoreEntityMatch(existing, incoming);
      if (m.isMatch && m.confidence > bestScore) {
        bestScore = m.confidence;
        bestIdx = idx;
      }
    }

    if (bestIdx >= 0) {
      const existing = this.records[bestIdx];
      const { merged, changed } = mergePlaceRecords(existing, incoming);
      this.records[bestIdx] = merged;
      this._indexRecord(bestIdx, merged);
      return {
        action: changed ? 'updated' : 'merged',
        record: merged,
        index: bestIdx
      };
    }

    const idx = this.records.length;
    const nowIso = new Date().toISOString();
    const normalizedRecord = {
      ...incoming,
      id: incoming.id || `place_${idx + 1}_${Date.now()}`,
      phone: incoming.phoneNormalized || incoming.phone || null,
      phoneRaw: incoming.phoneRaw || incoming.phone || null,
      phoneNormalized: incoming.phoneNormalized || incoming.phone || null,
      phoneE164: incoming.phoneE164 || null,
      phoneVerificationState: (incoming.phoneNormalized || incoming.phone)
        ? (incoming.phoneVerificationState || 'structure_valid_only')
        : (incoming.phoneVerificationState || 'missing'),
      phoneStatusReason: (incoming.phoneNormalized || incoming.phone)
        ? null
        : (incoming.phoneStatusReason || 'لم يُعثر على رقم عام'),
      sources: Array.isArray(incoming.sources) && incoming.sources.length > 0
        ? incoming.sources
        : [{ name: incoming.placeSource || incoming.source || 'Unknown', url: incoming.placeSourceUrl || null, fetchedAt: incoming.fetchedAt || nowIso }],
      altNames: Array.isArray(incoming.altNames) ? incoming.altNames : [],
      fetchedAt: incoming.fetchedAt || nowIso,
      updatedAt: nowIso
    };
    this.records.push(normalizedRecord);
    this._indexRecord(idx, normalizedRecord);
    return { action: 'new', record: normalizedRecord, index: idx };
  }

  updateById(id, patch) {
    const idx = this.byId.get(String(id));
    if (idx === undefined) return null;
    const { merged } = mergePlaceRecords(this.records[idx], { ...this.records[idx], ...patch });
    this.records[idx] = merged;
    this._indexRecord(idx, merged);
    return merged;
  }

  getAll() {
    return this.records;
  }
}

// ==================== 4. ADAPTIVE CITY BOUNDARY SECTORS & BILINGUAL CATEGORIES ====================

const SUPPORTED_SCAN_CATEGORIES = [
  { id: 'grocery', ar: 'بقالة وسوبرماركت', terms: ['بقالة', 'سوبرماركت', 'supermarket'], osmTags: ['shop=convenience', 'shop=supermarket'] },
  { id: 'pharmacy', ar: 'صيدليات', terms: ['صيدلية', 'pharmacy'], osmTags: ['amenity=pharmacy'] },
  { id: 'restaurant', ar: 'مطاعم وكافيهات', terms: ['مطعم', 'كافيه', 'restaurant'], osmTags: ['amenity=restaurant', 'amenity=cafe', 'amenity=fast_food'] },
  { id: 'hospital', ar: 'مستشفيات وعيادات', terms: ['مستشفى', 'عيادة', 'hospital'], osmTags: ['amenity=hospital', 'amenity=clinic'] },
  { id: 'bank', ar: 'بنوك وصرافة', terms: ['بنك', 'صرافة', 'bank'], osmTags: ['amenity=bank', 'amenity=bureau_de_change'] },
  { id: 'hotel', ar: 'فنادق وشقق مفروشة', terms: ['فندق', 'hotel'], osmTags: ['tourism=hotel', 'tourism=guest_house'] },
  { id: 'company', ar: 'شركات ومؤسسات', terms: ['شركة', 'مؤسسة', 'company'], osmTags: ['office=company'] },
  { id: 'mall', ar: 'مولات ومراكز تجارية', terms: ['مول', 'مركز تجاري', 'mall'], osmTags: ['shop=mall', 'shop=department_store'] },
  { id: 'phone_shop', ar: 'محلات جوالات وإلكترونيات', terms: ['محل جوالات', 'إلكترونيات', 'mobile shop'], osmTags: ['shop=mobile_phone', 'shop=electronics'] },
  { id: 'education', ar: 'مدارس وجامعات', terms: ['مدرسة', 'جامعة', 'school'], osmTags: ['amenity=school', 'amenity=university'] },
  { id: 'fuel', ar: 'محطات وقود وخدمات سيارات', terms: ['محطة بترول', 'بنشر', 'gas station'], osmTags: ['amenity=fuel', 'shop=car_repair'] },
  { id: 'government', ar: 'جهات حكومية وعامة', terms: ['جهة حكومية', 'مكتب حكومي', 'government'], osmTags: ['office=government', 'amenity=townhall'] }
];

function sectorIntersectsPolygon(sector, polygonGeoJson) {
  if (!polygonGeoJson || (!polygonGeoJson.coordinates && !polygonGeoJson.geometry)) return true;
  const geom = polygonGeoJson.geometry || polygonGeoJson;
  if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) return true;
  const { minLat, maxLat, minLon, maxLon } = sector;
  const midLat = (minLat + maxLat) / 2;
  const midLon = (minLon + maxLon) / 2;
  const pts = [
    [midLat, midLon],
    [minLat, minLon],
    [minLat, maxLon],
    [maxLat, minLon],
    [maxLat, maxLon],
    [midLat, minLon],
    [midLat, maxLon],
    [minLat, midLon],
    [maxLat, midLon]
  ];
  for (const [la, ln] of pts) {
    try {
      if (booleanPointInPolygon({ type: 'Point', coordinates: [ln, la] }, geom)) return true;
    } catch (_) {
      return true;
    }
  }
  return false;
}

/**
 * Splits a city bounding box (and optional GeoJSON polygon) into overlapping sectors.
 * Overlap (~10%) ensures businesses near sector borders are never missed.
 */
function buildAdaptiveCitySectors(boundary, options = {}) {
  if (!boundary || !Array.isArray(boundary.bbox) || boundary.bbox.length !== 4) {
    throw new Error('Valid city boundary bbox [minLat, minLon, maxLat, maxLon] is required');
  }
  const [minLat, minLon, maxLat, maxLon] = boundary.bbox.map(Number);
  const gridRows = Math.max(2, Math.min(8, Number(options.gridRows) || 3));
  const gridCols = Math.max(2, Math.min(8, Number(options.gridCols) || 3));
  const overlapRatio = typeof options.overlapRatio === 'number' ? options.overlapRatio : 0.1;

  const latSpan = Math.max(0.01, maxLat - minLat);
  const lonSpan = Math.max(0.01, maxLon - minLon);
  const stepLat = latSpan / gridRows;
  const stepLon = lonSpan / gridCols;
  const padLat = stepLat * overlapRatio;
  const padLon = stepLon * overlapRatio;

  const sectors = [];
  let seq = 1;
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const sMinLat = Math.max(minLat, minLat + r * stepLat - padLat);
      const sMaxLat = Math.min(maxLat, minLat + (r + 1) * stepLat + padLat);
      const sMinLon = Math.max(minLon, minLon + c * stepLon - padLon);
      const sMaxLon = Math.min(maxLon, minLon + (c + 1) * stepLon + padLon);
      const sector = {
        id: `sec_d0_${seq++}`,
        depth: 0,
        minLat: Number(sMinLat.toFixed(6)),
        minLon: Number(sMinLon.toFixed(6)),
        maxLat: Number(sMaxLat.toFixed(6)),
        maxLon: Number(sMaxLon.toFixed(6)),
        centerLat: Number(((sMinLat + sMaxLat) / 2).toFixed(6)),
        centerLon: Number(((sMinLon + sMaxLon) / 2).toFixed(6)),
        radiusMeters: Math.round(haversineMeters(sMinLat, sMinLon, sMaxLat, sMaxLon) / 2)
      };
      if (sectorIntersectsPolygon(sector, boundary.polygon)) {
        sectors.push(sector);
      }
    }
  }
  // Fallback if polygon was tiny/degenerate
  if (sectors.length === 0) {
    sectors.push({
      id: 'sec_d0_fallback',
      depth: 0,
      minLat,
      minLon,
      maxLat,
      maxLon,
      centerLat: Number(((minLat + maxLat) / 2).toFixed(6)),
      centerLon: Number(((minLon + maxLon) / 2).toFixed(6)),
      radiusMeters: Math.round(haversineMeters(minLat, minLon, maxLat, maxLon) / 2)
    });
  }
  return sectors;
}

function subdivideSector(sector, polygonGeoJson = null, maxDepth = 2) {
  if (!sector || (sector.depth || 0) >= maxDepth) return [];
  const midLat = (sector.minLat + sector.maxLat) / 2;
  const midLon = (sector.minLon + sector.maxLon) / 2;
  const padLat = (sector.maxLat - sector.minLat) * 0.05;
  const padLon = (sector.maxLon - sector.minLon) * 0.05;
  const nextDepth = (sector.depth || 0) + 1;
  const quads = [
    [sector.minLat, sector.minLon, Math.min(sector.maxLat, midLat + padLat), Math.min(sector.maxLon, midLon + padLon), 'sw'],
    [sector.minLat, Math.max(sector.minLon, midLon - padLon), Math.min(sector.maxLat, midLat + padLat), sector.maxLon, 'se'],
    [Math.max(sector.minLat, midLat - padLat), sector.minLon, sector.maxLat, Math.min(sector.maxLon, midLon + padLon), 'nw'],
    [Math.max(sector.minLat, midLat - padLat), Math.max(sector.minLon, midLon - padLon), sector.maxLat, sector.maxLon, 'ne']
  ];
  const children = [];
  for (const [sMinLat, sMinLon, sMaxLat, sMaxLon, tag] of quads) {
    const child = {
      id: `${sector.id}_${tag}`,
      parentId: sector.id,
      depth: nextDepth,
      minLat: Number(sMinLat.toFixed(6)),
      minLon: Number(sMinLon.toFixed(6)),
      maxLat: Number(sMaxLat.toFixed(6)),
      maxLon: Number(sMaxLon.toFixed(6)),
      centerLat: Number(((sMinLat + sMaxLat) / 2).toFixed(6)),
      centerLon: Number(((sMinLon + sMaxLon) / 2).toFixed(6)),
      radiusMeters: Math.round(haversineMeters(sMinLat, sMinLon, sMaxLat, sMaxLon) / 2)
    };
    if (sectorIntersectsPolygon(child, polygonGeoJson)) {
      children.push(child);
    }
  }
  return children;
}

// ==================== 5. COMPREHENSIVE CITY SCAN JOB MANAGER ====================

class ComprehensiveCityScanJobManager {
  constructor(options = {}) {
    this.checkpointFile = options.checkpointFile || null;
    this.queryCacheTtlMs = options.queryCacheTtlMs || 10 * 60 * 1000;
    this.jobs = new Map();
    this.queryCache = new Map(); // key -> { ts, data }
    this.inFlightRequests = new Map(); // dedupes identical concurrent requests
    this._loadPersistedJobs();
  }

  _loadPersistedJobs() {
    if (!this.checkpointFile) return;
    try {
      if (fs.existsSync(this.checkpointFile)) {
        const raw = JSON.parse(fs.readFileSync(this.checkpointFile, 'utf8'));
        if (raw && Array.isArray(raw.jobs)) {
          for (const j of raw.jobs.slice(-15)) {
            if (!j || !j.id) continue;
            const store = new CityPlaceStore();
            if (Array.isArray(j.records)) {
              for (const r of j.records) store.upsert(r);
            }
            const jobObj = {
              ...j,
              status: j.status === 'running' ? 'paused' : j.status,
              store,
              listeners: new Set(),
              phoneQueue: [],
              phoneWorkerRunning: false,
              aborted: false
            };
            delete jobObj.records;
            this.jobs.set(j.id, jobObj);
          }
        }
      }
    } catch (_) {}
  }

  _persistJobs() {
    if (!this.checkpointFile) return;
    try {
      const dir = path.dirname(this.checkpointFile);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const serializable = Array.from(this.jobs.values()).slice(-15).map(j => ({
        id: j.id,
        country: j.country,
        countryIso: j.countryIso,
        city: j.city,
        boundary: j.boundary,
        categories: j.categories,
        status: j.status,
        tasks: j.tasks,
        failures: j.failures,
        bySource: j.bySource,
        counts: j.counts,
        startedAt: j.startedAt,
        finishedAt: j.finishedAt,
        durationMs: j.durationMs,
        maxDepth: j.maxDepth,
        records: j.store.getAll()
      }));
      fs.writeFileSync(this.checkpointFile, JSON.stringify({ updatedAt: new Date().toISOString(), jobs: serializable }));
    } catch (_) {}
  }

  getCachedQuery(key) {
    const entry = this.queryCache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.ts > this.queryCacheTtlMs) {
      this.queryCache.delete(key);
      return null;
    }
    return entry.data;
  }

  setCachedQuery(key, data) {
    if (this.queryCache.size > 1200) {
      const firstKey = this.queryCache.keys().next().value;
      this.queryCache.delete(firstKey);
    }
    this.queryCache.set(key, { ts: Date.now(), data });
  }

  async dedupedFetch(key, fetcher) {
    const cached = this.getCachedQuery(key);
    if (cached) return cached;
    if (this.inFlightRequests.has(key)) {
      return this.inFlightRequests.get(key);
    }
    const p = Promise.resolve()
      .then(fetcher)
      .then(res => {
        this.setCachedQuery(key, res);
        this.inFlightRequests.delete(key);
        return res;
      })
      .catch(err => {
        this.inFlightRequests.delete(key);
        throw err;
      });
    this.inFlightRequests.set(key, p);
    return p;
  }

  buildReport(job) {
    const totalTasks = job.tasks.length;
    const completedTasks = job.tasks.filter(t => t.state === 'done').length;
    const failedTasks = job.tasks.filter(t => t.state === 'failed').length;
    const pendingTasks = job.tasks.filter(t => t.state === 'pending' || t.state === 'running').length;
    const subdividedSectors = job.tasks.filter(t => (t.sector?.depth || 0) > 0).length;

    const records = job.store.getAll();
    let withPhone = 0;
    let withoutPhone = 0;
    for (const r of records) {
      if (r.phone || r.phoneNormalized) withPhone++;
      else withoutPhone++;
    }

    const categoryStats = new Map();
    for (const t of job.tasks) {
      const cid = t.category.id;
      if (!categoryStats.has(cid)) categoryStats.set(cid, { total: 0, done: 0, failed: 0 });
      const st = categoryStats.get(cid);
      st.total++;
      if (t.state === 'done') st.done++;
      if (t.state === 'failed') st.failed++;
    }
    let completedCategories = 0;
    let failedCategories = 0;
    for (const st of categoryStats.values()) {
      if (st.done === st.total && st.total > 0) completedCategories++;
      else if (st.failed > 0) failedCategories++;
    }

    const nowMs = Date.now();
    const startMs = job.startedAt ? Date.parse(job.startedAt) : nowMs;
    const endMs = job.finishedAt ? Date.parse(job.finishedAt) : nowMs;

    return {
      jobId: job.id,
      country: job.country,
      countryIso: job.countryIso,
      city: job.city,
      status: job.status,
      totalWorkUnits: totalTasks,
      completedWorkUnits: completedTasks,
      failedWorkUnits: failedTasks,
      pendingWorkUnits: pendingTasks,
      subdividedSectors,
      totalCategories: job.categories.length,
      completedCategories,
      failedCategories,
      bySource: { ...job.bySource },
      counts: {
        totalUnique: records.length,
        newlyAdded: job.counts.newlyAdded,
        updated: job.counts.updated,
        merged: job.counts.merged,
        withPhone,
        withoutPhone,
        phoneEnrichedInBackground: job.counts.phoneEnrichedInBackground
      },
      failures: job.failures.slice(-50),
      startedAt: job.startedAt,
      finishedAt: job.finishedAt,
      durationMs: Math.max(0, endMs - startMs)
    };
  }

  emit(job, event, data) {
    for (const fn of job.listeners) {
      try { fn(event, data); } catch (_) {}
    }
  }

  subscribe(jobId, listener) {
    const job = this.jobs.get(jobId);
    if (!job) return () => {};
    job.listeners.add(listener);
    return () => job.listeners.delete(listener);
  }

  getJob(jobId) {
    return this.jobs.get(jobId) || null;
  }

  createJob({ country = '', city = '', boundary, categoryIds = null, gridRows = 3, gridCols = 3, maxDepth = 1, existingStore = null }) {
    const cleanCity = String(city || '').trim();
    const cleanCountry = String(country || '').trim();
    if (!cleanCity) throw new Error('City name is required');
    const countryIso = resolveCountryIso(cleanCountry, cleanCity, 'YE');
    const selectedCategories = (Array.isArray(categoryIds) && categoryIds.length > 0)
      ? SUPPORTED_SCAN_CATEGORIES.filter(c => categoryIds.includes(c.id))
      : SUPPORTED_SCAN_CATEGORIES;
    const categories = selectedCategories.length > 0 ? selectedCategories : SUPPORTED_SCAN_CATEGORIES;
    const sectors = buildAdaptiveCitySectors(boundary, { gridRows, gridCols });

    const tasks = [];
    for (const sector of sectors) {
      for (const category of categories) {
        tasks.push({
          id: `${sector.id}__${category.id}`,
          sector,
          category,
          state: 'pending',
          attempts: 0,
          error: null,
          resultCount: 0
        });
      }
    }

    const id = `cityscan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const job = {
      id,
      country: cleanCountry,
      countryIso,
      city: cleanCity,
      boundary,
      categories,
      maxDepth,
      status: 'running',
      tasks,
      failures: [],
      bySource: {},
      counts: { newlyAdded: 0, updated: 0, merged: 0, phoneEnrichedInBackground: 0 },
      startedAt: new Date().toISOString(),
      finishedAt: null,
      durationMs: 0,
      store: existingStore || new CityPlaceStore(),
      listeners: new Set(),
      phoneQueue: [],
      phoneWorkerRunning: false,
      aborted: false
    };
    this.jobs.set(id, job);
    this._persistJobs();
    return job;
  }

  /**
   * Executes pending work units with adaptive concurrency, retries, adaptive dense-sector subdivision,
   * decoupled background phone enrichment, and strict honest completion status ('completed' vs 'partial' vs 'failed').
   */
  async runJob(jobId, executors = {}) {
    const job = this.jobs.get(jobId);
    if (!job) throw new Error(`Job ${jobId} not found`);
    const {
      scanSectorCategory,
      enrichPhoneForPlace,
      concurrency = 3,
      maxRetries = 2,
      denseSubdivideThreshold = 20
    } = executors;
    if (typeof scanSectorCategory !== 'function') {
      throw new Error('scanSectorCategory executor is required');
    }

    job.status = 'running';
    job.aborted = false;
    job.finishedAt = null;
    this.emit(job, 'report', this.buildReport(job));

    const startPhoneEnrichmentWorker = () => {
      if (job.phoneWorkerRunning || typeof enrichPhoneForPlace !== 'function') return;
      job.phoneWorkerRunning = true;
      (async () => {
        try {
          while (job.phoneQueue.length > 0 && !job.aborted && job.status !== 'paused') {
            const placeId = job.phoneQueue.shift();
            const idx = job.store.byId.get(String(placeId));
            if (idx === undefined) continue;
            const current = job.store.records[idx];
            if (!current || current.phone || current.phoneNormalized) continue;
            try {
              const enriched = await enrichPhoneForPlace(current, job);
              if (enriched && (enriched.phoneNormalized || enriched.phone)) {
                const updatedRec = job.store.updateById(placeId, enriched);
                if (updatedRec) {
                  job.counts.phoneEnrichedInBackground++;
                  this.emit(job, 'place_updated', updatedRec);
                }
              } else if (enriched && enriched.phoneStatusReason) {
                const updatedRec = job.store.updateById(placeId, {
                  phoneVerificationState: enriched.phoneVerificationState || 'missing',
                  phoneStatusReason: enriched.phoneStatusReason
                });
                if (updatedRec) this.emit(job, 'place_updated', updatedRec);
              }
            } catch (_) {
              job.store.updateById(placeId, {
                phoneVerificationState: 'missing',
                phoneStatusReason: 'تعذر الوصول إلى المصدر'
              });
            }
          }
        } finally {
          job.phoneWorkerRunning = false;
          this._persistJobs();
          this.emit(job, 'report', this.buildReport(job));
        }
      })();
    };

    let currentConcurrency = Math.max(1, Math.min(4, concurrency));
    let activeWorkers = 0;

    const processNextTask = async () => {
      while (!job.aborted && job.status === 'running') {
        const task = job.tasks.find(t => t.state === 'pending');
        if (!task) break;
        task.state = 'running';
        task.attempts++;

        const cacheKey = `${job.city}|${task.sector.id}|${task.category.id}`;
        try {
          const res = await this.dedupedFetch(cacheKey, () => scanSectorCategory(task.sector, task.category, job));
          const rawPlaces = Array.isArray(res?.places) ? res.places : (Array.isArray(res) ? res : []);
          const partialErrors = Array.isArray(res?.errors) ? res.errors : [];

          task.resultCount = rawPlaces.length;
          const batchToStream = [];

          for (const raw of rawPlaces) {
            const phoneInfo = normalizeAndValidatePhone(raw.phoneRaw || raw.phone || '', job.countryIso);
            const srcName = raw.placeSource || raw.source || 'Unknown';
            job.bySource[srcName] = (job.bySource[srcName] || 0) + 1;

            const normalizedIncoming = {
              ...raw,
              city: raw.city || job.city,
              country: raw.country || job.country,
              phone: phoneInfo.validStructure ? phoneInfo.normalized : null,
              phoneRaw: phoneInfo.raw,
              phoneNormalized: phoneInfo.validStructure ? phoneInfo.normalized : null,
              phoneE164: phoneInfo.validStructure ? phoneInfo.e164 : null,
              phoneSource: phoneInfo.validStructure ? (raw.phoneSource || srcName) : null,
              phoneSourceUrl: phoneInfo.validStructure ? (raw.phoneSourceUrl || raw.placeSourceUrl || null) : null,
              phoneVerificationState: phoneInfo.verificationState,
              phoneStatusReason: phoneInfo.validStructure ? null : (raw.phoneStatusReason || phoneInfo.reason),
              placeSource: srcName,
              placeSourceUrl: raw.placeSourceUrl || null,
              fetchedAt: raw.fetchedAt || new Date().toISOString()
            };

            const upsertRes = job.store.upsert(normalizedIncoming);
            if (upsertRes.action === 'new') {
              job.counts.newlyAdded++;
              batchToStream.push(upsertRes.record);
              if (!upsertRes.record.phone && typeof enrichPhoneForPlace === 'function') {
                job.phoneQueue.push(upsertRes.record.id);
              }
            } else if (upsertRes.action === 'updated') {
              job.counts.updated++;
              this.emit(job, 'place_updated', upsertRes.record);
            } else {
              job.counts.merged++;
            }
          }

          if (batchToStream.length > 0) {
            this.emit(job, 'places_batch', batchToStream);
            startPhoneEnrichmentWorker();
          }

          // Adaptive dense-sector subdivision when a sector hits saturation and depth allows
          if (rawPlaces.length >= denseSubdivideThreshold && (task.sector.depth || 0) < job.maxDepth) {
            const children = subdivideSector(task.sector, job.boundary?.polygon || null, job.maxDepth);
            for (const child of children) {
              const childTaskId = `${child.id}__${task.category.id}`;
              if (!job.tasks.some(t => t.id === childTaskId)) {
                job.tasks.push({
                  id: childTaskId,
                  sector: child,
                  category: task.category,
                  state: 'pending',
                  attempts: 0,
                  error: null,
                  resultCount: 0
                });
              }
            }
          }

          if (partialErrors.length > 0 && rawPlaces.length === 0) {
            throw new Error(partialErrors[0]);
          }
          task.state = 'done';
          task.error = null;
        } catch (err) {
          const reason = String(err?.message || err || 'Unknown source error');
          const isRateLimit = /429|rate|limit|too many|quota/i.test(reason);
          if (isRateLimit && currentConcurrency > 1) {
            currentConcurrency = Math.max(1, currentConcurrency - 1);
          }
          if (task.attempts <= maxRetries && !job.aborted && job.status === 'running') {
            // Exponential backoff ONLY on retryable error
            const backoffMs = Math.min(2500, 250 * Math.pow(2, task.attempts - 1));
            await new Promise(r => setTimeout(r, backoffMs));
            task.state = 'pending';
          } else {
            task.state = 'failed';
            task.error = reason;
            const failEntry = {
              taskId: task.id,
              sectorId: task.sector.id,
              category: task.category.ar,
              reason,
              attempts: task.attempts,
              retryable: true,
              timestamp: new Date().toISOString()
            };
            job.failures.push(failEntry);
            this.emit(job, 'sector_error', failEntry);
          }
        }

        this._persistJobs();
        this.emit(job, 'report', this.buildReport(job));
      }
    };

    const workers = [];
    for (let i = 0; i < currentConcurrency; i++) {
      activeWorkers++;
      workers.push(processNextTask().finally(() => { activeWorkers--; }));
    }
    await Promise.all(workers);

    // Honest terminal status: NEVER claim 'completed' if any work unit failed or remains pending!
    if (job.status === 'paused' || job.aborted) {
      job.status = 'paused';
    } else {
      const doneCount = job.tasks.filter(t => t.state === 'done').length;
      const failCount = job.tasks.filter(t => t.state === 'failed').length;
      const pendCount = job.tasks.filter(t => t.state === 'pending' || t.state === 'running').length;
      if (failCount === 0 && pendCount === 0 && doneCount > 0) {
        job.status = 'completed';
      } else if (doneCount > 0 && (failCount > 0 || pendCount > 0)) {
        job.status = 'partial';
      } else {
        job.status = 'failed';
      }
      job.finishedAt = new Date().toISOString();
      job.durationMs = Math.max(0, Date.parse(job.finishedAt) - Date.parse(job.startedAt));
    }

    this._persistJobs();
    const finalReport = this.buildReport(job);
    this.emit(job, 'report', finalReport);
    this.emit(job, 'done', finalReport);
    return finalReport;
  }

  pauseJob(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    job.aborted = true;
    job.status = 'paused';
    for (const t of job.tasks) {
      if (t.state === 'running') t.state = 'pending';
    }
    this._persistJobs();
    const rep = this.buildReport(job);
    this.emit(job, 'report', rep);
    return rep;
  }

  prepareRetryFailed(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) return null;
    let resetCount = 0;
    for (const t of job.tasks) {
      if (t.state === 'failed') {
        t.state = 'pending';
        t.attempts = 0;
        t.error = null;
        resetCount++;
      }
    }
    job.failures = [];
    if (resetCount > 0) {
      job.status = 'running';
      job.aborted = false;
      job.finishedAt = null;
    }
    this._persistJobs();
    return { resetCount, report: this.buildReport(job) };
  }
}

module.exports = {
  SUPPORTED_SCAN_CATEGORIES,
  resolveCountryIso,
  isFakeOrPlaceholderPhone,
  normalizeAndValidatePhone,
  extractValidatedPhonesFromHtmlOrText,
  normalizeEntityName,
  cleanWebsiteDomain,
  diceSimilarity,
  haversineMeters,
  scoreEntityMatch,
  mergePlaceRecords,
  CityPlaceStore,
  buildAdaptiveCitySectors,
  subdivideSector,
  ComprehensiveCityScanJobManager
};
