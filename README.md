# MIB Qidiruv — prototip

**Qidiruvdagi avtomobilni davlat raqami bo‘yicha aniqlaydigan mobil tizim: tekshiruv internetsiz, umumiy baza serverda real vaqtda.**
«Jamoat xavfsizligi – 2026» xakatoni uchun loyiha.

## Hakatonda yaratilgan mahsulotlar

| Mahsulot | Manzil | QR kod |
|---|---|---|
| Veb-sayt | https://mibqidiruv.markazcrm.uz | <img src="docs/qr/sayt.png" width="120" alt="Sayt QR"> |
| Ilova prototipi (brauzerda) | https://mibqidiruv.markazcrm.uz/ilova/ | <img src="docs/qr/ilova.png" width="120" alt="Ilova QR"> |
| Android ilova (APK 2.8.0, 45 MB) | https://mibqidiruv.markazcrm.uz/MIB_Qidiruv_2.8.0.apk<br>yoki [dist/MIB_Qidiruv_2.8.0.apk](dist/MIB_Qidiruv_2.8.0.apk) | <img src="docs/qr/apk.png" width="120" alt="APK QR"> |
| Ochiq kod | https://github.com/Umarkhujaev/mib-qidiruv | <img src="docs/qr/github.png" width="120" alt="GitHub QR"> |

<p>
<img src="sayt/shots/skaner.jpg" width="200" alt="Skaner ekrani">
<img src="sayt/shots/topildi.jpg" width="200" alt="Topildi natijasi">
<img src="sayt/shots/baza.jpg" width="200" alt="Baza ekrani">
<img src="sayt/shots/rollar.jpg" width="200" alt="Rollar ekrani">
</p>


## 2.8.0 versiyada nima yangi (23.12.2026) — tezlik, galereya, ekran himoyasi

- **Kamera tezroq.** Raqam belgisi avval klassik usulda (~20–30 ms) topiladi va faqat o'sha joy neyron tarmoq bilan o'qiladi; detektor faqat kerak bo'lganda ishlaydi. Faqat nishon atrofidagi qism o'qiladi, kadr nusxasi protsessor xotirasida olinadi (GPU→CPU nusxalash sekinlashtirardi). Kompyuterdagi sinovda kamera ochilgandan raqam o'qilguncha 0,3–0,44 s, natija ekranigacha ~0,65 s (2.7.0 da ~2,2 s). Neyron tarmoq alohida oqimda (Web Worker) ishlaydi — kamera tasviri qotmaydi.
- **Galereya — birinchi tanlashda.** Tanlangan fayl avval xotiraga to'liq o'qiladi (bulutdagi fayl ham), rasm darhol ko'rinadi, o'qish ekran yangilanishiga bog'liq emas. Android ilovaga qaytganda natija kechiksa yoki «change» hodisasi kelmasa ham fayl yo'qolmaydi. Bitta mashinali rasm o'rtacha ~0,18 s (2.7.0 da ~0,39 s); bir nechta mashinali rasmda aniq o'tish qo'shiladi (sinov to'plami 15/16). O'qish 25 s dan oshsa — qo'lda kiritish taklif qilinadi; «Kameraga qaytish» tugmasi doim ko'rinadi.
- **Skrinshot va ekran yozuvi taqiqlangan** (Android, FLAG_SECURE): skrinshot va ekran yozuvida ilova ekrani qora chiqadi, «so'nggi ilovalar» oynasida ham ko'rinmaydi. Sayt versiyasida brauzer bunga imkon bermaydi.

## 2.7.0 versiyada nima yangi (23.12.2026) — mentor izohlari bo'yicha

