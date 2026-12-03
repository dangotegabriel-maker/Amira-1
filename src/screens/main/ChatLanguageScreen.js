import React, { useState } from 'react';
import { Alert, FlatList, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { useUser } from '../../context/UserContext';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { chatLanguageService } from '../../services/chatLanguageService';
import { CHAT_LANGUAGES, chatLanguageFor } from '../../utils/chatLanguages';
import { COLORS } from '../../theme/COLORS';

// Messages from others are translated into this language automatically.
const ChatLanguageScreen = () => {
  const { user } = useUser();
  const current = useSessionGuard();
  const [language, setLanguage] = useState(chatLanguageFor(user));
  const [auto, setAuto] = useState(user?.autoTranslate !== false);
  const [saving, setSaving] = useState(false);
  const save = async (patch, undo) => {
    setSaving(true);
    try { await chatLanguageService.set(patch); }
    catch (_) { if (current()) { undo(); Alert.alert('Not saved', 'Please try again.'); } }
    finally { if (current()) setSaving(false); }
  };
  const toggle = (value) => { const before = auto; setAuto(value); save({ autoTranslate: value }, () => setAuto(before)); };
  const choose = (code) => { if (saving || code === language) return; const before = language; setLanguage(code); save({ language: code }, () => setLanguage(before)); };
  return <View style={styles.container}>
    <View style={styles.card}>
      <View style={{ flex: 1 }}><Text style={styles.title}>Translate messages</Text><Text style={styles.detail}>Messages from others appear in your language. You can always tap to see the original.</Text></View>
      <Switch accessibilityLabel="Translate messages" value={auto} onValueChange={toggle} disabled={saving} trackColor={{ true: COLORS.primary }} />
    </View>
    <Text style={styles.section}>Your language</Text>
    <FlatList data={CHAT_LANGUAGES} keyExtractor={(item) => item.code} contentContainerStyle={styles.list}
      renderItem={({ item }) => <TouchableOpacity accessibilityRole="radio" accessibilityState={{ checked: item.code === language }} style={styles.row} onPress={() => choose(item.code)}>
        <Text style={styles.rowText}>{item.name}</Text>{item.code === language ? <View style={styles.dot} /> : null}
      </TouchableOpacity>} />
  </View>;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  card: { margin: 16, padding: 16, borderRadius: 16, backgroundColor: COLORS.surface, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '800' }, detail: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4, lineHeight: 18 },
  section: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '800', marginHorizontal: 20, marginBottom: 6, letterSpacing: 0.6 },
  list: { marginHorizontal: 16, backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden', paddingBottom: 4 },
  row: { minHeight: 50, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  rowText: { color: COLORS.text, fontSize: 15 }, dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.primary },
});

export default ChatLanguageScreen;
