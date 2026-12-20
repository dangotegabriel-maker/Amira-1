import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Keyboard, PanResponder, Platform, StyleSheet, TextInput, View } from 'react-native';
import { Send } from 'lucide-react-native';
import { Text } from './ThemedText';
import { Pressy } from './ui';
import { messagingService } from '../services/messagingService';

// See-through chat that floats over the video during a call. Only messages
// sent since the call screen opened are shown. Swiping it from left to right
// slides it away; the chat button on the call controls brings it back.

const MAX_SHOWN = 6;
export const SWIPE_AWAY_DX = 60;

const millisOf = (value) => {
  if (!value) return null;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (Number.isFinite(value.seconds)) return value.seconds * 1000;
  return null;
};

// Messages sent during this call, newest last. A message still waiting for
// its server time is new by definition.
export const callMessagesSince = (rows, sinceMs, max = MAX_SHOWN) => (Array.isArray(rows) ? rows : [])
  .filter((row) => row && typeof row.text === 'string' && row.text.trim())
  .filter((row) => { const at = millisOf(row.createdAt); return at === null || at >= sinceMs; })
  .slice(-max);

export const isSwipeAway = (gesture) => gesture.dx > SWIPE_AWAY_DX && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5;

const CallChatOverlay = ({ visible, onHide, myUid, peerUid, bottom = 120 }) => {
  const openedAt = useRef(Date.now() - 5000).current;
  const [rows, setRows] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const slide = useRef(new Animated.Value(0)).current;
  const conversationId = useMemo(() => (myUid && peerUid ? messagingService.getConversationId(myUid, peerUid) : null), [myUid, peerUid]);

  useEffect(() => {
    if (!conversationId) return undefined;
    return messagingService.subscribeMessages(conversationId, setRows, () => setError('Chat could not load.'));
  }, [conversationId]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (event) => setKeyboardHeight(event?.endCoordinates?.height || 0));
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => { if (visible) slide.setValue(0); }, [visible, slide]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) => gesture.dx > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderMove: (_event, gesture) => slide.setValue(Math.max(0, gesture.dx)),
    onPanResponderRelease: (_event, gesture) => {
      if (isSwipeAway(gesture)) {
        Keyboard.dismiss();
        Animated.timing(slide, { toValue: 500, duration: 180, useNativeDriver: true }).start(() => onHide?.());
      } else {
        Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start();
      }
    },
    onPanResponderTerminate: () => Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start(),
  }), [slide, onHide]);

  if (!visible || !peerUid) return null;

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true); setError('');
    try {
      await messagingService.sendText(peerUid, body);
      setText('');
    } catch (sendError) {
      setError(sendError?.message || 'Message not sent.');
    } finally {
      setSending(false);
    }
  };

  const shown = callMessagesSince(rows, openedAt);
  const lift = keyboardHeight > 0 ? keyboardHeight + 8 : bottom;

  return <Animated.View testID="call-chat-overlay" {...pan.panHandlers} style={[styles.wrap, { bottom: lift, transform: [{ translateX: slide }] }]}>
    {shown.map((row) => {
      const mine = row.senderId === myUid;
      return <View key={row.id} style={[styles.bubble, mine && styles.mine]}>
        <Text style={styles.bubbleText}>{row.text}</Text>
      </View>;
    })}
    {error ? <Text style={styles.error}>{error}</Text> : null}
    <View style={styles.inputRow}>
      <TextInput
        accessibilityLabel="Call chat message"
        value={text}
        onChangeText={setText}
        placeholder="Say something…"
        placeholderTextColor="rgba(255,255,255,0.6)"
        style={styles.input}
        maxLength={500}
        returnKeyType="send"
        onSubmitEditing={send}
      />
      <Pressy accessibilityLabel="Send call chat message" onPress={send} disabled={sending || !text.trim()} style={styles.send}>
        <Send color="white" size={18} />
      </Pressy>
    </View>
    <Text style={styles.hint}>Swipe right to hide</Text>
  </Animated.View>;
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 88, gap: 6 },
  bubble: { alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 },
  mine: { backgroundColor: 'rgba(255,77,122,0.35)' },
  bubbleText: { color: 'white', fontSize: 14.5, fontWeight: '600' },
  error: { color: '#FFB4B4', fontSize: 12.5, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  input: { flex: 1, color: 'white', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 22, paddingHorizontal: 14, paddingVertical: Platform.OS === 'ios' ? 10 : 7, fontSize: 14.5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,77,122,0.8)', alignItems: 'center', justifyContent: 'center' },
  hint: { color: 'rgba(255,255,255,0.55)', fontSize: 11, marginLeft: 6 },
});

export default CallChatOverlay;
