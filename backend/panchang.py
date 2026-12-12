"""
panchang.py — Hindu Panchang for Mumbai, computed locally (no external service).

Pure-Python astronomy (Sun & Moon ecliptic longitudes via a compact perturbation
series, ~1-2 arcmin) → Tithi, Nakshatra, Yoga, Karana, sunrise/sunset, Rahu Kaal,
etc.; plus the year lists Amavasya / Trayodashi / Panchak. Sidereal positions use
the Lahiri ayanamsa (the Indian standard). No dependencies, works offline.

Location: Mumbai (19.0760 N, 72.8777 E, IST = UTC+5:30).
Note: panchangs can differ by a day at tithi boundaries; the exact start/end
time of each element is always shown so the boundary is visible.
"""

import math
import datetime

LAT, LON, TZ = 19.0760, 72.8777, 5.5   # Mumbai (default); IST everywhere in India
_RAD = math.pi / 180.0

# City list for location selection (city, state, lat, lon)
LOCATIONS = [
    ("Mumbai", "Maharashtra", 19.0760, 72.8777), ("Pune", "Maharashtra", 18.5204, 73.8567),
    ("Nagpur", "Maharashtra", 21.1458, 79.0882), ("Nashik", "Maharashtra", 19.9975, 73.7898),
    ("Delhi", "Delhi", 28.6139, 77.2090), ("Gurugram", "Haryana", 28.4595, 77.0266),
    ("Bengaluru", "Karnataka", 12.9716, 77.5946), ("Mysuru", "Karnataka", 12.2958, 76.6394),
    ("Chennai", "Tamil Nadu", 13.0827, 80.2707), ("Coimbatore", "Tamil Nadu", 11.0168, 76.9558),
    ("Madurai", "Tamil Nadu", 9.9252, 78.1198), ("Kolkata", "West Bengal", 22.5726, 88.3639),
    ("Hyderabad", "Telangana", 17.3850, 78.4867), ("Ahmedabad", "Gujarat", 23.0225, 72.5714),
    ("Surat", "Gujarat", 21.1702, 72.8311), ("Vadodara", "Gujarat", 22.3072, 73.1812),
    ("Jaipur", "Rajasthan", 26.9124, 75.7873), ("Jodhpur", "Rajasthan", 26.2389, 73.0243),
    ("Lucknow", "Uttar Pradesh", 26.8467, 80.9462), ("Kanpur", "Uttar Pradesh", 26.4499, 80.3319),
    ("Varanasi", "Uttar Pradesh", 25.3176, 82.9739), ("Noida", "Uttar Pradesh", 28.5355, 77.3910),
    ("Bhopal", "Madhya Pradesh", 23.2599, 77.4126), ("Indore", "Madhya Pradesh", 22.7196, 75.8577),
    ("Patna", "Bihar", 25.5941, 85.1376), ("Ranchi", "Jharkhand", 23.3441, 85.3096),
    ("Raipur", "Chhattisgarh", 21.2514, 81.6296), ("Chandigarh", "Chandigarh", 30.7333, 76.7794),
    ("Amritsar", "Punjab", 31.6340, 74.8723), ("Ludhiana", "Punjab", 30.9010, 75.8573),
    ("Dehradun", "Uttarakhand", 30.3165, 78.0322), ("Shimla", "Himachal Pradesh", 31.1048, 77.1734),
    ("Srinagar", "Jammu & Kashmir", 34.0837, 74.7973), ("Jammu", "Jammu & Kashmir", 32.7266, 74.8570),
    ("Guwahati", "Assam", 26.1445, 91.7362), ("Bhubaneswar", "Odisha", 20.2961, 85.8245),
    ("Thiruvananthapuram", "Kerala", 8.5241, 76.9366), ("Kochi", "Kerala", 9.9312, 76.2673),
    ("Visakhapatnam", "Andhra Pradesh", 17.6868, 83.2185), ("Vijayawada", "Andhra Pradesh", 16.5062, 80.6480),
    ("Tirupati", "Andhra Pradesh", 13.6288, 79.4192), ("Panaji", "Goa", 15.4909, 73.8278),
    ("Puducherry", "Puducherry", 11.9416, 79.8083), ("Shillong", "Meghalaya", 25.5788, 91.8933),
    ("Agartala", "Tripura", 23.8315, 91.2868), ("Imphal", "Manipur", 24.8170, 93.9368),
    ("Itanagar", "Arunachal Pradesh", 27.0844, 93.6053), ("Gangtok", "Sikkim", 27.3389, 88.6065),
    ("Aizawl", "Mizoram", 23.7271, 92.7176), ("Kohima", "Nagaland", 25.6751, 94.1086),
]


