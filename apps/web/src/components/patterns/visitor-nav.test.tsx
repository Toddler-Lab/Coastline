import { describe, expect, it } from 'vitest';
import { VISITOR_NAV, hidesBottomBar } from './visitor-nav';
import { getLiveServices, getPreviewServices, serviceHref } from '@/lib/services';

describe('VISITOR_NAV', () => {
  it('defines the 5 core visitor destinations in order', () => {
    expect(VISITOR_NAV.map((item) => item.label)).toEqual([
      'Explore',
      'Saved',
      'Trips',
      'Inbox',
      'Profile',
    ]);
  });

  it('matches Explore for service directories and destination/spot routes', () => {
    const explore = VISITOR_NAV[0];
    expect(explore.match('/')).toBe(true);
    expect(explore.match('/activities')).toBe(true);
    expect(explore.match('/rides')).toBe(true);
    expect(explore.match('/stays')).toBe(true);
    expect(explore.match('/dining')).toBe(true);
    expect(explore.match('/sunbeds')).toBe(true);
    expect(explore.match('/destinations')).toBe(true);
    expect(explore.match('/d/coxs-bazar')).toBe(true);
    expect(explore.match('/d/coxs-bazar/s/laboni')).toBe(true);
    expect(explore.match('/photographers')).toBe(true);
    expect(explore.match('/inbox')).toBe(false);
    expect(explore.match('/trips')).toBe(false);
  });

  it('hides the mobile bottom bar on sunbed picker routes with a floating checkout dock', () => {
    expect(hidesBottomBar('/sunbeds')).toBe(true);
    expect(hidesBottomBar('/sunbeds/kol')).toBe(true);
    expect(hidesBottomBar('/d/coxs-bazar/sunbeds')).toBe(true);
    expect(hidesBottomBar('/d/coxs-bazar/s/laboni/sunbeds')).toBe(true);
    expect(hidesBottomBar('/d/coxs-bazar/stay')).toBe(false);
  });
});

describe('SERVICES catalogue', () => {
  it('exposes only live services for primary booking discovery', () => {
    expect(getLiveServices().map((s) => s.key)).toEqual([
      'stay',
      'food',
      'sunbeds',
      'activities',
      'rides',
      'boats',
      'tours',
      'tickets',
      'photographers',
    ]);
  });

  it('marks all active marketplace services as live', () => {
    expect(getPreviewServices()).toEqual([]);
    expect(getLiveServices().map((s) => s.key)).toContain('photographers');
    expect(getLiveServices().map((s) => s.key)).toContain('rides');
    expect(getLiveServices().map((s) => s.key)).toContain('activities');
  });

  it('builds destination-scoped, spot-scoped, and global service links', () => {
    expect(serviceHref('activities')).toBe('/activities');
    expect(serviceHref('activities', 'coxs-bazar')).toBe('/d/coxs-bazar/activities');
    expect(serviceHref('activities', 'coxs-bazar', 'laboni')).toBe(
      '/d/coxs-bazar/s/laboni/activities',
    );
  });
});
