// Swipe Feed building blocks. Every screen is put together from these so the
// app matches the approved mockups: dark surfaces, 14-16px corners, pink for
// actions, gold for Credits and VIP. Presses, tabs, sheets and lists animate
// on the native driver so they stay smooth.
import React, { useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as SafeArea from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Text, TextInput } from './ThemedText';
import { COLORS } from '../theme/COLORS';

export const UI = {
  bg: COLORS.background, sf: COLORS.surface, line: COLORS.border, ink: COLORS.text, mute: COLORS.textSecondary,
  acc: COLORS.primary, acc2: COLORS.secondary, soft: COLORS.primarySoft, goldSoft: COLORS.secondarySoft, green: '#16A34A', greenText: '#4ADE80',
  r: 16, b: 14,
};

const ZERO = { top: 0, bottom: 0, left: 0, right: 0 };
// Safe-area insets that fall back to zero when no provider is mounted (tests, previews).
export const useInsets = SafeArea.SafeAreaInsetsContext
  ? () => useContext(SafeArea.SafeAreaInsetsContext) || ZERO
  : SafeArea.useSafeAreaInsets ? () => ({ ...ZERO, ...SafeArea.useSafeAreaInsets() }) : () => ZERO;

const spring = (value, toValue) => Animated.spring(value, { toValue, useNativeDriver: true, speed: 40, bounciness: 6 });

// A Pressable that eases down to 97% while pressed and springs back.
export const Pressy = ({ style, outerStyle, children, onPress, disabled, scaleTo = 0.97, ...props }) => {
  const scale = useRef(new Animated.Value(1)).current;
  return <Pressable style={outerStyle} disabled={disabled} onPress={onPress} onPressIn={() => spring(scale, scaleTo).start()} onPressOut={() => spring(scale, 1).start()} {...props}>
    <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
  </Pressable>;
};

// Fades and lifts content in. Lists pass an index for a short stagger.
export const FadeIn = ({ children, index = 0, style, from = 12, duration = 320 }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration, delay: Math.min(index, 8) * 45, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, index, duration]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
};

let gradientId = 0;
const useGradientId = () => { const id = useRef(null); if (!id.current) { gradientId += 1; id.current = `g${gradientId}`; } return id.current; };

// Fills its parent with a linear gradient (left-top to right-bottom by default).
// Split "rgba(r,g,b,a)" into an opaque colour and an opacity. Android's SVG
// renderer can drop the alpha of an rgba stop colour and draw it fully
// opaque, which turned every photo fade into a black sheet.
export const stopColorProps = (color) => {
  const match = typeof color === 'string' && color.replace(/\s+/g, '').match(/^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/i);
  if (!match) return { stopColor: color, stopOpacity: 1 };
  const opacity = Math.max(0, Math.min(1, Number(match[4])));
  return { stopColor: `rgb(${match[1]},${match[2]},${match[3]})`, stopOpacity: Number.isFinite(opacity) ? opacity : 1 };
};

export const Gradient = ({ colors = [UI.acc, UI.acc2], style, angle = 'diag', radial, children, radius = 0 }) => {
  const id = useGradientId();
  const [x2, y2] = angle === 'h' ? ['1', '0'] : angle === 'v' ? ['0', '1'] : ['1', '1'];
  return <View style={[{ overflow: 'hidden', borderRadius: radius, zIndex: 0 }, style]}>
    <Svg style={[StyleSheet.absoluteFill, { zIndex: -1 }]} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>{radial
        ? <RadialGradient id={id} cx="50%" cy="40%" r="70%">{colors.map((c, i) => <Stop key={i} offset={i / (colors.length - 1)} {...stopColorProps(c)} />)}</RadialGradient>
        : <LinearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>{colors.map((c, i) => <Stop key={i} offset={i / (colors.length - 1)} {...stopColorProps(c)} />)}</LinearGradient>}</Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
    {children}
  </View>;
};

// Dark fade over photos so white text stays readable.
export const Shade = ({ style, from = 'rgba(0,0,0,0)', to = 'rgba(0,0,0,0.85)' }) => <Gradient angle="v" colors={[from, from, to]} style={[StyleSheet.absoluteFill, style]} />;