def locations():
    return [{"city": c, "state": s, "lat": la, "lon": lo} for (c, s, la, lo) in LOCATIONS]


def place_coords(name):
    for (c, s, la, lo) in LOCATIONS:
        if c.lower() == (name or "").lower():
            return la, lo
    return LAT, LON

TITHIS = ["Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi",
          "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi",
          "Trayodashi", "Chaturdashi", "Purnima", "Amavasya"]
NAKSHATRAS = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
              "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni",
              "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha",
              "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana",
              "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"]
YOGAS = ["Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda",
         "Sukarma", "Dhriti", "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata",
         "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyana", "Parigha", "Shiva",
         "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti"]
KARANAS = ["Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti",
           "Shakuni", "Chatushpada", "Naga", "Kimstughna"]
VAARA = ["Ravivara (Sunday)", "Somavara (Monday)", "Mangalavara (Tuesday)",
         "Budhavara (Wednesday)", "Guruvara (Thursday)", "Shukravara (Friday)",
         "Shanivara (Saturday)"]

# Amanta lunar months (Maharashtra / Mumbai tradition)
MASA = ["Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada",
        "Ashwina", "Kartika", "Margashirsha", "Pausha", "Magha", "Phalguna"]

# The 24 Ekadashi names by amanta month + paksha
EKADASHI = {
    "Shukla":  ["Kamada", "Mohini", "Nirjala", "Devshayani", "Shravana Putrada",
                "Parivartini", "Papankusha", "Prabodhini (Devutthana)", "Mokshada",
                "Pausha Putrada (Vaikuntha)", "Jaya", "Amalaki"],
    "Krishna": ["Varuthini", "Apara", "Yogini", "Kamika", "Aja", "Indira", "Rama",
                "Utpanna", "Saphala", "Shattila", "Vijaya", "Papmochani"],
}

# Major festivals keyed by (masa_index, paksha, tithi_name) — amanta convention
FESTIVALS = {
    (0, "Shukla", "Pratipada"): "Gudi Padwa (Ugadi)",
    (0, "Shukla", "Navami"): "Rama Navami",
    (0, "Shukla", "Purnima"): "Hanuman Jayanti",
    (1, "Shukla", "Tritiya"): "Akshaya Tritiya",
    (3, "Shukla", "Purnima"): "Guru Purnima",
    (4, "Shukla", "Purnima"): "Raksha Bandhan · Narali Purnima",
    (4, "Krishna", "Ashtami"): "Krishna Janmashtami",
    (5, "Shukla", "Chaturthi"): "Ganesh Chaturthi",
    (5, "Shukla", "Chaturdashi"): "Anant Chaturdashi",
    (6, "Shukla", "Pratipada"): "Sharada Navratri begins",
    (6, "Shukla", "Ashtami"): "Durga Ashtami",
    (6, "Shukla", "Navami"): "Maha Navami",
    (6, "Shukla", "Dashami"): "Dussehra (Vijayadashami)",
    (6, "Shukla", "Purnima"): "Sharad (Kojagari) Purnima",
    (6, "Krishna", "Chaturthi"): "Karva Chauth",
    (6, "Krishna", "Trayodashi"): "Dhanteras",
    (6, "Krishna", "Chaturdashi"): "Naraka Chaturdashi (Choti Diwali)",
    (6, "Krishna", "Amavasya"): "Diwali · Lakshmi Puja",
    (7, "Shukla", "Pratipada"): "Govardhan Puja (Bali Pratipada)",
    (7, "Shukla", "Dwitiya"): "Bhai Dooj",
    (7, "Shukla", "Shashthi"): "Chhath Puja",
    (7, "Shukla", "Ekadashi"): "Tulsi Vivah (Dev Uthani)",
    (7, "Shukla", "Purnima"): "Kartik Purnima (Dev Diwali)",
    (8, "Shukla", "Ekadashi"): "Gita Jayanti",
    (10, "Shukla", "Panchami"): "Vasant Panchami",
    (10, "Krishna", "Chaturdashi"): "Maha Shivaratri",
    (11, "Shukla", "Purnima"): "Holika Dahan (Holi)",
}


