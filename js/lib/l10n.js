// Keeps each language version "pure": the English UI shows no Arabic script
// and the Arabic UI no Latin script, even for text that people typed.
//
// - Listing text: the owner's optional English fields (title_en, area_en,
//   description_en, rules_en). A missing English title is built from the
//   type and university ("Studio near Birzeit University").
// - Names of people and places: transliterated (Arabic ↔ Latin), using a
//   dictionary of common names first and letter rules otherwise.
// - Free text (reviews, messages, reasons): shown when it matches the UI
//   language; otherwise hidden behind a "Show original" button (ui/common.js).
import { isEn, t } from './i18n.js';

const AR_RE = /[\u0600-\u06FF]/;
const LAT_RE = /[A-Za-z]/;
export const hasArabic = (s) => AR_RE.test(String(s || ''));
export const hasLatin = (s) => LAT_RE.test(String(s || ''));
/** True when the text is already in the UI language (or has no letters at all). */
export const fitsLang = (s) => (isEn ? !hasArabic(s) : !hasLatin(s) || hasArabic(s));

// ---------------------------------------------------------------- dictionary
// Arabic → English spelling of common names, places and words in names.
const DICT = {
  'أبو': 'Abu', 'ابو': 'Abu', 'أم': 'Umm', 'ام': 'Umm', 'بنت': 'bint', 'بن': 'bin',
  'سكن': 'Sakan', 'مشرف': 'Supervisor', 'مالك': 'Malek', 'طالب': 'Taleb', 'تجريبي': 'Demo', 'التجريبي': 'Demo',
  'محمد': 'Mohammad', 'محمود': 'Mahmoud', 'أحمد': 'Ahmad', 'احمد': 'Ahmad', 'مصطفى': 'Mustafa', 'علي': 'Ali',
  'عمر': 'Omar', 'عمار': 'Ammar', 'خالد': 'Khaled', 'خليل': 'Khalil', 'الخليلي': 'Al-Khalili', 'يوسف': 'Yousef',
  'إبراهيم': 'Ibrahim', 'ابراهيم': 'Ibrahim', 'إسماعيل': 'Ismail', 'سامي': 'Sami', 'سامر': 'Samer', 'سليم': 'Salim',
  'حسن': 'Hasan', 'حسين': 'Hussein', 'عبد': 'Abd', 'عبدالله': 'Abdullah', 'عبد الله': 'Abdullah', 'عبدالرحمن': 'Abdulrahman',
  'رامي': 'Rami', 'باسل': 'Basel', 'فادي': 'Fadi', 'طارق': 'Tareq', 'زياد': 'Ziad', 'ماجد': 'Majed', 'وليد': 'Walid',
  'نور': 'Nour', 'الهدى': 'Al-Huda', 'لين': 'Leen', 'هبة': 'Heba', 'سلمى': 'Salma', 'ريم': 'Reem', 'رنا': 'Rana',
  'سارة': 'Sara', 'ساره': 'Sara', 'مريم': 'Maryam', 'فاطمة': 'Fatima', 'آية': 'Aya', 'اية': 'Aya', 'دانا': 'Dana',
  'رهف': 'Rahaf', 'لينا': 'Lina', 'ياسمين': 'Yasmin', 'جنى': 'Jana', 'تالا': 'Tala', 'شهد': 'Shahd', 'ملك': 'Malak',
  'الحاج': 'Al-Hajj', 'الطالبة': 'Student', 'المالك': 'Owner', 'ناصر': 'Nasser', 'عودة': 'Odeh', 'بدوي': 'Badawi',
  'البدوي': 'Al-Badawi', 'عيسى': 'Issa', 'منصور': 'Mansour', 'شاهين': 'Shaheen', 'جرار': 'Jarrar', 'قاسم': 'Qasem',
  'المصري': 'Al-Masri', 'النابلسي': 'Al-Nabulsi', 'حمدان': 'Hamdan', 'عوض': 'Awad', 'صالح': 'Saleh', 'سعيد': 'Saeed',
  // places
  'الجامعة القديمة': 'Old Campus', 'شارع عمّان': 'Amman Street', 'شارع عمان': 'Amman Street', 'بيرزيت البلد': 'Birzeit Old Town',
  'كفر': 'Kafr', 'جبل': 'Jabal', 'النار': 'Al-Nar', 'الحرم الجديد': 'New Campus', 'الحرم القديم': 'Old Campus',
  'نابلس': 'Nablus', 'رفيديا': 'Rafidia', 'المعاجين': 'Al-Maajeen', 'الجنيد': 'Al-Junaid', 'الجامعة': 'University',
  'القديمة': 'Old', 'الجديدة': 'New', 'شارع': 'Street', 'عمّان': 'Amman', 'عمان': 'Amman', 'البلد': 'Old Town',
  'بيرزيت': 'Birzeit', 'رام': 'Ram', 'الله': 'Allah', 'رام الله': 'Ramallah', 'سردا': 'Surda', 'الطيرة': 'Al-Tira',
  'الماصيون': 'Al-Masyoun', 'الخليل': 'Hebron', 'عين': 'Ein', 'سارة الخليل': 'Ein Sara', 'الحاووز': 'Al-Hawooz',
  'وادي': 'Wadi', 'الهرية': 'Al-Hariya', 'بيت': 'Beit', 'لحم': 'Lahm', 'بيت لحم': 'Bethlehem', 'ساحور': 'Beit Sahour',
  'بيت ساحور': 'Beit Sahour', 'جالا': 'Jala', 'بيت جالا': 'Beit Jala', 'أبو ديس': 'Abu Dis', 'ديس': 'Dis',
  'العيزرية': 'Al-Eizariya', 'جنين': 'Jenin', 'الزبابدة': 'Zababdeh', 'طولكرم': 'Tulkarm', 'ارتاح': 'Irtah',
  'الحي': 'District', 'الشرقي': 'East', 'الغربي': 'West', 'الشمالي': 'North', 'الجنوبي': 'South', 'وسط': 'Downtown',
  'المدينة': 'City', 'حي': 'District', 'دوار': 'Square', 'الدوار': 'The Square', 'مخيم': 'Camp', 'الحرم': 'Campus',
  'شويكة': 'Shweikeh', 'ذنابة': 'Thinnaba', 'المخفية': 'Al-Makhfiya', 'الضاحية': 'Al-Dahiya', 'عسكر': 'Askar',
  'بلاطة': 'Balata', 'صرة': 'Sarra', 'المساكن': 'Al-Masaken', 'الشعبية': 'Al-Shaabiya',
};
// English → Arabic for common Latin names (Google accounts often have them).
const DICT_LAT = Object.fromEntries([
  ['mohammad', 'محمد'], ['mohammed', 'محمد'], ['muhammad', 'محمد'], ['mohamed', 'محمد'], ['mohamad', 'محمد'],
  ['ahmad', 'أحمد'], ['ahmed', 'أحمد'], ['mahmoud', 'محمود'], ['omar', 'عمر'], ['ali', 'علي'], ['khaled', 'خالد'],
  ['khalid', 'خالد'], ['yousef', 'يوسف'], ['yusuf', 'يوسف'], ['ibrahim', 'إبراهيم'], ['sami', 'سامي'], ['samer', 'سامر'],
  ['hasan', 'حسن'], ['hassan', 'حسن'], ['hussein', 'حسين'], ['abdullah', 'عبدالله'], ['rami', 'رامي'], ['fadi', 'فادي'],
  ['tareq', 'طارق'], ['tariq', 'طارق'], ['nour', 'نور'], ['noor', 'نور'], ['leen', 'لين'], ['lin', 'لين'], ['heba', 'هبة'],
  ['salma', 'سلمى'], ['reem', 'ريم'], ['rana', 'رنا'], ['sara', 'سارة'], ['sarah', 'سارة'], ['maryam', 'مريم'],
  ['mariam', 'مريم'], ['fatima', 'فاطمة'], ['aya', 'آية'], ['dana', 'دانا'], ['lina', 'لينا'], ['yasmin', 'ياسمين'],
  ['jana', 'جنى'], ['tala', 'تالا'], ['abu', 'أبو'], ['umm', 'أم'], ['badawi', 'بدوي'], ['nasser', 'ناصر'],
  ['john', 'جون'], ['james', 'جيمس'], ['david', 'ديفيد'], ['michael', 'مايكل'], ['anna', 'آنا'], ['maria', 'ماريا'],
  ['sakan', 'سكن'], ['admin', 'المشرف'], ['test', 'تجربة'], ['user', 'مستخدم'], ['student', 'طالب'], ['owner', 'مالك'],
]);