// The screen frame: dark background, safe area, scrollable body and an optional footer.
export const Screen = ({ children, footer, scroll = true, padded = true, top = false, style, contentStyle, refreshControl, testID }) => {
  const insets = useInsets();
  const body = scroll
    ? <ScrollView style={{ flex: 1 }} contentContainerStyle={[padded && styles.pad, { paddingBottom: 24 }, contentStyle]} keyboardShouldPersistTaps="handled" refreshControl={refreshControl} showsVerticalScrollIndicator={false}>{children}</ScrollView>
    : <View style={[{ flex: 1 }, padded && styles.pad, contentStyle]}>{children}</View>;
  return <View testID={testID} style={[styles.screen, top && { paddingTop: insets.top + 8 }, style]}>
    {body}
    {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>{footer}</View> : null}
  </View>;
};

// Header with a rounded back button and a centred bold title.
export const AppHeader = ({ title, titleNode, onBack, right, style }) => {
  const insets = useInsets();
  return <View style={[styles.header, { paddingTop: insets.top + 6 }, titleNode && styles.headerLine, style]}>
    {onBack ? <Pressy accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack} style={[styles.back, titleNode && styles.backBare]}><ChevronLeft color={UI.ink} size={titleNode ? 24 : 20} strokeWidth={2.2} /></Pressy> : <View style={styles.backSpace} />}
    {titleNode ? <View style={{ flex: 1, marginLeft: 4 }}>{titleNode}</View> : <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">{title}</Text>}
    {right ? <View style={styles.headerRight}>{right}</View> : titleNode ? null : <View style={styles.backSpace} />}
  </View>;
};

export const BigTitle = ({ children, style }) => <Text accessibilityRole="header" style={[styles.big, style]}>{children}</Text>;
export const Lead = ({ children, style }) => <Text style={[styles.lead, style]}>{children}</Text>;
export const SectionLabel = ({ children, style }) => <Text style={[styles.sec, style]}>{String(children).toUpperCase()}</Text>;
export const Small = ({ children, style, ...p }) => <Text style={[styles.small, style]} {...p}>{children}</Text>;

const BTN = {
  primary: { bg: UI.acc, fg: '#FFFFFF' }, ghost: { bg: UI.sf, fg: UI.ink, border: UI.line }, gold: { bg: UI.acc2, fg: '#1A1200' },
  green: { bg: UI.green, fg: '#FFFFFF' }, white: { bg: '#FFFFFF', fg: UI.acc }, danger: { bg: UI.sf, fg: '#FF5A5F', border: UI.line },
};
export const Button = ({ title, onPress, variant = 'primary', icon: Icon, disabled, loading, style, textStyle, accessibilityLabel, testID, small, children }) => {
  const c = BTN[variant] || BTN.primary;
  return <Pressy testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel || title} accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }} disabled={disabled || loading} onPress={onPress}
    style={[styles.btn, small && styles.btnSmall, { backgroundColor: c.bg }, c.border && { borderWidth: 1, borderColor: c.border }, (disabled && !loading) && { opacity: 0.45 }, style]}>
    {loading ? <ActivityIndicator color={c.fg} /> : <>
      {Icon ? <Icon color={c.fg} size={small ? 16 : 18} strokeWidth={2.4} /> : null}
      {title ? <Text style={[styles.btnText, small && { fontSize: 13 }, { color: c.fg }, textStyle]}>{title}</Text> : null}
      {children}
    </>}
  </Pressy>;
};

export const Card = ({ children, style, onPress, ...p }) => onPress
  ? <Pressy onPress={onPress} style={[styles.card, style]} {...p}>{children}</Pressy>
  : <View style={[styles.card, style]} {...p}>{children}</View>;

// Icon in a soft pink rounded square.
export const IconTile = ({ icon: Icon, size = 38, iconSize, color = UI.acc, bg = UI.soft, radius, style }) => <View style={[{ width: size, height: size, borderRadius: radius ?? Math.round(size * 0.3), backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }, style]}>
  {Icon ? <Icon color={color} size={iconSize || Math.round(size * 0.5)} strokeWidth={2.2} /> : null}
</View>;

export const Avatar = ({ uri, size = 44, online, ring, style, name }) => <View style={[{ width: size, height: size }, style]}>
  {uri ? <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: UI.sf, borderWidth: ring ? 2 : 0, borderColor: ring || 'transparent' }} />
    : <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: UI.soft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: UI.acc, fontWeight: '800', fontSize: size * 0.4 }}>{String(name || '?').slice(0, 1).toUpperCase()}</Text></View>}
  {online ? <View style={[styles.onlineDot, { width: Math.max(10, size * 0.24), height: Math.max(10, size * 0.24), borderRadius: size }]} /> : null}