# ---------- Julian day <-> calendar ----------
def _jd(y, m, d, ut=0.0):
    if m <= 2:
        y -= 1; m += 12
    a = math.floor(y / 100)
    b = 2 - a + math.floor(a / 4)
    return math.floor(365.25 * (y + 4716)) + math.floor(30.6001 * (m + 1)) + d + b - 1524.5 + ut / 24.0


def _jd_ist(y, m, d, h_ist=0.0):
    return _jd(y, m, d, h_ist - TZ)


def _cal_ist(jd):
    """JD(UT) -> (y, m, d, hour) in IST."""
    jd = jd + TZ / 24.0 + 0.5
    z = math.floor(jd); f = jd - z
    if z < 2299161:
        a = z
    else:
        alpha = math.floor((z - 1867216.25) / 36524.25)
        a = z + 1 + alpha - math.floor(alpha / 4)
    b = a + 1524
    c = math.floor((b - 122.1) / 365.25)
    dd = math.floor(365.25 * c)
    e = math.floor((b - dd) / 30.6001)
    day = b - dd - math.floor(30.6001 * e) + f
    month = e - 1 if e < 14 else e - 13
    year = c - 4716 if month > 2 else c - 4715
    di = math.floor(day)
    hour = (day - di) * 24.0
    return int(year), int(month), int(di), hour


def _hm(jd):
    """Format a JD(UT) as an IST 'HH:MM' string."""
    y, m, d, h = _cal_ist(jd)
    h = round(h * 60) / 60.0
    hh = int(h) % 24
    mm = int(round((h - int(h)) * 60))
    if mm == 60:
        hh = (hh + 1) % 24; mm = 0
    return f"{hh:02d}:{mm:02d}"


def _datestr(jd):
    y, m, d, _ = _cal_ist(jd)
    return f"{y:04d}-{m:02d}-{d:02d}"


# ---------- Sun & Moon ecliptic longitude (tropical, degrees) ----------
def _norm(x):
    return x % 360.0


def _sun_lon(jd):
    d = jd - 2451543.5   # Schlyter epoch = 2000 Jan 0.0 UT (JD 2451543.5)
    w = 282.9404 + 4.70935e-5 * d
    M = _norm(356.0470 + 0.9856002585 * d)
    e = 0.016709
    Mr = M * _RAD
    E = M + (e * 180.0 / math.pi) * math.sin(Mr) * (1 + e * math.cos(Mr))
    Er = E * _RAD
    xv = math.cos(Er) - e
    yv = math.sqrt(1 - e * e) * math.sin(Er)
    v = math.degrees(math.atan2(yv, xv))
    return _norm(v + w)


def _moon_lon(jd):
    d = jd - 2451543.5   # Schlyter epoch = 2000 Jan 0.0 UT (JD 2451543.5)
    N = 125.1228 - 0.0529538083 * d
    i = 5.1454
    w = 318.0634 + 0.1643573223 * d
    e = 0.054900
    M = _norm(115.3654 + 13.0649929509 * d)
    Mr = M * _RAD
    E = M + (e * 180.0 / math.pi) * math.sin(Mr) * (1 + e * math.cos(Mr))
    for _ in range(3):
        Er = E * _RAD
        E = E - (E - (e * 180.0 / math.pi) * math.sin(Er) - M) / (1 - e * math.cos(Er))
    Er = E * _RAD
    xv = math.cos(Er) - e
    yv = math.sqrt(1 - e * e) * math.sin(Er)
    v = math.degrees(math.atan2(yv, xv))
    r = math.sqrt(xv * xv + yv * yv)
    # position in ecliptic
    vr = (v + w) * _RAD
    Nr = N * _RAD
    ir = i * _RAD
    xe = r * (math.cos(Nr) * math.cos(vr) - math.sin(Nr) * math.sin(vr) * math.cos(ir))
    ye = r * (math.sin(Nr) * math.cos(vr) + math.cos(Nr) * math.sin(vr) * math.cos(ir))
    lon = math.degrees(math.atan2(ye, xe))
    # perturbations (Schlyter) — main terms, degrees
    Ms = _norm(356.0470 + 0.9856002585 * d)
    ws = 282.9404 + 4.70935e-5 * d
    Ls = _norm(ws + Ms)
    Lm = _norm(N + w + M)
    D = _norm(Lm - Ls)
    F = _norm(Lm - N)
    def s(x): return math.sin(x * _RAD)
    lon += (-1.274 * s(M - 2 * D) + 0.658 * s(2 * D) - 0.186 * s(Ms)
            - 0.059 * s(2 * M - 2 * D) - 0.057 * s(M - 2 * D + Ms)
            + 0.053 * s(M + 2 * D) + 0.046 * s(2 * D - Ms) + 0.041 * s(M - Ms)
            - 0.035 * s(D) - 0.031 * s(M + Ms) - 0.015 * s(2 * F - 2 * D)
            + 0.011 * s(M - 4 * D))
    return _norm(lon)