// ---------------------------------------------------------------- Arabic → Latin
const CONS = {
  'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'th', 'ر': 'r', 'ز': 'z',
  'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': '', 'غ': 'gh', 'ف': 'f', 'ق': 'q',
  'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ء': '', 'ئ': 'e', 'ؤ': 'o',
};
const ALEFS = 'اأإآ';

function translitWord(w) {
  if (DICT[w]) return DICT[w];
  let prefix = '';
  if (/^(ال|إل)/.test(w) && w.length > 3) {
    prefix = 'Al-';
    w = w.slice(2);
    if (DICT[w]) return prefix + DICT[w];
  }
  w = w.replace(/[\u064B-\u0652\u0640]/g, ''); // harakat, tatweel
  const ch = [...w];
  let out = '';
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    const prev = ch[i - 1];
    const next = ch[i + 1];
    const prevIsCons = prev && !ALEFS.includes(prev) && prev !== 'و' && prev !== 'ي' && prev !== 'ى';
    if (ALEFS.includes(c)) out += c === 'إ' ? 'i' : 'a';
    else if (c === 'ى') out += 'a';
    else if (c === 'ة') out += 'a';
    else if (c === 'و') out += (i === 0 || (next && ALEFS.includes(next))) ? 'w' : (prevIsCons ? 'ou' : 'w');
    else if (c === 'ي') out += (i === 0 || (next && (ALEFS.includes(next) || next === 'و'))) ? 'y' : (prevIsCons || !prev ? 'i' : 'y');
    else if (c === 'ّ') out += out.slice(-1);
    else if (c in CONS) {
      // Insert a short "a" between two consonants (Arabic writes no short vowels).
      if (i > 0 && prevIsCons && CONS[prev] !== undefined && CONS[c] !== '' && !/[aeiou]$/.test(out)) out += 'a';
      out += CONS[c];
    } else out += c;
  }
  out = out.replace(/^'+|'+$/g, '').replace(/(.)\1\1+/g, '$1$1');
  return prefix + (out.charAt(0).toUpperCase() + out.slice(1));
}