</View>;

// A list row: icon tile or photo, title and subtitle, and a right side (chevron by default).
export const Row = ({ icon, image, title, sub, right, onPress, danger, style, accessibilityLabel, disabled, testID, name, titleStyle }) => {
  const content = <>
    {image !== undefined ? <Avatar uri={image} name={name || title} size={44} /> : icon ? <IconTile icon={icon} color={danger ? '#FF5A5F' : UI.acc} /> : null}
    <View style={{ flex: 1 }}>
      <Text style={[styles.rowTitle, danger && { color: '#FF5A5F' }, titleStyle]} numberOfLines={2}>{title}</Text>
      {sub ? <Text style={styles.rowSub} numberOfLines={2}>{sub}</Text> : null}
    </View>
    {right === undefined ? (onPress ? <ChevronRight color={UI.mute} size={18} /> : null) : right}
  </>;
  return onPress
    ? <Pressy testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel || title} disabled={disabled} onPress={onPress} style={[styles.row, disabled && { opacity: 0.6 }, style]}>{content}</Pressy>
    : <View testID={testID} accessibilityLabel={accessibilityLabel} accessibilityState={disabled ? { disabled: true } : undefined} style={[styles.row, disabled && { opacity: 0.6 }, style]}>{content}</View>;
};

export const Pill = ({ label, active, onPress, icon: Icon, gold, style, accessibilityLabel, small, role = 'button', disabled }) => {
  const fg = active ? '#FFFFFF' : gold ? UI.acc2 : UI.ink;
  const body = <>{Icon ? <Icon color={fg} size={14} strokeWidth={2.4} /> : null}<Text style={[styles.pillText, small && { fontSize: 11.5 }, { color: fg }]}>{label}</Text></>;
  const s = [styles.pill, small && { paddingVertical: 5, paddingHorizontal: 10 }, active && styles.pillOn, gold && !active && styles.pillGold, style];
  return onPress ? <Pressy accessibilityRole={role} accessibilityLabel={accessibilityLabel || label} accessibilityState={{ selected: Boolean(active), disabled: Boolean(disabled) }} disabled={disabled} onPress={onPress} style={[s, disabled && { opacity: 0.45 }]}>{body}</Pressy> : <View style={s}>{body}</View>;
};
export const Pills = ({ children, style }) => <View style={[styles.pills, style]}>{children}</View>;

// Horizontal chip row used for inbox and list filters.
export const ChipBar = ({ options, value, onChange, style, role }) => <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0 }, style]} contentContainerStyle={{ gap: 7, paddingRight: 8 }}>
  {options.map((o) => { const key = typeof o === 'string' ? o : o.key; const label = typeof o === 'string' ? o : o.label; return <Pill key={key} role={role} label={label} active={value === key} onPress={() => onChange?.(key)} accessibilityLabel={o.accessibilityLabel || label} />; })}
</ScrollView>;

