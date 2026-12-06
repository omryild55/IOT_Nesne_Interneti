const path = require("path");
const fs = require("fs");
const pptxgen = require("pptxgenjs");
const { applyTheme } = require("./apply_theme");

const ROOT = path.resolve(__dirname, "..");
const ASSETS = path.join(__dirname, "assets");
const OUT_DIR = path.join(ROOT, "sunumlar");
fs.mkdirSync(OUT_DIR, { recursive: true });

const THEME = {
  name: "IoT Afet Erken Uyari",
  headFontFace: "Arial",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "0F172A",
    lt1: "FFFFFF",
    dk2: "334155",
    lt2: "F1F5F9",
    accent1: "028090", // Sel - Teal
    accent2: "D97706", // Deprem - Amber
    accent3: "DC2626", // Orman Yangini - Crimson
    accent4: "059669", // Enerji / Basari - Emerald
    accent5: "64748B", // Muted Slate
    accent6: "CBD5E1", // Border / Gridline
    hlink: "028090",
    folHlink: "0F766E",
  },
};

const cardShadow = () => ({
  type: "outer",
  color: THEME.colors.dk1,
  blur: 6,
  offset: 2,
  angle: 45,
  opacity: 0.08,
});

const pinShadow = () => ({
  type: "outer",
  color: THEME.colors.dk1,
  blur: 5,
  offset: 2,
  angle: 90,
  opacity: 0.28,
});

function createDeck(title, subject) {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.333" x 7.5"
  pres.author = "Ömer Yıldırım";
  pres.title = title;
  pres.subject = subject;
  pres.theme = {
    headFontFace: THEME.headFontFace,
    bodyFontFace: THEME.bodyFontFace,
  };

  const C = pres.SchemeColor;

  pres.defineSlideMaster({
    title: "COVER_DARK",
    background: { color: C.text1 },
    objects: [
      {
        text: {
          text: "Nesnelerin İnterneti • Uygulama Grafiksel Özetleri",
          options: {
            x: 0.65,
            y: 6.95,
            w: 8.5,
            h: 0.3,
            fontSize: 10,
            color: C.accent5,
            margin: 0,
            isTextBox: true,
          },
        },
      },
      {
        text: {
          text: "Ömer Yıldırım",
          options: {
            x: 9.8,
            y: 6.95,
            w: 2.9,
            h: 0.3,
            fontSize: 10,
            color: C.accent5,
            align: "right",
            margin: 0,
            isTextBox: true,
          },
        },
      },
    ],
  });

  pres.defineSlideMaster({
    title: "DIVIDER_DARK",
    background: { color: C.text1 },
    objects: [
      {
        text: {
          text: "IoT Afet Erken Uyarı Sistemleri • Grafiksel Özet ve Kurulum Rehberi",
          options: {
            x: 0.65,
            y: 6.95,
            w: 9.0,
            h: 0.3,
            fontSize: 10,
            color: C.accent5,
            margin: 0,
            isTextBox: true,
          },
        },
      },
    ],
  });

  pres.defineSlideMaster({
    title: "CONTENT_LIGHT",
    background: { color: C.background1 },
    objects: [
      {
        placeholder: {
          options: {
            name: "title",
            type: "title",
            x: 0.6,
            y: 0.35,
            w: 11.4,
            h: 0.58,
            fontSize: 28,
            bold: true,
            color: C.text1,
            margin: 0,
          },
          text: "",
        },
      },
      {
        placeholder: {
          options: {
            name: "subtitle",
            type: "body",
            x: 0.6,
            y: 0.92,
            w: 11.8,
            h: 0.32,
            fontSize: 13,
            color: C.accent5,
            margin: 0,
          },
          text: "",
        },
      },
      {
        text: {
          text: "IoT Afet Erken Uyarı Sistemleri • Ömer Yıldırım",
          options: {
            x: 0.6,
            y: 7.05,
            w: 8.5,
            h: 0.28,
            fontSize: 10,
            color: C.accent5,
            margin: 0,
            isTextBox: true,
          },
        },
      },
    ],
    slideNumber: {
      x: 12.1,
      y: 7.05,
      w: 0.65,
      h: 0.28,
      fontSize: 10,
      color: C.accent5,
      align: "right",
    },
  });

  return pres;
}

function addTagPill(slide, pres, text, x, y, w, accentScheme) {
  const C = pres.SchemeColor;
  slide.addShape(pres.ShapeType.roundRect, {
    x,
    y,
    w,
    h: 0.34,
    rectRadius: 0.5,
    fill: { color: accentScheme },
    line: { color: accentScheme, pt: 0 },
    objectName: `pill-${text.slice(0, 12)}`,
  });
  slide.addText(text, {
    x,
    y,
    w,
    h: 0.34,
    fontSize: 11,
    bold: true,
    color: C.background1,
    align: "center",
    valign: "middle",
    margin: 0,
    isTextBox: true,
  });
}

function addSetupSlide(pres, sectionTitle, cfg) {
  const C = pres.SchemeColor;
  const slide = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle });
  slide.addText(cfg.title, { placeholder: "title" });
  slide.addText(cfg.subtitle, { placeholder: "subtitle" });

  // Left: Realistic isometric hardware setup image in clean card
  const imgBox = { x: 0.6, y: 1.4, w: 7.45, h: 4.55 };
  slide.addShape(pres.ShapeType.roundRect, {
    x: imgBox.x,
    y: imgBox.y,
    w: imgBox.w,
    h: imgBox.h,
    rectRadius: 0.14,
    fill: { color: C.background2 },
    line: { color: C.accent6, pt: 1 },
    shadow: cardShadow(),
    objectName: "setup-img-card",
  });

  // 16:9 image fitted cleanly inside card
  const imgW = 7.25;
  const imgH = imgW * (9 / 16); // 4.078"
  const imgX = imgBox.x + (imgBox.w - imgW) / 2;
  const imgY = imgBox.y + 0.12;
  slide.addImage({
    path: cfg.imagePath,
    x: imgX,
    y: imgY,
    w: imgW,
    h: imgH,
    objectName: "setup-illustration",
  });

  // Numbered circular callout pins positioned over components
  const pinSize = 0.36;
  cfg.pins.forEach((pin, idx) => {
    const px = imgX + pin.rx * imgW - pinSize / 2;
    const py = imgY + pin.ry * imgH - pinSize / 2;
    slide.addShape(pres.ShapeType.ellipse, {
      x: px,
      y: py,
      w: pinSize,
      h: pinSize,
      fill: { color: cfg.accent },
      line: { color: C.background1, pt: 2 },
      shadow: pinShadow(),
      objectName: `pin-${idx + 1}`,
    });
    slide.addText(String(idx + 1), {
      x: px,
      y: py,
      w: pinSize,
      h: pinSize,
      fontSize: 12,
      bold: true,
      color: C.background1,
      align: "center",
      valign: "middle",
      margin: 0,
      isTextBox: true,
    });
  });

  // Image caption strip inside bottom of image card
  slide.addText(cfg.imageCaption, {
    x: imgBox.x + 0.15,
    y: imgBox.y + imgBox.h - 0.34,
    w: imgBox.w - 0.3,
    h: 0.28,
    fontSize: 10.5,
    italic: true,
    color: C.accent5,
    align: "center",
    valign: "middle",
    margin: 0,
    isTextBox: true,
  });

  // Bottom-left engineering note card
  slide.addShape(pres.ShapeType.roundRect, {
    x: 0.6,
    y: 6.1,
    w: 7.45,
    h: 0.78,
    rectRadius: 0.12,
    fill: { color: C.background2 },
    line: { color: C.accent6, pt: 0.75 },
    objectName: "setup-note-card",
  });
  slide.addText(
    [
      { text: "Saha Kurulum Kuralı: ", options: { bold: true, color: cfg.accent } },
      { text: cfg.fieldRule, options: { color: C.text2 } },
    ],
    {
      x: 0.78,
      y: 6.16,
      w: 7.1,
      h: 0.66,
      fontSize: 12.5,
      valign: "middle",
      margin: 0,
      isTextBox: true,
    }
  );

  // Right: 5 Step-by-step installation cards
  const rx = 8.3;
  const rw = 4.43;
  const startY = 1.4;
  const cardH = 1.02;
  const gap = 0.095;

  cfg.steps.forEach((step, idx) => {
    const cy = startY + idx * (cardH + gap);
    slide.addShape(pres.ShapeType.roundRect, {
      x: rx,
      y: cy,
      w: rw,
      h: cardH,
      rectRadius: 0.12,
      fill: { color: C.background2 },
      line: { color: C.accent6, pt: 0.75 },
      shadow: cardShadow(),
      objectName: `step-card-${idx + 1}`,
    });

    // Step number badge
    slide.addShape(pres.ShapeType.ellipse, {
      x: rx + 0.14,
      y: cy + 0.14,
      w: 0.34,
      h: 0.34,
      fill: { color: cfg.accent },
      line: { color: cfg.accent, pt: 0 },
      objectName: `step-badge-${idx + 1}`,
    });
    slide.addText(String(idx + 1), {
      x: rx + 0.14,
      y: cy + 0.14,
      w: 0.34,
      h: 0.34,
      fontSize: 12,
      bold: true,
      color: C.background1,
      align: "center",
      valign: "middle",
      margin: 0,
      isTextBox: true,
    });

    // Step heading
    slide.addText(step.title, {
      x: rx + 0.56,
      y: cy + 0.11,
      w: rw - 0.68,
      h: 0.32,
      fontSize: 13.5,
      bold: true,
      color: C.text1,
      valign: "middle",
      margin: 0,
      isTextBox: true,
    });

    // Step detail
    slide.addText(step.desc, {
      x: rx + 0.56,
      y: cy + 0.44,
      w: rw - 0.68,
      h: 0.52,
      fontSize: 11.5,
      color: C.text2,
      valign: "top",
      margin: 0,
      isTextBox: true,
    });
  });

  slide.addNotes(cfg.notes);
}

