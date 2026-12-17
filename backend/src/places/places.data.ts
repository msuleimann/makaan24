/**
 * Places for the supported listing markets, with names in Arabic, German and English.
 * Keys are stable and language-independent: they go into listing rows and search links, so a link
 * shared from an Arabic interface opens the same place on a German device.
 *
 * Syria: governorate (محافظة) → city → district (حي).  Germany: federal state → city → district.
 * Districts are only matched inside their own city, so equal names in different cities never mix
 * (e.g. "الغوطة" in Homs vs. the Ghouta around Damascus).
 *
 * Adding a country: add its market in markets.ts, its places here, the CountryCode enum value, and tests.
 */
export type PlaceKind = 'region' | 'city' | 'district';
export type Names = { ar: string; de: string; en: string };
export interface PlaceDef {
  key: string;
  kind: PlaceKind;
  country: 'SY' | 'DE';
  parent?: string;
  names: Names;
  /** Extra spellings people type (transliterations, old names). */
  aliases?: string[];
}

const n = (ar: string, de: string, en = de): Names => ({ ar, de, en });

const SY_REGIONS: [string, Names, string[]?][] = [
  ['damascus', n('دمشق', 'Damaskus', 'Damascus'), ['الشام', 'sham', 'dimashq']],
  ['rif-dimashq', n('ريف دمشق', 'Umland von Damaskus', 'Rif Dimashq'), ['rural damascus']],
  ['aleppo', n('حلب', 'Aleppo'), ['halab']],
  ['homs', n('حمص', 'Homs')],
  ['hama', n('حماة', 'Hama')],
  ['latakia', n('اللاذقية', 'Latakia'), ['lattakia', 'latakiya']],
  ['tartus', n('طرطوس', 'Tartus'), ['tartous']],
  ['idlib', n('إدلب', 'Idlib')],
  ['raqqa', n('الرقة', 'Raqqa'), ['rakka']],
  ['deir-ez-zor', n('دير الزور', 'Deir ez-Zor'), ['deir ezzor', 'deir al-zour']],
  ['hasakah', n('الحسكة', 'al-Hasaka', 'al-Hasakah'), ['hasaka', 'hassakeh']],
  ['daraa', n('درعا', 'Daraa'), ['deraa', 'dara']],
  ['suwayda', n('السويداء', 'as-Suwaida', 'as-Suwayda'), ['sweida', 'suwaida']],
  ['quneitra', n('القنيطرة', 'Quneitra')],
];

/** [region, cityKey, names, aliases] – the governorate capital shares the governorate's name. */
const SY_CITIES: [string, string, Names, string[]?][] = [
  ['damascus', 'damascus', n('دمشق', 'Damaskus', 'Damascus'), ['الشام', 'sham', 'dimashq']],
  ['rif-dimashq', 'jaramana', n('جرمانا', 'Dscharamana', 'Jaramana')],
  ['rif-dimashq', 'qudsaya', n('قدسيا', 'Qudsaya')],
  ['rif-dimashq', 'sahnaya', n('صحنايا', 'Sahnaya')],
  ['rif-dimashq', 'douma', n('دوما', 'Duma', 'Douma')],
  ['rif-dimashq', 'al-tall', n('التل', 'at-Tall', 'al-Tall')],
  ['aleppo', 'aleppo', n('حلب', 'Aleppo'), ['halab']],
  ['homs', 'homs', n('حمص', 'Homs')],
  ['hama', 'hama', n('حماة', 'Hama')],
  ['latakia', 'latakia', n('اللاذقية', 'Latakia'), ['lattakia']],
  ['latakia', 'jableh', n('جبلة', 'Dschabla', 'Jableh')],
  ['tartus', 'tartus', n('طرطوس', 'Tartus'), ['tartous']],
  ['tartus', 'baniyas', n('بانياس', 'Baniyas')],
  ['idlib', 'idlib', n('إدلب', 'Idlib')],
  ['raqqa', 'raqqa', n('الرقة', 'Raqqa')],
  ['deir-ez-zor', 'deir-ez-zor', n('دير الزور', 'Deir ez-Zor')],
  ['hasakah', 'hasakah', n('الحسكة', 'al-Hasaka', 'al-Hasakah')],
  ['hasakah', 'qamishli', n('القامشلي', 'Qamischli', 'Qamishli')],
  ['daraa', 'daraa', n('درعا', 'Daraa')],
  ['suwayda', 'suwayda', n('السويداء', 'as-Suwaida', 'as-Suwayda'), ['sweida']],
];