def _ayanamsa(jd):
    # Lahiri: 23.8531° at J2000, precessing ~50.29"/yr
    return 23.8531 + 0.013969 * ((jd - 2451545.0) / 365.25)


# ---------- element helpers ----------
def _elong(jd):
    return _norm(_moon_lon(jd) - _sun_lon(jd))


def _moon_sid(jd):
    return _norm(_moon_lon(jd) - _ayanamsa(jd))


def _cross(func, target, jd0, jd1, step=1.0 / 48):
    """First jd in (jd0, jd1] where func(jd) reaches `target` (mod 360, increasing)."""
    def diff(jd):
        return ((func(jd) - target + 180) % 360) - 180
    prev = jd0; pv = diff(jd0)
    jd = jd0 + step
    while jd <= jd1 + 1e-9:
        cv = diff(jd)
        if pv <= 0 <= cv and (cv - pv) < 180:
            lo, hi = prev, jd
            for _ in range(40):
                mid = (lo + hi) / 2
                if diff(mid) < 0:
                    lo = mid
                else:
                    hi = mid
            return (lo + hi) / 2
        prev = jd; pv = cv; jd += step
    return None


def _span(func, width, jd):
    """(index, start_jd, end_jd) of the segment of size `width` containing jd."""
    idx = int(func(jd) // width)
    end = _cross(func, ((idx + 1) * width) % 360, jd, jd + 2.5)
    start = None
    j = jd - 2.5
    start = _cross(func, (idx * width) % 360, j, jd)
    return idx, start, end


# ---------- sunrise / sunset ----------
def _sun_radec(jd):
    lam = _sun_lon(jd) * _RAD
    eps = (23.4393 - 3.563e-7 * (jd - 2451545.0)) * _RAD
    ra = math.degrees(math.atan2(math.cos(eps) * math.sin(lam), math.cos(lam)))
    dec = math.degrees(math.asin(math.sin(eps) * math.sin(lam)))
    return _norm(ra), dec


def _sun_alt(jd, lat=LAT, lon=LON):
    ra, dec = _sun_radec(jd)
    gmst = _norm(280.46061837 + 360.98564736629 * (jd - 2451545.0))
    lst = _norm(gmst + lon)
    H = ((lst - ra + 180) % 360) - 180
    alt = math.asin(math.sin(lat * _RAD) * math.sin(dec * _RAD)
                    + math.cos(lat * _RAD) * math.cos(dec * _RAD) * math.cos(H * _RAD))
    return math.degrees(alt)


def _find_alt_cross(y, m, d, rising, lat=LAT, lon=LON):
    """JD of sunrise (rising=True) or sunset for the given IST date. h0 = -0.833."""
    base = _jd_ist(y, m, d, 0.0)
    prev_alt = _sun_alt(base, lat, lon)
    step = 2.0 / (24 * 60)   # 2 minutes
    jd = base + step
    while jd <= base + 1.0:
        a = _sun_alt(jd, lat, lon)
        crossed_up = prev_alt < -0.833 <= a
        crossed_dn = prev_alt >= -0.833 > a
        if (rising and crossed_up) or (not rising and crossed_dn):
            lo, hi = jd - step, jd
            for _ in range(30):
                mid = (lo + hi) / 2
                am = _sun_alt(mid, lat, lon) + 0.833
                if (am < 0) == (rising):
                    lo = mid
                else:
                    hi = mid
            return (lo + hi) / 2
        prev_alt = a; jd += step
    return None


# ---------- public: full panchang for a date ----------
def _name_tithi(idx):
    # idx 0..29 ; 0..14 Shukla Pratipada..Purnima ; 15..28 Krishna Prat..Chatur ; 29 Amavasya
    if idx <= 14:
        return TITHIS[idx], "Shukla"
    if idx == 29:
        return "Amavasya", "Krishna"
    return TITHIS[idx - 15], "Krishna"


def _karana_name(elong):
    n = int(elong // 6)  # 0..59 half-tithis
    if n == 0:
        return KARANAS[10]      # Kimstughna (first half of Shukla Pratipada)
    if n >= 57:
        return KARANAS[7 + (n - 57)]  # Shakuni, Chatushpada, Naga
    return KARANAS[(n - 1) % 7]


def _prev_newmoon(ref):
    """The most recent New Moon (elongation = 0) at or before `ref`."""
    last = None
    jd = ref - 31
    while jd < ref:
        nm = _cross(_elong, 0.0, jd, min(jd + 31, ref))
        if nm is None or nm > ref:
            break
        last = nm
        jd = nm + 1
    return last


def _masa(ref) -> int | None:
    """Amanta lunar month index (0=Chaitra) = sidereal rashi of the Sun at the
    New Moon that began this month, + 1."""
    nm = _prev_newmoon(ref)
    if nm is None:
        return None
    sun_sid = _norm(_sun_lon(nm) - _ayanamsa(nm))
    return (int(sun_sid // 30) + 1) % 12


def _ekadashi_name(masa: int, paksha: str) -> str:
    try:
        return EKADASHI[paksha][masa]
    except (KeyError, IndexError, TypeError):
        return ""


# festivals whose day is decided by a tithi present at a special time (not sunrise)
KAAL = {
    (5, "Shukla", "Chaturthi"): "madhyahna",     # Ganesh Chaturthi (midday)
    (6, "Shukla", "Dashami"): "aparahna",         # Dussehra (afternoon)
    (6, "Krishna", "Chaturthi"): "pradosh",       # Karva Chauth (evening)
    (6, "Krishna", "Trayodashi"): "pradosh",      # Dhanteras (evening)
    (6, "Krishna", "Amavasya"): "pradosh",        # Diwali Lakshmi Puja (evening)
    (10, "Krishna", "Chaturdashi"): "nishita",    # Maha Shivaratri (midnight)
}


def _tithi_at(jd):
    return _name_tithi(int(_elong(jd) // 12))     # (name, paksha) at instant jd


def _kaal_jd(kaal, sr, ss, y, m, d):
    if kaal == "madhyahna":
        return (sr + ss) / 2
    if kaal == "aparahna":
        return sr + (ss - sr) * 0.75
    if kaal == "pradosh":
        return ss + (ss - sr) * 0.06
    if kaal == "nishita":
        return _jd_ist(y, m, d, 24.0)
    return sr


def _makar_sankranti(y, m, d, ref) -> bool:
    """True if the Sun crosses into sidereal Makara (270°) on this date."""
    if m != 1:
        return False
    today = _norm(_sun_lon(ref) - _ayanamsa(ref))
    prev = _norm(_sun_lon(ref - 1) - _ayanamsa(ref - 1))
    return prev < 270 <= today or (prev > 350 and today >= 270)


def panchang(date: datetime.date | None = None, lat: float = LAT, lon: float = LON) -> dict:
    if date is None:
        date = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).date()
    y, m, d = date.year, date.month, date.day
    sr = _find_alt_cross(y, m, d, True, lat, lon)
    ss = _find_alt_cross(y, m, d, False, lat, lon)
    ref = sr if sr else _jd_ist(y, m, d, 6.0)   # panchang elements are read at sunrise

    ti, ts, te = _span(_elong, 12.0, ref)
    tname, paksha = _name_tithi(ti)
    ni, ns, ne = _span(_moon_sid, 360.0 / 27, ref)
    yi, ys, ye = _span(lambda j: _norm(_moon_sid(j) + (_sun_lon(j) - _ayanamsa(j))), 360.0 / 27, ref)
    kname = _karana_name(_elong(ref))
    weekday = date.weekday()          # Mon=0
    vaara = VAARA[(weekday + 1) % 7]  # convert to Sun=0 index

    masa = _masa(ref)
    masa_name = MASA[masa] if masa is not None else "—"
    ekadashi = _ekadashi_name(masa, paksha) if (tname == "Ekadashi" and masa is not None) else ""

    festivals = []
    if masa is not None and sr and ss:
        for (fm, fp, ft), fname in FESTIVALS.items():
            if fm != masa:
                continue
            kaal = KAAL.get((fm, fp, ft), "sunrise")
            kn, kp = _tithi_at(_kaal_jd(kaal, sr, ss, y, m, d))
            hit = (kn == ft and kp == fp)
            # Pratipada-Shukla festivals when Pratipada is kshaya (skips sunrise):
            # observe on the new month's first sunrise (which shows Dwitiya).
            if not hit and ft == "Pratipada" and fp == "Shukla":
                sn, sp = _tithi_at(sr)
                if sn == "Dwitiya" and sp == "Shukla":
                    prev = date - datetime.timedelta(days=1)
                    psr = _find_alt_cross(prev.year, prev.month, prev.day, True, lat, lon)
                    if psr and _tithi_at(psr)[0] == "Amavasya":
                        hit = True
            if hit:
                festivals.append(fname)
    if ekadashi:
        festivals.append(ekadashi + " Ekadashi")
    if _makar_sankranti(y, m, d, ref):
        festivals.append("Makar Sankranti")

    out = {
        "date": date.isoformat(),
        "weekday": vaara,
        "masa": masa_name,
        "samvata": f"{y + 57} Vikrama Samvata",
        "sunrise": _hm(sr) if sr else "—",
        "sunset": _hm(ss) if ss else "—",
        "tithi": {"name": tname, "paksha": paksha, "ekadashi_name": ekadashi,
                  "ends": (_hm(te) + (" (" + _datestr(te) + ")" if _datestr(te) != date.isoformat() else "")) if te else "—"},
        "paksha": paksha,
        "nakshatra": {"name": NAKSHATRAS[ni % 27],
                      "ends": (_hm(ne) + (" (" + _datestr(ne) + ")" if ne and _datestr(ne) != date.isoformat() else "")) if ne else "—"},
        "yoga": {"name": YOGAS[yi % 27], "ends": _hm(ye) if ye else "—"},
        "karana": {"name": kname},
        "festivals": festivals,
    }
    if sr and ss:
        out.update(_day_parts(sr, ss, weekday))
    return out


def _day_parts(sr, ss, weekday):
    """Rahu Kaal, Yamaganda, Gulika, Abhijit, Brahma muhurat from sunrise/sunset."""
    day = ss - sr
    part = day / 8.0
    # 1-indexed part of the day for each (Mon=0..Sun=6 -> convert)
    wd = (weekday + 1) % 7  # Sun=0
    rahu = [8, 2, 7, 5, 6, 4, 3][wd]
    yama = [5, 4, 3, 2, 1, 7, 6][wd]
    guli = [7, 6, 5, 4, 3, 2, 1][wd]

    def span(n):
        return _hm(sr + (n - 1) * part) + " – " + _hm(sr + n * part)
    mid = (sr + ss) / 2
    abhijit = _hm(mid - 24.0 / (24 * 60)) + " – " + _hm(mid + 24.0 / (24 * 60))
    brahma = _hm(sr - 96.0 / (24 * 60)) + " – " + _hm(sr - 48.0 / (24 * 60))
    return {"rahu_kaal": span(rahu), "yamaganda": span(yama), "gulika": span(guli),
            "abhijit": abhijit, "brahma_muhurat": brahma}


# ---------- year lists (cached) ----------
_cache: dict = {}


def _covering_sunrise_date(start_jd, end_jd, lat=LAT, lon=LON):
    """Panchang rule: the tithi belongs to the date whose SUNRISE it covers.
    If skipped (kshaya — no sunrise inside), assign it to the ending day.

    Every calendar day from the start to the end is checked. Until 18-Nov-2026
    only the start and end days were, so a tithi starting late at night and
    ending just after midnight two days later (Amavasya 1-Oct-2024 21:42 ->
    3-Oct 00:22) missed the 2-Oct sunrise it covers and was dated 3-Oct."""
    y, m, d, _ = _cal_ist(start_jd)
    day = datetime.date(y, m, d)
    y, m, d, _ = _cal_ist(end_jd)
    last = datetime.date(y, m, d)
    while day <= last:
        sr = _find_alt_cross(day.year, day.month, day.day, True, lat, lon)
        if sr and start_jd <= sr <= end_jd:
            return day
        day += datetime.timedelta(days=1)
    y, m, d, _ = _cal_ist(end_jd - 1e-4)
    return datetime.date(y, m, d)


def _tithi_events(year: int, tithi_index: int, lat=LAT, lon=LON) -> list[dict]:
    """Every occurrence of tithi `tithi_index` (0-based) in the year — one per
    lunar month — found by the exact instant it runs, not the sunrise scan."""
    key = ("tev", year, tithi_index, round(lat, 3), round(lon, 3))
    if key in _cache:
        return _cache[key]
    start_deg = (tithi_index * 12.0) % 360
    end_deg = ((tithi_index + 1) * 12.0) % 360
    _, paksha = _name_tithi(tithi_index)
    jd0 = _jd_ist(year, 1, 1, 0.0)
    jd1 = _jd_ist(year, 12, 31, 24.0)
    out = []
    jd = jd0 - 2
    while jd < jd1:
        s = _cross(_elong, start_deg, jd, min(jd + 33, jd1 + 2))
        if s is None:
            break
        e = _cross(_elong, end_deg, s, s + 2) or (s + 0.95)
        dd = _covering_sunrise_date(s, e, lat, lon)
        if dd.year == year:
            out.append({"date": dd.isoformat(), "day": dd.strftime("%a"), "paksha": paksha,
                        "starts": _hm(s) + " · " + _datestr(s),
                        "ends": _hm(e) + " · " + _datestr(e)})
        jd = e + 0.4
    _cache[key] = out
    return out


def amavasya(year: int, lat=LAT, lon=LON) -> list[dict]:
    return _tithi_events(year, 29, lat, lon)


def trayodashi(year: int, lat=LAT, lon=LON) -> list[dict]:
    return sorted(_tithi_events(year, 12, lat, lon) + _tithi_events(year, 27, lat, lon),
                  key=lambda r: r["date"])


def panchak(year: int) -> list[dict]:
    """Panchak periods: Moon in Dhanishta..Revati (nakshatra 22..26)."""
    key = ("panchak", year)
    if key in _cache:
        return _cache[key]
    TYPE = {6: "Roga (Sun)", 0: "Raja (Mon)", 1: "Agni (Tue)", 2: "—", 3: "—",
            4: "Chora (Fri)", 5: "Mrityu (Sat)"}  # weekday Mon=0..Sun=6
    out = []
    # find each entry into nakshatra 22 (Dhanishta start = 293.3333 sidereal) and exit at 360
    start_deg = 22 * (360.0 / 27)     # 293.333
    dt0 = _jd_ist(year, 1, 1, 0.0)
    dt1 = _jd_ist(year, 12, 31, 24.0)
    jd = dt0
    while jd < dt1:
        enter = _cross(_moon_sid, start_deg, jd, min(jd + 32, dt1))
        if enter is None:
            break
        exit_ = _cross(_moon_sid, 0.0, enter, enter + 7)   # end of Revati = 360/0
        if exit_ is None:
            break
        yy, mm, dd, _h = _cal_ist(enter)
        wd = datetime.date(yy, mm, dd).weekday()
        out.append({"start": _hm(enter) + " · " + _datestr(enter),
                    "end": _hm(exit_) + " · " + _datestr(exit_),
                    "start_day": datetime.date(yy, mm, dd).strftime("%a"),
                    "type": "Panchak" + (" · " + TYPE[wd] if TYPE[wd] != "—" else "")})
        jd = exit_ + 1.0
    out = [p for p in out if p["start"].split("·")[1].strip().startswith(str(year))]
    _cache[key] = out
    return out


# ---- "Now & Next" spotlight: is the period running, when is the next, and
#      does it fall inside stock-market hours? (owner's ask, 18-Nov-2026) ----
_MKT_OPEN, _MKT_CLOSE = (9, 15), (15, 30)     # NSE cash session; F&O runs to 15:40


def _parse_hm_date(s: str) -> datetime.datetime:
    """'13:03 · 2026-01-20' -> naive IST datetime."""
    hm, d = [p.strip() for p in s.split("·")]
    return datetime.datetime.fromisoformat(f"{d}T{hm}")


def _events(kind: str, year: int, lat, lon) -> list[dict]:
    if kind == "panchak":
        rows = panchak(year)
        return [{**r, "_s": _parse_hm_date(r["start"]), "_e": _parse_hm_date(r["end"]),
                 "label": r["type"]} for r in rows]
    rows = amavasya(year, lat, lon) if kind == "amavasya" else trayodashi(year, lat, lon)
    out = []
    for r in rows:
        lbl = "Amavasya" if kind == "amavasya" else f"Trayodashi · {r['paksha']} paksha"
        out.append({**r, "_s": _parse_hm_date(r["starts"]), "_e": _parse_hm_date(r["ends"]), "label": lbl})
    return out


def _fmt(dt: datetime.datetime) -> str:
    return dt.strftime("%a %d %b %Y, %H:%M")


def market_overlap(s: datetime.datetime, e: datetime.datetime) -> dict:
    """Day by day: does [s, e] touch the 09:15-15:30 session? Weekends and NSE
    trading holidays = closed. A year whose holiday list is not yet in
    market_hours is flagged (holidays_unknown) rather than assumed open."""
    import market_hours as mh
    days, any_overlap, unknown = [], False, set()
    d = s.date()
    while d <= e.date():
        o = datetime.datetime.combine(d, datetime.time(*_MKT_OPEN))
        c = datetime.datetime.combine(d, datetime.time(*_MKT_CLOSE))
        row = {"date": d.isoformat(), "day": d.strftime("%a %d %b")}
        hol = mh.nse_holiday(d) if d.weekday() < 5 else None
        if d.weekday() < 5 and not mh.holidays_known(d.year):
            unknown.add(d.year)
            row["holiday_unknown"] = True
        if d.weekday() >= 5:
            row.update(status="closed", text="Weekend — market closed")
        elif hol:
            row.update(status="closed", holiday=hol, text=f"NSE holiday ({hol}) — market closed")
        else:
            a, b = max(s, o), min(e, c)
            if a >= b:
                why = ("period starts after the close" if s >= c else
                       "period ends before the open" if e <= o else "outside market hours")
                row.update(status="outside", text=f"Not in market hours ({why})")
            else:
                any_overlap = True
                full = a == o and b == c
                row.update(status="full" if full else "partial",
                           window=f"{a:%H:%M}–{b:%H:%M}",
                           text=("Whole market session 09:15–15:30" if full
                                 else f"In market hours {a:%H:%M}–{b:%H:%M}"))
        def _when(t):
            if d.weekday() >= 5 or hol:
                return ""
            return " (before the open)" if t.time() < datetime.time(*_MKT_OPEN) else                    " (after the close)" if t.time() >= datetime.time(*_MKT_CLOSE) else " (during market hours)"
        marks = []
        if d == s.date():
            marks.append(f"Starts {s:%H:%M}{_when(s)}")
        if d == e.date():
            marks.append(f"Ends {e:%H:%M}{_when(e)}")
        if marks:
            row["mark"] = " · ".join(marks)
        days.append(row)
        d += datetime.timedelta(days=1)
    out = {"in_market": any_overlap, "days": days}
    if unknown:
        out["holidays_unknown"] = sorted(unknown)
    return out


def _card(ev: dict, now: datetime.datetime) -> dict:
    s, e = ev["_s"], ev["_e"]
    mins = lambda td: int(td.total_seconds() // 60)   # noqa: E731
    def dur(m):
        dd, r = divmod(max(m, 0), 1440)
        h, mm = divmod(r, 60)
        return (f"{dd}d " if dd else "") + f"{h}h {mm:02d}m"
    out = {"label": ev["label"], "starts": _fmt(s), "ends": _fmt(e),
           "start_iso": s.isoformat(), "end_iso": e.isoformat(),
           "length": dur(mins(e - s)), **market_overlap(s, e)}
    if s <= now < e:
        out.update(state="running", elapsed=dur(mins(now - s)), remaining=dur(mins(e - now)))
    elif now < s:
        out.update(state="upcoming", starts_in=dur(mins(s - now)))
    else:
        out.update(state="over", ended_ago=dur(mins(now - e)))
    # this exact moment: is the market open AND the period running?
    out["running_in_market_now"] = (out["state"] == "running" and now.weekday() < 5 and
                                    datetime.time(*_MKT_OPEN) <= now.time() < datetime.time(*_MKT_CLOSE))
    return out


def spotlight(kind: str, lat=LAT, lon=LON, now: datetime.datetime | None = None) -> dict:
    """The period running now (if any), the last one, and the next one."""
    import market_hours as mh
    if now is None:
        now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=TZ))).replace(tzinfo=None)
    evs = []
    for y in (now.year - 1, now.year, now.year + 1):
        evs += _events(kind, y, lat, lon)
    evs.sort(key=lambda r: r["_s"])
    current = next((x for x in evs if x["_s"] <= now < x["_e"]), None)
    upcoming = next((x for x in evs if x["_s"] > now), None)
    last = None if current else next((x for x in reversed(evs) if x["_e"] <= now), None)
    return {"kind": kind, "now": _fmt(now),
            "market_hours": ("09:15–15:30 IST, Mon–Fri (F&O to 15:40), NSE trading holidays closed "
                             "(" + ", ".join(str(y) for y in sorted(mh.NSE_HOLIDAYS)) + " list from NSE circulars)."),
            "current": _card(current, now) if current else None,
            "last": _card(last, now) if last else None,
            "next": _card(upcoming, now) if upcoming else None}
