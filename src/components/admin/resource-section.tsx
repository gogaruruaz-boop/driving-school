import { getTranslations } from 'next-intl/server';
import { ResourceManager } from './resource-manager';
import { Panel } from './ui';
import { dynamicOptions, listResource } from '@/server/admin/resources';
import { RESOURCES } from '@/lib/resources';
import type { Locale } from '@/lib/locales';

/** Server wrapper: loads rows and option lists for a declarative resource and renders the manager. */
export async function ResourceSection({
  resource,
  locale,
  canEdit,
  where,
  defaults,
  description,
}: {
  resource: string;
  locale: Locale;
  canEdit: boolean;
  where?: { column: string; value: string };
  defaults?: Record<string, unknown>;
  description?: string;
}) {
  const t = await getTranslations('admin.resources');
  const [rows, options] = await Promise.all([listResource(resource, where), dynamicOptions(locale)]);
  return (
    <Panel title={t(`${resource}.title`)} bodyClassName="grid gap-3">
      {(description || t.has(`${resource}.description`)) && <p className="text-sm text-muted-foreground">{description ?? t(`${resource}.description`)}</p>}
      <ResourceManager resource={resource} def={RESOURCES[resource]} rows={rows as never} options={options} canEdit={canEdit} newDefaults={defaults} />
    </Panel>
  );
}
