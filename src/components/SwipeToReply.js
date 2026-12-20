import React, { useRef } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import { Reply } from 'lucide-react-native';
import { COLORS } from '../theme/COLORS';

const TRIGGER = 56;

// Drag a message to the right to reply to it. Vertical scrolling keeps working
// because the gesture only starts on a clearly sideways drag.
const SwipeToReply = ({ onReply, children, style, enabled = true }) => {
  const x = useRef(new Animated.Value(0)).current;
  const fired = useRef(false);
  const responder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => enabled && g.dx > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
    onPanResponderGrant: () => { fired.current = false; },
    onPanResponderMove: (_e, g) => {
      const dx = Math.max(0, Math.min(g.dx, 90));
      x.setValue(dx);
      if (dx >= TRIGGER && !fired.current) { fired.current = true; try { require('../services/hapticService').hapticService.lightImpact(); } catch (_) {} }
    },
    onPanResponderRelease: () => {
      if (fired.current) onReplyRef.current?.();
      Animated.spring(x, { toValue: 0, useNativeDriver: true, friction: 7 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
  })).current;
  const onReplyRef = useRef(onReply);
  onReplyRef.current = onReply;
  const iconOpacity = x.interpolate({ inputRange: [0, TRIGGER], outputRange: [0, 1], extrapolate: 'clamp' });
  return (
    <View style={style}>
      <Animated.View pointerEvents="none" style={[styles.icon, { opacity: iconOpacity }]}><Reply color={COLORS.textSecondary} size={18} /></Animated.View>
      <Animated.View {...(enabled ? responder.panHandlers : {})} style={{ transform: [{ translateX: x }] }}>{children}</Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  icon: { position: 'absolute', left: -26, top: 0, bottom: 0, justifyContent: 'center' },
});

export default SwipeToReply;