function addDividerSlide(pres, sectionTitle, cfg) {
  const C = pres.SchemeColor;
  const slide = pres.addSlide({ masterName: "DIVIDER_DARK", sectionTitle });

  addTagPill(slide, pres, cfg.badge, 0.75, 1.55, 2.3, cfg.accent);

  slide.addText(cfg.title, {
    x: 0.75,
    y: 2.15,
    w: 11.8,
    h: 1.35,
    fontSize: 38,
    bold: true,
    color: C.background1,
    valign: "top",
    margin: 0,
    isTextBox: true,
  });

  slide.addText(cfg.paperTitle, {
    x: 0.75,
    y: 3.6,
    w: 11.4,
    h: 0.65,
    fontSize: 16,
    italic: true,
    color: C.accent6,
    margin: 0,
    isTextBox: true,
  });

  // Metadata card
  slide.addShape(pres.ShapeType.roundRect, {
    x: 0.75,
    y: 4.55,
    w: 11.8,
    h: 1.75,
    rectRadius: 0.14,
    fill: { color: C.text2 },
    line: { color: C.accent5, pt: 0.75 },
    objectName: "divider-meta-card",
  });

  cfg.meta.forEach((m, i) => {
    const colW = 3.6;
    const mx = 1.0 + i * 3.85;
    slide.addText(m.label, {
      x: mx,
      y: 4.78,
      w: colW,
      h: 0.28,
      fontSize: 11,
      bold: true,
      color: cfg.accent,
      margin: 0,
      isTextBox: true,
    });
    slide.addText(m.value, {
      x: mx,
      y: 5.1,
      w: colW,
      h: 1.0,
      fontSize: 14,
      color: C.background1,
      valign: "top",
      margin: 0,
      isTextBox: true,
    });
  });

  slide.addNotes(cfg.notes);
}

// ============================================================
// ARTICLE 1 SLIDE BUILDERS (SEL & SU SEVIYESI)
// ============================================================
function addArticle1Divider(pres, sectionTitle) {
  const C = pres.SchemeColor;
  addDividerSlide(pres, sectionTitle, {
    badge: "MAKALE 1 • SEL",
    accent: C.accent1,
    title: "IoT Tabanlı Sel ve Su Seviyesi İzleme Sistemi",
    paperTitle:
      "IoT-Enabled Flood Monitoring and Early Warning Systems: A Systematic Review",
    meta: [
      {
        label: "ARAŞTIRMACILAR & YAYIN",
        value: "Archolito V. Pahuriray & Patrick D. Cerna\nIJCSMC, Cilt 14, Sayı 4 (Nisan 2025)",
      },
      {
        label: "YÖNTEM & KAPSAM",
        value: "PRISMA Sistematik Literatür İncelemesi\n44 akademik çalışma değerlendirildi",
      },
      {
        label: "DOI & ODAK",
        value: "10.47760/ijcsmc.2025.v14i04.005\nGerçek zamanlı taşkın algılama & uyarı",
      },
    ],
    notes:
      "Makale 1, Pahuriray ve Cerna'nın 2025 yılında yayımladığı sistematik literatür incelemesidir. 44 akademik çalışmayı PRISMA yöntemiyle inceleyerek IoT tabanlı sel izleme sistemlerinin sensör yerleşimini, haberleşme mimarisini ve erken uyarı süreçlerini ortaya koyar.",
  });
}

function addArticle1Setup(pres, sectionTitle) {
  const C = pres.SchemeColor;
  addSetupSlide(pres, sectionTitle, {
    title: "Makale 1: Sel İzleme İstasyonu — Gerçekçi Saha Kurulumu",
    subtitle: "Sensörlerin dere yatağı ve köprü ayağına konumlandırılması, kablolama ve enerji kurulumu",
    accent: C.accent1,
    imagePath: path.join(ASSETS, "flood_setup.jpg"),
    imageCaption:
      "İzometrik saha yerleşimi: Su seviyesi sensörü su yüzeyine dik, yağış sensörü açık tepede, IP65 pano orta gövdede.",
    fieldRule:
      "Ultrasonik sensör dalga yansımasını bozmayacak şekilde su yüzeyine tam dik (90°) ve en yüksek taşkın kotunun üzerinde konumlandırılır; IP65 pano su sıçramasından yüksekte tutulur.",
    pins: [
      { rx: 0.41, ry: 0.47 },
      { rx: 0.585, ry: 0.09 },
      { rx: 0.615, ry: 0.47 },
      { rx: 0.62, ry: 0.28 },
      { rx: 0.72, ry: 0.19 },
    ],
    steps: [
      {
        title: "Su Seviyesi Sensörü (Köprü/Direk Kolu)",
        desc: "Ultrasonik veya basınç sensörü yatay çelik kolla dere yüzeyine dik asılır; anlık su yüksekliğini temassız ölçer.",
      },
      {
        title: "Yağış Sensörü (Direk En Üst Noktası)",
        desc: "Devrilen kovalı yağmur sensörü engel olmayacak şekilde direk tepesine takılarak yağış şiddetini ölçer.",
      },
      {
        title: "IP65 Pano ve Mikrodenetleyici",
        desc: "ESP32/Arduino kontrol kartı su geçirmez IP65 kutuda direk gövdesine sabitlenir; sensörler kablo rakoruyla bağlanır.",
      },
      {
        title: "Güneş Paneli ve Batarya Sistemi",
        desc: "Direk üst kısmına güneye eğimli güneş paneli ve pano içi akü bağlanarak şebekesiz 7/24 çalışma sağlanır.",
      },
      {
        title: "Kablosuz Anten (LoRa / GSM / Wi-Fi)",
        desc: "Yüksek kazançlı anten direk tepesine yerleştirilir; veriler baz istasyonu üzerinden IoT bulut platformuna aktarılır.",
      },
    ],
    notes:
      "Bu slaytta 1. makaledeki sel izleme sisteminin sahada adım adım nasıl kurulduğunu görüyoruz. 1. adımda beton köprü ayağına sabitlenen galvaniz direğe yatay kolla su yüzeyine tam dik ultrasonik sensör takılır. 2. adımda en tepeye yağış sensörü yerleştirilir. 3. adımda direğin orta kısmındaki IP65 su geçirmez kutuya mikrodenetleyici konur. 4. adımda güneş paneliyle kesintisiz enerji sağlanır. 5. adımda kablosuz anten ile veriler izleme merkezine iletilir.",
  });
}

