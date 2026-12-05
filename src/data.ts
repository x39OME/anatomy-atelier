import type { OrganId } from "./organs";

export type Lang = "ar" | "en";

export interface OrganText {
  name: string;
  system: string;
  tagline: string;
  desc: string;
  facts: { size: string; weight: string; location: string; function: string; blood: string };
  medical: string;
  fun: string;
  conditions: string[];
  hotspots?: Record<string, { label: string; detail: string }>;
}

export interface OrganMeta {
  id: OrganId;
  accent: string;
  sci: string;
  /** Marker positions on the body silhouette (viewBox 0 0 100 210). */
  dots: [number, number][];
  section: { axis: "x" | "y" | "z"; depth: number };
}

export const organMeta: OrganMeta[] = [
  { id: "heart", accent: "#ef6f6c", sci: "Cor", dots: [[55, 66]], section: { axis: "z", depth: -0.1 } },
  { id: "brain", accent: "#e59ab0", sci: "Encephalon", dots: [[50, 15]], section: { axis: "x", depth: 0 } },
  { id: "lungs", accent: "#f0a29a", sci: "Pulmones", dots: [[42, 62], [58, 62]], section: { axis: "z", depth: 0 } },
  { id: "eyeball", accent: "#6fb3c8", sci: "Oculus", dots: [[56, 15]], section: { axis: "x", depth: 0 } },
  { id: "kidneys", accent: "#d9695f", sci: "Renes", dots: [[41, 97], [59, 99]], section: { axis: "z", depth: 0 } },
  { id: "stomach", accent: "#e5a380", sci: "Gaster", dots: [[56, 86]], section: { axis: "z", depth: 0 } },
  { id: "liver", accent: "#b86858", sci: "Hepar", dots: [[44, 84]], section: { axis: "z", depth: 0 } },
  { id: "intestine", accent: "#d78b77", sci: "Intestinum", dots: [[50, 106]], section: { axis: "z", depth: 0 } },
  { id: "pancreas", accent: "#c69a5e", sci: "Pancreas", dots: [[52, 92]], section: { axis: "z", depth: 0 } },
  { id: "skin", accent: "#c99277", sci: "Cutis", dots: [[50, 60], [30, 100], [70, 100], [50, 150]], section: { axis: "x", depth: 0 } },
];

