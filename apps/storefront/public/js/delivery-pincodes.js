// Hyderabad PIN codes listed by India Post's Telangana post-office directory.
const HYDERABAD_PINCODES = new Set(`
  500001 500002 500003 500004 500005 500006 500007 500008 500009 500010
  500011 500012 500013 500014 500015 500016 500017 500018 500019 500020
  500022 500023 500024 500025 500026 500027 500028 500029 500030 500031
  500032 500033 500034 500035 500036 500037 500038 500039 500040 500041
  500042 500043 500044 500045 500046 500047 500048 500049 500050 500051
  500052 500053 500054 500055 500056 500057 500058 500059 500060 500061
  500062 500063 500064 500065 500066 500067 500068 500069 500070 500072
  500073 500074 500075 500076 500077 500078 500079 500080 500081 500082
  500083 500084 500085 500086 500087 500088 500089 500090 500091 500092
  500093 500094 500095 500096 500097 500098 500100 500101 500102 500103
  500104 500107 500108 500109 500110 500111 500112 500113 500114 500115
`.trim().split(/\s+/));

// These are the delivery zones currently configured in the storefront.
const DELIVERY_PINCODE_ZONES = {
  "500034": { name: "Banjara Hills", eta: "20-25 mins" },
  "500033": { name: "Jubilee Hills", eta: "20-30 mins" },
  "500081": { name: "Madhapur / Hitec City", eta: "25-35 mins" },
  "500032": { name: "Gachibowli", eta: "30-40 mins" },
  "500084": { name: "Kondapur & Kukatpally", eta: "30-45 mins" },
  "500072": { name: "Kondapur & Kukatpally", eta: "30-45 mins" },
  "500085": { name: "Kondapur & Kukatpally", eta: "30-45 mins" },
  "500049": { name: "Kondapur & Kukatpally", eta: "30-45 mins" },
  "500050": { name: "Kondapur & Kukatpally", eta: "30-45 mins" },
  "500019": { name: "Kondapur & Kukatpally", eta: "30-45 mins" },
  "500002": { name: "Charminar / Old City", eta: "25-35 mins" },
  "500023": { name: "Charminar / Old City", eta: "25-35 mins" },
  "500024": { name: "Charminar / Old City", eta: "25-35 mins" },
  "500053": { name: "Charminar / Old City", eta: "25-35 mins" },
  "500064": { name: "Charminar / Old City", eta: "25-35 mins" },
  "500065": { name: "Charminar / Old City", eta: "25-35 mins" },
  "500066": { name: "Charminar / Old City", eta: "25-35 mins" },
  "500003": { name: "Secunderabad", eta: "30-45 mins" },
  "500011": { name: "Secunderabad", eta: "30-45 mins" },
  "500015": { name: "Secunderabad", eta: "30-45 mins" },
  "500016": { name: "Secunderabad", eta: "30-45 mins" },
  "500017": { name: "Secunderabad", eta: "30-45 mins" },
  "500047": { name: "Secunderabad", eta: "30-45 mins" },
  "500056": { name: "Secunderabad", eta: "30-45 mins" },
  "500061": { name: "Secunderabad", eta: "30-45 mins" },
  "500062": { name: "Secunderabad", eta: "30-45 mins" },
  "500094": { name: "Secunderabad", eta: "30-45 mins" }
};