function addArticle1Abstract(pres, sectionTitle) {
  const C = pres.SchemeColor;
  const slide = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle });
  slide.addText("Makale 1: Grafiksel Özet — Uçtan Uca Veri Akışı ve Eşik Yönetimi", {
    placeholder: "title",
  });
  slide.addText(
    "PRISMA incelemesinden (44 çalışma) sentezlenen genel IoT sel izleme mimarisi, avantajlar ve saha zorlukları",
    { placeholder: "subtitle" }
  );

  // Top 5-stage horizontal graphical abstract pipeline
  const stages = [
    { num: "1", title: "Algılama", desc: "Su seviyesi + yağış sensörleri sürekli ölçüm alır" },
    { num: "2", title: "Uç İşleme", desc: "Mikrodenetleyici veriyi filtreler ve paketler" },
    { num: "3", title: "Kablosuz İletim", desc: "LoRa / GSM / Wi-Fi ile uzak sunucuya gönderim" },
    { num: "4", title: "IoT Platformu", desc: "Bulut depolama, grafiksel takip ve eşik analizi" },
    { num: "5", title: "Erken Uyarı", desc: "Kritik seviyede otomatik SMS, uygulama ve siren" },
  ];

  const boxW = 2.18;
  const gap = 0.31;
  const startX = 0.6;
  const pipeY = 1.48;
  const pipeH = 1.65;

  stages.forEach((st, i) => {
    const x = startX + i * (boxW + gap);
    slide.addShape(pres.ShapeType.roundRect, {
      x,
      y: pipeY,
      w: boxW,
      h: pipeH,
      rectRadius: 0.14,
      fill: { color: C.background2 },
      line: { color: C.accent1, pt: 1.2 },
      shadow: cardShadow(),
      objectName: `flood-stage-${i + 1}`,
    });

    slide.addShape(pres.ShapeType.ellipse, {
      x: x + 0.16,
      y: pipeY + 0.16,
      w: 0.36,
      h: 0.36,
      fill: { color: C.accent1 },
      line: { color: C.accent1, pt: 0 },
      objectName: `flood-stage-num-${i + 1}`,
    });
    slide.addText(st.num, {
      x: x + 0.16,
      y: pipeY + 0.16,
      w: 0.36,
      h: 0.36,
      fontSize: 12,
      bold: true,
      color: C.background1,
      align: "center",
      valign: "middle",
      margin: 0,
      isTextBox: true,
    });
    slide.addText(st.title, {
      x: x + 0.6,
      y: pipeY + 0.18,
      w: boxW - 0.72,
      h: 0.34,
      fontSize: 14,
      bold: true,
      color: C.text1,
      valign: "middle",
      margin: 0,
      isTextBox: true,
    });
    slide.addText(st.desc, {
      x: x + 0.16,
      y: pipeY + 0.64,
      w: boxW - 0.32,
      h: 0.88,
      fontSize: 12.5,
      color: C.text2,
      valign: "top",
      margin: 0,
      isTextBox: true,
    });

    if (i < stages.length - 1) {
      slide.addShape(pres.ShapeType.rightArrow, {
        x: x + boxW + 0.05,
        y: pipeY + pipeH / 2 - 0.13,
        w: 0.21,
        h: 0.26,
        fill: { color: C.accent1 },
        line: { color: C.accent1, pt: 0 },
        objectName: `flood-arrow-${i + 1}`,
      });
    }
  });

  // Bottom Left: Avantajlar card
  slide.addShape(pres.ShapeType.roundRect, {
    x: 0.6,
    y: 3.45,
    w: 3.9,
    h: 3.35,
    rectRadius: 0.14,
    fill: { color: C.background2 },
    line: { color: C.accent6, pt: 1 },
    shadow: cardShadow(),
    objectName: "flood-pros-card",
  });
  slide.addText("Öne Çıkan Avantajlar", {
    x: 0.82,
    y: 3.63,
    w: 3.5,
    h: 0.36,
    fontSize: 16,
    bold: true,
    color: C.accent4,
    margin: 0,
    isTextBox: true,
  });
  slide.addText(
    [
      { text: "7/24 otomatik ve sürekli su seviyesi takibi", options: { bullet: true, breakLine: true } },
      { text: "İnsan müdahalesi gereksiniminin azalması", options: { bullet: true, breakLine: true } },
      { text: "Uzak ve riskli bölgelerden anlık veri aktarımı", options: { bullet: true, breakLine: true } },
      { text: "Yağış ve su seviyesi verilerinin birleşik analizi", options: { bullet: true, breakLine: true } },
      { text: "Erken uyarı ile afet müdahale süresinin kısalması", options: { bullet: true } },
    ],
    {
      x: 0.82,
      y: 4.08,
      w: 3.45,
      h: 2.55,
      fontSize: 13.5,
      color: C.text2,
      paraSpaceAfter: 6,
      margin: 0,
      isTextBox: true,
    }
  );

  // Bottom Center: Zorluklar card
  slide.addShape(pres.ShapeType.roundRect, {
    x: 4.78,
    y: 3.45,
    w: 3.9,
    h: 3.35,
    rectRadius: 0.14,
    fill: { color: C.background2 },
    line: { color: C.accent6, pt: 1 },
    shadow: cardShadow(),
    objectName: "flood-cons-card",
  });
  slide.addText("Saha Zorlukları ve Gereksinimler", {
    x: 5.0,
    y: 3.63,
    w: 3.5,
    h: 0.36,
    fontSize: 16,
    bold: true,
    color: C.accent3,
    margin: 0,
    isTextBox: true,
  });
  slide.addText(
    [
      { text: "Uzak bölgelerde internet ve kapsama yetersizliği", options: { bullet: true, breakLine: true } },
      { text: "Sensörlerin periyodik bakım ve kalibrasyonu", options: { bullet: true, breakLine: true } },
      { text: "Enerji tüketimi ve kesintisiz çalışma ihtiyacı", options: { bullet: true, breakLine: true } },
      { text: "Farklı IoT platformları arası uyumluluk sorunu", options: { bullet: true, breakLine: true } },
      { text: "Zorlu hava koşullarında ölçüm doğruluğu", options: { bullet: true } },
    ],
    {
      x: 5.0,
      y: 4.08,
      w: 3.45,
      h: 2.55,
      fontSize: 13.5,
      color: C.text2,
      paraSpaceAfter: 6,
      margin: 0,
      isTextBox: true,
    }
  );

  // Bottom Right: 3-tier Flood Threshold Gauge card
  slide.addShape(pres.ShapeType.roundRect, {
    x: 8.96,
    y: 3.45,
    w: 3.77,
    h: 3.35,
    rectRadius: 0.14,
    fill: { color: C.text1 },
    line: { color: C.text1, pt: 0 },
    shadow: cardShadow(),
    objectName: "flood-threshold-card",
  });
  slide.addText("Otomatik Eşik Uyarı Mantığı", {
    x: 9.18,
    y: 3.63,
    w: 3.35,
    h: 0.36,
    fontSize: 15.5,
    bold: true,
    color: C.background1,
    margin: 0,
    isTextBox: true,
  });

  const tiers = [
    { label: "KRİTİK TAŞKIN (> %80)", sub: "Acil siren + SMS + tahliye uyarısı", color: C.accent3 },
    { label: "DİKKAT SEVİYESİ (%60–80)", sub: "Operatör bildirimi + sık ölçüm", color: C.accent2 },
    { label: "NORMAL AKIŞ (< %60)", sub: "Periyodik telemetri kaydı", color: C.accent4 },
  ];
  tiers.forEach((t, idx) => {
    const ty = 4.18 + idx * 0.82;
    slide.addShape(pres.ShapeType.roundRect, {
      x: 9.18,
      y: ty,
      w: 3.33,
      h: 0.7,
      rectRadius: 0.12,
      fill: { color: t.color },
      line: { color: t.color, pt: 0 },
      objectName: `flood-tier-${idx}`,
    });
    slide.addText(t.label, {
      x: 9.32,
      y: ty + 0.08,
      w: 3.05,
      h: 0.28,
      fontSize: 12.5,
      bold: true,
      color: C.background1,
      margin: 0,
      isTextBox: true,
    });
    slide.addText(t.sub, {
      x: 9.32,
      y: ty + 0.37,
      w: 3.05,
      h: 0.25,
      fontSize: 11,
      color: C.background2,
      margin: 0,
      isTextBox: true,
    });
  });

  slide.addNotes(
    "Makale 1'in grafiksel özetinde 5 aşamalı uçtan uca akışı görüyoruz: algılama, uç işleme, kablosuz aktarım, bulut eşik analizi ve erken uyarı. 44 çalışmanın ortak bulgusu, güvenilir sensörler ile kesintisiz haberleşme ve enerji altyapısının birlikte tasarlanması gerektiğidir."
  );
}

