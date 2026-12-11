/**
 * Seed content. School facts (prices, cars, meeting point, texts) come from the owner of Drive School Poti;
 * instructor profiles and demo accounts are placeholders flagged is_demo until the owner replaces them.
 * No addresses, phone numbers, people, prices or reviews are invented.
 */
type T3 = { ka: string; en: string; ru: string };
const t = (ka: string, en: string, ru: string): T3 => ({ ka, en, ru });

/** Confirmed owner settings for a new database; the seed never replaces an existing settings row. */
/** The school's verified Google Business Profile (training ground, 195 Guria St). */
export const GOOGLE_PROFILE_URL = 'https://maps.app.goo.gl/5SUGRsFDh9FmeBot5';

export const INITIAL_BUSINESS_SETTINGS = {
  brand: { name: t('Drive School Poti', 'Drive School Poti', 'Drive School Poti') },
  contact: {
    phone: '+995 557 40 54 41',
    whatsapp: '+995557405441',
    address: t(
      'გურიის ქ. 195, ფოთი (სოკარის ბენზინგასამართი სადგურის უკან)',
      '195 Guria St, Poti (behind the SOCAR petrol station)',
      'ул. Гурии, 195, Поти (за заправкой SOCAR)',
    ),
    city: t('ფოთი', 'Poti', 'Поти'),
    mapUrl: GOOGLE_PROFILE_URL,
    googleReviewUrl: 'https://g.page/r/CWtfR0Fo80UUEAI/review',
    workingHours: t('ყოველდღე, 08:00–20:00', 'Every day, 8:00–20:00', 'Ежедневно, 8:00–20:00'),
  },
  social: { instagram: 'https://www.instagram.com/driveschoolpoti/' },
  theory: { enabled: false },
  payments: { onSite: true, online: false, depositEnabled: false, giftCertificates: false },
  site: { demoMode: false, showInstructors: false },
};

export const SERVICES = [
  {
    key: 'stage1',
    slug: 'stage-1',
    location_kind: 'closed_course',
    is_mock_exam: false,
    unit: 'hour',
    name: t('მოედანი', 'Training ground', 'Площадка'),
    short: t(
      'ვარჯიში დახურულ სასწავლო მოედანზე: დაძვრა, მანევრები, პარკირება.',
      'Practice on a closed training ground: starting, manoeuvres, parking.',
      'Практика на закрытой учебной площадке: трогание, манёвры, парковка.',
    ),
    description: t(
      'ვარჯიში ტარდება დახურულ სასწავლო მოედანზე, სადაც საგზაო მოძრაობა არ არის. ინსტრუქტორთან ერთად ივარჯიშებთ დაძვრასა და გაჩერებაზე, საჭის მართვაზე, უკუსვლაზე, აღმართზე დაძვრასა და პარკირებაზე — თქვენთვის კომფორტული ტემპით. გადახდა საათობრივია.',
      'Lessons take place on a closed training ground with no traffic. Together with your instructor you practise starting and stopping, steering, reversing, hill starts and parking — at a pace that is comfortable for you. Priced by the hour.',
      'Занятия проходят на закрытой учебной площадке без движения транспорта. Вместе с инструктором вы отрабатываете трогание и остановку, работу рулём, движение задним ходом, трогание на подъёме и парковку — в комфортном для вас темпе. Оплата почасовая.',
    ),
  },
  {
    key: 'stage2',
    slug: 'stage-2',
    location_kind: 'city',
    is_mock_exam: false,
    unit: 'route',
    name: t('ქალაქი', 'City', 'Город'),
    short: t(
      "მართვის პრაქტიკა ფოთში — აირჩიეთ 1–4 მარშრუტი.",
      "Driving practice in Poti — choose 1–4 routes.",
      "Практика вождения в Поти — выберите 1–4 маршрута.",
    ),
    description: t(
      "ქალაქში მართავთ ინსტრუქტორთან ერთად რეალურ საგზაო მოძრაობაში. ერთი მარშრუტი — ერთი გაკვეთილი; შეგიძლიათ აირჩიოთ 1–4 მარშრუტი. რამდენიმე მარშრუტისა და მოედნის ქალაქთან ერთად დაგეგმვისთვის მოგვწერეთ WhatsApp-ზე.",
      "Drive in real city traffic with your instructor. One route is one lesson; choose 1–4 routes. To arrange several routes or combine the training ground with city practice, message us through WhatsApp.",
      "Вы ездите с инструктором в реальном городском движении. Один маршрут — одно занятие; можно выбрать 1–4 маршрута. Несколько маршрутов или площадку вместе с городом согласуйте через WhatsApp.",
    ),
  },
  {
    key: 'mock_exam',
    slug: 'mock-exam',
    location_kind: 'city',
    is_mock_exam: true,
    unit: 'lesson',
    name: t('საცდელი პრაქტიკული გამოცდა', 'Mock practical exam', 'Пробный практический экзамен'),
    short: t(
      'გამოცდის ფორმატის ვარჯიში ინსტრუქტორის დეტალური შეფასებით.',
      'Exam-format practice with a detailed instructor assessment.',
      'Тренировка в формате экзамена с подробной оценкой инструктора.',
    ),
    description: t(
      'საცდელი გამოცდა იმეორებს პრაქტიკული გამოცდის ფორმატს. ინსტრუქტორი აფიქსირებს შეცდომებს კრიტერიუმების მიხედვით და გაძლევთ საერთო შეფასებასა და რეკომენდაციებს. შედეგი არ არის ოფიციალური სახელმწიფო გამოცდის შედეგი.',
      'The mock exam follows the format of the practical exam. Your instructor records mistakes against set criteria and gives you an overall assessment and recommendations. The result is not an official government examination result.',
      'Пробный экзамен повторяет формат практического экзамена. Инструктор фиксирует ошибки по критериям и даёт общую оценку и рекомендации. Результат не является официальным результатом государственного экзамена.',
    ),
  },
] as const;