/** [cityKey, districtKey, names, aliases] */
const SY_DISTRICTS: [string, string, Names, string[]?][] = [
  ['damascus', 'mezzeh', n('المزة', 'Mezzeh'), ['mazzeh', 'mazza', 'mezze', 'المزه']],
  ['damascus', 'malki', n('المالكي', 'al-Malki', 'Malki')],
  ['damascus', 'abu-rummaneh', n('أبو رمانة', 'Abu Rummaneh'), ['abu rumaneh']],
  ['damascus', 'kafr-sousa', n('كفرسوسة', 'Kafr Sousa'), ['kafarsouseh', 'kafr suseh', 'كفر سوسة']],
  ['damascus', 'baramkeh', n('البرامكة', 'Baramkeh')],
  ['damascus', 'muhajirin', n('المهاجرين', 'al-Muhadschirin', 'al-Muhajirin')],
  ['damascus', 'rukn-al-din', n('ركن الدين', 'Rukn ad-Din', 'Rukn al-Din')],
  ['damascus', 'midan', n('الميدان', 'al-Midan', 'al-Midan')],
  ['damascus', 'bab-touma', n('باب توما', 'Bab Touma')],
  ['damascus', 'qassaa', n('القصاع', 'al-Qassaa', "al-Qassa'a")],
  ['damascus', 'shaalan', n('الشعلان', 'asch-Schaalan', 'al-Shaalan')],
  ['damascus', 'shaghour', n('الشاغور', 'asch-Schaghur', 'al-Shaghour')],
  ['damascus', 'dummar', n('دمر', 'Dummar')],
  ['aleppo', 'new-aleppo', n('حلب الجديدة', 'Neu-Aleppo', 'New Aleppo')],
  ['aleppo', 'furqan', n('الفرقان', 'al-Furqan')],
  ['aleppo', 'shahba', n('الشهباء', 'asch-Schahba', 'al-Shahba')],
  ['aleppo', 'aziziyah', n('العزيزية', 'al-Aziziya', 'al-Aziziyah')],
  ['aleppo', 'jamiliyah', n('الجميلية', 'al-Dschamiliya', 'al-Jamiliyah')],
  ['aleppo', 'sabil', n('السبيل', 'as-Sabil', 'al-Sabil')],
  ['homs', 'inshaat', n('الإنشاءات', 'al-Inschaat', 'al-Inshaat')],
  ['homs', 'waer', n('الوعر', 'al-Waer')],
  ['homs', 'ghouta-homs', n('الغوطة', 'al-Ghuta (Homs)', 'al-Ghouta (Homs)')],
  ['latakia', 'ziraa', n('الزراعة', 'az-Ziraa', 'al-Ziraa')],
  ['latakia', 'raml-shamali', n('الرمل الشمالي', 'ar-Raml asch-Schamali', 'al-Raml al-Shamali')],
];

const DE_REGIONS: [string, Names, string[]?][] = [
  ['baden-wuerttemberg', n('بادن-فورتمبيرغ', 'Baden-Württemberg')],
  ['bayern', n('بافاريا', 'Bayern', 'Bavaria')],
  ['berlin', n('برلين', 'Berlin')],
  ['brandenburg', n('براندنبورغ', 'Brandenburg')],
  ['bremen', n('بريمن', 'Bremen')],
  ['hamburg', n('هامبورغ', 'Hamburg')],
  ['hessen', n('هسن', 'Hessen', 'Hesse')],
  ['mecklenburg-vorpommern', n('مكلنبورغ-فوربومرن', 'Mecklenburg-Vorpommern', 'Mecklenburg-Western Pomerania')],
  ['niedersachsen', n('ساكسونيا السفلى', 'Niedersachsen', 'Lower Saxony')],
  ['nordrhein-westfalen', n('شمال الراين-وستفاليا', 'Nordrhein-Westfalen', 'North Rhine-Westphalia'), ['nrw']],
  ['rheinland-pfalz', n('راينلاند-بفالز', 'Rheinland-Pfalz', 'Rhineland-Palatinate')],
  ['saarland', n('سارلاند', 'Saarland')],
  ['sachsen', n('ساكسونيا', 'Sachsen', 'Saxony')],
  ['sachsen-anhalt', n('ساكسونيا-أنهالت', 'Sachsen-Anhalt', 'Saxony-Anhalt')],
  ['schleswig-holstein', n('شليسفيغ-هولشتاين', 'Schleswig-Holstein')],
  ['thueringen', n('تورينغن', 'Thüringen', 'Thuringia')],
];