// Two or three way switch with a pink thumb that slides between options.
export const Segmented = ({ options, value, onChange, style }) => {
  const [w, setW] = useState(0);
  const index = Math.max(0, options.findIndex((o) => (o.key ?? o) === value));
  const x = useRef(new Animated.Value(index)).current;
  useEffect(() => { Animated.spring(x, { toValue: index, useNativeDriver: true, speed: 22, bounciness: 4 }).start(); }, [index, x]);
  const seg = w ? (w - 8) / options.length : 0;
  return <View style={[styles.seg, style]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
    {seg ? <Animated.View style={[styles.segThumb, { width: seg, transform: [{ translateX: Animated.multiply(x, seg) }] }]} /> : null}
    {options.map((o) => { const key = o.key ?? o; const label = o.label ?? o; const on = key === value; return <Pressable key={key} accessibilityRole="tab" accessibilityLabel={o.accessibilityLabel || label} accessibilityState={{ selected: on }} onPress={() => onChange?.(key)} style={styles.segItem}>
      <Text style={[styles.segText, on && { color: '#FFFFFF' }]}>{label}</Text>
    </Pressable>; })}
  </View>;
};

// Text tabs with a pink underline that slides to the active tab.
export const TopTabs = ({ options, value, onChange, style }) => {
  const [layouts, setLayouts] = useState({});
  const index = Math.max(0, options.findIndex((o) => (o.key ?? o) === value));
  const cur = layouts[index];
  const x = useRef(new Animated.Value(0)).current;
  const sw = useRef(new Animated.Value(1)).current;
  useEffect(() => { if (cur) Animated.parallel([Animated.spring(x, { toValue: cur.x + cur.w / 2, useNativeDriver: true, speed: 22, bounciness: 4 }), Animated.spring(sw, { toValue: cur.w, useNativeDriver: true, speed: 22, bounciness: 4 })]).start(); }, [cur?.x, cur?.w, x, sw]);
  return <View style={[styles.ttabs, style]}>
    {options.map((o, i) => { const key = o.key ?? o; const label = o.label ?? o; const on = key === value; return <Pressable key={key} accessibilityRole="tab" accessibilityLabel={o.accessibilityLabel || label} accessibilityState={{ selected: on }} onPress={() => onChange?.(key)} onLayout={(e) => { const { x: lx, width } = e.nativeEvent.layout; setLayouts((l) => ({ ...l, [i]: { x: lx, w: width } })); }} style={styles.ttab}>
      <Text style={[styles.ttabText, on && { color: UI.ink }]}>{label}</Text>
    </Pressable>; })}
    {cur ? <Animated.View style={[styles.ttabBar, { transform: [{ translateX: Animated.subtract(x, 0.5) }, { scaleX: sw }] }]} /> : null}
  </View>;
};

export const FieldLabel = ({ children }) => <Text style={styles.lbl}>{children}</Text>;
// Input with a pink 2px border while focused.
export const Field = React.forwardRef(({ label, icon: Icon, right, style, inputStyle, onFocus, onBlur, active, multiline, ...props }, ref) => {
  const [focus, setFocus] = useState(false);
  const on = focus || active;
  return <View>
    {label ? <FieldLabel>{label}</FieldLabel> : null}
    <View style={[styles.inp, multiline && { height: 96, alignItems: 'flex-start', paddingTop: 12 }, on && styles.inpOn, style]}>
      {Icon ? <Icon color={UI.mute} size={18} /> : null}
      <TextInput ref={ref} multiline={multiline} style={[styles.inpText, multiline && { textAlignVertical: 'top', height: '100%' }, inputStyle]} placeholderTextColor={UI.mute} onFocus={(e) => { setFocus(true); onFocus?.(e); }} onBlur={(e) => { setFocus(false); onBlur?.(e); }} {...props} />
      {right}
    </View>
  </View>;
});
Field.displayName = 'Field';

export const Radio = ({ on }) => {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.spring(v, { toValue: on ? 1 : 0, useNativeDriver: true, speed: 30, bounciness: 10 }).start(); }, [on, v]);
  return <View style={[styles.radio, on && { borderColor: UI.acc }]}><Animated.View style={[styles.radioDot, { transform: [{ scale: v }] }]} /></View>;
};

// Big selectable card (gender, role, payment method, report reason).
export const Option = ({ icon, title, sub, selected, onPress, gold, image, right, style, accessibilityLabel, compact }) => <Pressy accessibilityRole="radio" accessibilityLabel={accessibilityLabel || title} accessibilityState={{ selected: Boolean(selected), checked: Boolean(selected) }} onPress={onPress}
  style={[styles.opt, compact && { padding: 13 }, selected && styles.optOn, style]}>
  {image || (icon ? <IconTile icon={icon} size={compact ? 38 : 46} radius={compact ? 11 : 14} color={gold ? UI.acc2 : UI.acc} bg={gold ? UI.goldSoft : UI.soft} /> : null)}
  <View style={{ flex: 1 }}><Text style={[styles.optTitle, compact && { fontSize: 14.5 }]}>{title}</Text>{sub ? <Text style={styles.optSub}>{sub}</Text> : null}</View>
  {right !== undefined ? right : <Radio on={selected} />}
</Pressy>;

// Sign-up progress dashes; the filled part grows when the step changes.
export const Steps = ({ total = 6, current = 1, style }) => <View style={[styles.steps, style]}>
  {Array.from({ length: total }).map((_, i) => <StepDash key={i} on={i < current} />)}
</View>;
const StepDash = ({ on }) => {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.timing(v, { toValue: on ? 1 : 0, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [on, v]);
  return <View style={styles.stepDash}><Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: UI.acc, borderRadius: 2, transform: [{ scaleX: v }] }]} /></View>;
};