/**
 * Prices in tetri (1 ₾ = 100 tetri); training ground and city prices are the school's own, the mock exam price is a
 * placeholder (the school does not offer mock exams yet: production deactivates the service, local seeds keep it for tests).
 */
export const DURATIONS: Record<string, { minutes: number; price: number }[]> = {
  // Prices provided by the school: training ground 45 ₾ per hour, city 40 ₾ per route.
  stage1: [{ minutes: 60, price: 4500 }],
  // One city route is booked as 30 minutes for now (4 routes ≈ 2 hours, owner's estimate).
  stage2: [{ minutes: 30, price: 4000 }],
  mock_exam: [{ minutes: 60, price: 7000 }],
}

export const LOCATIONS = [
  {
    slug: 'training-ground',
    kind: 'closed_course',
    capacity: 2,
    name: t('სასწავლო მოედანი', 'Training ground', 'Учебная площадка'),
    address: t('გურიის ქ. 195, ფოთი (სოკარის ბენზინგასამართი სადგურის უკან)', '195 Guria St, Poti (behind the SOCAR petrol station)', 'ул. Гурии, 195, Поти (за заправкой SOCAR)'),
    mapUrl: GOOGLE_PROFILE_URL,
    description: t(
      'დაძვრა, მანევრები, უკუსვლა და პარკირება — საგზაო მოძრაობის გარეშე.',
      'Starting, manoeuvres, reversing and parking — away from traffic.',
      'Трогание, манёвры, задний ход и парковка — без городского движения.',
    ),
  },
  {
    slug: 'city-meeting-point',
    kind: 'city',
    capacity: 3,
    name: t('შეხვედრის ადგილი — მომსახურების სააგენტო', 'Meeting point — Service Agency', 'Место встречи — Агентство услуг'),
    // Poti office of the MIA Service Agency, as published on sa.gov.ge.
    address: t('ჭავჭავაძის ქ. 146, ფოთი (შსს მომსახურების სააგენტო)', '146 Chavchavadze St, Poti (MIA Service Agency)', 'ул. Чавчавадзе, 146, Поти (Агентство услуг МВД)'),
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('მომსახურების სააგენტო, ჭავჭავაძის ქუჩა 146, ფოთი'),
    description: t(
      'ქალაქის გაკვეთილები იწყება შსს მომსახურების სააგენტოს ფოთის განყოფილებასთან.',
      'City lessons start at the Poti office of the MIA Service Agency.',
      'Занятия в городе начинаются у отделения Агентства услуг МВД в Поти.',
    ),
  },
] as const;

