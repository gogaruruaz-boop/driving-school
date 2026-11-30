/**
 * Demonstration seed content. Everything here is placeholder data clearly flagged as demo
 * (is_demo, demo banner) until the owner replaces it in the admin panel.
 * No real addresses, phone numbers, people, prices or reviews are invented.
 */
type T3 = { ka: string; en: string; ru: string };
const t = (ka: string, en: string, ru: string): T3 => ({ ka, en, ru });

export const SERVICES = [
  {
    key: 'stage1',
    slug: 'stage-1',
    location_kind: 'closed_course',
    is_mock_exam: false,
    name: t('I ეტაპი — სასწავლო მოედანი', 'Stage 1 — training course', 'I этап — учебная площадка'),
    short: t(
      'საბაზისო უნარები დახურულ მოედანზე: დაძვრა, მანევრები, პარკირება.',
      'Core skills on a closed course: starting, manoeuvres, parking.',
      'Базовые навыки на закрытой площадке: трогание, манёвры, парковка.',
    ),
    description: t(
      'პირველი ეტაპი ტარდება დახურულ სასწავლო მოედანზე, სადაც საგზაო მოძრაობა არ არის. ინსტრუქტორთან ერთად ივარჯიშებთ დაძვრასა და გაჩერებაზე, საჭის მართვაზე, უკუსვლაზე, აღმართზე დაძვრასა და პარკირებაზე — იმ ტემპით, რომელიც თქვენთვის კომფორტულია.',
      'Stage 1 takes place on a closed training course with no traffic. Together with your instructor you practise starting and stopping, steering, reversing, hill starts and parking — at a pace that is comfortable for you.',
      'Первый этап проходит на закрытой учебной площадке без движения транспорта. Вместе с инструктором вы отрабатываете трогание и остановку, работу рулём, движение задним ходом, трогание на подъёме и парковку — в комфортном для вас темпе.',
    ),
  },
  {
    key: 'stage2',
    slug: 'stage-2',
    location_kind: 'city',
    is_mock_exam: false,
    name: t('II ეტაპი — ქალაქში მართვა', 'Stage 2 — city driving', 'II этап — вождение в городе'),
    short: t(
      'პრაქტიკა რეალურ საგზაო მოძრაობაში გამოცდილ ინსტრუქტორთან ერთად.',
      'Practice in real traffic with an experienced instructor.',
      'Практика в реальном движении с опытным инструктором.',
    ),
    description: t(
      'მეორე ეტაპზე მართავთ ქალაქის ქუჩებში: გზაჯვარედინები, წრიული მოძრაობა, ზოლის შეცვლა, პარკირება ქალაქში და საგზაო სიტუაციის აღქმა. ინსტრუქტორი ყოველი გაკვეთილის შემდეგ გიზიარებთ შეფასებასა და რეკომენდაციებს.',
      'In Stage 2 you drive on city streets: intersections, roundabouts, lane changes, parking in town and reading the traffic. After every lesson your instructor shares an assessment and recommendations.',
      'На втором этапе вы ездите по городу: перекрёстки, круговое движение, перестроения, парковка в городе и восприятие дорожной обстановки. После каждого занятия инструктор делится оценкой и рекомендациями.',
    ),
  },
  {
    key: 'mock_exam',
    slug: 'mock-exam',
    location_kind: 'city',
    is_mock_exam: true,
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

/** Demonstration prices in tetri (1 ₾ = 100 tetri). Replace in Admin → Services & prices. */
export const DURATIONS: Record<string, { minutes: number; price: number }[]> = {
  stage1: [
    { minutes: 60, price: 5000 },
    { minutes: 90, price: 7000 },
  ],
  stage2: [
    { minutes: 60, price: 6000 },
    { minutes: 90, price: 8500 },
    { minutes: 120, price: 11000 },
  ],
  mock_exam: [{ minutes: 60, price: 7000 }],
};

export const LOCATIONS = [
  {
    slug: 'training-ground',
    kind: 'closed_course',
    capacity: 2,
    name: t('სასწავლო მოედანი', 'Training ground', 'Учебная площадка'),
    description: t(
      'დახურული მოედანი I ეტაპის ვარჯიშისთვის. ზუსტ მისამართს მიუთითებს ავტოსკოლა.',
      'Closed course for Stage 1 practice. The school will publish the exact address.',
      'Закрытая площадка для практики I этапа. Точный адрес укажет автошкола.',
    ),
  },
  {
    slug: 'city-meeting-point',
    kind: 'city',
    capacity: 3,
    name: t('ქალაქის შეხვედრის წერტილი', 'City meeting point', 'Место встречи в городе'),
    description: t(
      'II ეტაპისა და საცდელი გამოცდის დაწყების ადგილი. ზუსტ მისამართს მიუთითებს ავტოსკოლა.',
      'Starting point for Stage 2 lessons and mock exams. The school will publish the exact address.',
      'Место начала занятий II этапа и пробного экзамена. Точный адрес укажет автошкола.',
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
      'მექანიკური გადაცემათა კოლოფი — იდეალურია მათთვის, ვინც მექანიკაზე სწავლობს. ფერი, ნომერი და ფოტოები დაემატება ადმინისტრირების პანელიდან.',
      'Manual transmission — ideal for learning to drive a manual. Colour, plate and photos are added from the admin panel.',
      'Механическая коробка передач — для тех, кто учится на механике. Цвет, номер и фотографии добавляются в панели администратора.',
    ),
  },
  {
    code: '002',
    slug: 'volkswagen-jetta-002',
    brand: 'Volkswagen',
    model: 'Jetta',
    year: null,
    transmission: 'automatic',
    render_shape: 'sedan',
    color_hex: '#2b2e33',
    fuel_type: 'petrol',
    priority: 20,
    calendar_color: '#0f9d76',
    description: t(
      'ავტომატური გადაცემათა კოლოფი — კომფორტული სწავლა ქალაქში. წელი, ფერი და ფოტოები დაემატება ადმინისტრირების პანელიდან.',
      'Automatic transmission — comfortable learning in the city. Year, colour and photos are added from the admin panel.',
      'Автоматическая коробка передач — комфортное обучение в городе. Год, цвет и фотографии добавляются в панели администратора.',
    ),
  },
  {
    code: '003',
    slug: 'volkswagen-jetta-003',
    brand: 'Volkswagen',
    model: 'Jetta',
    year: null,
    transmission: 'automatic',
    render_shape: 'sedan',
    color_hex: '#f1f1ef',
    fuel_type: 'petrol',
    priority: 30,
    calendar_color: '#c26a1b',
    description: t(
      'ავტომატური გადაცემათა კოლოფი — კომფორტული სწავლა ქალაქში. წელი, ფერი და ფოტოები დაემატება ადმინისტრირების პანელიდან.',
      'Automatic transmission — comfortable learning in the city. Year, colour and photos are added from the admin panel.',
      'Автоматическая коробка передач — комфортное обучение в городе. Год, цвет и фотографии добавляются в панели администратора.',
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

export const BUSINESS_HOURS: [number, string, string][] = [
  [1, '09:00', '20:00'],
  [2, '09:00', '20:00'],
  [3, '09:00', '20:00'],
  [4, '09:00', '20:00'],
  [5, '09:00', '20:00'],
  [6, '09:00', '18:00'],
];

export const PACKAGES = [
  {
    slug: 'stage-1-five',
    service: 'stage1',
    lessons: 5,
    minutes: 60,
    price: 22500,
    validity: 120,
    name: t('I ეტაპი — 5 გაკვეთილი', 'Stage 1 — 5 lessons', 'I этап — 5 занятий'),
    description: t(
      'ხუთი 60-წუთიანი გაკვეთილი სასწავლო მოედანზე. იდეალური დასაწყისია.',
      'Five 60-minute lessons on the training course. A solid start.',
      'Пять 60-минутных занятий на учебной площадке. Хорошее начало.',
    ),
  },
  {
    slug: 'stage-2-ten',
    service: 'stage2',
    lessons: 10,
    minutes: 60,
    price: 54000,
    validity: 180,
    name: t('II ეტაპი — 10 გაკვეთილი', 'Stage 2 — 10 lessons', 'II этап — 10 занятий'),
    description: t(
      'ათი 60-წუთიანი გაკვეთილი ქალაქში — სისტემური პრაქტიკა გამოცდამდე.',
      'Ten 60-minute city lessons — structured practice before the exam.',
      'Десять 60-минутных занятий в городе — системная практика перед экзаменом.',
    ),
  },
  {
    slug: 'exam-preparation',
    service: 'stage2',
    lessons: 4,
    minutes: 90,
    price: 32000,
    validity: 90,
    name: t('გამოცდისთვის მზადება — 4 × 90 წთ', 'Exam preparation — 4 × 90 min', 'Подготовка к экзамену — 4 × 90 мин'),
    description: t(
      'ოთხი გახანგრძლივებული გაკვეთილი ქალაქში გამოცდის მარშრუტებზე ფოკუსით.',
      'Four extended city lessons focused on exam-style routes.',
      'Четыре расширенных занятия в городе с упором на экзаменационные маршруты.',
    ),
  },
] as const;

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
    t('როგორ დავჯავშნო გაკვეთილი?', 'How do I book a lesson?', 'Как записаться на занятие?'),
    t(
      'აირჩიეთ გადაცემათა კოლოფი, გაკვეთილის ტიპი, თარიღი და დრო, შემდეგ მიუთითეთ სახელი და ტელეფონის ნომერი. რეგისტრაცია სავალდებულო არ არის — დადასტურებას SMS-ით მიიღებთ.',
      'Choose the transmission, lesson type, date and time, then enter your name and phone number. Registration is not required — you will receive a confirmation by SMS.',
      'Выберите коробку передач, вид занятия, дату и время, затем укажите имя и номер телефона. Регистрация не обязательна — подтверждение придёт по SMS.',
    ),
  ],
  [
    t('რა განსხვავებაა I და II ეტაპს შორის?', 'What is the difference between Stage 1 and Stage 2?', 'Чем отличаются I и II этапы?'),
    t(
      'I ეტაპი ტარდება დახურულ სასწავლო მოედანზე და მოიცავს საბაზისო უნარებს, მანევრებსა და პარკირებას. II ეტაპი ტარდება ქალაქში, რეალურ საგზაო მოძრაობაში.',
      'Stage 1 takes place on a closed training course and covers core skills, manoeuvres and parking. Stage 2 is practice in real city traffic.',
      'I этап проходит на закрытой учебной площадке: базовые навыки, манёвры и парковка. II этап — практика в реальном городском движении.',
    ),
  ],
  [
    t('შემიძლია კონკრეტული მანქანის ან ინსტრუქტორის არჩევა?', 'Can I choose a specific car or instructor?', 'Можно выбрать конкретный автомобиль или инструктора?'),
    t(
      'დიახ. შეგიძლიათ აირჩიოთ კონკრეტული მანქანა და ინსტრუქტორი ან სისტემას მიანდოთ ხელმისაწვდომი ვარიანტის ავტომატურად შერჩევა.',
      'Yes. You can pick a specific car and instructor, or let the system choose an available option automatically.',
      'Да. Вы можете выбрать конкретный автомобиль и инструктора или доверить системе автоматический подбор свободного варианта.',
    ),
  ],
  [
    t('როგორ გავაუქმო ან გადავიტანო ჯავშანი?', 'How do I cancel or reschedule?', 'Как отменить или перенести запись?'),
    t(
      'გამოიყენეთ დადასტურების შეტყობინებაში მითითებული ბმული ან პირადი კაბინეტი. ცვლილება შესაძლებელია გაკვეთილამდე დადგენილი ვადით ადრე — დეტალები იხილეთ გაუქმების პოლიტიკაში.',
      'Use the link in your confirmation message or your account. Changes are possible up to the notice period before the lesson — see the cancellation policy for details.',
      'Воспользуйтесь ссылкой из сообщения с подтверждением или личным кабинетом. Изменения возможны не позднее установленного срока до занятия — подробности в правилах отмены.',
    ),
  ],
  [
    t('როგორ ხდება გადახდა?', 'How can I pay?', 'Как можно оплатить?'),
    t(
      'გადახდა შესაძლებელია ადგილზე ან ონლაინ, როდესაც ონლაინ გადახდა ჩართულია. ასევე შეგიძლიათ გამოიყენოთ გაკვეთილების პაკეტი ან სასაჩუქრე სერტიფიკატი.',
      'You can pay on site, or online when online payment is enabled. Lesson packages and gift certificates can also be used.',
      'Оплатить можно на месте или онлайн, если онлайн-оплата включена. Также можно использовать пакет занятий или подарочный сертификат.',
    ),
  ],
  [
    t('რა არის საცდელი გამოცდა?', 'What is a mock exam?', 'Что такое пробный экзамен?'),
    t(
      'ეს არის სავარჯიშო პრაქტიკული გამოცდა, რომელსაც ინსტრუქტორი აფასებს. შედეგი არ არის ოფიციალური სახელმწიფო გამოცდის შედეგი — ის გეხმარებათ, გაიგოთ, რაზე გჭირდებათ მეტი ვარჯიში.',
      'It is a practice exam assessed by your instructor. The result is not an official government exam result — it shows what to practise more.',
      'Это тренировочный экзамен с оценкой инструктора. Результат не является официальным результатом государственного экзамена — он показывает, что стоит потренировать.',
    ),
  ],
  [
    t('შემიძლია რამდენიმე გაკვეთილის ერთად დაჯავშნა?', 'Can I book several lessons at once?', 'Можно записаться сразу на несколько занятий?'),
    t(
      'დიახ. ერთ ჯავშანში შეგიძლიათ დაამატოთ რამდენიმე გაკვეთილი ან აირჩიოთ ყოველკვირეული განმეორებადი გაკვეთილები.',
      'Yes. You can add several lessons to one booking or choose a weekly recurring schedule.',
      'Да. В одну запись можно добавить несколько занятий или выбрать еженедельное повторение.',
    ),
  ],
  [
    t('რა ხდება, თუ სასურველი დრო დაკავებულია?', 'What if my preferred time is taken?', 'Что делать, если нужное время занято?'),
    t(
      'ჩაეწერეთ მოლოდინის სიაში. შესაფერისი დროის გათავისუფლებისას შეგატყობინებთ და დრო გარკვეული პერიოდით თქვენთვის იქნება დაცული.',
      'Join the waiting list. When a suitable time becomes free we will notify you and keep it reserved for you for a limited time.',
      'Запишитесь в лист ожидания. Когда подходящее время освободится, мы сообщим вам и временно закрепим его за вами.',
    ),
  ],
];

const templateNote = t(
  '> **შაბლონი.** ეს დოკუმენტი სადემონსტრაციო შაბლონია და გამოქვეყნებამდე უნდა გადაამოწმოს ავტოსკოლამ და იურისტმა.',
  '> **Template.** This document is a demonstration template and must be reviewed by the school and legal counsel before publication.',
  '> **Шаблон.** Этот документ является демонстрационным шаблоном и перед публикацией должен быть проверен автошколой и юристом.',
);

export const LEGAL: Record<'terms' | 'privacy' | 'cancellation', { title: T3; body: T3 }> = {
  terms: {
    title: t('წესები და პირობები', 'Terms and conditions', 'Условия и положения'),
    body: t(
      `${templateNote.ka}

## 1. მომსახურება
ავტოსკოლა გთავაზობთ მხოლოდ პრაქტიკულ სასწავლო გაკვეთილებს: I ეტაპი (სასწავლო მოედანი), II ეტაპი (ქალაქში მართვა) და საცდელ პრაქტიკულ გამოცდას.

## 2. ჯავშანი
ჯავშანი ძალაშია დადასტურების შემდეგ. დადასტურებისას მიიღებთ ჯავშნის კოდს და მართვის უსაფრთხო ბმულს.

## 3. გადახდა
ფასები მითითებულია ლარში (₾). საბოლოო ფასი, ფასდაკლებების ჩათვლით, ნაჩვენებია დადასტურებამდე.

## 4. პასუხისმგებლობა
გაკვეთილზე გამოცხადდით დროულად და თან იქონიეთ პირადობის დამადასტურებელი დოკუმენტი. ინსტრუქტორს უფლება აქვს შეწყვიტოს გაკვეთილი, თუ უსაფრთხოებას საფრთხე ემუქრება.

## 5. საცდელი გამოცდა
საცდელი გამოცდის შედეგი არის ინსტრუქტორის შეფასება და არ წარმოადგენს ოფიციალურ სახელმწიფო გამოცდის შედეგს.`,
      `${templateNote.en}

## 1. Services
The school provides practical driving lessons only: Stage 1 (training course), Stage 2 (city driving) and mock practical exams.

## 2. Bookings
A booking is valid once confirmed. On confirmation you receive a booking reference and a secure management link.

## 3. Payment
Prices are in Georgian Lari (₾). The final price, including any discounts, is shown before you confirm.

## 4. Responsibilities
Please arrive on time and bring an identity document. The instructor may stop a lesson if safety is at risk.

## 5. Mock exams
A mock exam result is an instructor assessment and is not an official government examination result.`,
      `${templateNote.ru}

## 1. Услуги
Автошкола проводит только практические занятия: I этап (учебная площадка), II этап (вождение в городе) и пробный практический экзамен.

## 2. Бронирование
Запись действительна после подтверждения. При подтверждении вы получаете код бронирования и защищённую ссылку для управления.

## 3. Оплата
Цены указаны в грузинских лари (₾). Итоговая цена с учётом скидок показывается до подтверждения.

## 4. Ответственность
Приходите вовремя и имейте при себе документ, удостоверяющий личность. Инструктор вправе прервать занятие, если под угрозой безопасность.

## 5. Пробный экзамен
Результат пробного экзамена — это оценка инструктора, а не официальный результат государственного экзамена.`,
    ),
  },
  privacy: {
    title: t('კონფიდენციალურობის პოლიტიკა', 'Privacy policy', 'Политика конфиденциальности'),
    body: t(
      `${templateNote.ka}

## რა მონაცემებს ვაგროვებთ
მხოლოდ იმას, რაც მომსახურებისთვისაა საჭირო: სახელი, ტელეფონის ნომერი, სურვილისამებრ ელ-ფოსტა, ჯავშნებისა და გადახდების ისტორია და ინსტრუქტორის შეფასებები.

## რისთვის ვიყენებთ
ჯავშნების მართვისთვის, შეხსენებებისა და შეტყობინებების გასაგზავნად, გადახდების აღრიცხვისა და თქვენი პროგრესის ჩასაწერად.

## თქვენი უფლებები
შეგიძლიათ მოითხოვოთ თქვენი მონაცემების ასლი ან წაშლა, ასევე შეცვალოთ შეტყობინებების პარამეტრები პირად კაბინეტში.

## ქუქი-ფაილები
აუცილებელ ქუქი-ფაილებს ვიყენებთ საიტის მუშაობისთვის. ანალიტიკური ქუქი-ფაილები მხოლოდ თქვენი თანხმობით აქტიურდება.`,
      `${templateNote.en}

## What we collect
Only what is needed to provide the service: name, phone number, optional e-mail, booking and payment history, and instructor assessments.

## How we use it
To manage bookings, send reminders and notifications, record payments and keep track of your progress.

## Your rights
You can request a copy of your data or its deletion, and change your notification preferences in your account.

## Cookies
We use essential cookies to run the site. Analytics cookies are only enabled with your consent.`,
      `${templateNote.ru}

## Какие данные мы собираем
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
      `${templateNote.ka}

## გაუქმება
ჯავშნის გაუქმება შესაძლებელია ონლაინ, გაკვეთილის დაწყებამდე არაუგვიანეს ავტოსკოლის მიერ დადგენილი ვადისა. ზუსტი ვადა ნაჩვენებია ჯავშნის მართვის გვერდზე.

## გადატანა
გაკვეთილის გადატანა შესაძლებელია დადგენილ ვადამდე და შეზღუდული რაოდენობით.

## გამოუცხადებლობა
თუ გაკვეთილზე არ გამოცხადდით და წინასწარ არ გააუქმეთ, გაკვეთილი შეიძლება ჩაითვალოს გამოყენებულად.

## პაკეტები
დროულად გაუქმებისას პაკეტის გაკვეთილი ბრუნდება ბალანსზე.`,
      `${templateNote.en}

## Cancellation
You can cancel online up to the notice period set by the school before the lesson starts. The exact period is shown on your booking management page.

## Rescheduling
Lessons can be rescheduled before the notice period, a limited number of times.

## No-shows
If you do not attend and did not cancel in time, the lesson may be counted as used.

## Packages
When you cancel in time, the package lesson is returned to your balance.`,
      `${templateNote.ru}

## Отмена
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
    'მართვის პრაქტიკული გაკვეთილები მარტივი ონლაინ ჯავშნით',
    'Practical driving lessons, booked in minutes',
    'Практические уроки вождения — запись за пару минут',
  ),
  'home.hero.subtitle': t(
    'აირჩიეთ მანქანა, ინსტრუქტორი და თქვენთვის მოსახერხებელი დრო. I ეტაპი, II ეტაპი და საცდელი გამოცდა ერთ სივრცეში.',
    'Choose the car, the instructor and a time that suits you. Stage 1, Stage 2 and mock exams in one place.',
    'Выберите автомобиль, инструктора и удобное время. I этап, II этап и пробный экзамен — в одном месте.',
  ),
  'about.body': t(
    'ეს გვერდი სადემონსტრაციო ტექსტს შეიცავს. ავტოსკოლის ისტორია, გუნდი და ღირებულებები დაემატება ადმინისტრირების პანელიდან.\n\nჩვენ ვატარებთ მხოლოდ პრაქტიკულ გაკვეთილებს: სასწავლო მოედანზე, ქალაქში და საცდელი გამოცდის ფორმატში. ყოველი მანქანა და ინსტრუქტორი იჯავშნება ცალკე, ამიტომ ხედავთ რეალურ, განახლებულ ხელმისაწვდომობას.',
    'This page contains demonstration text. The school’s story, team and values are added from the admin panel.\n\nWe provide practical lessons only: on the training course, in the city and in mock-exam format. Every car and instructor is booked individually, so you always see real, up-to-date availability.',
    'Эта страница содержит демонстрационный текст. История автошколы, команда и ценности добавляются в панели администратора.\n\nМы проводим только практические занятия: на учебной площадке, в городе и в формате пробного экзамена. Каждый автомобиль и инструктор бронируются отдельно, поэтому вы видите реальную актуальную доступность.',
  ),
};