- **Ilova Boshqaruv ekranida ochiladi** (statistika, «Bazani yangilash» — Excel/Word yuklash, server holati). 2.6.0 dagi alohida bosh sahifa va menyu olib tashlandi, ko'rinish 2.2.0 dagidek.
- **Pastki menyu ilova rangida:** Boshqaruv, Jurnal, Kamera, Qo'llanma, Profil.
- **Darhol javob.** Galereya rasmi: avval tez o'tish (640 px), raqam ishonchli topilsa darhol «Topildi / Topilmadi»; topilmasa aniqroq o'tish (1280 px). Bitta mashinali rasm kompyuterda 0,24–0,43 s (oldin 0,6–1 s). Rasmda bir nechta raqam bo'lib, bittasi ro'yxatda bo'lsa — darhol o'sha natija. Jonli kamera: kadr 0,2–0,3 s, ishonchli o'qilgan raqam birinchi kadrdayoq solishtiriladi. O'qish moduli ilova ochilishi bilan tayyorlanadi. Android'da sahifa izolyatsiyasi qo'shildi — WebView ruxsat bersa, o'qish bir nechta yadroda.
- **Excel birinchi bosishda yuklanadi.** Telegram/Drive'dan tanlangan fayl ilovaga berilishidan oldin to'liq o'qib olinadi; o'qishda xato bo'lsa, ilova 3 marta qayta urinadi.
- Administrator: G'aniyev Axrorjon Komilboy o'g'li.

## 2.6.0 versiyada nima yangi (22.12.2026) — neyron tarmoq bilan o'qish, yangi menyu

- **Raqam neyron tarmoq bilan o'qiladi.** Jamoaning RaqamQidiruv ilovasidagi Google ML Kit usuli asosida: avval detektor rasmdagi barcha yozuvlarni topadi, keyin tanib oluvchi har birini o'qiydi va natija o'zbek raqam qoliplari (14 hudud kodi) bo'yicha tekshiriladi. ML Kit kutubxonalari Google Maven'dan yuklanadi, bu ish muhitida u yopiq — shuning uchun xuddi shu turdagi ochiq modellar ishlatildi: PaddleOCR PP-OCRv4 (detektor + tanib oluvchi, ONNX), ONNX Runtime Web (WebAssembly). Hammasi `ilova/ocr/` ichida, internetsiz ishlaydi.
- **Natija.** Sinov rasmlarida 16 ta raqamdan 14 tasi aniq o'qildi (oldingi Tesseract — 9 ta); bitta mashinali rasmlarning hammasi to'g'ri. Ikki qavatli (furgon) raqam ham o'qildi. Kompyuterda galereya rasmi ~0,8 s, jonli kadr ~0,2–0,3 s.
- **Galereya.** Rasmdagi barcha raqamlar ramka bilan ko'rsatiladi va ro'yxat bilan solishtiriladi; raqam topilmasa — «Boshqa rasm / Qo'lda kiritish / Kameraga qaytish». Natijadan keyin skaner yana jonli kameraga qaytadi (avval rasm skaner oynasida qolib ketardi).
- **Jonli kamera.** Kamerani avtomobilga qaratish kifoya: raqam kadrning istalgan joyida topiladi, ikki marta bir xil o'qilsa yoki ro'yxatda bo'lsa — darhol natija.
- **Yangi pastki menyu.** Oq yumaloq panel: Bosh sahifa, Profil, markazda katta Skaner tugmasi, Statistika va jurnal, Menyu. Yangi «Bosh sahifa» (skanerlash, galereya, qo'lda kiritish, bugungi statistika, oxirgi tekshiruvlar) va «Menyu» (barcha bo'limlar).

## 2.5.0 versiyada nima yangi (21.12.2026) — umumiy baza, real vaqt

