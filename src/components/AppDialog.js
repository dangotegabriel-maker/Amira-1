// Amira's pop-up style (the "Bright card" design): a white card with a round
// badge on top and pill buttons, scaling in over a dimmed screen.
//
// DialogHost takes over Alert.alert while it is mounted, so every existing
// Alert.alert(title, message, buttons, options) call in the app shows this card
// instead of the plain system box, with the same button behaviour. Buttons may
// also carry `sub` and `icon` to show a choice list (pick one, then confirm),
// which the plain system box simply ignores.
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Check, Sparkles, TriangleAlert } from 'lucide-react-native';
import { Text } from './ThemedText';
import { Gradient, Pressy } from './ui';
import { COLORS } from '../theme/COLORS';

const INK = '#16131A', MUTE = '#7A6E76', RED = '#E5484D';
const queue = [];
let notify = null;

export const showDialog = (dialog) => { queue.push(dialog); notify?.(); };

const asDialog = (title, message, buttons, options = {}) => ({
  title: title == null ? '' : String(title),
  message: message == null ? '' : String(message),
  buttons: Array.isArray(buttons) && buttons.length ? buttons : [{ text: 'OK' }],
  options: options || {},
});

const Badge = ({ dialog }) => {
  const danger = dialog.buttons.some((b) => b.style === 'destructive');
  const Icon = danger ? TriangleAlert : Sparkles;
  return <View style={styles.badgeRing}>
    <Gradient colors={danger ? ['#FF6B6F', '#C81E52'] : [COLORS.primary, COLORS.secondary]} radius={30} style={styles.badge}>
      {dialog.options.badge ? <Text style={styles.badgeEmoji}>{dialog.options.badge}</Text> : <Icon color="#FFFFFF" size={24} strokeWidth={2.4} />}
    </Gradient>
  </View>;
};

const Pill = ({ title, kind, onPress }) => <Pressy accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={[styles.pill, styles[`pill_${kind}`]]}>
  <Text style={[styles.pillText, kind === 'light' && { color: INK }]}>{title}</Text>
</Pressy>;

const ChoiceRow = ({ button, selected, onPress }) => {
  const Icon = button.icon;
  return <Pressable accessibilityRole="radio" accessibilityLabel={button.text} accessibilityState={{ selected, checked: selected }} onPress={onPress}
    style={[styles.choice, selected && styles.choiceOn]}>
    {Icon ? <Icon color={selected ? COLORS.primary : '#8B5CF6'} size={22} strokeWidth={2.2} /> : null}
    <View style={{ flex: 1 }}>
      <Text style={styles.choiceTitle}>{button.text}</Text>
      {button.sub ? <Text style={styles.choiceSub}>{button.sub}</Text> : null}
    </View>
    <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <Check color="#FFFFFF" size={13} strokeWidth={3} /> : null}</View>
  </Pressable>;
};

export const DialogHost = () => {
  const [dialog, setDialog] = useState(null);
  const [choice, setChoice] = useState(0);
  const v = useRef(new Animated.Value(0)).current;
  const showing = useRef(false);

  useEffect(() => {
    const next = () => {
      if (showing.current || !queue.length) return;
      showing.current = true;
      setChoice(0);
      setDialog(queue.shift());
    };
    notify = next;
    const original = Alert.alert;
    Alert.alert = (...args) => showDialog(asDialog(...args));
    next();
    return () => { notify = null; Alert.alert = original; };
  }, []);

  useEffect(() => {
    if (!dialog) return;
    v.setValue(0);
    Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 7 }).start();
  }, [dialog, v]);

  if (!dialog) return null;
  const { title, message, buttons, options } = dialog;
  const choices = buttons.filter((b) => b.sub && b.style !== 'cancel');
  const cancel = buttons.find((b) => b.style === 'cancel');
  const actions = buttons.filter((b) => b.style !== 'cancel' && !choices.includes(b));
  const dismissible = Boolean(cancel || options.cancelable || choices.length);

  const close = (after) => {
    showing.current = false;
    setDialog(null);
    // Let the card go first, the same as the system box, then run the button.
    setTimeout(() => { try { after?.(); } finally { notify?.(); } }, 0);
  };
  const dismiss = () => {
    if (!dismissible) return;
    close(cancel ? cancel.onPress : options.onDismiss);
  };

  let primaryUsed = false;
  const kindFor = (b) => {
    if (b.style === 'destructive') return 'danger';
    if (!primaryUsed) { primaryUsed = true; return 'dark'; }
    return 'light';
  };

  return <Modal transparent visible animationType="fade" onRequestClose={dismiss} statusBarTranslucent>
    <View style={styles.wrap}>
      <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={dismiss} />
      <Animated.View accessibilityViewIsModal style={[styles.card, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }]}>
        <Badge dialog={dialog} />
        {title ? <Text accessibilityRole="header" style={styles.title}>{title}</Text> : null}
        {message ? <Text style={styles.message}>{message}</Text> : null}
        {choices.length ? <>
          <View style={{ marginTop: 16, gap: 10 }}>{choices.map((b, i) => <ChoiceRow key={i} button={b} selected={choice === i} onPress={() => setChoice(i)} />)}</View>
          <View style={{ marginTop: 18 }}><Pill title={options.confirmText || 'Continue'} kind="dark" onPress={() => close(choices[choice]?.onPress)} /></View>
        </> : null}
        {actions.length ? <View style={{ marginTop: choices.length ? 8 : 18, gap: 8 }}>
          {actions.map((b, i) => <Pill key={i} title={b.text || 'OK'} kind={choices.length ? 'light' : kindFor(b)} onPress={() => close(b.onPress)} />)}
        </View> : null}
        {cancel ? <View style={{ marginTop: 8 }}><Pill title={cancel.text || 'Cancel'} kind="light" onPress={() => close(cancel.onPress)} /></View>
          : choices.length ? <Text accessibilityRole="button" style={styles.cancelLink} onPress={dismiss}>Cancel</Text> : null}
      </Animated.View>
    </View>
  </Modal>;
};

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: 'rgba(8,6,10,0.62)', alignItems: 'center', justifyContent: 'center', padding: 22 },
  card: { width: '100%', maxWidth: 360, backgroundColor: '#FFFFFF', borderRadius: 30, paddingTop: 40, paddingHorizontal: 20, paddingBottom: 20, marginTop: 30,
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 18 },
  badgeRing: { position: 'absolute', top: -32, alignSelf: 'center', width: 64, height: 64, borderRadius: 32, backgroundColor: '#FFFFFF', padding: 5 },
  badge: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badgeEmoji: { fontSize: 24 },
  title: { color: INK, fontSize: 19, fontWeight: '800', textAlign: 'center', letterSpacing: -0.2 },
  message: { color: MUTE, fontSize: 13.5, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  pill: { height: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  pill_dark: { backgroundColor: INK },
  pill_danger: { backgroundColor: RED },
  pill_light: { backgroundColor: '#F4EEF1' },
  pillText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: 2, borderColor: '#EEE6EA', paddingVertical: 12, paddingHorizontal: 14 },
  choiceOn: { borderColor: COLORS.primary, backgroundColor: '#FFF0F4' },
  choiceTitle: { color: INK, fontSize: 14.5, fontWeight: '700' },
  choiceSub: { color: MUTE, fontSize: 11.5, marginTop: 1 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#DDD3D8', alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  cancelLink: { color: MUTE, fontSize: 13.5, fontWeight: '600', textAlign: 'center', marginTop: 14, paddingVertical: 4 },
});