export const SERVICE_LOCATIONS: Record<string, string[]> = {
  stage1: ['training-ground'],
  stage2: ['city-meeting-point'],
  mock_exam: ['city-meeting-point'],
};

export const VEHICLES = [
  {
    code: '001',
    slug: 'skoda-octavia-001',
    brand: 'Škoda',
    model: 'Octavia',
    year: 2009,
    transmission: 'manual',
    render_shape: 'liftback',
    color_hex: '#d8dadd',
    fuel_type: 'petrol',
    priority: 10,
    calendar_color: '#2f6fd6',
    description: t(
      'მექანიკური გადაცემათა კოლოფი — იდეალურია მათთვის, ვინც მექანიკაზე სწავლობს.',
      'Manual transmission — ideal for learning to drive a manual.',
      'Механическая коробка передач — для тех, кто учится на механике.',
    ),
  },
  {
    code: '002',
    slug: 'volkswagen-jetta-002',
    brand: 'Volkswagen',
    model: 'Jetta',
    year: 2015,
    transmission: 'automatic',
    render_shape: 'sedan',
    color_hex: '#2b2e33',
    fuel_type: 'petrol',
    priority: 20,
    calendar_color: '#0f9d76',
    description: t(
      'ავტომატური გადაცემათა კოლოფი — კომფორტული სწავლა ქალაქში.',
      'Automatic transmission — comfortable learning in the city.',
      'Автоматическая коробка передач — комфортное обучение в городе.',
    ),
  },
  {
    code: '003',
    slug: 'volkswagen-jetta-003',
    // Retired: the school runs one Jetta. Kept (inactive) so the seeded fleet matches production.
    active: false,
    brand: 'Volkswagen',
    model: 'Jetta',
    year: 2015,
    transmission: 'automatic',
    render_shape: 'sedan',
    color_hex: '#f1f1ef',
    fuel_type: 'petrol',
    priority: 30,
    calendar_color: '#c26a1b',
    description: t(
      'ავტომატური გადაცემათა კოლოფი — კომფორტული სწავლა ქალაქში.',
      'Automatic transmission — comfortable learning in the city.',
      'Автоматическая коробка передач — комфортное обучение в городе.',
    ),
  },
] as const;

export const INSTRUCTORS = [
  {
    slug: 'instructor-1',
    name: t('ინსტრუქტორი 1', 'Instructor 1', 'Инструктор 1'),
    transmissions: ['manual', 'automatic'],
    languages: ['ka', 'en'],
    vehicles: [
      ['001', true],
      ['002', false],
    ],
    color: '#5b6ee1',
    rate: 2000,
    schedule: [
      [1, '09:00', '18:00'],
      [2, '09:00', '18:00'],
      [3, '09:00', '18:00'],
      [4, '09:00', '18:00'],
      [5, '09:00', '18:00'],
      [6, '10:00', '16:00'],
    ],
  },
  {
    slug: 'instructor-2',
    name: t('ინსტრუქტორი 2', 'Instructor 2', 'Инструктор 2'),
    transmissions: ['automatic'],
    languages: ['ka', 'ru'],
    vehicles: [
      ['002', true],
      ['003', false],
    ],
    color: '#1aa179',
    rate: 2000,
    schedule: [
      [1, '10:00', '19:00'],
      [2, '10:00', '19:00'],
      [3, '10:00', '19:00'],
      [4, '10:00', '19:00'],
      [5, '10:00', '19:00'],
    ],
  },
  {
    slug: 'instructor-3',
    name: t('ინსტრუქტორი 3', 'Instructor 3', 'Инструктор 3'),
    transmissions: ['manual', 'automatic'],
    languages: ['ka', 'en', 'ru'],
    vehicles: [
      ['003', true],
      ['001', false],
    ],
    color: '#d0802b',
    rate: 2000,
    schedule: [
      [2, '11:00', '20:00'],
      [3, '11:00', '20:00'],
      [4, '11:00', '20:00'],
      [5, '11:00', '20:00'],
      [6, '09:00', '17:00'],
    ],
  },
] as const;