// ============================================================
// ARTICLE 2 SLIDE BUILDERS (DEPREM ERKEN UYARI)
// ============================================================
function addArticle2Divider(pres, sectionTitle) {
  const C = pres.SchemeColor;
  addDividerSlide(pres, sectionTitle, {
    badge: "MAKALE 2 • DEPREM",
    accent: C.accent2,
    title: "Düşük Maliyetli Sensörlerle Dağıtık Deprem Erken Uyarı",
    paperTitle:
      "“Saving Precious Seconds”—A Novel Approach to Implementing a Low-Cost Earthquake Early Warning System with Node-Level Detection and Alert Generation",
    meta: [
      {
        label: "ARAŞTIRMACILAR & KURUM",
        value: "Raj Prasanna, C. Chandrakumar vd.\nMassey Univ. & Victoria Univ. of Wellington, YZ",
      },
      {
        label: "YAYIN & DENEY",
        value: "MDPI Informatics, Cilt 9, Sayı 1 (Mart 2022)\n5 RS4D düğümü • 6 senaryo × 10 = 60 simülasyon",
      },
      {
        label: "DOI & ANA BAŞARI",
        value: "10.3390/informatics9010025\n0,10–0,19 sn algılama • ~2 sn merkezi avantajı",
      },
    ],
    notes:
      "Makale 2, Yeni Zelanda Wellington bölgesinde düşük maliyetli Raspberry Shake RS4D sensörleriyle geliştirilen merkezi olmayan deprem erken uyarı mimarisini sunar. Verilerin doğrudan sensör düğümünde işlenmesiyle merkezi sunucu gecikmesi ortadan kaldırılır.",
  });
}

function addArticle2Setup(pres, sectionTitle) {
  const C = pres.SchemeColor;
  addSetupSlide(pres, sectionTitle, {
    title: "Makale 2: Deprem Sensör Düğümü — Gerçekçi Zemin Montajı ve Ağ",
    subtitle: "Raspberry Shake RS4D + Raspberry Pi 3B zemin sabitlemesi ve ZeroTier SD-WAN eşler arası kurulum",
    accent: C.accent2,
    imagePath: path.join(ASSETS, "earthquake_setup.jpg"),
    imageCaption:
      "Kesit görünüm: RS4D beton zemin döşemeye rijit ankrajlı; P/S dalgaları algılanır, ZeroTier TCP ile komşu düğümlere iletilir.",
    fieldRule:
      "Sismik sensör asla üst katlara veya yumuşak yüzeye konmaz; bina salınımı gürültüsünü önlemek için zemin kat beton tabliyesine metal ankraj vidalarıyla doğrudan sabitlenir.",
    pins: [
      { rx: 0.495, ry: 0.68 },
      { rx: 0.46, ry: 0.49 },
      { rx: 0.525, ry: 0.52 },
      { rx: 0.635, ry: 0.52 },
      { rx: 0.22, ry: 0.20 },
    ],
    steps: [
      {
        title: "Beton Zemin Döşemeye Rijit Ankraj",
        desc: "RS4D kasası zemin kat beton tabliyesine dübel/ankraj ile sabitlenir; P ve S dalgaları kayıpsız aktarılır.",
      },
      {
        title: "Raspberry Shake RS4D (Geofon + MEMS)",
        desc: "Dikey geofon ve 3 eksenli MEMS ivmeölçer bir arada çalışarak üç boyutlu yer hareketini sürekli örnekler.",
      },
      {
        title: "Raspberry Pi 3 Model B (Uçta PLUM)",
        desc: "Hafif PLUM algılama algoritması doğrudan sensör düğümünde çalışır; merkezi sunucuyu beklemeden 0,10–0,19 sn'de karar verir.",
      },
      {
        title: "ZeroTier SD-WAN Güvenli Tünel",
        desc: "Ethernet ile yönlendiriciye bağlanan her düğüm, farklı konumlardan güvenli sanal ağa (SD-WAN) katılır.",
      },
      {
        title: "Wellington 5 Düğümlü P2P TCP Ağı",
        desc: "Sensörler güvenilir teslimat için TCP üzerinden eşler arası haberleşerek çevredeki tüm düğümlere anında uyarı yayar.",
      },
    ],
    notes:
      "Deprem erken uyarı sisteminde kurulumun en kritik adımı zemin montajıdır. Raspberry Shake RS4D içindeki dikey geofon ve 3 eksenli MEMS ivmeölçer, doğrudan zemin kat beton döşemeye ankrajlanır. Üzerindeki Raspberry Pi 3 Model B, PLUM algoritmasını yerel olarak çalıştırır ve ZeroTier SD-WAN üzerinden diğer 4 düğüme TCP ile doğrudan uyarı gönderir.",
  });
}

