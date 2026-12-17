'use client';
// Complete Hyderabad & Secunderabad Postal PIN Code Directory (500001 - 500115+)
// Area names, ETAs and hub coordinates for GPS matching. Which PIN codes we deliver to, and the fee and
// minimum order, come from the delivery zones in the admin panel (see StoreContext).

const ZONE_HUBS = [
  {
    id: 'central-abids',
    name: 'Abids, Koti & Nampally',
    tier: 'Primary Zone',
    eta: '25-35 mins',
    cutoffSameDay: '09:30 PM',
    cutoffPrebook: '10:00 PM',
    lat: 17.385,
    lng: 78.475,
    pins: {
      '500001': 'GPO / Abids / Nampally',
      '500004': 'Khairatabad / Lakdikapul',
      '500012': 'Begum Bazar / Afzal Gunj',
      '500020': 'Chikkadpally / RTC X Roads',
      '500022': 'Saifabad / Secretariat',
      '500027': 'Kachiguda / Barkatpura',
      '500028': 'Humayun Nagar / Masab Tank',
      '500029': 'Narayanguda / Himayatnagar',
      '500044': 'Vidyanagar / Nallakunta',
      '500045': 'Yousufguda / Jubilee Checkpost',
      '500057': 'Vijay Nagar Colony / Mallepally',
      '500063': 'Somajiguda / Raj Bhavan Road',
      '500082': 'Somajiguda / Panjagutta',
      '500095': 'Koti / Sultan Bazar',
    },
  },
  {
    id: 'banjara-jubilee',
    name: 'Banjara Hills & Jubilee Hills',
    tier: 'Primary Zone',
    eta: '20-30 mins',
    cutoffSameDay: '09:30 PM',
    cutoffPrebook: '10:00 PM',
    lat: 17.4239,
    lng: 78.4312,
    pins: {
      '500033': 'Jubilee Hills / Film Nagar',
      '500034': 'Banjara Hills',
      '500038': 'SR Nagar / Sanjeeva Reddy Nagar',
      '500073': 'Srinagar Colony / Ameerpet',
      '500018': 'Sanath Nagar / Erragadda',
      '500016': 'Ameerpet / Begumpet',
    },
  },
  {
    id: 'madhapur-gachibowli',
    name: 'Madhapur, Hitec City & Gachibowli',
    tier: 'Primary Zone',
    eta: '25-40 mins',
    cutoffSameDay: '09:30 PM',
    cutoffPrebook: '10:00 PM',
    lat: 17.4435,
    lng: 78.3772,
    pins: {
      '500008': 'Golconda / Tolichowki',
      '500032': 'Gachibowli / Nanakramguda / Financial District',
      '500046': 'Nanakramguda / Khajaguda',
      '500075': 'Kokapet / Gandipet',
      '500081': 'Madhapur / Hitec City',
      '500084': 'Kondapur / Hafeezpet',
      '500089': 'Manikonda / Puppalaguda',
      '500091': 'Narsingi / Kokapet',
      '500104': 'Tellapur / Nallagandla',
    },
  },
  {
    id: 'kondapur-kukatpally',
    name: 'Kukatpally, Miyapur & Lingampally',
    tier: 'Primary Zone',
    eta: '30-45 mins',
    cutoffSameDay: '09:00 PM',
    cutoffPrebook: '09:30 PM',
    lat: 17.4948,
    lng: 78.3996,
    pins: {
      '500019': 'Chandanagar / Lingampally',
      '500037': 'Balanagar / Fathenagar',
      '500049': 'Miyapur / Bollaram',
      '500050': 'Lingampally / BHEL',
      '500054': 'HMT Township / Chintal',
      '500055': 'Quthbullapur / Jeedimetla',
      '500072': 'Kukatpally / KPHB Colony',
      '500085': 'KPHB Phase 1-9 / Nizampet',
      '500090': 'Nizampet / Bachupally',
      '500114': 'Bachupally / Pragathi Nagar',
      '500115': 'Miyapur Extended',
    },
  },
  {
    id: 'charminar-oldcity',
    name: 'Charminar, Old City & Mehdipatnam',
    tier: 'Primary Zone',
    eta: '25-40 mins',
    cutoffSameDay: '09:30 PM',
    cutoffPrebook: '10:00 PM',
    lat: 17.3616,
    lng: 78.4747,
    pins: {
      '500002': 'Charminar / High Court / Pathergatti',
      '500005': 'Kanchanbagh / Chandrayangutta',
      '500006': 'Karwan / Kulsumpura',
      '500023': 'Yakutpura / Dabeerpura',
      '500024': 'Malakpet / Chanchalguda',
      '500030': 'Rajendranagar / Attapur',
      '500036': 'Malakpet / Dilsukhnagar',
      '500048': 'Attapur / Hyderguda',
      '500052': 'Shivarampally / Aramghar',
      '500053': 'Falaknuma / Barkas',
      '500058': 'Kanchanbagh / Midhani',
      '500059': 'Santosh Nagar / Saidabad',
      '500064': 'Bahadurpura / Zoo Park',
      '500065': 'Shalibanda / Hussaini Alam',
      '500066': 'Tadbun / Kalapather',
      '500077': 'Pahadi Shareef / Jalpally',
      '500097': 'Balapur / Badangpet',
    },
  },
  {
    id: 'secunderabad',
    name: 'Secunderabad, Begumpet & Malkajgiri',
    tier: 'Primary Zone',
    eta: '30-45 mins',
    cutoffSameDay: '09:00 PM',
    cutoffPrebook: '09:30 PM',
    lat: 17.4399,
    lng: 78.4983,
    pins: {
      '500003': 'Secunderabad / Paradise / MG Road',
      '500009': 'Trimulgherry / Karkhana',
      '500010': 'Alwal / Lothkunta',
      '500011': 'Bowenpally / Tadbund',
      '500015': 'Trimulgherry / Bowenpally',
      '500017': 'Lallaguda / Tarnaka',
      '500025': 'General Bazar / Ranigunj',
      '500026': 'Marredpally / Nehru Nagar',
      '500040': 'Moula Ali / Malkajgiri',
      '500042': 'Bowenpally / Pet Basheerabad',
      '500047': 'Malkajgiri / Safilguda',
      '500056': 'Neredmet / RK Puram',
      '500061': 'Musheerabad / Padmarao Nagar',
      '500062': 'AS Rao Nagar / ECIL',
      '500067': 'Suchitra / Jeedimetla',
      '500080': 'Gandhi Nagar / Kavadiguda',
      '500083': 'Yapral / Kowkoor',
      '500087': 'Bolarum / Yapral',
      '500092': 'Kowkoor / Alwal',
      '500093': 'Old Bowenpally',
      '500094': 'Sainikpuri / Yapral',
    },
  },
  {
    id: 'uppal-lbnagar-extended',
    name: 'Uppal, LB Nagar, Kompally & Extended Hyderabad',
    tier: 'Extended Zone',
    eta: '40-65 mins',
    cutoffSameDay: '08:30 PM',
    cutoffPrebook: '09:00 PM',
    lat: 17.3685,
    lng: 78.5495,
    pins: {
      '500007': 'OU Campus / Amberpet / Tarnaka',
      '500013': 'Amberpet / Ramanthapur',
      '500014': 'Kompally / Gundlapochampally',
      '500031': 'Cherlapally / Kushaiguda',
      '500035': 'Saroornagar / Kothapet',
      '500039': 'Uppal / Boduppal / Peerzadiguda',
      '500041': 'Rampally / Ghatkesar',
      '500043': 'Medchal / Kandlakoya',
      '500051': 'Chintalkunta / Mansoorabad',
      '500060': 'Dilsukhnagar / Chaitanyapuri',
      '500068': 'Mansoorabad / Nagole',
      '500069': 'Vanasthalipuram / Hayathnagar',
      '500070': 'Vanasthalipuram / Panama',
      '500074': 'LB Nagar / Karmanghat',
      '500076': 'Nacharam / Mallapur',
      '500078': 'Keshavgiri / Shamshabad Rd',
      '500079': 'Meerpet / Jillalguda',
      '500086': 'Don Bosco Nagar / Bandlaguda',
      '500088': 'Pocharam / Ghatkesar',
      '500096': 'Hasthinapuram / Sagar Road',
      '500098': 'Peerzadiguda / Medipally',
      '500100': 'Kompally / Doolapally',
      '500101': 'Medchal Highway / Bahadurpally',
      '500102': 'Patancheru / Ameenpur',
      '500103': 'Shamshabad / Airport Zone',
      '500107': 'Tukkuguda / Maheshwaram Rd',
      '500108': 'Adibatla / Nadergul',
      '500109': 'Hayathnagar / Pedda Amberpet',
      '500110': 'Keesara / Dammaiguda',
      '500111': 'Ghatkesar / Bibinagar Rd',
      '500112': 'Shankarpally / Mokila',
      '500113': 'Kollur / Tellapur Extended',
    },
  },
];