export const INSTRUCTOR_BIO = t(
  'სადემონსტრაციო პროფილი. ინსტრუქტორის სახელი, ფოტო, გამოცდილება და ენები დაემატება ადმინისტრირების პანელიდან.',
  'Demonstration profile. The instructor’s name, photo, experience and languages are added from the admin panel.',
  'Демонстрационный профиль. Имя, фото, опыт и языки инструктора добавляются в панели администратора.',
);

/** The school works every day 08:00–20:00 (weekday 1 = Monday … 7 = Sunday). */
export const BUSINESS_HOURS: [number, string, string][] = [1, 2, 3, 4, 5, 6, 7].map((wd): [number, string, string] => [wd, '08:00', '20:00']);

export const PACKAGES = [
  {
    slug: 'city-four-routes',
    service: 'stage2',
    lessons: 4,
    minutes: 30,
    price: 16000,
    validity: 180,
    demo: false,
    name: t('ქალაქი — 4 მარშრუტი', 'City — 4 routes', 'Город — 4 маршрута'),
    description: t(
      'ქალაქში 4 მარშრუტი — 160 ₾. გადახდა ნაღდი ფულით ან საბანკო გადარიცხვით, გაკვეთილის შემდეგ.',
      '4 city routes — 160 ₾. Pay in cash or by bank transfer after the lesson.',
      '4 маршрута в городе — 160 ₾. Оплата наличными или банковским переводом после занятия.',
    ),
  },
] as const

export const SKILLS: [string, T3][] = [
  ['vehicle_control', t('ავტომობილის მართვა', 'Vehicle control', 'Управление автомобилем')],
  ['starting_stopping', t('დაძვრა და გაჩერება', 'Starting and stopping', 'Трогание и остановка')],
  ['steering', t('საჭის მართვა', 'Steering', 'Работа рулём')],
  ['parking', t('პარკირება', 'Parking', 'Парковка')],
  ['reversing', t('უკუსვლით მოძრაობა', 'Reverse driving', 'Движение задним ходом')],
  ['hill_starts', t('აღმართზე დაძვრა', 'Hill starts', 'Трогание на подъёме')],
  ['mirrors', t('სარკეების გამოყენება', 'Mirror usage', 'Использование зеркал')],
  ['lane_positioning', t('სავალ ზოლში პოზიცია', 'Lane positioning', 'Положение в полосе')],
  ['lane_changing', t('ზოლის შეცვლა', 'Lane changing', 'Перестроение')],
  ['roundabouts', t('წრიული მოძრაობა', 'Roundabouts', 'Круговое движение')],
  ['intersections', t('გზაჯვარედინები', 'Intersections', 'Перекрёстки')],
  ['road_awareness', t('საგზაო სიტუაციის აღქმა', 'Road awareness', 'Восприятие дорожной обстановки')],
  ['urban_driving', t('ქალაქში მართვა', 'Urban driving', 'Вождение в городе')],
  ['confidence', t('თავდაჯერებულობა საჭესთან', 'Driving confidence', 'Уверенность за рулём')],
  ['overall_readiness', t('საერთო პრაქტიკული მზადყოფნა', 'Overall practical readiness', 'Общая практическая готовность')],
];