function addArticle2Abstract(pres, sectionTitle) {
  const C = pres.SchemeColor;
  const slide = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle });
  slide.addText("Makale 2: Grafiksel Özet — Dağıtık Mimari ve Protokol Gecikmeleri", {
    placeholder: "title",
  });
  slide.addText(
    "60 simülasyon sonucuna göre UDP, TCP ve merkezi MQTT gecikme karşılaştırması ile düğüm içi PLUM uyarı akışı",
    { placeholder: "subtitle" }
  );

  // Left: Native PowerPoint Column Chart for Protocol Latency
  slide.addShape(pres.ShapeType.roundRect, {
    x: 0.6,
    y: 1.45,
    w: 6.15,
    h: 5.35,
    rectRadius: 0.14,
    fill: { color: C.background2 },
    line: { color: C.accent6, pt: 1 },
    shadow: cardShadow(),
    objectName: "eq-chart-card",
  });

  slide.addChart(
    pres.ChartType.bar,
    [
      {
        name: "Ortalama Gecikme (ms)",
        labels: ["UDP (En Hızlı)", "TCP (Seçilen)", "Merkezi MQTT"],
        values: [16.1, 51.38, 613.51],
      },
    ],
    {
      x: 0.8,
      y: 1.62,
      w: 5.75,
      h: 4.15,
      barDir: "col",
      showTitle: true,
      title: "Protokol Veri Aktarım Gecikmesi (ms)",
      titleFontFace: "+mj-lt",
      titleFontSize: 15,
      titleColor: THEME.colors.dk1,
      showLegend: false,
      showValue: true,
      dataLabelPosition: "outEnd",
      dataLabelFontFace: "+mn-lt",
      dataLabelFontSize: 12,
      dataLabelColor: THEME.colors.dk1,
      catAxisLabelFontFace: "+mn-lt",
      catAxisLabelFontSize: 12,
      catAxisLabelColor: THEME.colors.dk2,
      valAxisLabelFontFace: "+mn-lt",
      valAxisLabelFontSize: 11,
      valAxisLabelColor: THEME.colors.accent5,
      valAxisMaxVal: 700,
      valGridLine: { color: THEME.colors.accent6, size: 0.5 },
      catGridLine: { style: "none" },
      chartColors: [THEME.colors.accent2],
      objectName: "eq-latency-chart",
    }
  );

  slide.addText(
    "Protokol Tercihi: UDP (16,10 ms) daha hızlı olsa da paket kaybını önleyen hata kontrolü ve güvenilir teslimat nedeniyle TCP (51,38 ms) seçilmiştir.",
    {
      x: 0.85,
      y: 5.88,
      w: 5.65,
      h: 0.78,
      fontSize: 12,
      color: C.text2,
      valign: "middle",
      margin: 0,
      isTextBox: true,
    }
  );

  // Right Top: 3 KPI Stat Cards
  const kpis = [
    { val: "0,10–0,19 sn", label: "PLUM Algılama Süresi", color: C.accent2 },
    { val: "1,24–2,88 sn", label: "Toplam Sistem Gecikmesi", color: C.accent1 },
    { val: "~2 sn Kazanç", label: "Merkezi MQTT'ye Göre", color: C.accent4 },
  ];
  kpis.forEach((k, i) => {
    const kx = 7.05 + i * 1.94;
    slide.addShape(pres.ShapeType.roundRect, {
      x: kx,
      y: 1.45,
      w: 1.82,
      h: 1.5,
      rectRadius: 0.14,
      fill: { color: C.text1 },
      line: { color: C.text1, pt: 0 },
      shadow: cardShadow(),
      objectName: `eq-kpi-${i}`,
    });
    slide.addText(k.val, {
      x: kx + 0.08,
      y: 1.65,
      w: 1.66,
      h: 0.58,
      fontSize: 18,
      bold: true,
      color: k.color,
      align: "center",
      valign: "middle",
      margin: 0,
      isTextBox: true,
    });
    slide.addText(k.label, {
      x: kx + 0.08,
      y: 2.28,
      w: 1.66,
      h: 0.55,
      fontSize: 11.5,
      color: C.background2,
      align: "center",
      valign: "top",
      margin: 0,
      isTextBox: true,
    });
  });

  // Right Bottom: Decentralized Workflow Card
  slide.addShape(pres.ShapeType.roundRect, {
    x: 7.05,
    y: 3.22,
    w: 5.68,
    h: 3.58,
    rectRadius: 0.14,
    fill: { color: C.background2 },
    line: { color: C.accent6, pt: 1 },
    shadow: cardShadow(),
    objectName: "eq-flow-card",
  });
  slide.addText("Düğüm Seviyesinde (Merkezi Olmayan) Çalışma Akışı", {
    x: 7.28,
    y: 3.4,
    w: 5.25,
    h: 0.36,
    fontSize: 15.5,
    bold: true,
    color: C.text1,
    margin: 0,
    isTextBox: true,
  });

  const eqSteps = [
    "1. MEMS + Geofon 3 eksenli P-dalgası titreşimini anında yakalar.",
    "2. Raspberry Pi 3B üzerindeki PLUM algoritması eşiği 0,10–0,19 sn'de doğrular.",
    "3. Merkezi sunucu beklenmeden ZeroTier SD-WAN + TCP ile komşu düğümlere yayın yapılır.",
    "4. Yıkıcı S-dalgası ulaşmadan önce hedef bölgelerde erken uyarı tetiklenir.",
  ];
  eqSteps.forEach((line, idx) => {
    const sy = 3.9 + idx * 0.62;
    slide.addShape(pres.ShapeType.roundRect, {
      x: 7.28,
      y: sy,
      w: 5.22,
      h: 0.52,
      rectRadius: 0.1,
      fill: { color: C.background1 },
      line: { color: C.accent6, pt: 0.75 },
      objectName: `eq-flow-step-${idx}`,
    });
    slide.addText(line, {
      x: 7.42,
      y: sy + 0.04,
      w: 4.95,
      h: 0.44,
      fontSize: 12.5,
      color: C.text2,
      valign: "middle",
      margin: 0,
      isTextBox: true,
    });
  });

  slide.addText(
    "Not: Performans bulguları 6 varsayımsal senaryo ve 60 simülasyona dayanmaktadır.",
    {
      x: 7.28,
      y: 6.42,
      w: 5.22,
      h: 0.28,
      fontSize: 10.5,
      italic: true,
      color: C.accent5,
      margin: 0,
      isTextBox: true,
    }
  );

  slide.addNotes(
    "Sol taraftaki grafikte protokol gecikmelerini görüyoruz: UDP 16,10 ms, güvenilirliği nedeniyle seçilen TCP 51,38 ms ve merkezi MQTT 613,51 ms. Veriyi sensör düğümünde işleyen PLUM yaklaşımı, merkezi mimariye kıyasla yaklaşık 2 saniyelik hayati erken uyarı avantajı sağlar."
  );
}

// ============================================================
// ARTICLE 3 SLIDE BUILDERS (ORMAN YANGINI IZLEME)
// ============================================================
function addArticle3Divider(pres, sectionTitle) {
  const C = pres.SchemeColor;
  addDividerSlide(pres, sectionTitle, {
    badge: "MAKALE 3 • ORMAN YANGINI",
    accent: C.accent3,
    title: "Ultra Düşük Güçlü IoT Orman Yangını Algılama Mimarisi",
    paperTitle:
      "Ultra-Low-Power Architecture for the Detection and Notification of Wildfires Using the Internet of Things",
    meta: [
      {
        label: "ARAŞTIRMACI & KURUM",
        value: "Tareq Khan\nEastern Michigan University, ABD",
      },
      {
        label: "YAYIN & PROTOTİP ALANI",
        value: "MDPI IoT, Cilt 4, Sayı 1 (Ocak 2023)\n130 m² orman alanı • 2,6 km uzak sunucu",
      },
      {
        label: "DOI & ANA BAŞARI",
        value: "10.3390/iot4010001\n0,36 mA sensör akımı • 225 gün pil ömrü",
      },
    ],
    notes:
      "Makale 3, elektrik ve internet altyapısının olmadığı ormanlık alanlarda uzun süre bağımsız çalışabilen, güneş enerjisi destekli altıgen topolojili bir fiziksel IoT prototipini ortaya koyar.",
  });
}

function addArticle3Setup(pres, sectionTitle) {
  const C = pres.SchemeColor;
  addSetupSlide(pres, sectionTitle, {
    title: "Makale 3: Orman Yangını Ağı — Altıgen Topoloji ve Ağaç Montajı",
    subtitle: "6 sensör düğümü + 1 merkez LTE düğümü ile 130 m² ormanlık alanda fiziksel prototip kurulumu",
    accent: C.accent3,
    imagePath: path.join(ASSETS, "wildfire_setup.jpg"),
    imageCaption:
      "Altıgen orman yerleşimi: Dış düğümler ağaç gövdesinde ~2 m yükseklikte, merkez düğüm ortada LTE bağlantılı.",
    fieldRule:
      "Düğüm kutuları yerdeki nem/hayvan temasından korunmak ve duman yükselmesini erken yakalamak için ağaç gövdesine ~2 m yükseklikte monte edilir; kontrollü test duman spreyi ve küçük alevle yapılmıştır.",
    pins: [
      { rx: 0.56, ry: 0.74 },
      { rx: 0.23, ry: 0.56 },
      { rx: 0.10, ry: 0.54 },
      { rx: 0.25, ry: 0.35 },
      { rx: 0.63, ry: 0.37 },
    ],
    steps: [
      {
        title: "Altıgen Hücre Topolojisi (6 + 1 Düğüm)",
        desc: "Orman alanı altıgen bölgelere ayrılır; merkezde 1 gateway, köşelerde 6 sensör düğümü konumlandırılır.",
      },
      {
        title: "Ağaç Gövdesine Koruyucu Kutu Montajı",
        desc: "Sensör düğümleri hava koşullarına dayanıklı kutu içinde ağaç gövdesine kayış/kelepçe ile ~2 m yüksekliğe sabitlenir.",
      },
      {
        title: "Çoklu Çevresel Sensör Dizisi",
        desc: "Duman sensörü, termistör (ani sıcaklık artışı), nem, CO₂, yağmur ve rüzgâr sensörleri kutu dışına havalandırmalı bağlanır.",
      },
      {
        title: "LoRa32u4 II (ATmega32u4) + Güneş Paneli",
        desc: "Ultra düşük güçlü mikrodenetleyici uyku modunda 0,36 mA çeker; mini güneş paneli + 2000 mAh pil uzun ömür sağlar.",
      },
      {
        title: "Merkez Düğüm ve SIM7000 LTE Bağlantısı",
        desc: "Ortadaki merkez düğüm 6 düğümden LoRa ile veriyi toplar ve SIM7000 LTE ile 2,6 km uzaktaki sunucuya iletir.",
      },
    ],
    notes:
      "Bu slaytta Tareq Khan'ın fiziksel prototipinin orman sahasında nasıl kurulduğunu görüyoruz. 130 m² alanda 6 dış sensör düğümü ve 1 merkez düğüm altıgen yerleşimle kurulmuştur. Her sensör düğümünde duman, termistör, nem, CO2, yağmur ve rüzgar sensörleri LoRa32u4 II kartına bağlıdır. Merkez düğüm ise SIM7000 LTE modülü ile veriyi 2,6 km uzaktaki sunucuya ulaştırır.",
  });
}