const DE_CITIES: [string, string, Names, string[]?][] = [
  ['berlin', 'berlin', n('برلين', 'Berlin')],
  ['hamburg', 'hamburg', n('هامبورغ', 'Hamburg')],
  ['bayern', 'muenchen', n('ميونخ', 'München', 'Munich'), ['munchen', 'muenchen']],
  ['nordrhein-westfalen', 'koeln', n('كولونيا', 'Köln', 'Cologne'), ['كولن', 'koln']],
  ['hessen', 'frankfurt', n('فرانكفورت', 'Frankfurt am Main', 'Frankfurt'), ['frankfurt']],
  ['baden-wuerttemberg', 'stuttgart', n('شتوتغارت', 'Stuttgart')],
  ['nordrhein-westfalen', 'duesseldorf', n('دوسلدورف', 'Düsseldorf'), ['dusseldorf']],
  ['sachsen', 'leipzig', n('لايبزيغ', 'Leipzig')],
  ['nordrhein-westfalen', 'dortmund', n('دورتموند', 'Dortmund')],
  ['nordrhein-westfalen', 'essen', n('إيسن', 'Essen')],
  ['bremen', 'bremen', n('بريمن', 'Bremen')],
  ['sachsen', 'dresden', n('درسدن', 'Dresden')],
  ['niedersachsen', 'hannover', n('هانوفر', 'Hannover', 'Hanover')],
  ['bayern', 'nuernberg', n('نورنبيرغ', 'Nürnberg', 'Nuremberg'), ['nurnberg']],
  ['nordrhein-westfalen', 'bochum', n('بوخوم', 'Bochum')],
  ['nordrhein-westfalen', 'bonn', n('بون', 'Bonn')],
  ['baden-wuerttemberg', 'mannheim', n('مانهايم', 'Mannheim')],
  ['baden-wuerttemberg', 'karlsruhe', n('كارلسروه', 'Karlsruhe')],
  ['rheinland-pfalz', 'mainz', n('ماينتس', 'Mainz')],
  ['saarland', 'saarbruecken', n('زاربروكن', 'Saarbrücken'), ['ساربروكن', 'saarbrucken']],
];

const DE_DISTRICTS: [string, string, Names, string[]?][] = [
  ['berlin', 'mitte', n('ميته', 'Mitte')],
  ['berlin', 'friedrichshain-kreuzberg', n('فريدريشهاين-كرويتسبرغ', 'Friedrichshain-Kreuzberg'), ['kreuzberg', 'friedrichshain', 'كرويتسبرغ']],
  ['berlin', 'pankow', n('بانكوف', 'Pankow'), ['prenzlauer berg']],
  ['berlin', 'charlottenburg-wilmersdorf', n('شارلوتنبورغ-فيلمرسدورف', 'Charlottenburg-Wilmersdorf'), ['charlottenburg', 'wilmersdorf']],
  ['berlin', 'spandau', n('شبانداو', 'Spandau')],
  ['berlin', 'steglitz-zehlendorf', n('شتيغليتس-تسيليندورف', 'Steglitz-Zehlendorf'), ['steglitz', 'zehlendorf']],
  ['berlin', 'tempelhof-schoeneberg', n('تمبلهوف-شونبرغ', 'Tempelhof-Schöneberg'), ['schoeneberg', 'tempelhof']],
  ['berlin', 'neukoelln', n('نويكولن', 'Neukölln'), ['neukolln']],
  ['berlin', 'treptow-koepenick', n('تريبتو-كوبنيك', 'Treptow-Köpenick'), ['koepenick', 'treptow']],
  ['berlin', 'marzahn-hellersdorf', n('مارتسان-هيلرسدورف', 'Marzahn-Hellersdorf'), ['marzahn']],
  ['berlin', 'lichtenberg', n('ليشتنبرغ', 'Lichtenberg')],
  ['berlin', 'reinickendorf', n('راينيكندورف', 'Reinickendorf')],
  ['hamburg', 'altona', n('ألتونا', 'Altona')],
  ['hamburg', 'eimsbuettel', n('آيمسبوتل', 'Eimsbüttel')],
  ['hamburg', 'wandsbek', n('فاندسبيك', 'Wandsbek')],
  ['saarbruecken', 'st-johann', n('سانت يوهان', 'St. Johann', 'St. Johann'), ['sankt johann', 'saint johann']],
  ['saarbruecken', 'alt-saarbruecken', n('زاربروكن القديمة', 'Alt-Saarbrücken', 'Alt-Saarbrücken')],
  ['saarbruecken', 'malstatt', n('مالشتات', 'Malstatt')],
  ['saarbruecken', 'dudweiler', n('دودفايلر', 'Dudweiler')],
];

function build(): PlaceDef[] {
  const out: PlaceDef[] = [];
  const add = (country: 'SY' | 'DE', regions: typeof SY_REGIONS, cities: typeof SY_CITIES, districts: typeof SY_DISTRICTS) => {
    const p = country.toLowerCase();
    for (const [k, names, aliases] of regions) out.push({ key: `${p}-r-${k}`, kind: 'region', country, names, aliases });
    for (const [r, k, names, aliases] of cities) out.push({ key: `${p}-${k}`, kind: 'city', country, parent: `${p}-r-${r}`, names, aliases });
    for (const [c, k, names, aliases] of districts) out.push({ key: `${p}-${c}-${k}`, kind: 'district', country, parent: `${p}-${c}`, names, aliases });
  };
  add('SY', SY_REGIONS, SY_CITIES, SY_DISTRICTS);
  add('DE', DE_REGIONS, DE_CITIES, DE_DISTRICTS);
  return out;
}

export const PLACES: readonly PlaceDef[] = build();