export const HYDERABAD_PINCODE_MAP = {};
export const HYDERABAD_PINCODE_LIST = [];

for (const hub of ZONE_HUBS) {
  for (const [pin, locality] of Object.entries(hub.pins)) {
    const entry = {
      pincode: pin,
      locality,
      zoneId: hub.id,
      zoneName: hub.name,
      tier: hub.tier,
      eta: hub.eta,
      cutoffSameDay: hub.cutoffSameDay,
      cutoffPrebook: hub.cutoffPrebook,
      lat: hub.lat,
      lng: hub.lng,
    };
    HYDERABAD_PINCODE_MAP[pin] = entry;
    HYDERABAD_PINCODE_LIST.push(entry);
  }
}

export const QUICK_HYDERABAD_PINS = [
  { pincode: '500034', label: 'Banjara Hills' },
  { pincode: '500033', label: 'Jubilee Hills' },
  { pincode: '500081', label: 'Madhapur / Hitec' },
  { pincode: '500032', label: 'Gachibowli' },
  { pincode: '500072', label: 'Kukatpally' },
  { pincode: '500003', label: 'Secunderabad' },
  { pincode: '500002', label: 'Charminar' },
  { pincode: '500074', label: 'LB Nagar' },
];

export function lookupHyderabadPincode(pin) {
  const clean = String(pin || '').trim();
  return HYDERABAD_PINCODE_MAP[clean] || null;
}

// Match GPS coordinates inside Greater Hyderabad metro bounds (~17.15..17.65 N, 78.15..78.75 E)
export function matchHyderabadByCoords(lat, lng) {
  const inBounds = lat >= 17.15 && lat <= 17.68 && lng >= 78.15 && lng <= 78.75;
  if (!inBounds) return { serviceable: false, entry: null };

  let bestHub = ZONE_HUBS[0];
  let bestDist = Infinity;
  for (const hub of ZONE_HUBS) {
    const d = Math.hypot(lat - hub.lat, lng - hub.lng);
    if (d < bestDist) {
      bestDist = d;
      bestHub = hub;
    }
  }
  const defaultPin = Object.keys(bestHub.pins)[0];
  return {
    serviceable: true,
    entry: HYDERABAD_PINCODE_MAP[defaultPin],
  };
}
