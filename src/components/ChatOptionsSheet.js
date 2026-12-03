import React from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './ThemedText';
import { COLORS } from '../theme/COLORS';

// Bottom sheet for per-chat actions. Android alerts show at most three buttons,
// so chat settings, reporting and blocking live here together.
const ChatOptionsSheet = ({ visible, title, actions, onClose }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable style={styles.backdrop} accessibilityLabel="Close chat options" onPress={onClose} />
    <View style={styles.sheet}>
      {title ? <Text style={styles.title} numberOfLines={1}>{title}</Text> : null}
      {actions.filter(Boolean).map((action) => (
        <TouchableOpacity key={action.label} accessibilityRole="button" accessibilityLabel={action.label} style={styles.row}
          onPress={() => { onClose(); action.onPress(); }}>
          <Text style={[styles.label, action.destructive && styles.destructive]}>{action.label}</Text>
          {action.detail ? <Text style={styles.detail}>{action.detail}</Text> : null}
        </TouchableOpacity>
      ))}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancel" style={[styles.row, styles.cancel]} onPress={onClose}>
        <Text style={styles.cancelText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: 28, paddingTop: 10 },
  title: { textAlign: 'center', fontWeight: '800', color: COLORS.textSecondary, paddingVertical: 10, paddingHorizontal: 24 },
  row: { minHeight: 54, justifyContent: 'center', paddingHorizontal: 24, borderTopWidth: 1, borderTopColor: '#F2F2F4' },
  label: { fontSize: 16, color: COLORS.text, fontWeight: '600' },
  detail: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  destructive: { color: '#E5484D' },
  cancel: { marginTop: 6 },
  cancelText: { fontSize: 16, color: COLORS.textSecondary, textAlign: 'center', fontWeight: '700' },
});

export default ChatOptionsSheet;
