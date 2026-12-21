# MIB Qidiruv — umumiy baza serveri

Bitta PHP fayl (`api.php`) va MySQL. Ilova tekshiruvni doim qurilmadagi bazadan qiladi; internet bo'lsa, har 4 soniyada shu server bilan sinxronlanadi.

| So'rov | Kim | Nima qiladi |
|---|---|---|
| `?a=ping` | hamma | server ishlayaptimi |
| `?a=login` | hamma | login + parol → token (30 kun); 5 xato → blok |
| `?a=sync&since=REV&base=REV` | xodim | o'zgargan xodimlar/rollar hujjati, ro'yxat, jurnal yozuvlari |
| `?a=push` | xodim | qurilmada to'plangan jurnal va dalolatnomalar |
| `?a=base` | `base` huquqi | qidiruv ro'yxatini almashtirish |
| `?a=auth` | `users`/`roles`/`settings` | xodimlar, rollar, sozlamalar |
| `?a=setpw` | `users` | xodimga vaqtinchalik parol |
| `?a=mypw` | xodim | o'z parolini almashtirish |
| `?a=devices` | `users` | ulangan qurilmalar |

Xavfsizlik: parollar `password_hash` (bcrypt), tokenlarning faqat SHA-256 xeshi saqlanadi, CORS faqat sayt va Android ilova manzillari uchun, HTTPS majburiy. Baza paroli ombordan va sayt papkasidan tashqarida — `../mibq_secret.php` yoki `../../mibq_secret.php`:

```php
<?php return ['host' => 'localhost', 'db' => '...', 'user' => '...', 'pass' => '...'];
```

Joylashuv (prototip): https://markazcrm.uz/mibapi/ (ahost.uz, PHP 8.4, MySQL). Demo hisoblar birinchi ishga tushishda yaratiladi — haqiqiy ishga tushirishda parollar almashtirilishi kerak.