- **Server.** `server/api.php` (PHP 8 + MySQL) ahost.uz hostingida doimiy ishlaydi: https://markazcrm.uz/mibapi/ — kompyuter o'chiq bo'lsa ham. Sayt, `/ilova/` va APK GitHub Pages'da, ular ham doimiy ochiq.
- **Ro'yxat bir joyda.** Administrator Excel/Word yuklasa, ro'yxat serverga ketadi va barcha xodimlar telefoniga 1–5 soniyada tushadi («Qidiruv ro'yxati yangilandi» xabari).
- **Xodimlar va rollar bir joyda.** Yangi xodim, rol, blok, parol tiklash — hamma qurilmada amal qiladi. Xodim istalgan telefondan o'z login-paroli bilan kira oladi; bloklangan xodim darhol chiqarib yuboriladi.
- **Jurnal real vaqtda.** Har bir tekshiruv va dalolatnoma markazga yuboriladi; bo'lim boshlig'i va administrator «qidiruvda» topilgan raqamni bir necha soniyada ko'radi (ovoz va xabar bilan).
- **Internetsiz ham ishlaydi.** Tekshiruv doim qurilmadagi bazadan; internet yo'q paytdagi yozuvlar navbatda turadi va ulanish tiklangach yuboriladi. Skanerdagi belgi: «Onlayn» yoki «Oflayn».
- Android: INTERNET ruxsati qo'shildi, lekin ilova faqat o'z serveriga murojaat qila oladi.

## 2.4.0 versiyada nima yangi (21.12.2026) — kamera va galereya o'qishi

- **Kamera bilan suratga olinganda raqam o'qiladi.** Tugma bosilganda butun kadr muzlatiladi va galereyadagi rasm kabi to'liq tekshiriladi: raqam joyi topiladi, raqam o'qiladi va ro'yxat bilan solishtiriladi. Avval o'qish moduli tayyor bo'lmasa qo'lda kiritish oynasi ochilib qolardi — endi «yuklanmoqda» ko'rsatilib, natija kutiladi.
- **Hudud kodi (01, 50 …) yo'qolmaydi.** Raqam belgisining chap qismidagi hudud kodi alohida bo'lak bo'lib qolsa ham, asosiy qism bilan birlashtirib o'qiladi.
- **Jonli skaner raqamni kadrning istalgan joyida topadi** va uning ustiga ramka chizadi; bir xil raqam ikki marta o'qilsa yoki bazada bo'lsa — darhol natija.
- **Galereya rasmi asl o'lchamda o'qiladi** (joy kichraytirilgan nusxada topiladi), qiyshiq surat to'g'rilanadi. Bir necha usulda o'qib, ovoz berish bilan eng ishonchli natija tanlanadi; raqamga o'xshamagan joylarga vaqt sarflanmaydi.
- Tekshiruv natijalari (sinov rasmlari, kompyuterda): jonli kamera — ~1 s, suratga olish — ~2,5 s, bitta mashinali rasm — 0,1–1,5 s.

## 2.3.0 versiyada nima yangi (21.12.2026) — tezlik

- **Galereyadagi rasm 1–3 soniyada o'qiladi.** Avval rasmdan raqam belgisiga o'xshash joylar tez topiladi, faqat o'shalar o'qiladi. Katta suratlar (12–16 MP) bir marta kichraytiriladi.
- **Bitta rasmda bir nechta raqam.** Topilgan har bir raqam rasm ustida ramka bilan ko'rsatiladi (qizil — bazada bor, yashil — yo'q) va ro'yxat chiqadi.
- **Jonli skaner qotmaydi.** Navbatdagi o'qish oldingisi tugagach boshlanadi; har kadrda bitta usul, usullar navbatlashadi. Kamera ustidagi og'ir effektlar o'chirildi.
- **Ro'yxat bilan tez solishtirish.** Baza indekslanadi: 50 000 qatorli ro'yxatda ham qidiruv bir zumda; «bitta belgi farq qiladigan» raqamlar ham indeks bo'yicha topiladi.
- **O'qish moduli login paytida oldindan yuklanadi**, skaner darhol ishga tushadi.
- Xavfsizlik: o'xshash belgilarni (O/D, 8/B) almashtirib «Topildi» deyilmaydi — bunday raqamlar faqat «Shuni nazarda tutdingizmi?» bo'lib taklif qilinadi.

## 2.2.0 versiyada nima yangi (21.12.2026)

