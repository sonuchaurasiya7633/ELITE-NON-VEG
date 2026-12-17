# Rider ka Android app

**Haal (14 Dec 2026): code likha hua hai, lekin APK abhi bana nahi hai.** Is PC par Android SDK nahi hai, isliye Android code ek baar bhi compile ya phone par chala nahi hai. Pehla build karte waqt chhoti galtiyan nikal sakti hain.

## Kya karta hai
`mobile/rider-android` ek Capacitor 8 app hai jo `https://rider.elitenonveg.com` ko kholta hai. Rider website badalne par naya APK nahi chahiye, sirf website update karein.

Location ab page nahi, ek Android service bhejti hai. Isliye screen lock ho ya Google Maps khula ho, tab bhi location jati rehni chahiye.

| Rider | Service | Notification |
|---|---|---|
| Delivery par (`OUT_FOR_DELIVERY`) | har 4-15 second | "Delivery in progress" |
| Online, order ka intezaar | har 30-60 second | "You are Online" |
| Offline (aur koi delivery nahi) ya sign out | band | hat jata hai |

- App ko recent apps se swipe karke hatane par: delivery chal rahi ho to location chalti rahegi, warna band.
- Delivery khatam ho jaye aur app band ho, to service khud band ho jati hai.
- App ke andar browser wala GPS band rehta hai, isliye location do baar nahi jati. Chrome mein rider app pehle jaisa hi chalta hai.
- App peeche ho aur naya order aaye to phone par notification aata hai. Yeh tabhi tak chalta hai jab tak rider Online hai aur app band nahi kiya gaya. Poori tarah band app ke liye Firebase push alag se jodna hoga.

## Pehle website update karein
Rider website ka naya code (`riderNative.ts`, `useRiderLocation.ts`, `page.tsx`) live hona chahiye. Purani website ke saath app ki service shuru hi nahi hogi. Dekhein `deploy` aur `docs/deployment-guide.md`.

