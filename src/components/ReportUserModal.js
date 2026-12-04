import { reportService } from '../services/reportService';
import { useSessionGuard } from '../hooks/useSessionGuard';
import { useActionLock } from '../hooks/useActionLock';
// src/components/ReportUserModal.js
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Text } from './ThemedText';
import { Button, Field, Option, Pressy, Sheet } from './ui';
import { COLORS } from '../theme/COLORS';
import { Flag, X } from 'lucide-react-native';

const REASONS = [
  'Harassment',
  'Inappropriate Content',
  'Spam',
  'Fraud/Scam',
  'Underage',
  'Other'
];

const ReportUserModal = ({ visible, onClose, onReport, userName, targetKey }) => {
  const current = useSessionGuard(targetKey, visible);
  const owner = useSessionGuard(targetKey);
  const runAction = useActionLock(owner);
  const pending = useMemo(() => ({ request: null }), [owner]);
  const [busy, setBusy] = useState(false);
  const [selectedReason, setSelectedReason] = useState(null);
  const [additionalInfo, setAdditionalInfo] = useState('');

  useEffect(() => { setSelectedReason(null); setAdditionalInfo(''); setBusy(false); }, [owner]);
  const handleReport = () => runAction('report', async () => {
    if (!current() || !selectedReason) return;
    setBusy(true);
    try {
      const signature=JSON.stringify([selectedReason,additionalInfo]);
      if(pending.request?.signature!==signature)pending.request={signature,id:reportService.requestId()};
      const confirmed = await onReport(selectedReason, additionalInfo, pending.request.id);
      if (current() && confirmed === true) { pending.request=null; setSelectedReason(null); setAdditionalInfo(''); onClose(); }
    } finally { if (owner()) setBusy(false); }
  });

  return (
    <Sheet visible={visible} onClose={onClose}>
      <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Report {userName}</Text>
          <Pressy accessibilityLabel="Close report" onPress={onClose} style={styles.close}><X color={COLORS.text} size={20} /></Pressy>
        </View>
        <Text style={styles.subtitle}>Your report is private. Our moderation team reviews it.</Text>
        {REASONS.map((item) => <Option key={item} compact title={item} selected={selectedReason === item} onPress={busy ? undefined : () => setSelectedReason(item)} style={{ marginBottom: 8 }} />)}
        <Field placeholder="Tell us more (optional)..." editable={!busy} multiline numberOfLines={4} value={additionalInfo} onChangeText={setAdditionalInfo} />
        <Button title="Send Report" icon={Flag} disabled={!selectedReason} loading={busy} onPress={handleReport} style={{ marginTop: 12 }} />
      </ScrollView>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 21, fontWeight: '800', color: COLORS.text, flex: 1 },
  close: { width: 36, height: 36, borderRadius: 12, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  subtitle: { fontSize: 13.5, color: COLORS.textSecondary, marginTop: 4, marginBottom: 14, lineHeight: 19 },
});

export default ReportUserModal;
