import { getCountryCallingCode } from 'libphonenumber-js';

export interface CountryDialCode {
  country: string;
  code: string;
  flag: string;
  dialCode: string;
  maxLength: number;
}

export interface CountryPhoneRule {
  country: string;
  code: string;
  flag: string;
  dialCode: string;
  maxLength: number;
  minLength: number;
  placeholder: string;
}

export const COUNTRY_DIAL_CODES: CountryDialCode[] = [
  { country: "Saudi Arabia", code: "SA", flag: "🇸🇦", dialCode: "+966", maxLength: 9 },
  { country: "United Arab Emirates", code: "AE", flag: "🇦🇪", dialCode: "+971", maxLength: 9 },
  { country: "India", code: "IN", flag: "🇮🇳", dialCode: "+91", maxLength: 10 },
  { country: "Qatar", code: "QA", flag: "🇶🇦", dialCode: "+974", maxLength: 8 },
  { country: "Kuwait", code: "KW", flag: "🇰🇼", dialCode: "+965", maxLength: 8 },
  { country: "Bahrain", code: "BH", flag: "🇧🇭", dialCode: "+973", maxLength: 8 },
  { country: "Oman", code: "OM", flag: "🇴🇲", dialCode: "+968", maxLength: 8 },
  { country: "United States", code: "US", flag: "🇺🇸", dialCode: "+1", maxLength: 10 },
  { country: "Canada", code: "CA", flag: "🇨🇦", dialCode: "+1", maxLength: 10 },
  { country: "United Kingdom", code: "GB", flag: "🇬🇧", dialCode: "+44", maxLength: 10 },
  { country: "Australia", code: "AU", flag: "🇦🇺", dialCode: "+61", maxLength: 9 },
  { country: "Singapore", code: "SG", flag: "🇸🇬", dialCode: "+65", maxLength: 8 },
  { country: "Malaysia", code: "MY", flag: "🇲🇾", dialCode: "+60", maxLength: 10 },
  { country: "New Zealand", code: "NZ", flag: "🇳🇿", dialCode: "+64", maxLength: 10 },
  { country: "Germany", code: "DE", flag: "🇩🇪", dialCode: "+49", maxLength: 11 },
  { country: "France", code: "FR", flag: "🇫🇷", dialCode: "+33", maxLength: 9 },
  { country: "Italy", code: "IT", flag: "🇮🇹", dialCode: "+39", maxLength: 10 },
  { country: "Spain", code: "ES", flag: "🇪🇸", dialCode: "+34", maxLength: 9 },
  { country: "Netherlands", code: "NL", flag: "🇳🇱", dialCode: "+31", maxLength: 9 },
  { country: "Belgium", code: "BE", flag: "🇧🇪", dialCode: "+32", maxLength: 9 },
  { country: "Switzerland", code: "CH", flag: "🇨🇭", dialCode: "+41", maxLength: 9 },
  { country: "Austria", code: "AT", flag: "🇦🇹", dialCode: "+43", maxLength: 10 },
  { country: "Sweden", code: "SE", flag: "🇸🇪", dialCode: "+46", maxLength: 9 },
  { country: "Norway", code: "NO", flag: "🇳🇴", dialCode: "+47", maxLength: 8 },
  { country: "Denmark", code: "DK", flag: "🇩🇰", dialCode: "+45", maxLength: 8 },
  { country: "Finland", code: "FI", flag: "🇫🇮", dialCode: "+358", maxLength: 10 },
  { country: "Ireland", code: "IE", flag: "🇮🇪", dialCode: "+353", maxLength: 9 },
  { country: "Portugal", code: "PT", flag: "🇵🇹", dialCode: "+351", maxLength: 9 },
  { country: "Greece", code: "GR", flag: "🇬🇷", dialCode: "+30", maxLength: 10 },
  { country: "Poland", code: "PL", flag: "🇵🇱", dialCode: "+48", maxLength: 9 },
  { country: "Czech Republic", code: "CZ", flag: "🇨🇿", dialCode: "+420", maxLength: 9 },
  { country: "Romania", code: "RO", flag: "🇷🇴", dialCode: "+40", maxLength: 10 },
  { country: "Hungary", code: "HU", flag: "🇭🇺", dialCode: "+36", maxLength: 9 },
  { country: "Russia", code: "RU", flag: "🇷🇺", dialCode: "+7", maxLength: 10 },
  { country: "Ukraine", code: "UA", flag: "🇺🇦", dialCode: "+380", maxLength: 9 },
  { country: "Turkey", code: "TR", flag: "🇹🇷", dialCode: "+90", maxLength: 10 },
  { country: "Israel", code: "IL", flag: "🇮🇱", dialCode: "+972", maxLength: 9 },
  { country: "South Africa", code: "ZA", flag: "🇿🇦", dialCode: "+27", maxLength: 9 },
  { country: "Nigeria", code: "NG", flag: "🇳🇬", dialCode: "+234", maxLength: 10 },
  { country: "Kenya", code: "KE", flag: "🇰🇪", dialCode: "+254", maxLength: 9 },
  { country: "Egypt", code: "EG", flag: "🇪🇬", dialCode: "+20", maxLength: 10 },
  { country: "Morocco", code: "MA", flag: "🇲🇦", dialCode: "+212", maxLength: 9 },
  { country: "Brazil", code: "BR", flag: "🇧🇷", dialCode: "+55", maxLength: 11 },
  { country: "Mexico", code: "MX", flag: "🇲🇽", dialCode: "+52", maxLength: 10 },
  { country: "Argentina", code: "AR", flag: "🇦🇷", dialCode: "+54", maxLength: 10 },
  { country: "Colombia", code: "CO", flag: "🇨🇴", dialCode: "+57", maxLength: 10 },
  { country: "Chile", code: "CL", flag: "🇨🇱", dialCode: "+56", maxLength: 9 },
  { country: "Peru", code: "PE", flag: "🇵🇪", dialCode: "+51", maxLength: 9 },
  { country: "China", code: "CN", flag: "🇨🇳", dialCode: "+86", maxLength: 11 },
  { country: "Japan", code: "JP", flag: "🇯🇵", dialCode: "+81", maxLength: 10 },
  { country: "South Korea", code: "KR", flag: "🇰🇷", dialCode: "+82", maxLength: 10 },
  { country: "Indonesia", code: "ID", flag: "🇮🇩", dialCode: "+62", maxLength: 12 },
  { country: "Thailand", code: "TH", flag: "🇹🇭", dialCode: "+66", maxLength: 9 },
  { country: "Vietnam", code: "VN", flag: "🇻🇳", dialCode: "+84", maxLength: 9 },
  { country: "Philippines", code: "PH", flag: "🇵🇭", dialCode: "+63", maxLength: 10 },
  { country: "Pakistan", code: "PK", flag: "🇵🇰", dialCode: "+92", maxLength: 10 },
  { country: "Bangladesh", code: "BD", flag: "🇧🇩", dialCode: "+880", maxLength: 10 },
  { country: "Sri Lanka", code: "LK", flag: "🇱🇰", dialCode: "+94", maxLength: 9 },
  { country: "Nepal", code: "NP", flag: "🇳🇵", dialCode: "+977", maxLength: 10 },
];

