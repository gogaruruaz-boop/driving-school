/**
 * Default notification templates (seeded into notification_templates; editable in the admin panel).
 * Placeholders use {{name}} syntax. Unknown placeholders render as empty strings.
 */
import type { Locale } from '@/lib/locales';

export const TEMPLATE_KEYS = [
  'booking_confirmed',
  'booking_pending',
  'booking_reminder_24h',
  'booking_reminder_1h',
  'booking_cancelled',
  'booking_rescheduled',
  'vehicle_reassigned',
  'instructor_reassigned',
  'payment_confirmed',
  'waitlist_offer',
  'package_expiring',
  'package_balance',
  'instructor_schedule_changed',
  'vehicle_maintenance_due',
  'booking_conflict',
  'booking_link',
  'password_reset',
  'review_request',
  'vehicle_issue_reported',
  'time_off_requested',
  'booking_new',
] as const;

export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

export const TEMPLATE_VARIABLES: Record<TemplateKey, string[]> = {
  booking_confirmed: ['business', 'name', 'reference', 'lessons', 'service', 'location', 'manage_url'],
  booking_pending: ['business', 'name', 'reference', 'lessons', 'manage_url'],
  booking_reminder_24h: ['business', 'name', 'reference', 'date', 'time', 'service', 'location', 'vehicle', 'manage_url'],
  booking_reminder_1h: ['business', 'name', 'reference', 'time', 'location', 'vehicle'],
  booking_cancelled: ['business', 'name', 'reference', 'date', 'time', 'booking_url'],
  booking_rescheduled: ['business', 'name', 'reference', 'date', 'time', 'manage_url'],
  vehicle_reassigned: ['business', 'name', 'reference', 'date', 'time', 'vehicle'],
  instructor_reassigned: ['business', 'name', 'reference', 'date', 'time', 'instructor'],
  payment_confirmed: ['business', 'name', 'amount', 'payment_reference'],
  waitlist_offer: ['business', 'name', 'date', 'time', 'service', 'expires', 'offer_url'],
  package_expiring: ['business', 'name', 'package', 'date', 'lessons_left', 'booking_url'],
  package_balance: ['business', 'name', 'package', 'lessons_left', 'booking_url'],
  instructor_schedule_changed: ['business', 'reference', 'date', 'time'],
  vehicle_maintenance_due: ['business', 'vehicle', 'item', 'due'],
  booking_conflict: ['business', 'count'],
  booking_link: ['business', 'manage_url'],
  password_reset: ['business', 'reset_url'],
  review_request: ['business', 'name', 'review_url'],
  vehicle_issue_reported: ['business', 'vehicle', 'severity', 'description'],
  time_off_requested: ['business', 'instructor', 'from', 'to'],
  booking_new: ['business', 'reference', 'name', 'phone', 'service', 'lessons', 'admin_url'],
};

type T = { subject: string; body: string };

