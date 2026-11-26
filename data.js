// ⚠️ ตัวเลขทดสอบทั้งหมด — แทนที่ด้วยตัวเลขจริงก่อนเผยแพร่ แล้วเปลี่ยน isTestData เป็น false
// ทุกตัวเลขต้องมาจากเอกสารขั้นที่ 4 และใส่แหล่งอ้างอิงไว้ในคอมเมนต์ข้างตัวเลข
// จำนวนเงินเขียนได้ 3 แบบ: ตัวเลข (บาท), { salaryMonths: n } = n เท่าของเงินเดือนผู้ใช้,
// หรือ { wagePct, wageCap, months } = wagePct × min(เงินเดือน, wageCap) × months (เงินทดแทนตามค่าจ้าง)
// ในช่อง covers ใช้ 'full' ได้ = จ่ายให้ทั้งหมด
const DATA = {
  isTestData: true,

  // ลิงก์ Google Form วัดผลก่อน/หลังเล่น เว้นว่างไว้ = ไม่แสดงลิงก์
  forms: { pre: '', post: '' },

  // ที่มาของตัวเลข แสดงในปุ่ม "ที่มาของตัวเลข" (url ว่าง = ตัวเลขสมมติของทีม)
  sources: [
    { label: 'ค่ารักษาป่วยนอน รพ. ฿55,000', detail: 'ค่าเฉลี่ยผู้ป่วยในต่อครั้งที่ รพ.เอกชน 54,936 บาท (สสช. ปี 2563)', url: 'https://www.thecoverage.info/news/content/2699' },
    { label: 'ค่ารักษาอุบัติเหตุ ฿60,000', detail: 'ตัวเลขสมมติของทีม ยังไม่พบค่าเฉลี่ยที่เป็นทางการ', url: '' },
    { label: 'ค่ารักษาโรคร้ายแรง ฿1,000,000', detail: 'ค่ารักษามะเร็งเริ่มหลักแสน อาจถึงหลายล้านบาทต่อราย', url: 'https://www.chubb.com/th-th/articles/personal/cost-of-cancer-treatment.html' },
    { label: 'ประกันสังคม: รักษาฟรีที่ รพ.ตามสิทธิ', detail: 'รักษามะเร็งตามแนวทาง (Protocol) ไม่มีค่าใช้จ่าย', url: 'https://www.pptvhd36.com/health/news/4318' },
    { label: 'ยานอกบัญชียาหลักต้องจ่ายเอง', detail: 'กรณีผู้ป่วยประกันสังคมที่ใช้ยานอกบัญชี', url: 'https://www.thairath.co.th/news/local/bangkok/2925901' },
    { label: 'บัตรทอง: รักษามะเร็งฟรี', detail: 'รักษาได้ที่หน่วยบริการที่มีศักยภาพทั่วประเทศ', url: 'https://www.pptvhd36.com/health/news/3095' },
    { label: 'ประกันสังคม ขาดรายได้ 50% ไม่เกิน 180 วัน/ปี', detail: 'สำนักงานประกันสังคม กรณีเจ็บป่วย', url: 'https://www.sso.go.th/wpr/phrae/service/%E0%B8%81%E0%B8%AD%E0%B8%87%E0%B8%97%E0%B8%B8%E0%B8%99%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%81%E0%B8%B1%E0%B8%99%E0%B8%AA%E0%B8%B1%E0%B8%87%E0%B8%84%E0%B8%A1_detail_detail_56_125_690/605_605' },
    { label: 'เพดานค่าจ้างประกันสังคม ฿17,500', detail: 'กฎกระทรวง มีผล 1 ม.ค. 2569', url: 'https://www.prachachat.net/sd-plus/sdplus-hr/news-1936370' },
    { label: 'ค่าจ้างวันลาป่วย 30 วัน', detail: 'พ.ร.บ.คุ้มครองแรงงาน นายจ้างจ่ายก่อน ประกันสังคมจ่ายต่อ', url: 'https://www.thaipost.net/public-relations-news/241238/' },
    { label: 'พ.ร.บ.รถ ฿30,000', detail: 'ค่ารักษาเบื้องต้น ไม่ต้องรอพิสูจน์ถูกผิด', url: 'https://www.bangkokhospital.com/th/phuket/visit/compulsory-motor-insurance-bpk' },
    { label: 'ลาออกแล้วประกันสังคมคุ้มครองต่อ 6 เดือน', detail: 'หลังจากนั้นสมัคร ม.39 เพื่อรักษาสิทธิ', url: 'https://www.bangkokbiznews.com/finance/investment/1052750' },
    { label: 'สวัสดิการบริษัทตัวอย่าง ฿20,000', detail: 'ตัวเลขสมมติของทีม ใช้เทียบกรณีไม่รู้วงเงิน', url: '' },
    { label: 'เบี้ยประกันสุขภาพ ฿1,300/เดือน', detail: 'เหมาจ่าย 1 ล้าน อายุ 21–25 ปี ปีละ 13,700–17,200 บาท', url: 'https://aiaproduct.com/aia-health-happy/' },
    { label: 'เบี้ยประกันอุบัติเหตุ ฿320/เดือน', detail: 'ค่ารักษา 100,000 บาทต่อครั้ง ปีละ 3,790 บาท', url: 'https://www.kasikornbank.com/th/personal/insure/non-life/pages/pa.aspx' },
    { label: 'เบี้ยประกันโรคร้ายแรง ฿670/เดือน', detail: 'เบี้ยเริ่มต้นของแผนที่พบ', url: 'https://www.kasikornbank.com/th/personal/Insure/life/Pages/cicashback.aspx' },
    { label: 'เบี้ยประกันชดเชยรายได้ ฿400/เดือน', detail: 'ตัวเลขสมมติของทีม', url: '' },
  ],

  // ปุ่ม "ลองด้วยข้อมูลตัวอย่าง" (ร่าง ให้ตรงกับ Persona ในเดค) cart = id ของ products
  persona: { salary: 20000, rights: 'sso', hospital: 'private', company: 'basic', companyAmount: 0, savings: 8000,
    cart: ['condo', 'food', 'travel', 'cafe'] },

  // ของในตะกร้า (รายเดือน) — ผู้ใช้แก้ราคาได้
  // icon = ชื่อไอคอน Lucide ที่มีใน sprite ของ index.html (ถ้าเพิ่มใหม่ ต้องเพิ่ม <symbol> ด้วย)
  products: [
    { id: 'condo', name: 'ค่าเช่า/ผ่อนที่พักอาศัย', icon: 'building-2', price: 8000 },
    { id: 'food', name: 'ค่าอาหาร', icon: 'utensils', price: 6000 },
    { id: 'travel', name: 'ค่าเดินทาง', icon: 'train-front', price: 3000 },
    { id: 'iphone', name: 'ผ่อนมือถือ', icon: 'smartphone', price: 4500 },
    { id: 'credit', name: 'จ่ายบัตรเครดิต', icon: 'credit-card', price: 3000 },
    { id: 'cafe', name: 'ค่ากาแฟ', icon: 'coffee', price: 2200 },
    { id: 'stream', name: 'Online subscription', icon: 'clapperboard', price: 600 },
    { id: 'japan', name: 'เก็บเงินเที่ยว', icon: 'plane', price: 3000 },
    { id: 'gym', name: 'ฟิตเนส', icon: 'dumbbell', price: 1500 },
    { id: 'parents', name: 'ให้พ่อแม่', icon: 'hand-heart', price: 3000 },
  ],

  // ค่าขนส่ง = สถานการณ์สมมติ (บิลก้อนเมื่อเกิดเรื่อง) คิดเป็นค่ารักษาที่ รพ.เอกชน แต่ละการ์ดเป็นคนละสถานการณ์
  // ไม่มีข้อมูลความถี่ของกลุ่มเป้าหมาย จึงไม่จัดลำดับว่าเรื่องไหนเกิดบ่อย
  risks: [
    // ค่าเฉลี่ยผู้ป่วยในต่อครั้งที่ รพ.เอกชน 54,936 บาท (สสช. ปี 2563): https://www.thecoverage.info/news/content/2699
    { id: 'ipd', name: 'ป่วยนอนโรงพยาบาล', icon: 'hospital', cost: 55000, desc: 'เช่น ไข้เลือดออก ไส้ติ่งอักเสบ นอน รพ.เอกชน (ค่าเฉลี่ยต่อครั้งของ รพ.เอกชน ปี 2563)' },
    // homeName/homeDesc = เมื่อผู้เล่นสลับเป็น "ล้มที่บ้าน" (พ.ร.บ.รถใช้ไม่ได้)
    { id: 'accident', name: 'มอเตอร์ไซค์ล้ม ต้องผ่าตัด', homeName: 'ล้มที่บ้าน ต้องผ่าตัด', icon: 'bone', cost: 60000,
      desc: 'ขี่มอเตอร์ไซค์ล้มเอง กระดูกหัก ต้องผ่าตัดใส่เหล็ก', homeDesc: 'ลื่นล้มในห้องน้ำ กระดูกหัก ต้องผ่าตัดใส่เหล็ก' }, // TODO แหล่งอ้างอิง: ประมาณการ ยังไม่พบค่าเฉลี่ยที่เป็นทางการ
    { id: 'ci', name: 'โรคร้ายแรง', icon: 'ribbon', cost: 1000000, desc: 'เช่น มะเร็ง ต้องรักษาต่อเนื่องหลายปี' },
    // ค่ารักษามะเร็ง "เริ่มหลักแสน อาจถึงหลายล้านบาทต่อราย": https://www.chubb.com/th-th/articles/personal/cost-of-cancer-treatment.html
    { id: 'income', name: 'ขาดรายได้', icon: 'trending-down', cost: { salaryMonths: 12 }, desc: 'ป่วยหนักหรือบาดเจ็บ ต้องหยุดงาน 1 ปี รายได้หายไปทั้งก้อน (คิด 12 เท่าของเงินเดือน)' },
  ],

  // ส่วนลด = สิ่งที่ช่วยจ่ายค่าขนส่ง  kind: rights | company | insurance
  // rights = สิทธิรักษาหลัก (id ตรงกับคำตอบในหน้าแรก) ค่ารักษาที่ รพ.ตามสิทธิ = 'full'
  // ถ้าผู้ใช้เลือก รพ.เอกชน ค่ารักษาไม่ได้เลย เหลือแค่ income
  // ม.33 ขาดรายได้จากเจ็บป่วย: 50% ของค่าจ้าง ไม่เกิน 90 วัน/ครั้ง และ 180 วัน/ปี (= 6 เดือน)
  //   https://www.sso.go.th/wpr/phrae/service/%E0%B8%81%E0%B8%AD%E0%B8%87%E0%B8%97%E0%B8%B8%E0%B8%99%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%81%E0%B8%B1%E0%B8%99%E0%B8%AA%E0%B8%B1%E0%B8%87%E0%B8%84%E0%B8%A1_detail_detail_56_125_690/605_605
  // เพดานค่าจ้าง 17,500 บาท ตั้งแต่ 1 ม.ค. 2569 (กฎกระทรวง ราชกิจจาฯ 11 ธ.ค. 2568): https://www.prachachat.net/sd-plus/sdplus-hr/news-1936370
  // ทุพพลภาพรุนแรงได้ 50% ของค่าจ้างตลอดชีวิต แต่เกมคิดแค่กรณีป่วยหยุดงาน 1 ปี จึงใช้ 6 เดือน
  discounts: [
    // law = ได้ตามกฎหมาย ไม่ต้องซื้อ ใช้ก่อนโค้ดอื่น
    // พ.ร.บ.รถ จ่ายค่ารักษาเบื้องต้นไม่เกิน 30,000 บาท ไม่ต้องรอพิสูจน์ถูกผิด (ถ้าไม่ใช่ฝ่ายผิด ได้ถึง 80,000):
    //   https://www.bangkokhospital.com/th/phuket/visit/compulsory-motor-insurance-bpk
    { id: 'prb', kind: 'law', road: true, name: 'พ.ร.บ.รถ', icon: 'id-card', premium: 0,
      covers: { accident: 30000 }, notes: { accident: 'ค่ารักษาเบื้องต้นไม่เกิน 30,000 ไม่ต้องรอพิสูจน์ถูกผิด' } },
    // ลาป่วยได้ค่าจ้างไม่เกิน 30 วันทำงานต่อปี (พ.ร.บ.คุ้มครองแรงงาน ม.32, ม.57) ประกันสังคมจ่ายต่อหลังจากนั้น
    //   https://www.thaipost.net/public-relations-news/241238/
    { id: 'sickpay', kind: 'law', rights: 'sso', employer: true, name: 'ค่าจ้างวันลาป่วย 30 วัน (นายจ้างจ่าย)', icon: 'building-2', premium: 0,
      covers: { income: { salaryMonths: 1 } }, notes: { income: 'พ.ร.บ.คุ้มครองแรงงาน ลาป่วยได้ค่าจ้างไม่เกิน 30 วัน/ปี' } },
    { id: 'sso', kind: 'rights', name: 'ประกันสังคม ม.33', icon: 'id-card', premium: 0,
      covers: { ipd: 'full', accident: 'full', ci: 'full', income: { wagePct: 0.5, wageCap: 17500, months: 6 } },
      // รักษามะเร็งตามแนวทาง (Protocol) ฟรี แต่ยานอกบัญชียาหลักต้องจ่ายเอง: https://www.thairath.co.th/news/local/bangkok/2925901
      notes: { ci: 'รักษาตามแนวทางฟรี แต่ยานอกบัญชียาหลักต้องจ่ายเอง', income: '50% ของค่าจ้าง (เพดาน 17,500) ไม่เกิน 180 วัน/ปี · กฎปี 2569' } },
    // บัตรทองรักษามะเร็งฟรีที่หน่วยบริการที่มีศักยภาพ: https://www.pptvhd36.com/health/news/3095
    { id: 'gold', kind: 'rights', name: 'บัตรทอง', icon: 'id-card', premium: 0,
      covers: { ipd: 'full', accident: 'full', ci: 'full' }, notes: { ci: 'รักษาตามแนวทางฟรี แต่ยานอกบัญชียาหลักต้องจ่ายเอง' } },
    // "มี แต่ไม่รู้วงเงิน" ไม่หักให้ (ไม่อยากให้ผู้เล่นจำตัวเลขสมมติเป็นสิทธิจริง) แสดง covers นี้เป็นตัวอย่างเทียบสองกรณีแทน
    // "รู้วงเงิน" ใช้วงเงินที่ผู้เล่นกรอกแทนทั้ง 2 ช่อง
    { id: 'company', kind: 'company', name: 'สวัสดิการบริษัท', icon: 'building-2', premium: 0,
      covers: { ipd: 20000, accident: 20000 } }, // TODO แหล่งอ้างอิง: ตัวอย่างวงเงิน
    { id: 'health', kind: 'insurance', name: 'ประกันสุขภาพ', icon: 'heart-pulse', premium: 1300,
      covers: { ipd: 1000000, accident: 1000000, ci: 1000000 } }, // เหมาจ่ายผู้ป่วยในจ่ายค่ารักษามะเร็งด้วย; เหมาจ่าย 1 ล้าน อายุ 21–25 ปีละ 13,700–17,200 บาท: https://aiaproduct.com/aia-health-happy/
    { id: 'pa', kind: 'insurance', name: 'ประกันอุบัติเหตุ (PA)', icon: 'bandage', premium: 320,
      covers: { accident: 100000 } }, // ค่ารักษา 100,000/ครั้ง ปีละ 3,790 บาท: https://www.kasikornbank.com/th/personal/insure/non-life/pages/pa.aspx
    { id: 'ciins', kind: 'insurance', name: 'ประกันโรคร้ายแรง (CI)', icon: 'ribbon', premium: 670,
      covers: { ci: 500000 } }, // เบี้ยเริ่ม 670 บาท/เดือน: https://www.kasikornbank.com/th/personal/Insure/life/Pages/cicashback.aspx
    { id: 'incomeins', kind: 'insurance', name: 'ประกันชดเชยรายได้', icon: 'briefcase', premium: 400,
      covers: { income: { salaryMonths: 6 } } }, // TODO แหล่งอ้างอิง
  ],
};