export const COUNTRY_PHONE_EXAMPLES: Record<string, string> = {
  "Saudi Arabia": "50 123 4567",
  "United Arab Emirates": "50 123 4567",
  "India": "98765 43210",
  "Qatar": "3312 3456",
  "Kuwait": "5001 2345",
  "Bahrain": "3600 1234",
  "Oman": "9212 3456",
  "United States": "202 555 0123",
  "United Kingdom": "7911 123456",
  "Canada": "416 555 0123",
  "Australia": "412 345 678",
  "Singapore": "8123 4567",
  "Germany": "1512 3456789",
  "France": "612 345 678",
  "Italy": "312 345 6789",
  "Pakistan": "300 1234567",
  "Bangladesh": "1712 345678",
  "Malaysia": "12 345 6789",
  "South Africa": "71 234 5678",
  "Egypt": "100 123 4567",
  "Turkey": "501 234 5678",
};

export const ALL_COUNTRY_ISO: Record<string, string> = {
  "afghanistan": "AF", "albania": "AL", "algeria": "DZ", "andorra": "AD", "angola": "AO",
  "antigua and barbuda": "AG", "argentina": "AR", "armenia": "AM", "australia": "AU", "austria": "AT", "azerbaijan": "AZ",
  "bahamas": "BS", "bahrain": "BH", "bangladesh": "BD", "barbados": "BB", "belarus": "BY", "belgium": "BE", "belize": "BZ",
  "benin": "BJ", "bhutan": "BT", "bolivia": "BO", "bosnia and herzegovina": "BA", "botswana": "BW", "brazil": "BR",
  "brunei": "BN", "bulgaria": "BG", "burkina faso": "BF", "burundi": "BI", "côte d'ivoire": "CI", "cabo verde": "CV",
  "cambodia": "KH", "cameroon": "CM", "canada": "CA", "central african republic": "CF", "chad": "TD", "chile": "CL",
  "china": "CN", "colombia": "CO", "comoros": "KM", "congo (congo-brazzaville)": "CG", "costa rica": "CR", "croatia": "HR",
  "cuba": "CU", "cyprus": "CY", "czechia": "CZ", "czech republic": "CZ", "democratic republic of the congo": "CD",
  "denmark": "DK", "djibouti": "DJ", "dominica": "DM", "dominican republic": "DO", "ecuador": "EC", "egypt": "EG",
  "el salvador": "SV", "equatorial guinea": "GQ", "eritrea": "ER", "estonia": "EE", "eswatini": "SZ", "ethiopia": "ET",
  "fiji": "FJ", "finland": "FI", "france": "FR", "gabon": "GA", "gambia": "GM", "georgia": "GE", "germany": "DE",
  "ghana": "GH", "greece": "GR", "grenada": "GD", "guatemala": "GT", "guinea": "GN", "guinea-bissau": "GW", "guyana": "GY",
  "haiti": "HT", "holy see": "VA", "honduras": "HN", "hungary": "HU", "iceland": "IS", "india": "IN", "indonesia": "ID",
  "iran": "IR", "iraq": "IQ", "ireland": "IE", "israel": "IL", "italy": "IT", "jamaica": "JM", "japan": "JP",
  "jordan": "JO", "kazakhstan": "KZ", "kenya": "KE", "kiribati": "KI", "kuwait": "KW", "kyrgyzstan": "KG", "laos": "LA",
  "latvia": "LV", "lebanon": "LB", "lesotho": "LS", "liberia": "LR", "libya": "LY", "liechtenstein": "LI", "lithuania": "LT",
  "luxembourg": "LU", "madagascar": "MG", "malawi": "MW", "malaysia": "MY", "maldives": "MV", "mali": "ML", "malta": "MT",
  "marshall islands": "MH", "mauritania": "MR", "mauritius": "MU", "mexico": "MX", "micronesia": "FM", "moldova": "MD",
  "monaco": "MC", "mongolia": "MN", "montenegro": "ME", "morocco": "MA", "mozambique": "MZ", "myanmar": "MM",
  "namibia": "NA", "nauru": "NR", "nepal": "NP", "netherlands": "NL", "new zealand": "NZ", "nicaragua": "NI", "niger": "NE",
  "nigeria": "NG", "north korea": "KP", "north macedonia": "MK", "norway": "NO", "oman": "OM", "pakistan": "PK",
  "palau": "PW", "palestine state": "PS", "panama": "PA", "papua new guinea": "PG", "paraguay": "PY", "peru": "PE",
  "philippines": "PH", "poland": "PL", "portugal": "PT", "qatar": "QA", "romania": "RO", "russia": "RU", "rwanda": "RW",
  "saint kitts and nevis": "KN", "saint lucia": "LC", "saint vincent and the grenadines": "VC", "samoa": "WS",
  "san marino": "SM", "sao tome and principe": "ST", "saudi arabia": "SA", "senegal": "SN", "serbia": "RS",
  "seychelles": "SC", "sierra leone": "SL", "singapore": "SG", "slovakia": "SK", "slovenia": "SI", "solomon islands": "SB",
  "somalia": "SO", "south africa": "ZA", "south korea": "KR", "south sudan": "SS", "spain": "ES", "sri lanka": "LK",
  "sudan": "SD", "suriname": "SR", "sweden": "SE", "switzerland": "CH", "syria": "SY", "tajikistan": "TJ",
  "tanzania": "TZ", "thailand": "TH", "timor-leste": "TL", "togo": "TG", "tonga": "TO", "trinidad and tobago": "TT",
  "tunisia": "TN", "turkey": "TR", "turkmenistan": "TM", "tuvalu": "TV", "uganda": "UG", "ukraine": "UA",
  "united arab emirates": "AE", "united kingdom": "GB", "united states": "US", "uruguay": "UY", "uzbekistan": "UZ",
  "vanuatu": "VU", "venezuela": "VE", "vietnam": "VN", "yemen": "YE", "zambia": "ZM", "zimbabwe": "ZW",
  // Common aliases
  "uae": "AE", "usa": "US", "uk": "GB", "us": "US", "in": "IN", "sa": "SA"
};