export const ProgressBar = ({ value = 0, style, height = 6 }) => {
  const v = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(0);
  useEffect(() => { Animated.timing(v, { toValue: Math.max(0, Math.min(1, value)), duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [value, v]);
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height, borderRadius: height / 2, backgroundColor: UI.sf, overflow: 'hidden' }, style]}>
    {w ? <Animated.View style={{ width: w, height, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }] }}><Gradient angle="h" style={{ flex: 1 }} /></Animated.View> : null}
  </View>;
};

export const Stats = ({ items, style, boxed = true }) => <View style={[styles.stats, style]}>
  {items.map((s, i) => <View key={s.label || i} style={[styles.stat, !boxed && { backgroundColor: 'transparent' }]} accessibilityLabel={s.accessibilityLabel}>
    <Text style={[styles.statValue, s.color && { color: s.color }]}>{s.value}</Text><Text style={styles.statLabel}>{s.label}</Text>
  </View>)}
</View>;

export const Tag = ({ label, color = UI.acc, bg = UI.soft, style }) => <View style={[styles.tag, { backgroundColor: bg }, style]}><Text style={[styles.tagText, { color }]}>{label}</Text></View>;

export const Toggle = ({ value, onValueChange, accessibilityLabel, disabled }) => {
  const v = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => { Animated.spring(v, { toValue: value ? 1 : 0, useNativeDriver: false, speed: 24, bounciness: 6 }).start(); }, [value, v]);
  return <Pressable accessibilityRole="switch" accessibilityLabel={accessibilityLabel} accessibilityState={{ checked: Boolean(value), disabled: Boolean(disabled) }} disabled={disabled} onPress={() => onValueChange?.(!value)}
    style={{ opacity: disabled ? 0.5 : 1 }}>
    <Animated.View style={[styles.toggle, { backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: ['#3A3540', UI.acc] }) }]}>
      <Animated.View style={[styles.knob, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }]} />
    </Animated.View>
  </Pressable>;
};

// Bottom sheet: the scrim fades in and the sheet springs up.
export const Sheet = ({ visible, onClose, children, style, testID }) => {
  const [mounted, setMounted] = useState(visible);
  const v = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const insets = useInsets();
  useEffect(() => {
    if (visible) { setMounted(true); Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 3 }).start(); }
    else Animated.timing(v, { toValue: 0, duration: 200, useNativeDriver: true }).start(({ finished }) => { if (finished) setMounted(false); });
  }, [visible, v]);
  if (!mounted && !visible) return null;
  return <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)', opacity: v }]}><Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} /></Animated.View>
    <Animated.View testID={testID} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 18, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [500, 0] }) }] }, style]}>
      <View style={styles.grab} />
      {children}
    </Animated.View>
  </Modal>;
};

// Centred pop-up card that scales in over a dim background.
export const PopCard = ({ visible, onClose, children, style }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (visible) Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 8 }).start(); else v.setValue(0); }, [visible, v]);
  if (!visible) return null;
  return <Modal transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <View style={styles.popWrap}>
      <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View style={[styles.pop, style, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }] }]}>{children}</Animated.View>
    </View>
  </Modal>;
};

// Gentle pulse for the big call button and live badges.
export const usePulse = (active = true, scale = 1.08, duration = 900) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active || process.env.NODE_ENV === 'test') return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [active, v, duration]);
  return v.interpolate({ inputRange: [0, 1], outputRange: [1, scale] });
};

export const Check2 = ({ size = 22 }) => <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#22C55E', alignItems: 'center', justifyContent: 'center' }}><Check color="#FFFFFF" size={size * 0.6} strokeWidth={3} /></View>;

export const EmptyState = ({ icon, title, sub, action }) => <FadeIn style={{ alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 }}>
  {icon ? <IconTile icon={icon} size={64} radius={20} style={{ marginBottom: 14 }} /> : null}
  <Text style={{ color: UI.ink, fontSize: 17, fontWeight: '800', textAlign: 'center' }}>{title}</Text>
  {sub ? <Text style={{ color: UI.mute, fontSize: 13.5, textAlign: 'center', marginTop: 6, lineHeight: 19 }}>{sub}</Text> : null}
  {action ? <View style={{ marginTop: 16, alignSelf: 'stretch' }}>{action}</View> : null}