## APK banana
### Ek baar: Android SDK
Sabse aasan: [Android Studio](https://developer.android.com/studio) install karein, phir **Settings > Languages & Frameworks > Android SDK** mein **Android 16 (API 36)** aur **Build-Tools 36** lein. Google ka license wahin aata hai. Kul download kai GB ho sakta hai.

JDK 21 chahiye. PC par yeh IntelliJ ke andar pehle se hai. Java 23 se na banayein.

### Har baar (PowerShell)
Pehle project folder mein jayein, phir:
```powershell
cd mobile\rider-android
npm install
npm run sync
cd android
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = "$env:LOCALAPPDATA\Programs\IntelliJ IDEA Ultimate 2025.2.5\jbr"
.\gradlew.bat assembleDebug
```
APK yahan banega: `mobile\rider-android\android\app\build\outputs\apk\debug\app-debug.apk`

- Pehli baar Gradle bhi kuch sau MB download karta hai.
- "File is being used" jaisa error aaye to OneDrive sync kuch der pause karein.
- Test server ke liye `npm run sync` se pehle: `$env:RIDER_APP_URL = "http://192.168.1.10:3002"` (PC ka IP). **Dhyan dein:** PC ka `npm run dev` abhi live database se juda hai, isliye us par test order na karein. Live APK se pehle `Remove-Item Env:RIDER_APP_URL` karke `npm run sync` dobara chalayein.

### Phone mein daalna
APK phone par bhejein, kholein, aur "Install unknown apps" ko allow karein. Debug APK sirf test ke liye hai.

## Location permission
App pehle khud batata hai ki location kyun chahiye, phir Android poochta hai:
1. Location: **While using the app** chunein, aur **Precise** on rakhein. Approximate location itni door ki hoti hai ki server use nahi leta.
2. Notifications: **Allow**.

Galti se mana ho gaya: app ke laal box mein **Open settings** > Permissions > Location. Wapas aane par location shuru ho jati hai.

"Allow all the time" nahi chahiye. Service hamesha tab shuru hoti hai jab app saamne ho, aur Android tab "While using" par hi use peeche chalne deta hai. Isi wajah se `ACCESS_BACKGROUND_LOCATION` nahi manga gaya, aur Play Store ki uski alag, lambi jaanch se bhi bachte hain. Iska asar: Android ne service band kar di (ya phone restart hua) to rider ko app ek baar kholna hoga.

**Xiaomi, Redmi, Realme, Oppo, Vivo, OnePlus, Samsung:** yeh phone battery bachane ke liye app band kar dete hain. Har rider ke phone par:
- App info > **Battery** > **No restrictions** / **Unrestricted**
- **Autostart** on (jahan ho)
- Battery Saver delivery ke dauran off

## Phone par check karne ki list
Inme se kuch bhi abhi test nahi hua hai:
- [ ] Login, aur app band karke kholne par login bacha rehna
- [ ] Location aur notification ke sawal, aur mana karne par laal box
- [ ] Online par notification; Offline aur sign out par turant gayab
- [ ] Delivery: screen 15+ minute lock, customer page par rider chalta rahe (token 15 minute mein naya hota hai)
- [ ] Delivery: Navigate > Google Maps saamne, rider chalta rahe
- [ ] App swipe: delivery mein chalta rahe, khaali mein band
- [ ] Internet ya Location off karke wapas on
- [ ] App peeche ho tab naya order aane par notification
- [ ] Call, WhatsApp, Google Map, Back button, upar-neeche ki patti
- [ ] Ek poori shift mein battery
- [ ] Android 10, 13, 14+ aur kam se kam ek Xiaomi/Realme/Vivo phone

## Play Store par daalna
### 1. Signing key (ek hi baar)
Project aur OneDrive ke bahar banayein, jaise `C:\keys`:
```powershell
New-Item -ItemType Directory -Force C:\keys
& "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v -keystore C:\keys\elite-rider.jks -alias rider -keyalg RSA -keysize 4096 -validity 10000
```
Password khud chunein. File aur password ka backup do jagah rakhein, aur kisi ko na bhejein.

`mobile\rider-android\android\keystore.properties` banayein (git isse ignore karta hai):
```
storeFile=C:/keys/elite-rider.jks
storePassword=...
keyAlias=rider
keyPassword=...
```
Project folder OneDrive mein hai, isliye release ke baad is file ko `C:\keys` mein hata dena behtar hai.

### 2. Release file
`mobile\rider-android\android\app\build.gradle` mein har release par `versionCode` ek badhayein, aur `versionName` badlein. Phir:
```powershell
.\gradlew.bat bundleRelease
```
File: `app\build\outputs\bundle\release\app-release.aab`. Bina Play Store ke riders ko dena ho to `assembleRelease` se signed APK banta hai.

App ID `com.elitenonveg.rider` pehle upload ke baad kabhi nahi badalta.

### 3. Play Console
Play ke niyam badalte rehte hain, isliye upload ke waqt Console mein jo likha ho wahi maanein.
1. [Play Console](https://play.google.com/console) account (ek baar ki fees, pehchan ka verification). Company ke naam ka account behtar hai: naye personal account par pehle kai logon ke saath closed test karna padta hai.
2. Create app: "Elite Rider", App, Free. **Play App Signing** on rakhein.
3. **App access:** login chahiye, isliye Google ke liye ek alag test rider ka email aur password dein. Us rider ko asli orders na dein.
4. **Privacy policy:** website par page chahiye jisme likha ho ki rider ki location Online ya delivery ke dauran li jati hai, app band ho tab bhi, aur hub tatha us customer ko dikhti hai.
5. **Data safety:** Precise location, naam, email, phone. Collected, app ke kaam ke liye, HTTPS se.
6. **Foreground service permissions:** type **Location**. Wajah: "Shows the rider's live position to the hub and to the customer during a delivery. Started by the rider going Online, stopped by Offline or sign-out." Ek chhota video bhi maanga jata hai: Online > notification > screen lock > customer map par rider > Offline.
7. **Location permissions** ka form aaye to: background permission nahi li gayi hai.
8. Pehle **Internal testing** mein `.aab` dalein aur 2-3 riders ko link bhejein. Upar ki list poori hone ke baad hi Production.

## Code
| File | Kaam |
|---|---|
| `apps/rider-app/src/lib/riderNative.ts` | Page aur app ke beech ka darwaza |
| `apps/rider-app/src/lib/useRiderLocation.ts` | Browser mein GPS khud, app mein service ko start/stop |
| `.../rider/RiderLocationPlugin.java` | Permission, start, stop, naye order ka notification |
| `.../rider/RiderLocationService.java` | Foreground service aur GPS |
| `.../rider/RiderApi.java` | Location bhejna, 15 minute wala token renew karna |
| `.../rider/LocationPace.java` | Kitni der mein bhejna hai |

`mobile` folder pnpm workspace se bahar hai, isliye server ka install aur package waise hi chalte hain.
