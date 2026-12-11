import 'server-only';
import { sql } from './db';
import { DomainError } from './errors';
import { addDays, localToUtc } from '@/lib/time';

/** Calculates draft compensation per instructor for a period from completed lessons. */
export async function generateCompensation(periodStart: string, periodEnd: string, createdBy: string) {
  const start = new Date(localToUtc(periodStart, '00:00'));
  const end = new Date(localToUtc(addDays(periodEnd, 1), '00:00'));
  const rows = await sql<{ id: string; compensation_type: string; compensation_rate_tetri: number; lessons: number; minutes: number }[]>`
    select i.id, i.compensation_type, i.compensation_rate_tetri,
      count(b.id)::int as lessons, coalesce(sum(b.duration_minutes), 0)::int as minutes
    from instructors i left join bookings b on b.instructor_id = i.id and b.status = 'completed' and b.starts_at >= ${start} and b.starts_at < ${end}
    where i.is_active group by i.id
  `;
  let created = 0;
  for (const r of rows) {
    const amount = r.compensation_type === 'per_lesson' ? r.lessons * r.compensation_rate_tetri : r.compensation_type === 'per_hour' ? Math.round((r.minutes / 60) * r.compensation_rate_tetri) : r.compensation_rate_tetri;
    const res = await sql`
      insert into instructor_compensation (instructor_id, period_start, period_end, lessons_count, minutes_total, amount_tetri, created_by)
      values (${r.id}, ${periodStart}, ${periodEnd}, ${r.lessons}, ${r.minutes}, ${amount}, ${createdBy})
      on conflict (instructor_id, period_start, period_end) do update set lessons_count = excluded.lessons_count, minutes_total = excluded.minutes_total, amount_tetri = excluded.amount_tetri
      where instructor_compensation.status = 'draft'
      returning id
    `;
    created += res.length;
  }
  return created;
}

export async function setCompensationStatus(id: string, status: 'approved' | 'paid', userId: string) {
  await sql.begin(async (tx) => {
    const rows = await tx<{ status: string; amount_tetri: number; instructor_id: string; period_end: string; expense_id: string | null }[]>`
      select status, amount_tetri, instructor_id, period_end, expense_id from instructor_compensation where id = ${id} for update
    `;
    const c = rows[0];
    if (!c) throw new DomainError('not_found');
    if (status === 'paid') {
      if (c.status === 'paid') return;
      let expenseId = c.expense_id;
      if (!expenseId && c.amount_tetri > 0) {
        const e = await tx<{ id: string }[]>`
          insert into expenses (category_key, instructor_id, amount_tetri, incurred_on, description, created_by)
          values ('instructor_compensation', ${c.instructor_id}, ${c.amount_tetri}, ${c.period_end}, 'Instructor compensation', ${userId}) returning id
        `;
        expenseId = e[0].id;
      }
      await tx`update instructor_compensation set status = 'paid', paid_at = now(), expense_id = ${expenseId} where id = ${id}`;
    } else {
      await tx`update instructor_compensation set status = 'approved' where id = ${id} and status = 'draft'`;
    }
  });
}