export const MOCK_CRITERIA: [string, 'minor' | 'major' | 'critical', T3][] = [
  ['preparation', 'minor', t('მომზადება მოძრაობისთვის (სავარძელი, სარკეები, ღვედი)', 'Pre-drive checks (seat, mirrors, seatbelt)', 'Подготовка к движению (сиденье, зеркала, ремень)')],
  ['signaling', 'minor', t('მიმართულების მაჩვენებლის გამოყენება', 'Use of turn signals', 'Использование указателей поворота')],
  ['mirror_checks', 'minor', t('სარკეებით დაკვირვება', 'Mirror checks', 'Контроль через зеркала')],
  ['parking_manoeuvre', 'minor', t('პარკირების მანევრი', 'Parking manoeuvre', 'Парковочный манёвр')],
  ['reversing_manoeuvre', 'minor', t('უკუსვლის მანევრი', 'Reversing manoeuvre', 'Манёвр задним ходом')],
  ['hill_start', 'minor', t('აღმართზე დაძვრა', 'Hill start', 'Трогание на подъёме')],
  ['speed_control', 'major', t('სიჩქარის კონტროლი', 'Speed control', 'Контроль скорости')],
  ['lane_discipline', 'major', t('სავალი ზოლის დაცვა', 'Lane discipline', 'Соблюдение полосы движения')],
  ['stop_line', 'major', t('გაჩერება გაჩერების ხაზთან', 'Stopping at stop lines', 'Остановка у стоп-линии')],
  ['road_signs', 'major', t('საგზაო ნიშნები და მონიშვნა', 'Road signs and markings', 'Дорожные знаки и разметка')],
  ['yielding', 'critical', t('გზის დათმობა', 'Giving way', 'Предоставление преимущества')],
  ['traffic_lights', 'critical', t('შუქნიშნის სიგნალები', 'Traffic lights', 'Сигналы светофора')],
  ['pedestrians', 'critical', t('ქვეითთა უსაფრთხოება', 'Pedestrian safety', 'Безопасность пешеходов')],
  ['intervention', 'critical', t('ქმედება, რომელმაც ინსტრუქტორის ჩარევა მოითხოვა', 'Action requiring instructor intervention', 'Действие, потребовавшее вмешательства инструктора')],
];

export const EXPENSE_CATEGORIES: [string, boolean, T3][] = [
  ['fuel', true, t('საწვავი', 'Fuel', 'Топливо')],
  ['maintenance', true, t('ტექმომსახურება', 'Maintenance', 'Техобслуживание')],
  ['insurance', true, t('დაზღვევა', 'Insurance', 'Страхование')],
  ['instructor_compensation', false, t('ინსტრუქტორების ანაზღაურება', 'Instructor compensation', 'Оплата инструкторов')],
  ['advertising', false, t('რეკლამა', 'Advertising', 'Реклама')],
  ['rent', false, t('იჯარა', 'Rent', 'Аренда')],
  ['utilities', false, t('კომუნალური ხარჯები', 'Utilities', 'Коммунальные расходы')],
  ['other', false, t('სხვა', 'Other', 'Прочее')],
];

