/**
 * Declarative admin resources (client-safe: no SQL). The server registry in
 * src/server/admin/resources.ts maps each key to a table, permission and column whitelist.
 */
export type FieldType = 'text' | 'textarea' | 'number' | 'money' | 'select' | 'multiselect' | 'checkbox' | 'date' | 'datetime' | 'time' | 'color' | 'i18n' | 'i18n_textarea';

export interface FieldDef {
  name: string;
  type: FieldType;
  required?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
  /** Static options (labels are message keys under admin.options.*) or 'dynamic:<source>'. */
  options?: string[] | `dynamic:${string}`;
  nullable?: boolean;
  /** Only editable when creating. */
  createOnly?: boolean;
  default?: unknown;
  hint?: boolean;
  width?: 'full' | 'half';
}

export interface ResourceDef {
  key: string;
  fields: FieldDef[];
  list: string[];
  deletable: boolean;
}

const t = (name: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, type: 'text', ...extra });

export const RESOURCES: Record<string, ResourceDef> = {
  services: {
    key: 'services',
    deletable: false,
    list: ['name', 'location_kind', 'is_active', 'sort_order'],
    fields: [
      t('key', { required: true, createOnly: true, maxLength: 40 }),
      t('slug', { required: true, maxLength: 60 }),
      { name: 'name', type: 'i18n', required: true, width: 'full' },
      { name: 'short_description', type: 'i18n', width: 'full' },
      { name: 'description', type: 'i18n_textarea', width: 'full' },
      { name: 'location_kind', type: 'select', options: ['closed_course', 'city'], required: true },
      { name: 'is_mock_exam', type: 'checkbox' },
      { name: 'is_active', type: 'checkbox', default: true },
      { name: 'is_public', type: 'checkbox', default: true },
      { name: 'sort_order', type: 'number', default: 0 },
    ],
  },
  durations: {
    key: 'durations',
    deletable: true,
    list: ['service_id', 'transmission', 'duration_minutes', 'price_tetri', 'is_active'],
    fields: [
      { name: 'service_id', type: 'select', options: 'dynamic:services', required: true },
      { name: 'transmission', type: 'select', options: ['manual', 'automatic'], nullable: true },
      { name: 'duration_minutes', type: 'number', required: true, min: 15, max: 480 },
      { name: 'price_tetri', type: 'money', required: true, min: 0 },
      { name: 'is_active', type: 'checkbox', default: true },
      { name: 'sort_order', type: 'number', default: 0 },
    ],
  },
  locations: {
    key: 'locations',
    deletable: false,
    list: ['name', 'kind', 'capacity', 'is_active'],
    fields: [
      t('slug', { required: true, maxLength: 60 }),
      { name: 'name', type: 'i18n', required: true, width: 'full' },
      { name: 'address', type: 'i18n', width: 'full' },
      { name: 'description', type: 'i18n_textarea', width: 'full' },
      { name: 'kind', type: 'select', options: ['closed_course', 'city', 'office'], required: true },
      { name: 'capacity', type: 'number', required: true, min: 1, max: 100, default: 1, hint: true },
      t('map_url', { maxLength: 500 }),
      { name: 'latitude', type: 'number' },
      { name: 'longitude', type: 'number' },
      { name: 'is_active', type: 'checkbox', default: true },
      { name: 'sort_order', type: 'number', default: 0 },
    ],
  },
  packages: {
    key: 'packages',
    deletable: false,
    list: ['name', 'lessons_count', 'price_tetri', 'is_active'],
    fields: [
      t('slug', { required: true, maxLength: 60 }),
      { name: 'name', type: 'i18n', required: true, width: 'full' },
      { name: 'description', type: 'i18n_textarea', width: 'full' },
      { name: 'service_id', type: 'select', options: 'dynamic:services', nullable: true },
      { name: 'transmission', type: 'select', options: ['manual', 'automatic'], nullable: true },
      { name: 'lessons_count', type: 'number', required: true, min: 1, max: 100 },
      { name: 'duration_minutes', type: 'number', required: true, min: 15, max: 480, default: 60 },
      { name: 'price_tetri', type: 'money', required: true, min: 0 },
      { name: 'validity_days', type: 'number', required: true, min: 1, max: 1000, default: 180 },
      { name: 'is_active', type: 'checkbox', default: true },
      { name: 'is_public', type: 'checkbox', default: true },
      { name: 'sort_order', type: 'number', default: 0 },
    ],
  },
  promo_codes: {
    key: 'promo_codes',
    deletable: false,
    list: ['code', 'discount_type', 'discount_value', 'uses_count', 'is_active'],
    fields: [
      t('code', { required: true, maxLength: 40 }),
      t('description', { maxLength: 200, width: 'full' }),
      { name: 'discount_type', type: 'select', options: ['percent', 'fixed'], required: true },
      { name: 'discount_value', type: 'number', required: true, min: 1, hint: true },
      { name: 'max_discount_tetri', type: 'money', nullable: true },
      { name: 'min_order_tetri', type: 'money', default: 0 },
      { name: 'valid_from', type: 'datetime', nullable: true },
      { name: 'valid_until', type: 'datetime', nullable: true },
      { name: 'max_uses', type: 'number', nullable: true, min: 1 },
      { name: 'max_uses_per_student', type: 'number', nullable: true, min: 1, default: 1 },
      { name: 'first_booking_only', type: 'checkbox' },
      { name: 'combinable', type: 'checkbox', hint: true },
      { name: 'service_ids', type: 'multiselect', options: 'dynamic:services', width: 'full' },
      { name: 'transmissions', type: 'multiselect', options: ['manual', 'automatic'] },
      { name: 'is_active', type: 'checkbox', default: true },
    ],
  },
  promotions: {
    key: 'promotions',
    deletable: true,
    list: ['name', 'kind', 'discount_value', 'is_active'],
    fields: [
      { name: 'kind', type: 'select', options: ['returning_customer', 'off_peak', 'last_minute', 'seasonal'], required: true, hint: true },
      { name: 'name', type: 'i18n', required: true, width: 'full' },
      { name: 'description', type: 'i18n', width: 'full' },
      { name: 'discount_type', type: 'select', options: ['percent', 'fixed'], required: true },
      { name: 'discount_value', type: 'number', required: true, min: 1 },
      { name: 'c_weekdays', type: 'multiselect', options: ['1', '2', '3', '4', '5', '6', '7'] },
      { name: 'c_time_from', type: 'time', nullable: true },
      { name: 'c_time_to', type: 'time', nullable: true },
      { name: 'c_max_hours_before', type: 'number', nullable: true, min: 1 },
      { name: 'c_min_completed_lessons', type: 'number', nullable: true, min: 1 },
      { name: 'c_service_ids', type: 'multiselect', options: 'dynamic:services', width: 'full' },
      { name: 'valid_from', type: 'datetime', nullable: true },
      { name: 'valid_until', type: 'datetime', nullable: true },
      { name: 'combinable', type: 'checkbox' },
      { name: 'priority', type: 'number', default: 0 },
      { name: 'show_publicly', type: 'checkbox', default: true },
      { name: 'is_active', type: 'checkbox' },
    ],
  },
  campaigns: {
    key: 'campaigns',
    deletable: true,
    list: ['slug', 'name', 'is_active'],
    fields: [
      t('slug', { required: true, maxLength: 60 }),
      { name: 'name', type: 'i18n', required: true, width: 'full' },
      { name: 'headline', type: 'i18n', width: 'full' },
      { name: 'body', type: 'i18n_textarea', width: 'full' },
      t('utm_campaign', { maxLength: 100 }),
      { name: 'starts_at', type: 'datetime', nullable: true },
      { name: 'ends_at', type: 'datetime', nullable: true },
      { name: 'is_active', type: 'checkbox' },
    ],
  },
  faqs: {
    key: 'faqs',
    deletable: true,
    list: ['question', 'category', 'sort_order', 'is_active'],
    fields: [
      { name: 'question', type: 'i18n', required: true, width: 'full' },
      { name: 'answer', type: 'i18n_textarea', required: true, width: 'full' },
      t('category', { maxLength: 40, default: 'general' }),
      { name: 'sort_order', type: 'number', default: 0 },
      { name: 'is_active', type: 'checkbox', default: true },
    ],
  },
  expense_categories: {
    key: 'expense_categories',
    deletable: true,
    list: ['key', 'name', 'is_vehicle_related', 'is_active'],
    fields: [
      t('key', { required: true, createOnly: true, maxLength: 40 }),
      { name: 'name', type: 'i18n', required: true, width: 'full' },
      { name: 'is_vehicle_related', type: 'checkbox' },
      { name: 'sort_order', type: 'number', default: 0 },
      { name: 'is_active', type: 'checkbox', default: true },
    ],
  },
  expenses: {
    key: 'expenses',
    deletable: true,
    list: ['incurred_on', 'category_key', 'amount_tetri', 'vehicle_id', 'description'],
    fields: [
      { name: 'category_key', type: 'select', options: 'dynamic:expense_categories', required: true },
      { name: 'amount_tetri', type: 'money', required: true, min: 1 },
      { name: 'incurred_on', type: 'date', required: true },
      { name: 'vehicle_id', type: 'select', options: 'dynamic:vehicles', nullable: true },
      { name: 'instructor_id', type: 'select', options: 'dynamic:instructors', nullable: true },
      t('description', { maxLength: 300, width: 'full' }),
      t('vendor', { maxLength: 120 }),
      t('payment_method', { maxLength: 60 }),
    ],
  },
  customer_tags: {
    key: 'customer_tags',
    deletable: true,
    list: ['name', 'color'],
    fields: [t('name', { required: true, maxLength: 40 }), { name: 'color', type: 'color', default: '#6b7280' }],
  },
  skills: {
    key: 'skills',
    deletable: false,
    list: ['key', 'name', 'sort_order', 'is_active'],
    fields: [t('key', { required: true, createOnly: true, maxLength: 40 }), { name: 'name', type: 'i18n', required: true, width: 'full' }, { name: 'sort_order', type: 'number', default: 0 }, { name: 'is_active', type: 'checkbox', default: true }],
  },
  mock_criteria: {
    key: 'mock_criteria',
    deletable: false,
    list: ['key', 'name', 'severity', 'is_active'],
    fields: [
      t('key', { required: true, createOnly: true, maxLength: 40 }),
      { name: 'name', type: 'i18n', required: true, width: 'full' },
      t('category', { maxLength: 40, default: 'general' }),
      { name: 'severity', type: 'select', options: ['minor', 'major', 'critical'], required: true },
      { name: 'sort_order', type: 'number', default: 0 },
      { name: 'is_active', type: 'checkbox', default: true },
    ],
  },
  vehicles: {
    key: 'vehicles',
    deletable: false,
    list: ['code', 'brand', 'model', 'transmission', 'is_bookable'],
    fields: [
      t('code', { required: true, maxLength: 10 }),
      t('slug', { required: true, maxLength: 60 }),
      t('brand', { required: true, maxLength: 60 }),
      t('model', { required: true, maxLength: 60 }),
      { name: 'year', type: 'number', nullable: true, min: 1980, max: 2100 },
      { name: 'transmission', type: 'select', options: ['manual', 'automatic'], required: true },
      { name: 'color', type: 'i18n', width: 'full' },
      { name: 'color_hex', type: 'color', nullable: true, hint: true },
      t('license_plate', { maxLength: 20 }),
      { name: 'fuel_type', type: 'select', options: ['petrol', 'diesel', 'hybrid', 'electric', 'lpg', 'cng'], nullable: true },
      t('engine', { maxLength: 60 }),
      { name: 'seats', type: 'number', min: 2, max: 9, default: 5 },
      { name: 'mileage_km', type: 'number', min: 0, default: 0 },
      { name: 'description', type: 'i18n_textarea', width: 'full' },
      { name: 'render_shape', type: 'select', options: ['sedan', 'liftback', 'hatchback'], default: 'sedan', hint: true },
      { name: 'is_active', type: 'checkbox', default: true },
      { name: 'is_bookable', type: 'checkbox', default: true, hint: true },
      { name: 'allocation_priority', type: 'number', default: 100, hint: true },
      { name: 'calendar_color', type: 'color', default: '#4b5563' },
      { name: 'insurance_expires_on', type: 'date', nullable: true },
      { name: 'inspection_due_on', type: 'date', nullable: true },
      { name: 'service_interval_km', type: 'number', nullable: true, min: 500 },
      { name: 'last_service_km', type: 'number', nullable: true, min: 0 },
      { name: 'last_service_on', type: 'date', nullable: true },
      { name: 'oil_change_interval_km', type: 'number', nullable: true, min: 500 },
      { name: 'last_oil_change_km', type: 'number', nullable: true, min: 0 },
      { name: 'sort_order', type: 'number', default: 0 },
    ],
  },
  instructors: {
    key: 'instructors',
    deletable: false,
    list: ['display_name', 'transmissions', 'is_active'],
    fields: [
      t('slug', { required: true, maxLength: 60 }),
      { name: 'display_name', type: 'i18n', required: true, width: 'full' },
      { name: 'bio', type: 'i18n_textarea', width: 'full' },
      t('phone', { maxLength: 30 }),
      t('email', { maxLength: 200 }),
      { name: 'transmissions', type: 'multiselect', options: ['manual', 'automatic'], required: true },
      { name: 'languages', type: 'multiselect', options: ['ka', 'en', 'ru'] },
      { name: 'compensation_type', type: 'select', options: ['per_lesson', 'per_hour', 'fixed_monthly'], required: true },
      { name: 'compensation_rate_tetri', type: 'money', min: 0, default: 0 },
      { name: 'can_manage_availability', type: 'checkbox', hint: true },
      { name: 'calendar_color', type: 'color', default: '#6b7280' },
      { name: 'is_active', type: 'checkbox', default: true },
      { name: 'is_public', type: 'checkbox', default: true },
      { name: 'sort_order', type: 'number', default: 0 },
    ],
  },
  maintenance: {
    key: 'maintenance',
    deletable: true,
    list: ['performed_on', 'type', 'title', 'cost_tetri'],
    fields: [
      { name: 'vehicle_id', type: 'select', options: 'dynamic:vehicles', required: true },
      { name: 'type', type: 'select', options: ['service', 'oil_change', 'tires', 'inspection', 'insurance', 'repair', 'cleaning', 'other'], required: true },
      t('title', { maxLength: 120 }),
      { name: 'performed_on', type: 'date', required: true },
      { name: 'mileage_km', type: 'number', nullable: true, min: 0 },
      { name: 'cost_tetri', type: 'money', min: 0, default: 0, hint: true },
      t('vendor', { maxLength: 120 }),
      { name: 'next_due_on', type: 'date', nullable: true },
      { name: 'next_due_km', type: 'number', nullable: true, min: 0 },
      { name: 'notes', type: 'textarea', width: 'full', maxLength: 2000 },
    ],
  },
  gift_certificates: {
    key: 'gift_certificates',
    deletable: false,
    list: ['code', 'initial_tetri', 'balance_tetri', 'status'],
    fields: [
      { name: 'initial_tetri', type: 'money', required: true, min: 1, createOnly: true },
      t('recipient_name', { maxLength: 120 }),
      t('purchaser_name', { maxLength: 120 }),
      t('purchaser_phone', { maxLength: 30 }),
      t('purchaser_email', { maxLength: 200 }),
      { name: 'message', type: 'textarea', maxLength: 500, width: 'full' },
      { name: 'expires_at', type: 'datetime', nullable: true },
      { name: 'status', type: 'select', options: ['pending_payment', 'active', 'cancelled'], default: 'pending_payment', hint: true },
    ],
  },
};
