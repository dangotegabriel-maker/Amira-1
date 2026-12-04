import React, { useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';
import { Languages } from 'lucide-react-native';
import { FadeIn, Option, Row, SectionLabel, Toggle } from '../../components/ui';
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
  return <FlatList style={styles.container} data={CHAT_LANGUAGES} keyExtractor={(item) => item.code} contentContainerStyle={styles.list}
    ListHeaderComponent={<View>
      <Row icon={Languages} title="Translate messages" sub="Messages from others appear in your language. You can always tap to see the original." right={<Toggle accessibilityLabel="Translate messages" value={auto} onValueChange={toggle} disabled={saving} />} />
      <SectionLabel>Your language</SectionLabel>
    </View>}
    renderItem={({ item, index }) => <FadeIn index={Math.min(index, 8)}><Option compact title={item.name} accessibilityLabel={item.name} selected={item.code === language} onPress={() => choose(item.code)} style={{ marginBottom: 8 }} /></FadeIn>} />;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  list: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 30 },
});

export default ChatLanguageScreen;