export const FAQS: [T3, T3][] = [
  [
    t('როგორ ჩავეწერო?', 'How do I sign up?', 'Как записаться?'),
    t(
      'ჩაწერისთვის ანგარიშის შექმნა საჭირო არ არის. მოგვწერეთ WhatsApp-ზე ან აირჩიეთ კოლოფი და პრაქტიკის ტიპი, შემდეგ დაჯავშნეთ დრო კალენდარში. ასევე შეგიძლიათ დაგვირეკოთ.',
      'No account is needed to book. Message us on WhatsApp, or choose your gearbox and practice type and pick a time in the calendar. You can also call us.',
      'Для записи аккаунт не нужен. Напишите в WhatsApp или выберите коробку и вид практики, затем удобное время в календаре. Можно и позвонить.',
    ),
  ],
  [
    t('რა განსხვავებაა მოედანსა და ქალაქს შორის?', 'What is the difference between the training ground and the city?', 'Чем отличаются площадка и город?'),
    t(
      "მოედანზე ვარჯიში ტარდება დახურულ სასწავლო მოედანზე: საბაზისო უნარები, მანევრები და პარკირება, გადახდა საათობრივია. ქალაქში მართავთ რეალურ საგზაო მოძრაობაში მარშრუტების მიხედვით — შეგიძლიათ აირჩიოთ 1–4 მარშრუტი. ქალაქის გაკვეთილზე ვხვდებით მომსახურების სააგენტოსთან (ჭავჭავაძის ქ. 146).",
      "The training ground is a closed course for core skills, manoeuvres and parking, paid by the hour. In the city you drive in real traffic by route — choose 1–4 routes. City lessons start at the Service Agency (146 Chavchavadze St).",
      "Площадка — это закрытая учебная площадка: базовые навыки, манёвры и парковка, оплата почасовая. В городе вы ездите в реальном движении по маршрутам — можно выбрать 1–4 маршрута. На занятия в городе встречаемся у Агентства услуг (ул. Чавчавадзе, 146).",
    ),
  ],
  [
    t('როგორ გავაუქმო ან გადავიტანო ჯავშანი?', 'How do I cancel or reschedule?', 'Как отменить или перенести запись?'),
    t(
      'მოგვწერეთ WhatsApp-ზე ან დაგვირეკეთ რაც შეიძლება ადრე — ერთად შევარჩევთ ახალ დროს.',
      'Message us on WhatsApp or call us as early as you can — we will find a new time together.',
      'Напишите нам в WhatsApp или позвоните как можно раньше — вместе подберём новое время.',
    ),
  ],
  [
    t('როგორ ხდება გადახდა?', 'How can I pay?', 'Как можно оплатить?'),
    t(
      'გადახდა ხდება ნაღდი ფულით ან საბანკო გადარიცხვით, გაკვეთილის შემდეგ. საიტზე ონლაინ გადახდა არ ხორციელდება.',
      'You pay in cash or by bank transfer after the lesson. No payments are taken online on the website.',
      'Оплата наличными или банковским переводом после занятия. Онлайн-оплаты на сайте нет.',
    ),
  ],
  [
    t('შემიძლია ვისწავლო ავტომატიკაზე?', 'Can I learn on an automatic?', 'Можно учиться на автомате?'),
    t(
      'დიახ. ავტომატიკაზე ვასწავლით Volkswagen Jetta-ზე, მექანიკაზე — Škoda Octavia-ზე. კოლოფს ირჩევთ ჩაწერისას, მოედანზეც და ქალაქშიც.',
      'Yes. Automatic lessons are on a Volkswagen Jetta and manual lessons on a Škoda Octavia. You choose the gearbox when you sign up, for both the training ground and the city.',
      'Да. На автомате учим на Volkswagen Jetta, на механике — на Škoda Octavia. Коробку выбираете при записи — и для площадки, и для города.',
    ),
  ],
  [
    t('სად ტარდება გაკვეთილები?', 'Where do lessons take place?', 'Где проходят занятия?'),
    t(
      'მოედნის გაკვეთილები ტარდება სასწავლო მოედანზე: გურიის ქ. 195, ფოთი (სოკარის ბენზინგასამართი სადგურის უკან). ქალაქის გაკვეთილი იწყება შსს მომსახურების სააგენტოსთან, ჭავჭავაძის ქ. 146.',
      'Training-ground lessons take place at 195 Guria St, Poti (behind the SOCAR petrol station). City lessons start at the MIA Service Agency, 146 Chavchavadze St.',
      'Занятия на площадке проходят по адресу: ул. Гурии, 195, Поти (за заправкой SOCAR). Занятия в городе начинаются у Агентства услуг МВД, ул. Чавчавадзе, 146.',
    ),
  ],
  [
    t('რა ღირს მართვის პრაქტიკა?', 'How much do driving lessons cost?', 'Сколько стоит практика вождения?'),
    t(
      'მოედანი — 45 ₾ ერთი საათი. ქალაქი — 40 ₾ ერთი მარშრუტი, ან ოთხივე მარშრუტი ერთად — 160 ₾. გადახდა გაკვეთილის შემდეგ, ნაღდი ფულით ან საბანკო გადარიცხვით.',
      'Training ground — 45 ₾ per hour. City — 40 ₾ per route, or all four routes together for 160 ₾. You pay after the lesson, in cash or by bank transfer.',
      'Площадка — 45 ₾ за час. Город — 40 ₾ за маршрут или все четыре маршрута вместе — 160 ₾. Оплата после занятия, наличными или банковским переводом.',
    ),
  ],
];