/** Arabic text → Latin spelling (names, areas). Non-Arabic text is returned as is. */
export function translit(s) {
  const str = String(s || '').trim();
  if (!hasArabic(str)) return str;
  if (DICT[str]) return DICT[str];
  const words = str.split(/(\s+|[-–،,/()])/);
  const res = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const pair = words[i + 2] != null ? `${w} ${words[i + 2]}` : null;
    if (pair && /^\s+$/.test(words[i + 1] || '') && DICT[pair]) { res.push(DICT[pair]); i += 2; continue; }
    if (w === '،') res.push(',');
    else if (hasArabic(w)) res.push(translitWord(w));
    else res.push(w);
  }
  return res.join('').replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------- Latin → Arabic
const DIGRAPHS = [['sh', 'ش'], ['kh', 'خ'], ['th', 'ث'], ['gh', 'غ'], ['ch', 'تش'], ['ph', 'ف'], ['ou', 'و'], ['oo', 'و'], ['ee', 'ي'], ['ie', 'ي'], ['ck', 'ك'], ['qu', 'كو']];
const LAT1 = {
  b: 'ب', t: 'ت', j: 'ج', h: 'ه', d: 'د', r: 'ر', z: 'ز', s: 'س', f: 'ف', q: 'ق', k: 'ك', l: 'ل', m: 'م',
  n: 'ن', w: 'و', y: 'ي', g: 'ج', c: 'ك', x: 'كس', v: 'ف', p: 'ب',
};

function arabizeWord(word) {
  const lw = word.toLowerCase();
  if (DICT_LAT[lw]) return DICT_LAT[lw];
  let w = lw.replace(/(.)\1+/g, '$1');
  let out = '';
  for (let i = 0; i < w.length;) {
    const two = w.slice(i, i + 2);
    const dg = DIGRAPHS.find(([k]) => k === two);
    if (dg) { out += dg[1]; i += 2; continue; }
    const c = w[i];
    const last = i === w.length - 1;
    if ('aeiou'.includes(c)) {
      if (i === 0) out += c === 'i' || c === 'e' ? 'إ' : c === 'o' || c === 'u' ? 'أو' : 'ا';
      else if (c === 'a') out += last ? 'ا' : '';
      else if (c === 'e') out += last ? 'ه' : '';
      else if (c === 'i') out += 'ي';
      else out += 'و';
    } else if (LAT1[c]) out += LAT1[c];
    else out += c;
    i++;
  }
  return out;
}

/** Latin text → Arabic spelling (names). Arabic text is returned as is. */
export function arabize(s) {
  const str = String(s || '').trim();
  if (!hasLatin(str)) return str;
  return str.replace(/[A-Za-z]+/g, (w) => arabizeWord(w));
}

/** A name or place shown in the UI language. */
export const nameL = (s) => {
  if (!s) return s;
  if (isEn) return hasArabic(s) ? translit(s) : s;
  return hasLatin(s) ? arabize(s) : s;
};

// ---------------------------------------------------------------- listings
const TYPE_WORD = {
  room: ['غرفة خاصة', 'Private room'], shared_room: ['سرير في غرفة مشتركة', 'Shared room'],
  studio: ['استوديو', 'Studio'], apartment: ['شقة', 'Apartment'],
};

function uniOf(l) {
  if (l?.university) return isEn ? l.university.name_en : l.university.name_ar;
  if (l?.university_name || l?.university_name_en) return isEn ? (l.university_name_en || '') : (l.university_name || '');
  return '';
}

/** Title in the UI language: the owner's text when it fits, else one built from the type and university. */
export function listingTitle(l) {
  if (!l) return '';
  if (isEn && l.title_en) return l.title_en;
  if (fitsLang(l.title)) return l.title;
  if (!isEn && l.title_en && fitsLang(l.title_en)) return l.title_en;
  const type = TYPE_WORD[l.type] ? t(...TYPE_WORD[l.type]) : t('سكن طلابي', 'Student place');
  const uni = uniOf(l);
  return uni ? `${type} ${t('قرب', 'near')} ${uni}` : type;
}

export function listingArea(l) {
  if (!l) return '';
  if (isEn && l.area_en) return l.area_en;
  return nameL(l.area);
}

/** Description / rules: { text, original } where `original` is set when the text is in the other language. */
export function listingText(l, field) {
  const main = l?.[field] || '';
  const en = l?.[`${field}_en`] || '';
  const src = isEn && en ? en : (main || en);
  return fitsLang(src) ? { text: src } : { text: '', original: src };
}
