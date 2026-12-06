# IoT Afet Erken Uyarı Sistemleri — Karanlık Stüdyo Sunumlar & Canlı 3D Web Simülasyonu

Bu proje, **3 Nesnelerin İnterneti (IoT) afet erken uyarı makalesinin** karanlık stüdyo tarzındaki PowerPoint grafiksel özetlerini (`sunumlar/`) ve tamamen **derlemesiz, saf HTML + CSS + JavaScript** canlı 3D web simülasyonunu içerir.

## 1. PowerPoint Sunumları (`sunumlar/`)

Tüm sunumlar web uygulamasındaki karanlık stüdyo 3D tarzıyla birebir uyumlu olarak üretilmiştir. Her makale için **Malzemeler & Ne İşe Yarar?**, **Adım Adım Gerçekçi Yapım (1 → 5)**, **Afet Öncesi / Anı / Sonrası İşleyiş** ve **Yerel PowerPoint Grafikleri** içerir:

| Dosya | İçerik | Slayt |
|---|---|---|
| `sunumlar/Uygulama_Tum_Makaleler_Omer_Yildirim.pptx` | **3 makalenin tamamı sırasıyla** (Fotoğraflı malzeme kataloğu + yakın çekim adım adım kurulum + aktif afet senaryoları + grafikler) | 24 |
| `sunumlar/Uygulama_1_Omer_Yildirim.pptx` | Makale 1: IoT Tabanlı Sel ve Su Seviyesi İzleme (Pahuriray & Cerna, 2025) | 8 |
| `sunumlar/Uygulama_2_Omer_Yildirim.pptx` | Makale 2: Dağıtık Deprem Erken Uyarı — PLUM (Prasanna vd., 2022) | 8 |
| `sunumlar/Uygulama_3_Omer_Yildirim.pptx` | Makale 3: Ultra Düşük Güçlü Orman Yangını Ağı — LoRa/LTE + İHA (Khan, 2023) | 8 |

> **Ödev Dosya Adı Notu:** Ders ekranı `Uygulama_<No>_<Ad_Soyad>.pptx` biçiminde `<No>` yerine öğrenci numarası istiyorsa yüklemeden önce ilgili dosyanın adını yeniden adlandırabilirsiniz.

---

## 2. Canlı 3D Web Simülasyonu (Derleme / Node / Composer / Docker YOK!)

### Kök Dizin Dosyaları
- `index.html` — Doğrudan çift tıklayıp tarayıcıda açılabilir veya adı `index.php` yapılarak FTP sunucusuna atılabilir.
- `style.css` — Karanlık stüdyo arayüz stilleri.
- `js/flood.js`, `js/earthquake.js`, `js/wildfire.js`, `js/vfx.js`, `js/app.js` — Okunabilir, doğrudan düzenlenebilir düz JavaScript dosyaları (kaydet + `F5`).
- `scenes/` — 3 adet fotogerçekçi karanlık stüdyo 3D sahne görseli.
- `Baslat_Duz_HTML.bat` — İsteğe bağlı yerel sunucu başlatıcı (`http://localhost:8085`).

### FTP ile Canlı Sunucuya Yükleme
`index.html`, `style.css`, `js/` ve `scenes/` dosyalarını FileZilla / cPanel ile `public_html/` (veya herhangi bir alt klasör) içine atmanız yeterlidir.