</FadeIn>;

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },
  pad: { paddingHorizontal: 18 },
  footer: { paddingHorizontal: 18, paddingTop: 10, backgroundColor: UI.bg, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, backgroundColor: UI.bg },
  back: { width: 38, height: 38, borderRadius: 12, backgroundColor: UI.sf, alignItems: 'center', justifyContent: 'center' },
  backSpace: { width: 38 },
  headerLine: { borderBottomWidth: 1, borderBottomColor: UI.line, paddingBottom: 10, paddingHorizontal: 12 },
  backBare: { backgroundColor: 'transparent', width: 30 },
  headerRight: { minWidth: 38, alignItems: 'flex-end' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 19, fontWeight: '800', color: UI.ink, marginHorizontal: 8 },
  big: { fontSize: 28, fontWeight: '800', color: UI.ink, marginTop: 8, marginBottom: 4, letterSpacing: -0.3 },
  lead: { color: UI.mute, fontSize: 14, lineHeight: 20, marginBottom: 18 },
  sec: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.4, color: UI.mute, marginTop: 16, marginBottom: 8, marginHorizontal: 2 },
  small: { color: UI.mute, fontSize: 12 },
  btn: { height: 54, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  btnSmall: { height: 38, borderRadius: 12, paddingHorizontal: 12 },
  btnText: { fontWeight: '800', fontSize: 15.5 },
  card: { backgroundColor: UI.sf, borderWidth: 1, borderColor: UI.line, borderRadius: 16, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: UI.sf, borderRadius: 14, marginBottom: 6 },
  rowTitle: { color: UI.ink, fontSize: 14.5, fontWeight: '700' },
  rowSub: { color: UI.mute, fontSize: 12, marginTop: 2 },
  onlineDot: { position: 'absolute', right: 0, bottom: 0, backgroundColor: '#22C55E', borderWidth: 2, borderColor: UI.bg },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: UI.sf, borderWidth: 1, borderColor: UI.line, alignSelf: 'flex-start' },
  pillOn: { backgroundColor: UI.acc, borderColor: UI.acc },
  pillGold: { backgroundColor: UI.soft, borderColor: 'transparent' },
  pillText: { fontSize: 12.5, fontWeight: '700', color: UI.ink },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  seg: { flexDirection: 'row', backgroundColor: UI.sf, borderRadius: 14, padding: 4, marginBottom: 12 },
  segThumb: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: 11, backgroundColor: UI.acc },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 9 },
  segText: { fontWeight: '700', color: UI.mute, fontSize: 13.5 },
  ttabs: { flexDirection: 'row', gap: 18, paddingHorizontal: 18, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: UI.line },
  ttab: { paddingTop: 8, paddingBottom: 10 },
  ttabText: { color: UI.mute, fontWeight: '700', fontSize: 14 },
  ttabBar: { position: 'absolute', left: 0, bottom: -1, width: 1, height: 3, backgroundColor: UI.acc },
  lbl: { fontSize: 12.5, color: UI.mute, fontWeight: '700', marginBottom: 6, marginHorizontal: 2 },
  inp: { height: 54, borderRadius: 14, backgroundColor: UI.sf, borderWidth: 1, borderColor: UI.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10, marginBottom: 10 },
  inpOn: { borderWidth: 2, borderColor: UI.acc, paddingHorizontal: 15 },
  inpText: { flex: 1, color: UI.ink, fontSize: 15, fontWeight: '600', paddingVertical: 0, outlineStyle: 'none' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: UI.line, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 6, borderColor: UI.acc, backgroundColor: '#FFFFFF' },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, backgroundColor: UI.sf, borderWidth: 1, borderColor: UI.line, marginBottom: 10 },
  optOn: { borderWidth: 2, borderColor: UI.acc, backgroundColor: UI.soft, padding: 15 },
  optTitle: { color: UI.ink, fontSize: 16, fontWeight: '700' },
  optSub: { color: UI.mute, fontSize: 12.5, marginTop: 2 },
  steps: { flexDirection: 'row', gap: 6, marginBottom: 14, marginTop: 4 },
  stepDash: { flex: 1, height: 4, borderRadius: 2, backgroundColor: UI.sf, overflow: 'hidden' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: UI.sf, borderRadius: 14, padding: 12, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800', color: UI.ink },
  statLabel: { fontSize: 11.5, color: UI.mute, marginTop: 2 },
  tag: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, alignSelf: 'flex-start' },
  tagText: { fontSize: 10.5, fontWeight: '800' },
  toggle: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: UI.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: 18, borderTopWidth: 1, borderColor: UI.line },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: UI.line, alignSelf: 'center', marginBottom: 14 },
  popWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  pop: { width: '100%', maxWidth: 360, backgroundColor: '#141217', borderRadius: 22, borderWidth: 1, borderColor: UI.line, overflow: 'hidden' },
});