function addArticle3Abstract(pres, sectionTitle) {
  const C = pres.SchemeColor;
  const slide = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle });
  slide.addText("Makale 3: Grafiksel Özet — Ultra Düşük Güç ve İtfaiye Uyarı Zinciri", {
    placeholder: "title",
  });
  slide.addText(
    "2000 mAh pil ile güneş desteksiz çalışma ömrü, hücresel veri tüketimi ve uçtan uca yangın bildirim akışı",
    { placeholder: "subtitle" }
  );

  // Left: Native Bar Chart for Battery Life (days)
  slide.addShape(pres.ShapeType.roundRect, {
    x: 0.6,
    y: 1.45,
    w: 5.95,
    h: 5.35,
    rectRadius: 0.14,
    fill: { color: C.background2 },
    line: { color: C.accent6, pt: 1 },
    shadow: cardShadow(),
    objectName: "wf-chart-card",
  });

  slide.addChart(
    pres.ChartType.bar,
    [
      {
        name: "Pil Ömrü (Gün)",
        labels: ["Sensör Düğümü\n(0,36 mA)", "Merkez Düğümü\n(1,40 mA)"],
        values: [225, 59.5],
      },
    ],
    {
      x: 0.8,
      y: 1.62,
      w: 5.55,
      h: 3.65,
      barDir: "col",
      showTitle: true,
      title: "Güneş Desteksiz Pil Ömrü — 2000 mAh (Gün)",
      titleFontFace: "+mj-lt",
      titleFontSize: 15,
      titleColor: THEME.colors.dk1,
      showLegend: false,
      showValue: true,
      dataLabelPosition: "outEnd",
      dataLabelFontFace: "+mn-lt",
      dataLabelFontSize: 13,
      dataLabelColor: THEME.colors.dk1,
      catAxisLabelFontFace: "+mn-lt",
      catAxisLabelFontSize: 12,
      catAxisLabelColor: THEME.colors.dk2,
      valAxisLabelFontFace: "+mn-lt",
      valAxisLabelFontSize: 11,
      valAxisLabelColor: THEME.colors.accent5,
      valAxisMaxVal: 260,
      valGridLine: { color: THEME.colors.accent6, size: 0.5 },
      catGridLine: { style: "none" },
      chartColors: [THEME.colors.accent4],
      objectName: "wf-battery-chart",
    }
  );

  // Data usage callout strip inside left card
  slide.addShape(pres.ShapeType.roundRect, {
    x: 0.85,
    y: 5.45,
    w: 5.45,
    h: 1.12,
    rectRadius: 0.12,
    fill: { color: C.text1 },
    line: { color: C.text1, pt: 0 },
    objectName: "wf-data-usage-box",
  });
  slide.addText("Hücresel Veri Verimliliği (SIM7000 LTE)", {
    x: 1.05,
    y: 5.55,
    w: 5.05,
    h: 0.28,
    fontSize: 12,
    bold: true,
    color: C.accent2,
    margin: 0,
    isTextBox: true,
  });
  slide.addText(
    "Günlük Çevresel Veri: 1,41 kB/gün   •   Aylık Toplam: 42,3 kB/ay\nGüneş paneli desteği ile kesintisiz çok yıllık saha izleme hedeflenmiştir.",
    {
      x: 1.05,
      y: 5.88,
      w: 5.05,
      h: 0.6,
      fontSize: 12.5,
      color: C.background1,
      margin: 0,
      isTextBox: true,
    }
  );

  // Right: 5-step Wildfire Alert Chain
  slide.addShape(pres.ShapeType.roundRect, {
    x: 6.85,
    y: 1.45,
    w: 5.88,
    h: 5.35,
    rectRadius: 0.14,
    fill: { color: C.background2 },
    line: { color: C.accent6, pt: 1 },
    shadow: cardShadow(),
    objectName: "wf-chain-card",
  });
  slide.addText("Uçtan Uca Yangın Algılama ve İtfaiye Bildirim Zinciri", {
    x: 7.08,
    y: 1.65,
    w: 5.45,
    h: 0.36,
    fontSize: 15.5,
    bold: true,
    color: C.text1,
    margin: 0,
    isTextBox: true,
  });

  const chain = [
    { n: "1", t: "Duman & Ani Sıcaklık Algılama", d: "Duman sensörü veya termistör eşiği aşıldığında düğüm uykudan uyanır." },
    { n: "2", t: "LoRa Paket İletimi (Uzun Menzil)", d: "LoRa32u4 II modülü yangın alarmı ve düğüm kimliğini merkez düğüme yollar." },
    { n: "3", t: "Merkez Düğüm → SIM7000 LTE", d: "Merkez düğüm hücresel bağlantı üzerinden 2,6 km uzaktaki sunucuya bağlanır." },
    { n: "4", t: "Merkezi Sunucu & Harita İşaretleme", d: "Sunucu veriyi veritabanına kaydeder ve yangın koordinatını canlı haritada gösterir." },
    { n: "5", t: "İtfaiye Mobil Uygulama Bildirimi", d: "İtfaiye ekiplerinin akıllı telefonlarına konum bağlantılı acil bildirim düşer." },
  ];

  chain.forEach((c, i) => {
    const cy = 2.16 + i * 0.82;
    slide.addShape(pres.ShapeType.roundRect, {
      x: 7.08,
      y: cy,
      w: 5.42,
      h: 0.7,
      rectRadius: 0.1,
      fill: { color: C.background1 },
      line: { color: C.accent6, pt: 0.75 },
      objectName: `wf-chain-step-${i + 1}`,
    });
    slide.addShape(pres.ShapeType.ellipse, {
      x: 7.22,
      y: cy + 0.17,
      w: 0.36,
      h: 0.36,
      fill: { color: C.accent3 },
      line: { color: C.accent3, pt: 0 },
      objectName: `wf-chain-badge-${i + 1}`,
    });
    slide.addText(c.n, {
      x: 7.22,
      y: cy + 0.17,
      w: 0.36,
      h: 0.36,
      fontSize: 12,
      bold: true,
      color: C.background1,
      align: "center",
      valign: "middle",
      margin: 0,
      isTextBox: true,
    });
    slide.addText(c.t, {
      x: 7.68,
      y: cy + 0.07,
      w: 4.7,
      h: 0.26,
      fontSize: 13,
      bold: true,
      color: C.text1,
      margin: 0,
      isTextBox: true,
    });
    slide.addText(c.d, {
      x: 7.68,
      y: cy + 0.34,
      w: 4.7,
      h: 0.32,
      fontSize: 11.5,
      color: C.text2,
      margin: 0,
      isTextBox: true,
    });
  });

  slide.addText(
    "Sınırlılık: Gerçek orman yangını çıkarılmadan duman spreyi ve küçük alevle kontrollü test yapılmıştır.",
    {
      x: 7.08,
      y: 6.38,
      w: 5.42,
      h: 0.32,
      fontSize: 10.5,
      italic: true,
      color: C.accent5,
      margin: 0,
      isTextBox: true,
    }
  );

  slide.addNotes(
    "Makale 3'ün enerji ve veri verimliliği son derece çarpıcıdır: Sensör düğümü normal çalışma modunda yalnızca 0,36 mA çeker ve güneş paneli olmadan bile 2000 mAh pille 225 gün çalışabilir. Merkez düğümü 1,40 mA ile 59,5 gün dayanır ve aylık yalnızca 42,3 kB hücresel veri harcar."
  );
}