export const LEGAL: Record<'terms' | 'privacy' | 'cancellation', { title: T3; body: T3 }> = {
  terms: {
    title: t('წესები და პირობები', 'Terms and conditions', 'Условия и положения'),
    body: t(
      `## 1. მომსახურება
ავტოსკოლა გთავაზობთ პრაქტიკულ მართვის გაკვეთილებს: სასწავლო მოედანზე და ქალაქში.

## 2. ჯავშანი
ჯავშანი ძალაშია დადასტურების შემდეგ. დადასტურებისას მიიღებთ ჯავშნის კოდს და მართვის უსაფრთხო ბმულს.

## 3. გადახდა
ფასები მითითებულია ლარში (₾). გადახდა ხდება ნაღდი ფულით ან საბანკო გადარიცხვით, გაკვეთილის შემდეგ. ვებგვერდზე ონლაინ გადახდა არ ხორციელდება.

## 4. პასუხისმგებლობა
გაკვეთილზე გამოცხადდით დროულად და თან იქონიეთ პირადობის დამადასტურებელი დოკუმენტი. ინსტრუქტორს უფლება აქვს შეწყვიტოს გაკვეთილი, თუ უსაფრთხოებას საფრთხე ემუქრება.`,
      `## 1. Services
The school provides practical driving lessons on the training ground and in the city.

## 2. Bookings
A booking is valid once confirmed. On confirmation you receive a booking reference and a secure management link.

## 3. Payment
Prices are in Georgian Lari (₾). Payment is made in cash or by bank transfer after the lesson. No payments are taken online on the website.

## 4. Responsibilities
Please arrive on time and bring an identity document. The instructor may stop a lesson if safety is at risk.`,
      `## 1. Услуги
Автошкола проводит практические занятия по вождению на учебной площадке и в городе.

## 2. Бронирование
Запись действительна после подтверждения. При подтверждении вы получаете код бронирования и защищённую ссылку для управления.

## 3. Оплата
Цены указаны в грузинских лари (₾). Оплата производится наличными или банковским переводом после занятия. Онлайн-оплата на сайте не принимается.

## 4. Ответственность
Приходите вовремя и имейте при себе документ, удостоверяющий личность. Инструктор вправе прервать занятие, если под угрозой безопасность.`,
    ),
  },
  privacy: {
    title: t('კონფიდენციალურობის პოლიტიკა', 'Privacy policy', 'Политика конфиденциальности'),
    body: t(
      `## რა მონაცემებს ვაგროვებთ
მხოლოდ იმას, რაც მომსახურებისთვისაა საჭირო: სახელი, ტელეფონის ნომერი, სურვილისამებრ ელ-ფოსტა, ჯავშნებისა და გადახდების ისტორია და ინსტრუქტორის შეფასებები.

## რისთვის ვიყენებთ
ჯავშნების მართვისთვის, შეხსენებებისა და შეტყობინებების გასაგზავნად, გადახდების აღრიცხვისა და თქვენი პროგრესის ჩასაწერად.

## თქვენი უფლებები
შეგიძლიათ მოითხოვოთ თქვენი მონაცემების ასლი ან წაშლა, ასევე შეცვალოთ შეტყობინებების პარამეტრები პირად კაბინეტში.

## ქუქი-ფაილები
აუცილებელ ქუქი-ფაილებს ვიყენებთ საიტის მუშაობისთვის. ანალიტიკური ქუქი-ფაილები მხოლოდ თქვენი თანხმობით აქტიურდება.`,
      `## What we collect
Only what is needed to provide the service: name, phone number, optional e-mail, booking and payment history, and instructor assessments.

## How we use it
To manage bookings, send reminders and notifications, record payments and keep track of your progress.

## Your rights
You can request a copy of your data or its deletion, and change your notification preferences in your account.

## Cookies
We use essential cookies to run the site. Analytics cookies are only enabled with your consent.`,
      `## Какие данные мы собираем
Только необходимые для оказания услуг: имя, номер телефона, по желанию e-mail, история записей и оплат, оценки инструктора.

## Как мы их используем
Для управления записями, отправки напоминаний и уведомлений, учёта оплат и отслеживания вашего прогресса.

## Ваши права
Вы можете запросить копию своих данных или их удаление, а также изменить настройки уведомлений в личном кабинете.

## Файлы cookie
Мы используем необходимые cookie для работы сайта. Аналитические cookie включаются только с вашего согласия.`,
    ),
  },
  cancellation: {
    title: t('გაუქმების პოლიტიკა', 'Cancellation policy', 'Правила отмены'),
    body: t(
      `## გაუქმება
ჯავშნის გაუქმება შესაძლებელია ონლაინ, გაკვეთილის დაწყებამდე არაუგვიანეს ავტოსკოლის მიერ დადგენილი ვადისა. ზუსტი ვადა ნაჩვენებია ჯავშნის მართვის გვერდზე.

## გადატანა
გაკვეთილის გადატანა შესაძლებელია დადგენილ ვადამდე და შეზღუდული რაოდენობით.

## გამოუცხადებლობა
თუ გაკვეთილზე არ გამოცხადდით და წინასწარ არ გააუქმეთ, გაკვეთილი შეიძლება ჩაითვალოს გამოყენებულად.

## პაკეტები
დროულად გაუქმებისას პაკეტის გაკვეთილი ბრუნდება ბალანსზე.`,
      `## Cancellation
You can cancel online up to the notice period set by the school before the lesson starts. The exact period is shown on your booking management page.

## Rescheduling
Lessons can be rescheduled before the notice period, a limited number of times.

## No-shows
If you do not attend and did not cancel in time, the lesson may be counted as used.

## Packages
When you cancel in time, the package lesson is returned to your balance.`,
      `## Отмена
Отменить запись можно онлайн не позднее срока, установленного автошколой до начала занятия. Точный срок указан на странице управления записью.

## Перенос
Перенести занятие можно до установленного срока и ограниченное число раз.

## Неявка
Если вы не пришли и не отменили запись вовремя, занятие может считаться использованным.

## Пакеты
При своевременной отмене занятие возвращается на баланс пакета.`,
    ),
  },
};