export function getFlagEmoji(countryCode: string): string {
  if (!countryCode || countryCode.length !== 2) return "🌐";
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

export function getCountryPhoneRule(countryNameOrCode?: string): CountryPhoneRule {
  const clean = (countryNameOrCode || "Saudi Arabia").trim().toLowerCase();

  // 1. Direct match in COUNTRY_DIAL_CODES
  const found = COUNTRY_DIAL_CODES.find(
    (c) => c.country.toLowerCase() === clean || c.code.toLowerCase() === clean
  );
  if (found) {
    const minLen = found.maxLength >= 9 ? found.maxLength - 1 : found.maxLength;
    return {
      country: found.country,
      code: found.code,
      flag: found.flag,
      dialCode: found.dialCode,
      maxLength: found.maxLength,
      minLength: Math.min(minLen, found.maxLength),
      placeholder: COUNTRY_PHONE_EXAMPLES[found.country] || `Enter ${found.maxLength} digits`,
    };
  }

  // 2. Lookup in all countries ISO mapping
  const iso = ALL_COUNTRY_ISO[clean];
  if (iso) {
    try {
      const callingCode = getCountryCallingCode(iso as any);
      return {
        country: countryNameOrCode || iso,
        code: iso,
        flag: getFlagEmoji(iso),
        dialCode: `+${callingCode}`,
        maxLength: 10,
        minLength: 7,
        placeholder: `Enter up to 10 digits`,
      };
    } catch {
      // ignore
    }
  }

  // Default fallback
  return {
    country: "Saudi Arabia",
    code: "SA",
    flag: "🇸🇦",
    dialCode: "+966",
    maxLength: 9,
    minLength: 9,
    placeholder: "50 123 4567",
  };
}

/**
 * Extracts and sanitizes national phone digits based on country dial code and length
 */
export function cleanNationalDigits(input: string, dialCode: string, maxLength: number): string {
  let val = (input || "").trim();

  // Strip country code if pasted with code (e.g. "+966 50 123 4567" -> "50 123 4567")
  if (dialCode && val.startsWith(dialCode)) {
    val = val.slice(dialCode.length);
  } else if (val.startsWith("+")) {
    val = val.replace(/^\+\d{1,4}/, "");
  }

  // Keep digits only
  val = val.replace(/\D/g, "");

  // Auto-strip leading 0 if user enters national domestic format (e.g. "0501234567" for SA -> "501234567")
  if (val.startsWith("0") && val.length > maxLength - 1) {
    val = val.slice(1);
  }

  return val.slice(0, maxLength);
}