// ============================================================
// COVER, COMPARISON & CLOSING SLIDES
// ============================================================
function addMainCover(pres, sectionTitle, title, subtitle, pills) {
  const C = pres.SchemeColor;
  const slide = pres.addSlide({ masterName: "COVER_DARK", sectionTitle });

  addTagPill(slide, pres, "NESNELERİN İNTERNETİ • UYGULAMA", 0.75, 0.95, 3.35, C.accent1);

  slide.addText(title, {
    x: 0.75,
    y: 1.55,
    w: 11.8,
    h: 1.45,
    fontSize: 40,
    bold: true,
    color: C.background1,
    valign: "top",
    margin: 0,
    isTextBox: true,
  });

  slide.addText(subtitle, {
    x: 0.75,
    y: 3.12,
    w: 11.2,
    h: 0.7,
    fontSize: 18,
    color: C.accent6,
    margin: 0,
    isTextBox: true,
  });

  const colCount = pills.length;
  const totalW = 11.8;
  const gap = 0.35;
  const cardW = (totalW - gap * (colCount - 1)) / colCount;

  pills.forEach((p, idx) => {
    const cx = 0.75 + idx * (cardW + gap);
    slide.addShape(pres.ShapeType.roundRect, {
      x: cx,
      y: 4.35,
      w: cardW,
      h: 2.05,
      rectRadius: 0.14,
      fill: { color: C.text2 },
      line: { color: p.accent, pt: 1.5 },
      objectName: `cover-card-${idx}`,
    });
    addTagPill(slide, pres, p.tag, cx + 0.22, 4.58, 1.85, p.accent);
    slide.addText(p.heading, {
      x: cx + 0.22,
      y: 5.05,
      w: cardW - 0.44,
      h: 0.48,
      fontSize: 16,
      bold: true,
      color: C.background1,
      margin: 0,
      isTextBox: true,
    });
    slide.addText(p.desc, {
      x: cx + 0.22,
      y: 5.56,
      w: cardW - 0.44,
      h: 0.72,
      fontSize: 12.5,
      color: C.accent6,
      margin: 0,
      isTextBox: true,
    });
  });

  slide.addNotes(
    "Bu sunumda Nesnelerin İnterneti kapsamındaki afet erken uyarı makalelerinin grafiksel özetleri ve gerçekçi saha kurulum aşamaları sırasıyla sunulmaktadır."
  );
}

function addComparisonSlide(pres, sectionTitle) {
  const C = pres.SchemeColor;
  const slide = pres.addSlide({ masterName: "CONTENT_LIGHT", sectionTitle });
  slide.addText("3 Makalenin Karşılaştırmalı Grafiksel Özeti", { placeholder: "title" });
  slide.addText(
    "Kapsam, kullanılan IoT donanımları, temel yaklaşım ve elde edilen ana başarı metrikleri",
    { placeholder: "subtitle" }
  );

  const cols = [
    {
      tag: "MAKALE 1 • SEL",
      accent: C.accent1,
      stat: "44 Çalışma",
      statSub: "PRISMA Sistematik İnceleme",
      rows: [
        ["Kapsam", "Sel ve su seviyesi izleme"],
        ["Teknoloji", "Su/yağış sensörleri, MCU, kablosuz ağlar"],
        ["Problem", "Taşkınların geç fark edilmesi"],
        ["Yaklaşım", "Sistematik literatür incelemesi"],
      ],
    },
    {
      tag: "MAKALE 2 • DEPREM",
      accent: C.accent2,
      stat: "0,10–0,19 sn",
      statSub: "Düğüm İçi PLUM Algılama",
      rows: [
        ["Kapsam", "Sismik hareket algılama"],
        ["Teknoloji", "RS4D (MEMS+Geofon), RPi 3B, ZeroTier TCP"],
        ["Problem", "Merkezi işlemden kaynaklanan gecikme"],
        ["Yaklaşım", "Dağıtık algılama ve 60 simülasyon"],
      ],
    },
    {
      tag: "MAKALE 3 • YANGIN",
      accent: C.accent3,
      stat: "0,36 mA",
      statSub: "Sensör Düğümü Akım Tüketimi",
      rows: [
        ["Kapsam", "Orman yangını erken tespiti"],
        ["Teknoloji", "LoRa32u4 II, SIM7000 LTE, çoklu sensör"],
        ["Problem", "Uzak ormanlarda geç tespit & enerji"],
        ["Yaklaşım", "Düşük güç fiziksel prototip (130 m²)"],
      ],
    },
  ];

  cols.forEach((col, i) => {
    const cx = 0.6 + i * 4.12;
    const cw = 3.88;
    slide.addShape(pres.ShapeType.roundRect, {
      x: cx,
      y: 1.45,
      w: cw,
      h: 5.35,
      rectRadius: 0.14,
      fill: { color: C.background2 },
      line: { color: C.accent6, pt: 1 },
      shadow: cardShadow(),
      objectName: `cmp-col-${i}`,
    });

    addTagPill(slide, pres, col.tag, cx + 0.22, 1.65, 2.2, col.accent);

    // Big stat callout
    slide.addText(col.stat, {
      x: cx + 0.22,
      y: 2.12,
      w: cw - 0.44,
      h: 0.65,
      fontSize: 30,
      bold: true,
      color: col.accent,
      margin: 0,
      isTextBox: true,
    });
    slide.addText(col.statSub, {
      x: cx + 0.22,
      y: 2.75,
      w: cw - 0.44,
      h: 0.3,
      fontSize: 12,
      color: C.accent5,
      margin: 0,
      isTextBox: true,
    });

    col.rows.forEach((r, rIdx) => {
      const ry = 3.22 + rIdx * 0.85;
      slide.addText(r[0].toUpperCase(), {
        x: cx + 0.22,
        y: ry,
        w: cw - 0.44,
        h: 0.24,
        fontSize: 10.5,
        bold: true,
        color: C.accent5,
        margin: 0,
        isTextBox: true,
      });
      slide.addText(r[1], {
        x: cx + 0.22,
        y: ry + 0.24,
        w: cw - 0.44,
        h: 0.52,
        fontSize: 13.5,
        color: C.text1,
        valign: "top",
        margin: 0,
        isTextBox: true,
      });
    });
  });

  slide.addNotes(
    "Üç makalenin genel karşılaştırması: Sel çalışması 44 makalelik sistematik derleme, Deprem çalışması 0,10-0,19 saniyede algılama yapan dağıtık mimari, Orman Yangını çalışması ise yalnızca 0,36 mA çeken fiziksel saha prototipidir."
  );
}

function addClosingSlide(pres, sectionTitle, title, bullets) {
  const C = pres.SchemeColor;
  const slide = pres.addSlide({ masterName: "COVER_DARK", sectionTitle });

  addTagPill(slide, pres, "GENEL DEĞERLENDİRME", 0.75, 0.95, 2.55, C.accent4);

  slide.addText(title, {
    x: 0.75,
    y: 1.55,
    w: 11.8,
    h: 1.0,
    fontSize: 34,
    bold: true,
    color: C.background1,
    margin: 0,
    isTextBox: true,
  });

  bullets.forEach((b, idx) => {
    const by = 2.8 + idx * 1.15;
    slide.addShape(pres.ShapeType.roundRect, {
      x: 0.75,
      y: by,
      w: 11.8,
      h: 0.96,
      rectRadius: 0.12,
      fill: { color: C.text2 },
      line: { color: C.accent5, pt: 0.75 },
      objectName: `closing-item-${idx}`,
    });
    slide.addText(b.head, {
      x: 1.0,
      y: by + 0.12,
      w: 11.3,
      h: 0.32,
      fontSize: 15.5,
      bold: true,
      color: b.accent,
      margin: 0,
      isTextBox: true,
    });
    slide.addText(b.body, {
      x: 1.0,
      y: by + 0.46,
      w: 11.3,
      h: 0.42,
      fontSize: 13.5,
      color: C.background1,
      margin: 0,
      isTextBox: true,
    });
  });

  slide.addNotes(
    "Kapanış özetinde her üç afet erken uyarı sisteminin ortak mühendislik prensipleri ve canlı 3D Three.js web simülasyonu ile etkileşimli gösterim vurgulanır."
  );
}

async function buildAndSave(pres, fileName) {
  const outPath = path.join(OUT_DIR, fileName);
  await pres.writeFile({ fileName: outPath });
  await applyTheme(outPath, THEME);
  console.log(`Generated & themed: ${outPath}`);
}