export const CONTENT: Record<string, T3> = {
  'home.hero.title': t(
    'ისწავლე მართვა ფოთში.',
    'Learn to drive in Poti.',
    'Учись водить в Поти.',
  ),
  'home.hero.subtitle': t(
    'მექანიკა და ავტომატიკა. მოედანი და ქალაქი.',
    'Manual and automatic. Training ground and city.',
    'Механика и автомат. Площадка и город.',
  ),
  'about.body': t(
      "Drive School Poti — ავტოსკოლა ფოთში. ვატარებთ პრაქტიკულ მართვის გაკვეთილებს მექანიკურ და ავტომატურ მანქანებზე: სასწავლო მოედანზე — საათობრივად, ქალაქში — მარშრუტებით.\n\nმოგვწერეთ WhatsApp-ზე, დაგვირეკეთ ან აირჩიეთ დრო კალენდარში. Instagram-ზე შეგიძლიათ ნახოთ ჩვენი გვერდი.",
      "Drive School Poti is a driving school in Poti. We teach practical driving on manual and automatic cars: on the training ground by the hour and in the city by route.\n\nMessage us through WhatsApp, call us or pick a time in the calendar. You can also visit our Instagram profile.",
      "Drive School Poti — автошкола в Поти. Мы проводим практические уроки вождения на механике и автомате: на учебной площадке — по часам, в городе — по маршрутам.\n\nНапишите в WhatsApp, позвоните или выберите время в календаре. В Instagram можно посмотреть наш профиль.",
  ),
};