- **Haqiqiy kamera.** Skaner telefonning orqa kamerasini ochadi; raqam ramkaga tushishi bilan o'zi o'qiladi va yuklangan baza bilan solishtiriladi. Tugma bosilsa — shu kadr majburan o'qiladi.
- **Raqamni qurilmada o'qish (OCR).** (2.2.0 da Tesseract, 2.6.0 dan PP-OCRv4 neyron tarmoqlari) ilova ichida, internetsiz ishlaydi (`ilova/ocr/`, `ilova/ocr.js`). Raqam belgisi kadrdan topiladi, ramka va ajratuvchi chiziq olib tashlanadi, natija o'zbek raqam qoliplari (jismoniy/yuridik, 14 hudud kodi) bo'yicha tuzatiladi. Bazada yo'q, lekin bitta belgi farq qiladigan raqamlar taklif qilinadi.
- **Chiroq.** Kamera qo'llasa, «Chiroq» tugmasi haqiqiy fonarni yoqadi; qorong'i kadrda ilova o'zi taklif qiladi.
- **Galereya.** «Galereya» telefonning rasmlar galereyasini ochadi; tanlangan rasmdagi raqam qidirib topiladi va bazadan tekshiriladi.
- **Hisoblar saqlanadi.** Xodimlar, rollar, sozlamalar va jurnal qurilmada saqlanadi. Yangi rol qo'shish va o'chirish mumkin; yangi xodim berilgan login va vaqtinchalik parol bilan ilova qayta ochilganda ham kira oladi. Parollar ochiq holda emas, faqat PBKDF2-SHA256 xeshi bilan saqlanadi.
- **Kirish ekrani va ikonka.** Ilova ochilganda kirish ekrani chiqadi, «Tizimga kirish» bosilgach u login sahifasining orqa fonida qoladi.
- **Android.** Fayllar `https://appassets.androidplatform.net/` orqali APK ichidan beriladi (kamera va WebAssembly uchun xavfsiz manzil). Ruxsatlar: faqat CAMERA va VIBRATE — INTERNET ruxsati yo'q.

## Muammo

Majburiy ijro byurosining sayti, ilovasi va Telegram-boti fuqaro uchun ishlaydi: qidiruv pasport, JShShIR yoki STIR bo‘yicha va internet orqali bo‘ladi. Davlat ijrochisi esa ko‘chada yoki jarima maydonida mashinani ko‘radi — uning qo‘lida faqat raqam bor. Raqamni ro‘yxatdan qo‘lda qidirish sekin va xatoga moyil.

## Yechim

Ijrochi telefon kamerasini avtomobil raqamiga tutadi. Ilova raqamni telefonning o‘zida saqlangan qidiruv ro‘yxati bilan solishtiradi va bir soniyada javob beradi: **«Topildi»** (qizil signal, ovoz, tebranish, ijro ishi ma’lumotlari) yoki **«Topilmadi»**.

## Ilmiy-amaliy yangilik

1. **Raqam bo‘yicha oflayn qidiruv, umumiy baza.** Tekshiruv qurilmadagi bazadan, tarmoqsiz ishlaydi; internet bo‘lsa ro‘yxat, xodimlar va jurnal o‘z serveri bilan real vaqtda sinxronlanadi.
2. **O‘zbekiston davlat raqamlari uchun algoritm.** Jismoniy (`01 A 123 BC`) va yuridik (`01 123 ABC`) shaxs qoliplari, 14 hudud kodi tekshiruvi, bir belgi farq qilgan raqamni taklif qilish.
3. **Ro‘yxatni avtomatik tahlil.** Excel, CSV va Word (.docx) fayldan raqam ustuni topiladi; bo‘sh, noto‘g‘ri formatli, hududi mavjud bo‘lmagan va takror qatorlar ajratiladi; qarz summasi va hududlar kesimi hisoblanadi.
4. **Sharoitga moslashuv.** Kadr yorug‘ligi o‘lchanib, qorong‘ida chiroq taklif qilinadi; interfeys faslga qarab o‘zgaradi; ma’lumot rolga qarab cheklanadi.

## Imkoniyatlar

