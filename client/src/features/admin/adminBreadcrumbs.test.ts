import { describe, expect, it } from 'vitest';
import { getAdminBreadcrumbs } from './adminBreadcrumbs';

const labels = (pathname: string, search = '') => getAdminBreadcrumbs(pathname, search)?.map((c) => c.label);

describe('Checklist Fill breadcrumbs', () => {
  it('stops at Checklist Fill for the person view', () => {
    expect(labels('/team/fill')).toEqual(['Dashboard', 'Overview', 'Checklist Fill']);
  });

  it('names the report view on the checklist side', () => {
    expect(labels('/team/fill', '?by=checklist&report=stores')).toEqual(['Dashboard', 'Overview', 'Checklist Fill', 'Stores']);
    expect(labels('/team/fill', '?by=checklist&report=departments')).toEqual(['Dashboard', 'Overview', 'Checklist Fill', 'Departments']);
    expect(labels('/team/fill', '?by=checklist&report=periods')).toEqual(['Dashboard', 'Overview', 'Checklist Fill', 'Week to year']);
  });

  it('names the checklist list when no other report is picked', () => {
    expect(labels('/team/fill', '?by=checklist')).toEqual(['Dashboard', 'Overview', 'Checklist Fill', 'By checklist']);
  });

  it('names Compliance by its own address', () => {
    expect(labels('/team/fill/compliance')).toEqual(['Dashboard', 'Overview', 'Checklist Fill', 'Compliance']);
  });

  it('makes Checklist Fill a link once there is a view after it', () => {
    const trail = getAdminBreadcrumbs('/team/fill', '?by=checklist&report=stores');
    expect(trail?.[2]?.to).toBe('/team/fill');
  });

  it('ignores a report value on the person view', () => {
    expect(labels('/team/fill', '?report=stores')).toEqual(['Dashboard', 'Overview', 'Checklist Fill']);
  });
});