export const content: Record<Lang, Partial<Record<OrganId, OrganText>>> = {
  ar: {
    heart: {
      name: "القلب",
      system: "الجهاز الدوراني",
      tagline: "المضخّة التي لا تتعب",
      desc: "عضو عضلي مجوّف بحجم قبضة اليد، يضخ الدم في أرجاء الجسم فيوصل الأكسجين والغذاء إلى كل خلية، ويعيد الفضلات لتُطرح.",
      facts: {
        size: "بحجم قبضة اليد (نحو 12 × 9 سم)",
        weight: "250–350 غرام",
        location: "وسط الصدر خلف عظمة القص، مائل قليلاً إلى اليسار",
        function: "ضخ الدم إلى الرئتين وإلى الجسم",
        blood: "الشريانان التاجيان الأيمن والأيسر",
      },
      medical: "تنظّم عقدة كهربائية صغيرة (العقدة الجيبية الأذينية) كل نبضة، وانسداد الشرايين التاجية هو السبب الرئيس للنوبة القلبية.",
      fun: "ينبض نحو 100 ألف مرة يومياً، أي ما يقارب 2.5 مليار نبضة في عمر متوسط، وتبدأ نبضاته قبل ولادتك بشهور طويلة.",
      conditions: ["مرض الشريان التاجي", "اضطراب نظم القلب", "قصور القلب", "أمراض الصمامات", "اعتلال عضلة القلب", "التهاب عضلة القلب"],
    },
    brain: {
      name: "الدماغ",
      system: "الجهاز العصبي المركزي",
      tagline: "مركز القيادة",
      desc: "العضو الذي يتحكم في التفكير والذاكرة والإحساس والحركة، وفي معظم الوظائف الحيوية للجسم.",
      facts: {
        size: "نحو 15 سم طولاً",
        weight: "1.3–1.4 كغم",
        location: "داخل الجمجمة، محميّ بالسحايا والسائل الدماغي الشوكي",
        function: "التفكير والإحساس وتنسيق الحركة وتنظيم الجسم",
        blood: "الشريانان السباتيان الباطنان والشريانان الفقريان",
      },
      medical: "يستهلك نحو 20% من أكسجين الجسم رغم أنه يمثل 2% من وزنه، وتبدأ خلاياه بالتلف خلال دقائق من انقطاع الدم كما في السكتة الدماغية.",
      fun: "يحتوي على نحو 86 مليار خلية عصبية، ويعمل بطاقة تقارب 20 واطاً فقط، أقل من مصباح منزلي.",
      conditions: ["السكتة الدماغية", "الصرع", "مرض ألزهايمر", "مرض باركنسون", "الصداع النصفي", "أورام الدماغ"],
    },
    lungs: {
      name: "الرئتان",
      system: "الجهاز التنفسي",
      tagline: "نَفَس الحياة",
      desc: "عضوان إسفنجيان يتبادلان الغازات مع الدم: يدخل الأكسجين إليه ويخرج ثاني أكسيد الكربون منه.",
      facts: {
        size: "نحو 25 سم ارتفاعاً، واليمنى أكبر من اليسرى",
        weight: "نحو 1.3 كغم للرئتين معاً",
        location: "في تجويف الصدر على جانبي القلب داخل القفص الصدري",
        function: "تبادل الغازات (التنفس)",
        blood: "الشريانان الرئويان للتبادل، والشرايين القصبية لتغذية النسيج",
      },
      medical: "للرئة اليمنى ثلاثة فصوص ولليسرى فصان لإفساح المكان للقلب، ويبلغ سطحها الداخلي للتبادل نحو 70 متراً مربعاً.",
      fun: "تحتوي على 300–500 مليون حويصلة هوائية، وتتسع الرئتان لنحو ستة لترات من الهواء عند أقصى شهيق.",
      conditions: ["الربو", "مرض الانسداد الرئوي المزمن", "الالتهاب الرئوي", "السل", "سرطان الرئة", "الانصمام الرئوي"],
    },
    eyeball: {
      name: "العين",
      system: "الجهاز البصري",
      tagline: "نافذتك على العالم",
      desc: "عضو كروي يلتقط الضوء ويحوّله إلى إشارات عصبية يفسّرها الدماغ على شكل صور.",
      facts: {
        size: "نحو 2.4 سم قطراً",
        weight: "نحو 7.5 غرام",
        location: "في الحجاج، وهو تجويف عظمي في الجمجمة",
        function: "استقبال الضوء وتكوين الصورة",
        blood: "الشريان العيني، فرع من السباتي الباطن",
      },
      medical: "تتكوّن الصورة على الشبكية مقلوبة ثم يعدّلها الدماغ، ومن أكثر أسباب فقدان البصر الساد (الماء الأبيض) والزرق (الماء الأزرق).",
      fun: "تحتوي الشبكية على نحو 120 مليون مستقبِل عصوي للضوء الخافت و6 ملايين مخروطي للألوان.",
      conditions: ["قصر النظر", "طول النظر", "الساد", "الزرق", "اعتلال الشبكية السكري", "انفصال الشبكية"],
    },
    kidneys: {
      name: "الكليتان",
      system: "الجهاز البولي",
      tagline: "المصفاة الصامتة",
      desc: "عضوان على شكل حبة الفاصولياء، تصفّيان الدم من الفضلات والماء الزائد وتنتجان البول.",
      facts: {
        size: "نحو 11 سم طولاً للواحدة",
        weight: "120–170 غراماً للواحدة",
        location: "أعلى البطن خلف الصفاق، على جانبي العمود الفقري",
        function: "ترشيح الدم وتنظيم الماء والأملاح وضغط الدم",
        blood: "الشريانان الكلويان من الأبهر البطني",
      },
      medical: "ترشّح الكليتان نحو 180 لتراً من الدم يومياً لتُخرجا 1–2 لتر من البول، ويستطيع الإنسان أن يعيش بكلية سليمة واحدة.",
      fun: "تستقبل الكليتان نحو 20–25% من نتاج القلب رغم أن وزنهما أقل من 1% من وزن الجسم.",
      conditions: ["الحصى الكلوية", "القصور الكلوي المزمن", "التهاب الكلية", "التهاب المسالك البولية", "الكلية متعددة الكيسات", "ارتفاع ضغط الدم"],
    },
    stomach: {
      name: "المعدة",
      system: "الجهاز الهضمي",
      tagline: "مطحنة الجسم",
      desc: "كيس عضلي مرن يخزّن الطعام ويمزجه بالعصارة الحمضية والإنزيمات ليبدأ هضم البروتينات.",
      facts: {
        size: "تتسع لنحو 1–1.5 لتر",
        weight: "نحو 150 غراماً وهي فارغة",
        location: "أعلى البطن إلى يسار الوسط، تحت الحجاب الحاجز",
        function: "تخزين الطعام وهضمه هضماً أولياً",
        blood: "فروع الجذع الزلاقي (المعدية والطحالية والكبدية)",
      },
      medical: "تفرز بطانتها حمض الهيدروكلوريك ومخاطاً يحميها من هضم نفسها، وجرثومة الملوية البوابية سبب شائع لقرحة المعدة.",
      fun: "تتجدد بطانة المعدة كل 3–5 أيام تقريباً، وتنقبض جدرانها موجةً بعد موجة كما ترى في النموذج.",
      conditions: ["القرحة الهضمية", "التهاب المعدة", "الارتجاع المريئي", "عدوى الملوية البوابية", "سرطان المعدة", "شلل المعدة"],
      hotspots: {
        esophagus: { label: "المريء", detail: "ينقل الطعام من الفم إلى المعدة بانقباضات متتابعة." },
        fundus: { label: "القاع", detail: "الجزء العلوي المنتفخ، يخزّن الطعام والغازات." },
        body: { label: "الجسم", detail: "الجزء الأكبر، يفرز الحمض والإنزيمات ويمزج الطعام." },
        antrum: { label: "الغار", detail: "يطحن الطعام ويدفعه نحو البواب." },
        pylorus: { label: "البواب", detail: "صمام عضلي يتحكم بخروج الطعام إلى الاثني عشر." },
        rugae: { label: "الثنيات المخاطية", detail: "طيّات داخلية تسمح للمعدة بالتمدد عند امتلائها." },
      },
    },
  },
  en: {
    heart: {
      name: "Heart",
      system: "Cardiovascular system",
      tagline: "The tireless pump",
      desc: "A fist-sized muscular organ that pumps blood around the body, delivering oxygen and nutrients to every cell and carrying waste away.",
      facts: {
        size: "About the size of a fist (12 × 9 cm)",
        weight: "250–350 g",
        location: "Centre of the chest behind the sternum, tilted to the left",
        function: "Pumps blood to the lungs and the body",
        blood: "Right and left coronary arteries",
      },
      medical: "A tiny electrical node (the sinoatrial node) sets every beat; a blocked coronary artery is the leading cause of heart attack.",
      fun: "It beats about 100,000 times a day — roughly 2.5 billion beats in an average lifetime — and starts months before you are born.",
      conditions: ["Coronary artery disease", "Arrhythmia", "Heart failure", "Valve disease", "Cardiomyopathy", "Myocarditis"],
    },
    brain: {
      name: "Brain",
      system: "Central nervous system",
      tagline: "Command centre",
      desc: "The organ that governs thought, memory, sensation and movement, and regulates most of the body's vital functions.",
      facts: {
        size: "About 15 cm long",
        weight: "1.3–1.4 kg",
        location: "Inside the skull, cushioned by the meninges and cerebrospinal fluid",
        function: "Thinking, sensing, coordinating movement, regulating the body",
        blood: "Internal carotid and vertebral arteries",
      },
      medical: "It uses about 20% of the body's oxygen while making up 2% of its weight; cells begin to die within minutes of lost blood flow, as in a stroke.",
      fun: "It holds roughly 86 billion neurons and runs on about 20 watts — less than a household light bulb.",
      conditions: ["Stroke", "Epilepsy", "Alzheimer's disease", "Parkinson's disease", "Migraine", "Brain tumours"],
    },
    lungs: {
      name: "Lungs",
      system: "Respiratory system",
      tagline: "The breath of life",
      desc: "Two spongy organs that exchange gases with the blood: oxygen goes in, carbon dioxide comes out.",
      facts: {
        size: "About 25 cm tall; the right is larger than the left",
        weight: "About 1.3 kg together",
        location: "In the chest cavity on either side of the heart, within the ribcage",
        function: "Gas exchange (breathing)",
        blood: "Pulmonary arteries for exchange; bronchial arteries feed the tissue",
      },
      medical: "The right lung has three lobes and the left two, making room for the heart; the internal exchange surface is about 70 m².",
      fun: "They hold 300–500 million air sacs (alveoli) and can take in about six litres of air at full inhale.",
      conditions: ["Asthma", "COPD", "Pneumonia", "Tuberculosis", "Lung cancer", "Pulmonary embolism"],
    },
    eyeball: {
      name: "Eye",
      system: "Visual system",
      tagline: "Your window on the world",
      desc: "A spherical organ that captures light and converts it into nerve signals the brain interprets as images.",
      facts: {
        size: "About 2.4 cm across",
        weight: "About 7.5 g",
        location: "In the orbit, a bony socket of the skull",
        function: "Receiving light and forming an image",
        blood: "Ophthalmic artery, a branch of the internal carotid",
      },
      medical: "The image forms upside-down on the retina and the brain flips it; cataracts and glaucoma are leading causes of vision loss.",
      fun: "The retina holds about 120 million rods for dim light and 6 million cones for colour.",
      conditions: ["Myopia", "Hyperopia", "Cataract", "Glaucoma", "Diabetic retinopathy", "Retinal detachment"],
    },
    kidneys: {
      name: "Kidneys",
      system: "Urinary system",
      tagline: "The silent filter",
      desc: "Two bean-shaped organs that clean the blood of waste and excess water, producing urine.",
      facts: {
        size: "About 11 cm long each",
        weight: "120–170 g each",
        location: "Upper abdomen behind the peritoneum, either side of the spine",
        function: "Filtering blood; balancing water, salts and blood pressure",
        blood: "Renal arteries from the abdominal aorta",
      },
      medical: "They filter about 180 litres of blood a day to make 1–2 litres of urine, and a person can live with one healthy kidney.",
      fun: "They receive 20–25% of the heart's output while weighing less than 1% of the body.",
      conditions: ["Kidney stones", "Chronic kidney disease", "Nephritis", "Urinary tract infection", "Polycystic kidney disease", "Hypertension"],
    },
    stomach: {
      name: "Stomach",
      system: "Digestive system",
      tagline: "The body's mill",
      desc: "A flexible muscular pouch that stores food and mixes it with acid and enzymes to begin digesting protein.",
      facts: {
        size: "Holds about 1–1.5 litres",
        weight: "About 150 g when empty",
        location: "Upper abdomen, left of centre, below the diaphragm",
        function: "Storing food and starting digestion",
        blood: "Branches of the coeliac trunk (gastric, splenic, hepatic)",
      },
      medical: "Its lining secretes hydrochloric acid and a mucus coat that stops it digesting itself; H. pylori is a common cause of ulcers.",
      fun: "The stomach lining renews every 3–5 days, and its walls contract in waves — watch the model.",
      conditions: ["Peptic ulcer", "Gastritis", "Acid reflux", "H. pylori infection", "Stomach cancer", "Gastroparesis"],
      hotspots: {
        esophagus: { label: "Oesophagus", detail: "Moves food from the mouth to the stomach in rhythmic waves." },
        fundus: { label: "Fundus", detail: "The domed upper part, storing food and gas." },
        body: { label: "Body", detail: "The largest part: secretes acid and enzymes and mixes food." },
        antrum: { label: "Antrum", detail: "Grinds food and pushes it toward the pylorus." },
        pylorus: { label: "Pylorus", detail: "A muscular valve controlling release into the duodenum." },
        rugae: { label: "Rugae", detail: "Internal folds that let the stomach stretch as it fills." },
      },
    },
  },
};
