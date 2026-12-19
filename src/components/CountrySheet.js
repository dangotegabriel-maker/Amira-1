import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { Text, TextInput } from './ThemedText';
import { Pressy, Sheet } from './ui';
import { COLORS } from '../theme/COLORS';
import { placeCounts } from '../data/regions';
import { searchCountries } from '../data/countries';

const MAX_CHIPS = 10;

// "Who do you want to meet?" Countries come from where Hosts are right now,
// busiest first with live online counts, then regions, then search.
const CountrySheet = ({ visible, onClose, hosts = [], value = {}, onApply }) => {
  const counts = useMemo(() => placeCounts(hosts), [hosts]);
  const [draft, setDraft] = useState({ country: value.country || null, region: value.region || '' });
  const [query, setQuery] = useState('');
  useEffect(() => { if (visible) { setDraft({ country: value.country || null, region: value.region || '' }); setQuery(''); } }, [visible, value.country, value.region]);
  const byCode = useMemo(() => new Map(counts.countries.map((entry) => [entry.country.cca2, entry])), [counts]);
  const results = useMemo(() => (query.trim() ? searchCountries(query).slice(0, 8) : []), [query]);
  const regions = counts.regions.filter((entry) => entry.total > 0);
  const shownRegions = regions.length ? regions : counts.regions;
  const everywhere = !draft.country && !draft.region;
  const pickCountry = (country) => setDraft({ country, region: '' });
  const pickRegion = (key) => setDraft({ country: null, region: key });
  const target = draft.country ? byCode.get(draft.country.cca2) : draft.region ? counts.regions.find((entry) => entry.region.key === draft.region) : { online: counts.online, total: hosts.length };
  const goLabel = target?.online ? `Show ${target.online} online` : target?.total ? `Show ${target.total} Host${target.total === 1 ? '' : 's'}` : 'Show Hosts';
  const apply = () => { onApply({ country: draft.country, region: draft.region }); onClose(); };
  const chip = (key, selected, label, count, onPress, accessibilityLabel) => <Pressy key={key} scaleTo={0.94} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected }} onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
    <Text style={styles.chipText}>{label}</Text>{count ? <Text style={styles.count}>{count}</Text> : null}
  </Pressy>;
  return <Sheet visible={visible} onClose={onClose} style={styles.sheet}>
    <View style={styles.head}><Text style={styles.title}>Who do you want to meet?</Text><Pressy accessibilityLabel="Close country filter" onPress={onClose} style={styles.close}><X color={COLORS.text} size={18} /></Pressy></View>
    <View style={styles.search}><Search color={COLORS.textSecondary} size={16} /><TextInput accessibilityLabel="Search any country" style={styles.searchInput} placeholder="Search any country" placeholderTextColor={COLORS.textSecondary} value={query} onChangeText={setQuery} autoCorrect={false} /></View>
    <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 6 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {results.length ? <>
        <Text style={styles.label}>RESULTS</Text>
        <View style={styles.chips}>{results.map((country) => { const entry = byCode.get(country.cca2); return chip(country.cca2, draft.country?.cca2 === country.cca2, `${country.flag}  ${country.name}`, entry?.online || null, () => pickCountry(country), `Show Hosts in ${country.name}`); })}</View>
      </> : query.trim() ? <Text style={styles.none}>No country matches “{query.trim()}”.</Text> : null}
      <View style={styles.labelRow}><Text style={styles.label}>ONLINE NOW</Text>{counts.online ? <Text style={styles.live}>● {counts.online} Host{counts.online === 1 ? '' : 's'}</Text> : null}</View>
      <View style={styles.chips}>
        {chip('all', everywhere, '🌍  Everywhere', null, () => setDraft({ country: null, region: '' }), 'Show Hosts everywhere')}
        {counts.countries.slice(0, MAX_CHIPS).map(({ country, online }) => chip(country.cca2, draft.country?.cca2 === country.cca2, `${country.flag}  ${country.name}`, online || null, () => pickCountry(country), `Show Hosts in ${country.name}`))}
      </View>
      <Text style={styles.label}>REGIONS</Text>
      <View style={styles.regions}>{shownRegions.map(({ region, online, total }) => <Pressy key={region.key} scaleTo={0.95} outerStyle={styles.regionOuter} accessibilityRole="button" accessibilityLabel={`Show Hosts in ${region.name}`} accessibilityState={{ selected: draft.region === region.key }} onPress={() => pickRegion(region.key)} style={[styles.region, draft.region === region.key && styles.chipOn]}>
        <View style={[styles.regionIcon, { backgroundColor: region.tint }]}><Text style={{ fontSize: 16 }}>{region.emoji}</Text></View>
        <View style={{ flex: 1 }}><Text style={styles.regionName} numberOfLines={2}>{region.name}</Text><Text style={styles.regionSub}>{online ? `${online} online` : total ? `${total} Host${total === 1 ? '' : 's'}` : 'No Hosts yet'}</Text></View>
      </Pressy>)}</View>
    </ScrollView>
    <View style={styles.foot}>
      <Pressy outerStyle={{ flex: 1 }} accessibilityLabel="Clear country filter" onPress={() => { onApply({ country: null, region: '' }); onClose(); }} style={styles.clear}><Text style={styles.clearText}>Clear</Text></Pressy>
      <Pressy outerStyle={{ flex: 2 }} accessibilityLabel={goLabel} onPress={apply} style={styles.go}><Text style={styles.goText}>{goLabel}</Text></Pressy>
    </View>
  </Sheet>;
};

const styles = StyleSheet.create({
  sheet: { maxHeight: '88%' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: COLORS.text, fontSize: 19, fontWeight: '900' },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surfaceAlt },
  search: { marginTop: 12, height: 44, borderRadius: 13, backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.border, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 14, paddingVertical: 0 },
  scroll: { flexGrow: 0 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '900', letterSpacing: 1, marginTop: 16, marginBottom: 8 },
  live: { color: COLORS.onlineText, fontSize: 12, fontWeight: '700', marginTop: 8 },
  none: { color: COLORS.textSecondary, fontSize: 13, marginTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { height: 38, paddingHorizontal: 12, borderRadius: 13, backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.border, flexDirection: 'row', alignItems: 'center', gap: 7 },
  chipOn: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  chipText: { color: COLORS.text, fontSize: 13.5, fontWeight: '700' },
  count: { color: COLORS.onlineText, fontSize: 11.5, fontWeight: '800' },
  regions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  regionOuter: { width: '49%' },
  region: { minHeight: 52, borderRadius: 14, backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.border, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10, paddingVertical: 6 },
  regionIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  regionName: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  regionSub: { color: COLORS.textSecondary, fontSize: 11, marginTop: 1 },
  foot: { flexDirection: 'row', gap: 10, marginTop: 14 },
  clear: { height: 50, borderRadius: 25, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  clearText: { color: COLORS.text, fontWeight: '800', fontSize: 15 },
  go: { height: 50, borderRadius: 25, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  goText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
});

export default CountrySheet;
