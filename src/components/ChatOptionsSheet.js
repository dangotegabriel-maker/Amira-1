import React from 'react';
import { StyleSheet } from 'react-native';
import { Ban, BellOff, Bell, Eraser, Flag, Pin, PinOff, Settings2, Undo2 } from 'lucide-react-native';
import { Text } from './ThemedText';
import { COLORS } from '../theme/COLORS';
import { Button, Row, Sheet } from './ui';

const ICON = (label) => /^Unpin/.test(label) ? PinOff : /^Pin/.test(label) ? Pin : /^Unmute/.test(label) ? Bell : /^Mute/.test(label) ? BellOff
  : /^Clear/.test(label) ? Eraser : /^Report/.test(label) ? Flag : /^Unblock/.test(label) ? Undo2 : /^Block/.test(label) ? Ban : Settings2;

// Bottom sheet for per-chat actions. Android alerts show at most three buttons,
// so chat settings, reporting and blocking live here together.
const ChatOptionsSheet = ({ visible, title, actions, onClose }) => (
  <Sheet visible={visible} onClose={onClose}>
    {title ? <Text style={styles.title} numberOfLines={1}>{title}</Text> : null}
    {actions.filter(Boolean).map((action) => (
      <Row key={action.label} icon={ICON(action.label)} title={action.label} sub={action.detail} danger={action.destructive} right={null} accessibilityLabel={action.label}
        onPress={() => { onClose(); action.onPress(); }} />
    ))}
    <Button variant="ghost" title="Cancel" accessibilityLabel="Cancel" onPress={onClose} style={{ marginTop: 12 }} />
  </Sheet>
);

const styles = StyleSheet.create({
  title: { fontWeight: '800', fontSize: 18, color: COLORS.text, marginBottom: 6 },
});

export default ChatOptionsSheet;
