import { getCountryByCode } from './countries';

// Places a member can filter the feed by. Africa is split into its regions
// because most Hosts are there, so "Africa" alone would filter almost nothing.
export const REGIONS = Object.freeze([
  { key: 'west_africa', name: 'West Africa', emoji: '🌍', tint: '#2E2414', match: (c) => c.subregion === 'Western Africa' },
  { key: 'east_africa', name: 'East Africa', emoji: '🌍', tint: '#13261B', match: (c) => c.subregion === 'Eastern Africa' },
  { key: 'central_africa', name: 'Central Africa', emoji: '🌍', tint: '#1E2B14', match: (c) => c.subregion === 'Middle Africa' },
  { key: 'southern_africa', name: 'Southern Africa', emoji: '🌍', tint: '#2B1720', match: (c) => c.subregion === 'Southern Africa' },
  { key: 'north_africa_middle_east', name: 'North Africa · Middle East', emoji: '🌍', tint: '#16202E', match: (c) => c.subregion === 'Northern Africa' || c.subregion === 'Western Asia' },
  { key: 'europe', name: 'Europe', emoji: '🌍', tint: '#1B2030', match: (c) => c.region === 'Europe' },
  { key: 'americas', name: 'Americas', emoji: '🌎', tint: '#241B30', match: (c) => c.region === 'Americas' },
  { key: 'asia_pacific', name: 'Asia · Pacific', emoji: '🌏', tint: '#2E1A14', match: (c) => (c.region === 'Asia' && c.subregion !== 'Western Asia') || c.region === 'Oceania' },
]);

export const getRegionByKey = (key) => REGIONS.find((region) => region.key === key) || null;

export const regionForCountryCode = (countryCode) => {
  const country = getCountryByCode(countryCode);
  return country ? REGIONS.find((region) => region.match(country)) || null : null;
};

const isOnline = (host) => host?.hostStatus?.availability === 'online';

// Live place counts from the Hosts already loaded for the feed: countries
// busiest first (online, then total), and the regions that have anyone in them.
export const placeCounts = (hosts = []) => {
  const countries = new Map();
  const regions = new Map();
  hosts.forEach((host) => {
    const code = String(host?.countryCode || '').toUpperCase();
    if (!code) return;
    const country = getCountryByCode(code);
    if (!country) return;
    const entry = countries.get(code) || { country, online: 0, total: 0 };
    entry.total += 1;
    if (isOnline(host)) entry.online += 1;
    countries.set(code, entry);
    const region = REGIONS.find((item) => item.match(country));
    if (region) {
      const r = regions.get(region.key) || { region, online: 0, total: 0 };
      r.total += 1;
      if (isOnline(host)) r.online += 1;
      regions.set(region.key, r);
    }
  });
  const order = (a, b) => b.online - a.online || b.total - a.total;
  return {
    countries: [...countries.values()].sort((a, b) => order(a, b) || a.country.name.localeCompare(b.country.name)),
    regions: REGIONS.map((region) => regions.get(region.key) || { region, online: 0, total: 0 }),
    online: hosts.filter(isOnline).length,
  };
};
