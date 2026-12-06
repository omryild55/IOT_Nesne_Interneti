# IoT Afet Erken Uyarı Sistemleri — Grafiksel Özet Sunumları ve Canlı 3D Web Simülasyonu

Bu proje, `sunum.pptx` içerisinde yer alan **3 Nesnelerin İnterneti (IoT) afet erken uyarı makalesinin** gerçekçi saha kurulum aşamalarını, grafiksel özetlerini (`.pptx`) ve **Three.js + TypeScript** ile geliştirilmiş canlı 3D etkileşimli web simülasyonunu içerir.

## 1. PowerPoint Sunumları (`sunumlar/`)

Tüm sunumlar `LAYOUT_WIDE` (16:9) formatında, özel izometrik kurulum görselleri, numaralı donanım pinleri, yerel PowerPoint grafikleri ve Türkçe konuşmacı notlarıyla üretilmiştir:

| Dosya | İçerik | Slayt Sayısı |
|---|---|---|
| `sunumlar/Uygulama_Tum_Makaleler_Omer_Yildirim.pptx` | **3 makalenin tamamı sırasıyla** (Karşılaştırma + Sel + Deprem + Orman Yangını) | 12 |
| `sunumlar/Uygulama_1_Omer_Yildirim.pptx` | Makale 1: IoT Tabanlı Sel ve Su Seviyesi İzleme (Pahuriray & Cerna, 2025) | 4 |
| `sunumlar/Uygulama_2_Omer_Yildirim.pptx` | Makale 2: Düşük Maliyetli Sensörlerle Deprem Erken Uyarı — PLUM (Prasanna vd., 2022) | 4 |
| `sunumlar/Uygulama_3_Omer_Yildirim.pptx` | Makale 3: Ultra Düşük Güçlü Orman Yangını İzleme — LoRa/LTE (Khan, 2023) | 4 |

> **Ödev Dosya Adı Notu:** Ders sistemi `Uygulama_<No>_<Ad_Soyad>.pptx` biçiminde `<No>` yerine öğrenci numaranızı veya uygulama numaranızı istiyorsa, ilgili `.pptx` dosyasının adını yüklemeden önce buna göre yeniden adlandırabilirsiniz (ör. `Uygulama_210101001_Omer_Yildirim.pptx`).

Sunumları yeniden üretmek ve doğrulamak için:
```bash
node presentation/generate_decks.js
python presentation/validate_pptx.py
```

---

## 2. Canlı 3D Web Simülasyonu (Docker Gerektirmez!)

### Canlı Sunucuya Doğrudan Yükleme (`canli-sunucu/`)
`canli-sunucu/` klasörü tamamen **statik HTML + CSS + JS** üretim çıktısıdır (`vite.config.ts` içinde `base: './'` tanımlıdır). Docker veya Node.js sunucusu gerektirmez:

1. `canli-sunucu/` klasörünün içindeki tüm dosyaları (`index.html` ve `assets/`) FTP/SFTP, cPanel Dosya Yöneticisi, Nginx veya Apache üzerindeki hedef klasöre (ör. `/var/www/html/iot/` veya `public_html/`) yükleyin.
2. Tarayıcıdan doğrudan açın — hem ana dizinde (`/`) hem alt klasörde (`/iot/`) sorunsuz çalışır.

### Yerelde Geliştirme ve Derleme (`web/`)
```bash
cd web
npm install
npm run dev      # Geliştirme sunucusu
npm run build    # Yeni üretim çıktısı üretir (web/dist/)
```

### Web Uygulamasındaki Özellikler
- **3 Ayrı Canlı 3D Proje:** Üst menüden *Sel İzleme*, *Deprem (PLUM)* ve *Orman Yangını* sahneleri arasında anlık geçiş.
- **Adım Adım Gerçekçi Kurulum Modu (1 → 5):** *"Kurulumu Oynat"* ile sensörlerin, IP65 panonun, güneş panellerinin ve antenlerin sahaya adım adım nasıl yerleştirildiğini 3D animasyonla izleme.
- **Canlı Sensör & Afet Tetikleyicileri:**
  - **Sel:** Su seviyesi & yağış sürgüleri, taşkın senaryosu, ultrasonik dalga animasyonu, nehir sireni ve canlı su seviyesi grafiği.
  - **Deprem:** M 4.8 / M 6.9 deprem tetikleme, P-dalgası & S-dalgası yayılımı, **Dağıtık TCP (51,38 ms) vs. Merkezi MQTT (613,51 ms)** mimari karşılaştırması ve 3 eksenli canlı MEMS sismograf.
  - **Orman Yangını:** 6+1 altıgen orman ağı, duman/alev kontrollü testi, gündüz/gece güç modu (`0,36 mA` / `225 gün`), rüzgâr sürgüsü ve LoRa → SIM7000 LTE → İtfaiye bildirim akışı.