| Dala ishi | Boshqaruv |
|---|---|
| Kamera skaneri | Excel, CSV va Word import |
| Qo‘lda kiritish, raqam niqobi | Import tahlili va xatolar ro‘yxati |
| O‘xshash raqam taklifi | Baza qurilmada, amal qilish muddati bilan |
| Kechasi chiroq taklifi, fasl rejimi | Login, parol, 4 rol va 8 huquq |
| O‘zbek (lotin, kirill) va rus tili | Jurnal va haftalik grafik |
| Ovoz va tebranish signali | Raqamlangan dalolatnoma (DL-2026-0001) |

## Xavfsizlik

- Ochiq ro‘yxatdan o‘tish yo‘q: hisobni faqat administrator ochadi, vaqtinchalik parol birinchi kirishda almashtiriladi.
- 5 marta xato parol — hisob bloklanadi. Login va parollar ekranda xiralashtiriladi.
- Tekshiruvchi roli faqat «Topildi / Topilmadi» ni ko‘radi, shaxsiy ma’lumotni emas.
- Android ilova faqat o‘z serveriga (`https://markazcrm.uz/mibapi/`, HTTPS) so‘rov yuboradi: boshqa barcha manzillar ilova ichida bloklanadi, tashqi sahifaga o‘tish taqiqlangan, zaxira nusxa o‘chirilgan.
- Serverda parollar bcrypt xeshi, tokenlarning SHA-256 xeshi saqlanadi; bloklangan yoki o‘chirilgan xodim barcha qurilmalarda bir necha soniyada chiqarib yuboriladi.

## Repozitoriy tuzilishi

```
ilova/        Ilova manbasi (HTML, CSS, JS), namuna baza, avtomobil kadrlari, qo‘llanma videolari
sayt/         Loyiha sayti manbasi va ekran rasmlari
android/      Android (WebView) o‘rami: manifest, Java kodi, ikonkalar, shriftlar, build.sh
namunalar/    Sinash uchun Excel va Word fayllar
dist/         Tayyor veb-sayt (hostingga shu papka joylanadi) va APK
build_dist.py Hammasini yig‘uvchi skript
```

## Ishga tushirish

```bash
python3 build_dist.py          # ilova/ va sayt/ ni yig‘ib, dist/ ni yangilaydi
cd dist && python3 -m http.server 8000
# brauzerda: http://localhost:8000  va  http://localhost:8000/ilova/
```

Demo hisoblar ilovaning kirish ekranida ko‘rsatilgan (xiralashtirilgan, bosilsa maydonlar o‘zi to‘ladi).
APK yig‘ish: `android/build.sh` (imzo kaliti repoda yo‘q, muhit o‘zgaruvchilari orqali beriladi).

## Muhim eslatmalar

- Bu — **prototip**. Brauzer demosida kamera o‘rnida 4 ta namuna kadr ishlatiladi; jonli kamera bilan raqam o‘qish keyingi bosqichda (MVP).
- Bazadagi barcha yozuvlar, ismlar va summalar **to‘qima**.
- Sahna suratlari sun’iy intellekt yordamida tayyorlangan, davlat raqamlari keyin qo‘yilgan.
- Sayt va ilova Majburiy ijro byurosining rasmiy resursi emas.

## Yo‘l xaritasi

1. **MVP (1–2 oy):** Android ilova, jonli kamera bilan raqam o‘qish.
2. **Sinov (3-oy):** Namangan viloyati MIB bilan pilot.
3. **Kengaytirish (4–9 oy):** respublika bo‘yicha; E-ijro auksion, YHXX avtoreestri, OneID bilan integratsiya.

## Jamoa — «PROKURATURA Dasturchilari»

O‘zbekiston Respublikasi Huquqni muhofaza qilish akademiyasi magistratura tinglovchilari:

- Navro‘zov Islombek
- Qayumov Diyorbek
- Baxtiyorov Ibrohim
- Yokubov Ilyosbek

Mentorlar: Umarxo‘ajyev Asadbek, G‘aniyev Axror.

© 2026 «PROKURATURA Dasturchilari» jamoasi. Barcha huquqlar himoyalangan.