async function main() {
  // 1) Master Combined Deck (All 3 articles in order - 12 slides)
  {
    const pres = createDeck(
      "IoT Afet Erken Uyarı Sistemleri — Grafiksel Özetler",
      "3 Makalenin Grafiksel Özetleri ve Gerçekçi Kurulum Aşamaları"
    );
    const C = pres.SchemeColor;

    pres.addSection({ title: "Giriş" });
    addMainCover(
      pres,
      "Giriş",
      "IoT Tabanlı Afet Erken Uyarı Sistemleri",
      "3 Makalenin Grafiksel Özetleri, Donanım Yerleşimi ve Gerçekçi Saha Kurulum Aşamaları",
      [
        {
          tag: "MAKALE 1 • SEL",
          accent: C.accent1,
          heading: "Sel ve Su Seviyesi İzleme",
          desc: "Pahuriray & Cerna (2025) • 44 çalışma PRISMA incelemesi, ultrasonik/yağış sensör kurulumu.",
        },
        {
          tag: "MAKALE 2 • DEPREM",
          accent: C.accent2,
          heading: "Dağıtık Deprem Erken Uyarı",
          desc: "Prasanna vd. (2022) • RS4D + RPi 3B zemin montajı, PLUM (0,10–0,19 sn) ve ZeroTier TCP.",
        },
        {
          tag: "MAKALE 3 • YANGIN",
          accent: C.accent3,
          heading: "Ultra Düşük Güçlü Yangın Ağı",
          desc: "Tareq Khan (2023) • Altıgen 6+1 LoRa/LTE orman ağı, 0,36 mA akım ve 225 gün pil ömrü.",
        },
      ]
    );
    addComparisonSlide(pres, "Giriş");

    pres.addSection({ title: "Makale 1: Sel" });
    addArticle1Divider(pres, "Makale 1: Sel");
    addArticle1Setup(pres, "Makale 1: Sel");
    addArticle1Abstract(pres, "Makale 1: Sel");

    pres.addSection({ title: "Makale 2: Deprem" });
    addArticle2Divider(pres, "Makale 2: Deprem");
    addArticle2Setup(pres, "Makale 2: Deprem");
    addArticle2Abstract(pres, "Makale 2: Deprem");

    pres.addSection({ title: "Makale 3: Orman Yangını" });
    addArticle3Divider(pres, "Makale 3: Orman Yangını");
    addArticle3Setup(pres, "Makale 3: Orman Yangını");
    addArticle3Abstract(pres, "Makale 3: Orman Yangını");

    pres.addSection({ title: "Sonuç" });
    addClosingSlide(
      pres,
      "Sonuç",
      "Ortak Mühendislik İlkeleri ve Canlı 3D Gösterim",
      [
        {
          accent: C.accent1,
          head: "1. Doğru Fiziksel Konumlandırma Hayat Kurtarır",
          body: "Sel sensöründe su yüzeyine dik kot, depremde zemin beton ankrajı, yangında ~2 m ağaç montajı ve altıgen kapsama doğruluğu belirler.",
        },
        {
          accent: C.accent2,
          head: "2. Uçta İşleme (Edge) ve Hibrit Haberleşme",
          body: "Depremde PLUM + ZeroTier TCP ile ~2 saniye gecikme kazanılırken, ormanda LoRa + SIM7000 LTE ile şebekesiz kapsama sağlanır.",
        },
        {
          accent: C.accent4,
          head: "3. Enerji Bağımsızlığı ve Canlı 3D Web Simülasyonu",
          body: "Güneş paneli + uyku modu (0,36 mA) uzun ömür sunar. Tüm 3 kurulumun etkileşimli 3D Three.js simülasyonu canlı sunucuya hazır olarak eklendi.",
        },
      ]
    );

    await buildAndSave(pres, "Uygulama_Tum_Makaleler_Omer_Yildirim.pptx");
  }

  // 2) Standalone Deck 1: Sel (4 slides)
  {
    const pres = createDeck(
      "Uygulama 1: IoT Tabanlı Sel ve Su Seviyesi İzleme",
      "Makale 1 Grafiksel Özet ve Kurulum Aşamaları"
    );
    const C = pres.SchemeColor;
    pres.addSection({ title: "Makale 1: Sel" });
    addArticle1Divider(pres, "Makale 1: Sel");
    addArticle1Setup(pres, "Makale 1: Sel");
    addArticle1Abstract(pres, "Makale 1: Sel");
    addClosingSlide(pres, "Makale 1: Sel", "Makale 1 — Kurulum Özeti ve Sonuç", [
      {
        accent: C.accent1,
        head: "Gerçekçi Saha Kurulumu",
        body: "Köprü ayağına sabitlenen direkte ultrasonik su seviyesi sensörü, yağış sensörü, IP65 pano, güneş paneli ve LoRa/GSM anten bir arada çalışır.",
      },
      {
        accent: C.accent4,
        head: "Sistematik Değerlendirme (44 Çalışma)",
        body: "Gerçek zamanlı uzaktan takip ve otomatik erken uyarı, taşkın müdahale süresini belirgin şekilde kısaltır.",
      },
      {
        accent: C.accent2,
        head: "Kritik Başarı Faktörleri",
        body: "Güvenilir kalibrasyon, kesintisiz güneş/batarya beslemesi ve uzak bölgelerde sağlam haberleşme altyapısı şarttır.",
      },
    ]);
    await buildAndSave(pres, "Uygulama_1_Omer_Yildirim.pptx");
  }

  // 3) Standalone Deck 2: Deprem (4 slides)
  {
    const pres = createDeck(
      "Uygulama 2: Düşük Maliyetli Sensörlerle Deprem Erken Uyarı",
      "Makale 2 Grafiksel Özet ve Kurulum Aşamaları"
    );
    const C = pres.SchemeColor;
    pres.addSection({ title: "Makale 2: Deprem" });
    addArticle2Divider(pres, "Makale 2: Deprem");
    addArticle2Setup(pres, "Makale 2: Deprem");
    addArticle2Abstract(pres, "Makale 2: Deprem");
    addClosingSlide(pres, "Makale 2: Deprem", "Makale 2 — Kurulum Özeti ve Sonuç", [
      {
        accent: C.accent2,
        head: "Rijit Zemin Montajı (RS4D + RPi 3B)",
        body: "Dikey geofon ve 3 eksenli MEMS ivmeölçer zemin kat beton döşemeye ankrajlanarak sismik P ve S dalgaları doğrudan ölçülür.",
      },
      {
        accent: C.accent1,
        head: "Uçta PLUM ve ZeroTier TCP Ağı",
        body: "0,10–0,19 sn algılama ve 51,38 ms TCP aktarımıyla merkezi MQTT'ye (613,51 ms) kıyasla ~2 saniye erken uyarı avantajı elde edilir.",
      },
      {
        accent: C.accent4,
        head: "Merkezi Bağımlılığın Azaltılması",
        body: "5 düğümlü eşler arası mimari tek nokta arıza riskini azaltır (6 senaryo, 60 simülasyon ile doğrulandı).",
      },
    ]);
    await buildAndSave(pres, "Uygulama_2_Omer_Yildirim.pptx");
  }

  // 4) Standalone Deck 3: Orman Yangını (4 slides)
  {
    const pres = createDeck(
      "Uygulama 3: Ultra Düşük Güçlü IoT Orman Yangını İzleme",
      "Makale 3 Grafiksel Özet ve Kurulum Aşamaları"
    );
    const C = pres.SchemeColor;
    pres.addSection({ title: "Makale 3: Orman Yangını" });
    addArticle3Divider(pres, "Makale 3: Orman Yangını");
    addArticle3Setup(pres, "Makale 3: Orman Yangını");
    addArticle3Abstract(pres, "Makale 3: Orman Yangını");
    addClosingSlide(pres, "Makale 3: Orman Yangını", "Makale 3 — Kurulum Özeti ve Sonuç", [
      {
        accent: C.accent3,
        head: "Altıgen Orman Ağı ve 2 m Ağaç Montajı",
        body: "130 m² ormanlık alanda 6 sensör düğümü (duman, termistör, CO₂, nem, rüzgâr, yağmur) ve 1 merkez LTE düğümü kurulmuştur.",
      },
      {
        accent: C.accent4,
        head: "Ultra Düşük Enerji ve Veri Tüketimi",
        body: "Sensör düğümü 0,36 mA (225 gün), merkez düğüm 1,40 mA (59,5 gün) tüketir; aylık hücresel veri yalnızca 42,3 kB'tır.",
      },
      {
        accent: C.accent1,
        head: "Otomatik Harita ve İtfaiye Bildirimi",
        body: "LoRa + SIM7000 LTE üzerinden 2,6 km uzaktaki sunucuya iletilen alarm, itfaiye ekiplerinin telefonlarına konumla birlikte ulaşır.",
      },
    ]);
    await buildAndSave(pres, "Uygulama_3_Omer_Yildirim.pptx");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
