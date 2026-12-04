/* UI strings for the menus (English / Urdu). World signage stays trilingual
   and is not affected by this setting. t(key) falls back to English. */
const EN = {
  explore: 'Explore', drive: 'Drive', exhibition: 'Exhibition',
  exploreSub: 'Walk the flagship on foot', driveSub: 'Car or motorcycle, fuel up and order', exhibitionSub: 'Guided capstone tour for judges',
  yourName: 'Your name for the welcome screen', start: 'Start', subtitle: 'Hyderabad Flagship · V2',
  resume: 'Resume', options: 'Options', map: 'Site map', help: 'Help', tour: 'Capstone Tour', about: 'About', capstone: 'Capstone', menu: 'Menu',
  graphics: 'Graphics', weather: 'Weather & Time', audio: 'Audio', controls: 'Controls', camera: 'Camera', access: 'Accessibility', language: 'Language',
  quality: 'Quality tier', renderScale: 'Render scale', reload: 'Reload to apply', diagnostics: 'Diagnostics overlay', copyDiag: 'Copy diagnostics',
  features: 'Features', presets: 'Presets', timeOfDay: 'Time of day', autoCycle: 'Auto-cycle weather', music: 'Music', mood: 'Mood', soundTest: 'Sound Test',
  fov: 'Field of view', headBob: 'Head bob', sensitivity: 'Mouse sensitivity', invertY: 'Invert Y',
  captions: 'Captions', largeText: 'Large text', colorBlind: 'Colour-blind mode', reducedMotion: 'Reduced motion', photoSafe: 'Photo-safe (no flashes)',
  calm: 'Calm mode (fewer crowds, quieter)', animalFree: 'Animal-free mode', insightMarkers: 'Capstone “i” markers', tourSpeech: 'Narrate the tour (speech)',
  rebind: 'Rebind', pressKey: 'Press a key… (Esc cancels)', resetKeys: 'Reset all keys', fixed: 'fixed',
  fastTravel: 'Fast travel', exportPlan: 'Export site plan (PNG)', youAreHere: 'You are here',
  startTour: 'Start the Capstone Tour', kpi: 'Live KPI board', baseline: 'Baseline vs PSO Standard', xray: 'Safety X-ray', drill: 'Safety drill', cards: 'Insight cards',
  showMe: 'Show me', close: 'Close', on: 'On', off: 'Off', none: 'None',
  waiting: 'waiting for data', english: 'English', urdu: 'اردو (Urdu)',
};
const UR = {
  explore: 'سیر کریں', drive: 'ڈرائیو', exhibition: 'نمائش',
  exploreSub: 'پیدل اسٹیشن دیکھیں', driveSub: 'گاڑی یا موٹر سائیکل، ایندھن اور آرڈر', exhibitionSub: 'ججز کے لیے رہنما ٹور',
  yourName: 'خوش آمدید اسکرین کے لیے آپ کا نام', start: 'شروع کریں', subtitle: 'حیدرآباد فلیگ شپ',
  resume: 'جاری رکھیں', options: 'ترتیبات', map: 'نقشہ', help: 'مدد', tour: 'کیپسٹون ٹور', about: 'تعارف', capstone: 'کیپسٹون', menu: 'مینو',
  graphics: 'گرافکس', weather: 'موسم اور وقت', audio: 'آواز', controls: 'کنٹرولز', camera: 'کیمرہ', access: 'رسائی', language: 'زبان',
  quality: 'معیار', renderScale: 'رینڈر اسکیل', reload: 'لاگو کرنے کے لیے دوبارہ لوڈ کریں', diagnostics: 'تشخیصی معلومات', copyDiag: 'تشخیص کاپی کریں',
  features: 'خصوصیات', presets: 'موسم', timeOfDay: 'دن کا وقت', autoCycle: 'خودکار موسم', music: 'موسیقی', mood: 'مزاج', soundTest: 'آواز کی جانچ',
  fov: 'نظر کا زاویہ', headBob: 'سر کی حرکت', sensitivity: 'ماؤس حساسیت', invertY: 'عمودی الٹ',
  captions: 'کیپشن', largeText: 'بڑا متن', colorBlind: 'رنگ کوری موڈ', reducedMotion: 'کم حرکت', photoSafe: 'فوٹو سیف (چمک کے بغیر)',
  calm: 'پُرسکون موڈ', animalFree: 'جانوروں کے بغیر', insightMarkers: 'کیپسٹون نشانات', tourSpeech: 'ٹور کی آواز',
  rebind: 'تبدیل کریں', pressKey: 'کوئی کلید دبائیں…', resetKeys: 'تمام کلیدیں بحال کریں', fixed: 'مقررہ',
  fastTravel: 'فوری سفر', exportPlan: 'سائٹ پلان محفوظ کریں', youAreHere: 'آپ یہاں ہیں',
  startTour: 'کیپسٹون ٹور شروع کریں', kpi: 'لائیو کے پی آئی بورڈ', baseline: 'عام اسٹیشن بمقابلہ پی ایس او معیار', xray: 'حفاظتی ایکسرے', drill: 'حفاظتی مشق', cards: 'بصیرت کارڈز',
  showMe: 'دکھائیں', close: 'بند کریں', on: 'آن', off: 'آف', none: 'کوئی نہیں',
  waiting: 'ڈیٹا کا انتظار', english: 'English', urdu: 'اردو',
};
const TABLE = { en: EN, ur: UR };
let lang = 'en';
export function setLang(l) { lang = TABLE[l] ? l : 'en'; }
export function getLang() { return lang; }
export function t(key) { return TABLE[lang][key] ?? EN[key] ?? key; }
export const isRTL = () => lang === 'ur';
