# Map, rider aur live tracking

## Kaise chalta hai
1. Customer checkout par "Use GPS" ya "Pin on Map" se apna ghar mark karta hai. Pin order ke saath save hota hai.
2. Rider app Online hone par GPS bhejti hai: delivery mein har 4-15 second, khaali samay har 30-60 second.
3. Pickup par server Google se route leta hai. Rider route par ho to naya route nahi maanga jata (kharcha bachta hai). 200 m se zyada hatne par ya 8 minute baad naya route aata hai.
4. Customer `/orders` par rider, route, doori aur time dekhta hai. 300 m paas aane par notification jata hai.
5. Admin > Delivery par saare riders live dikhte hain.

Privacy: customer ko rider tabhi dikhta hai jab uska order agla stop ho. Delivery ke baad location band.
Google kaam na kare to time andaze se dikhta hai aur baaki sab chalta rehta hai.

## Google Cloud setup (ek baar)
Billing on honi chahiye. APIs & Services > Library mein enable karein: **Maps JavaScript API**, **Geocoding API**, **Routes API**.

Do alag keys:
| `.env` | Application restriction | API restriction |
|---|---|---|
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (browser) | Websites: `https://elitenonveg.com/*`, `https://*.elitenonveg.com/*`, `http://localhost:3000/*`, `http://localhost:3001/*`, `http://localhost:3002/*` | Maps JavaScript API |
| `GOOGLE_MAPS_SERVER_KEY` (server) | IP addresses: VPS ka IP (PC par test ke liye apna IP) | Geocoding API, Routes API |

Dukaan ki sahi jagah: Google Maps mein dukaan par right click karne se lat, lng milta hai.
`STORE_HUB_NAME`, `STORE_HUB_ADDRESS`, `STORE_HUB_LAT`, `STORE_HUB_LNG`. Khali hon to Banjara Hills Road No. 12 maana jata hai.

Kharcha rokne ke liye Google Cloud > Billing > Budgets & alerts mein budget lagayein, aur har API ki Quotas mein roz ki limit.

## Seema
Rider app web app hai. Screen lock ho ya app peeche chali jaye to phone GPS rok deta hai. App delivery ke dauran screen on rakhti hai. Google Maps chala kar rider wapas app par aaye to route chhoti window mein chalta rehta hai (Android). Peeche chalne wala GPS sirf asli Android app se hoga: code `mobile/rider-android` mein hai, APK abhi bana nahi (dekhein `docs/rider-android-app.md`).
HTTPS ke bina GPS nahi chalta (localhost chhod kar).