export const DEFAULT_TEMPLATES: Record<TemplateKey, Record<Locale, T>> = {
  booking_confirmed: {
    ka: { subject: 'ჯავშანი დადასტურებულია — {{reference}}', body: '{{business}}: ჯავშანი დადასტურებულია. {{lessons}}. კოდი: {{reference}}. მართვა: {{manage_url}}' },
    en: { subject: 'Booking confirmed — {{reference}}', body: '{{business}}: your booking is confirmed. {{lessons}}. Reference: {{reference}}. Manage: {{manage_url}}' },
    ru: { subject: 'Бронирование подтверждено — {{reference}}', body: '{{business}}: бронирование подтверждено. {{lessons}}. Код: {{reference}}. Управление: {{manage_url}}' },
  },
  booking_pending: {
    ka: { subject: 'ჯავშანი მიღებულია — {{reference}}', body: '{{business}}: თქვენი მოთხოვნა მიღებულია და დადასტურებას ელოდება. {{lessons}}. კოდი: {{reference}}. {{manage_url}}' },
    en: { subject: 'Booking received — {{reference}}', body: '{{business}}: your request was received and is awaiting confirmation. {{lessons}}. Reference: {{reference}}. {{manage_url}}' },
    ru: { subject: 'Заявка получена — {{reference}}', body: '{{business}}: заявка получена и ожидает подтверждения. {{lessons}}. Код: {{reference}}. {{manage_url}}' },
  },
  booking_reminder_24h: {
    ka: { subject: 'შეხსენება: ხვალ გაკვეთილი გაქვთ', body: 'შეხსენება: ხვალ, {{date}}, {{time}}-ზე გაქვთ პრაქტიკული გაკვეთილი ({{service}}). ადგილი: {{location}}. {{business}}' },
    en: { subject: 'Reminder: your lesson is tomorrow', body: 'Reminder: your practical lesson ({{service}}) is tomorrow, {{date}} at {{time}}. Location: {{location}}. {{business}}' },
    ru: { subject: 'Напоминание: занятие завтра', body: 'Напоминание: завтра, {{date}} в {{time}}, у вас практическое занятие ({{service}}). Место: {{location}}. {{business}}' },
  },
  booking_reminder_1h: {
    ka: { subject: 'გაკვეთილი ერთ საათში იწყება', body: 'თქვენი გაკვეთილი დაიწყება {{time}}-ზე. ადგილი: {{location}}. {{business}}' },
    en: { subject: 'Your lesson starts in one hour', body: 'Your lesson starts at {{time}}. Location: {{location}}. {{business}}' },
    ru: { subject: 'Занятие начнётся через час', body: 'Ваше занятие начнётся в {{time}}. Место: {{location}}. {{business}}' },
  },
  booking_cancelled: {
    ka: { subject: 'ჯავშანი გაუქმებულია — {{reference}}', body: 'ჯავშანი {{reference}} ({{date}}, {{time}}) გაუქმებულია. ახალი დროის დასაჯავშნად: {{booking_url}}' },
    en: { subject: 'Booking cancelled — {{reference}}', body: 'Booking {{reference}} ({{date}}, {{time}}) has been cancelled. Book a new time: {{booking_url}}' },
    ru: { subject: 'Бронирование отменено — {{reference}}', body: 'Бронирование {{reference}} ({{date}}, {{time}}) отменено. Выбрать новое время: {{booking_url}}' },
  },
  booking_rescheduled: {
    ka: { subject: 'ჯავშანი გადატანილია — {{reference}}', body: 'ჯავშანი {{reference}} გადატანილია: {{date}}, {{time}}. {{business}}' },
    en: { subject: 'Booking moved — {{reference}}', body: 'Booking {{reference}} has been moved to {{date}} at {{time}}. {{business}}' },
    ru: { subject: 'Бронирование перенесено — {{reference}}', body: 'Бронирование {{reference}} перенесено на {{date}}, {{time}}. {{business}}' },
  },
  vehicle_reassigned: {
    ka: { subject: 'ცვლილება ჯავშანში — {{reference}}', body: 'ცვლილება ჯავშანში {{reference}}: {{date}}, {{time}}-ის გაკვეთილისთვის დანიშნულია მანქანა {{vehicle}}. {{business}}' },
    en: { subject: 'Booking update — {{reference}}', body: 'Update to booking {{reference}}: your lesson on {{date}} at {{time}} will use {{vehicle}}. {{business}}' },
    ru: { subject: 'Изменение в бронировании — {{reference}}', body: 'Изменение в бронировании {{reference}}: для занятия {{date}} в {{time}} назначен автомобиль {{vehicle}}. {{business}}' },
  },
  instructor_reassigned: {
    ka: { subject: 'ცვლილება ჯავშანში — {{reference}}', body: 'ცვლილება ჯავშანში {{reference}}: {{date}}, {{time}}-ის გაკვეთილს ჩაატარებს {{instructor}}. {{business}}' },
    en: { subject: 'Booking update — {{reference}}', body: 'Update to booking {{reference}}: your lesson on {{date}} at {{time}} will be with {{instructor}}. {{business}}' },
    ru: { subject: 'Изменение в бронировании — {{reference}}', body: 'Изменение в бронировании {{reference}}: занятие {{date}} в {{time}} проведёт {{instructor}}. {{business}}' },
  },
  payment_confirmed: {
    ka: { subject: 'გადახდა მიღებულია', body: 'გადახდა მიღებულია: {{amount}}. ქვითრის ნომერი: {{payment_reference}}. {{business}}' },
    en: { subject: 'Payment received', body: 'Payment received: {{amount}}. Receipt number: {{payment_reference}}. {{business}}' },
    ru: { subject: 'Оплата получена', body: 'Оплата получена: {{amount}}. Номер квитанции: {{payment_reference}}. {{business}}' },
  },
  waitlist_offer: {
    ka: { subject: 'გათავისუფლდა თქვენთვის სასურველი დრო', body: 'გათავისუფლდა დრო: {{date}}, {{time}} ({{service}}). ის თქვენთვის დაცულია {{expires}}-მდე. დადასტურება: {{offer_url}}' },
    en: { subject: 'Your preferred time is available', body: 'A time became available: {{date}} at {{time}} ({{service}}). It is reserved for you until {{expires}}. Confirm: {{offer_url}}' },
    ru: { subject: 'Освободилось подходящее время', body: 'Освободилось время: {{date}} в {{time}} ({{service}}). Оно зарезервировано для вас до {{expires}}. Подтвердить: {{offer_url}}' },
  },
  package_expiring: {
    ka: { subject: 'პაკეტის ვადა იწურება', body: 'პაკეტს „{{package}}“ ვადა ეწურება {{date}}-ს. დარჩენილია {{lessons_left}} გაკვეთილი. დაჯავშნა: {{booking_url}}' },
    en: { subject: 'Your lesson package is expiring', body: 'Your package "{{package}}" expires on {{date}}. Lessons left: {{lessons_left}}. Book: {{booking_url}}' },
    ru: { subject: 'Срок действия пакета истекает', body: 'Срок действия пакета «{{package}}» истекает {{date}}. Осталось занятий: {{lessons_left}}. Записаться: {{booking_url}}' },
  },
  package_balance: {
    ka: { subject: 'პაკეტის ნაშთი', body: 'პაკეტში „{{package}}“ დარჩენილია {{lessons_left}} გაკვეთილი. დაჯავშნა: {{booking_url}}' },
    en: { subject: 'Package balance', body: 'You have {{lessons_left}} lesson(s) left in "{{package}}". Book: {{booking_url}}' },
    ru: { subject: 'Остаток пакета', body: 'В пакете «{{package}}» осталось занятий: {{lessons_left}}. Записаться: {{booking_url}}' },
  },
  instructor_schedule_changed: {
    ka: { subject: 'ცვლილება განრიგში', body: 'თქვენს განრიგში ცვლილებაა: {{reference}}, {{date}}, {{time}}.' },
    en: { subject: 'Schedule change', body: 'Your schedule has changed: {{reference}}, {{date}} at {{time}}.' },
    ru: { subject: 'Изменение расписания', body: 'Изменение в вашем расписании: {{reference}}, {{date}} в {{time}}.' },
  },
  vehicle_maintenance_due: {
    ka: { subject: 'ავტომობილის მომსახურება', body: 'მანქანა {{vehicle}}: {{item}} — {{due}}.' },
    en: { subject: 'Vehicle maintenance due', body: 'Vehicle {{vehicle}}: {{item}} — due {{due}}.' },
    ru: { subject: 'Обслуживание автомобиля', body: 'Автомобиль {{vehicle}}: {{item}} — срок {{due}}.' },
  },
  booking_conflict: {
    ka: { subject: 'ჯავშნები საჭიროებს ყურადღებას', body: '{{count}} ჯავშანი საჭიროებს ყურადღებას: დაკავშირებული რესურსი მიუწვდომელი გახდა.' },
    en: { subject: 'Bookings need attention', body: '{{count}} booking(s) need attention because a resource became unavailable.' },
    ru: { subject: 'Бронирования требуют внимания', body: 'Бронирований, требующих внимания: {{count}} — ресурс стал недоступен.' },
  },
  booking_link: {
    ka: { subject: 'ჯავშნის მართვის ბმული', body: '{{business}}: თქვენი ჯავშნის მართვის ბმული: {{manage_url}}' },
    en: { subject: 'Your booking link', body: '{{business}}: manage your booking here: {{manage_url}}' },
    ru: { subject: 'Ссылка на бронирование', body: '{{business}}: управление бронированием: {{manage_url}}' },
  },
  password_reset: {
    ka: { subject: 'პაროლის აღდგენა', body: 'პაროლის აღსადგენად გადადით ბმულზე (მოქმედებს 1 საათი): {{reset_url}}\nთუ ეს მოთხოვნა თქვენ არ გაგიგზავნიათ, უბრალოდ უგულებელყავით ეს წერილი.' },
    en: { subject: 'Reset your password', body: 'Use this link to reset your password (valid for 1 hour): {{reset_url}}\nIf you did not request this, you can ignore this message.' },
    ru: { subject: 'Восстановление пароля', body: 'Чтобы восстановить пароль, перейдите по ссылке (действует 1 час): {{reset_url}}\nЕсли вы не запрашивали восстановление, просто проигнорируйте это письмо.' },
  },
  review_request: {
    ka: { subject: 'როგორ ჩაიარა გაკვეთილმა?', body: 'გმადლობთ, რომ ისარგებლეთ ჩვენი მომსახურებით. შეგიძლიათ შეაფასოთ გაკვეთილი: {{review_url}}' },
    en: { subject: 'How was your lesson?', body: 'Thank you for your lesson. You can rate it here: {{review_url}}' },
    ru: { subject: 'Как прошло занятие?', body: 'Спасибо за занятие. Вы можете оценить его здесь: {{review_url}}' },
  },
  vehicle_issue_reported: {
    ka: { subject: 'ავტომობილის პრობლემა', body: 'მანქანა {{vehicle}} — {{severity}}: {{description}}' },
    en: { subject: 'Vehicle issue reported', body: 'Vehicle {{vehicle}} — {{severity}}: {{description}}' },
    ru: { subject: 'Сообщение о неисправности', body: 'Автомобиль {{vehicle}} — {{severity}}: {{description}}' },
  },
  time_off_requested: {
    ka: { subject: 'დასვენების მოთხოვნა', body: '{{instructor}} ითხოვს დასვენებას: {{from}} — {{to}}. საჭიროებს განხილვას.' },
    en: { subject: 'Time-off request', body: '{{instructor}} requested time off: {{from}} — {{to}}. Needs review.' },
    ru: { subject: 'Запрос отгула', body: '{{instructor}} запрашивает отгул: {{from}} — {{to}}. Требуется решение.' },
  },
  booking_new: {
    ka: { subject: 'ახალი ჯავშანი — {{reference}}', body: 'ახალი ჯავშანი საიტიდან: {{name}}, {{phone}}. {{service}}: {{lessons}}. კოდი: {{reference}}. {{admin_url}}' },
    en: { subject: 'New booking — {{reference}}', body: 'New booking from the website: {{name}}, {{phone}}. {{service}}: {{lessons}}. Reference: {{reference}}. {{admin_url}}' },
    ru: { subject: 'Новая запись — {{reference}}', body: 'Новая запись с сайта: {{name}}, {{phone}}. {{service}}: {{lessons}}. Код: {{reference}}. {{admin_url}}' },
  },
};

/** Staff-facing templates are only delivered in-app / by e-mail to staff. */
export const STAFF_TEMPLATES: TemplateKey[] = ['instructor_schedule_changed', 'vehicle_maintenance_due', 'booking_conflict', 'vehicle_issue_reported', 'time_off_requested', 'booking_new'];

export function renderTemplate(text: string, vars: Record<string, string | number | null | undefined>): string {
  return text.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_m, k: string) => {
    const v = vars[k];
    return v === null || v === undefined ? '' : String(v);
  });
}
