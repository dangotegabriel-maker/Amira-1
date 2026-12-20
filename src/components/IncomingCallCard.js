import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Image, StyleSheet, View } from 'react-native';
import { Camera, PhoneOff, Video, VideoOff } from 'lucide-react-native';
import { Avatar, Pressy, Shade, useInsets, usePulse } from './ui';
import { LocalRtcVideoView } from './RtcVideoView';
import { rtcService } from '../services/rtcService';
import { Text } from './ThemedText';
import { COLORS } from '../theme/COLORS';
import { blockService } from '../services/blockService';
import { callService } from '../services/callService';
import { publicIdentityService } from '../services/publicIdentityService';
import { useUser } from '../context/UserContext';
import { AmiraLevelBadge } from './AmiraLevelBadge';

const alwaysCurrent = () => true;
const IncomingCallCard = ({ call, navigation, onDismiss, isSessionCurrent = alwaysCurrent }) => {
  const pulse = usePulse(true, 1.14, 1000);
  const responseLock = useRef(false);
  const {user} = useUser();
  const [identityError,setIdentityError]=useState(false);
  const [identityVersion,setIdentityVersion]=useState(0);
  const [callerRecord, setCallerRecord] = useState(null);
  const caller = callerRecord?.ownerUid===user?.uid && callerRecord?.callId===(call?.callId || call?.id) ? callerRecord.profile : null;
  const setCaller = profile => setCallerRecord(profile ? {ownerUid:user?.uid,callId,profile} : null);
  const [responding, setResponding] = useState(false);

  const callId = call?.callId || call?.id;
  const insets = useInsets();
  // "See yourself first": your own front camera runs behind the caller card
  // while it rings, when the camera is already allowed. Otherwise the caller's
  // blurred photo fills the screen.
  const [previewOn, setPreviewOn] = useState(false);
  const answered = useRef(false);
  useEffect(() => {
    let alive = true;
    Promise.resolve().then(() => rtcService.startLocalPreview?.())
      .then((on) => { if (alive) setPreviewOn(Boolean(on)); }, () => {});
    return () => { alive = false; if (!answered.current) { try { rtcService.stopLocalPreview?.(); } catch (_) {} } };
  }, []);

  useEffect(() => {
    let alive=true; setCaller(null); setIdentityError(false);
    if (callId) publicIdentityService.calls([callId]).then(items=>{if(alive && isSessionCurrent()) {
      if (items[0]?.canInteract === false) { onDismiss?.(); return; }
      setCaller(items[0]?.identity || null);setIdentityError(!items[0]?.identity);
    }})
      .catch(()=>{if(alive && isSessionCurrent()) setIdentityError(true);});
    return ()=>{alive=false;};
  }, [callId,user?.uid,identityVersion,isSessionCurrent,onDismiss]);

  useEffect(() => {
    const expiresAtMs = Number(call?.expiresAtMs || 0);

    if (!expiresAtMs) return undefined;

    const remainingMs = expiresAtMs - Date.now();

    if (remainingMs <= 0) {
      onDismiss?.();
      return undefined;
    }

    const timer = setTimeout(() => {
      onDismiss?.();
    }, remainingMs + 250);

    return () => clearTimeout(timer);
  }, [callId, call?.expiresAtMs, onDismiss]);

  const handleExpiredCall = (error) => {
    const message = String(error?.message || '');

    if (
      message.includes('can no longer be answered') ||
      message.includes('not-ringable') ||
      message.includes('expired')
    ) {
      onDismiss?.();
      return true;
    }

    return false;
  };

  const decline = async () => {
    if (responseLock.current || !callId || !isSessionCurrent()) return;
    if (call?.expiresAtMs && call.expiresAtMs <= Date.now()) { onDismiss?.(); return; }
    responseLock.current = true;

    setResponding(true);

    try {
      await callService.respond({
        callId,
        action: 'decline',
      });

      if (isSessionCurrent()) onDismiss?.();
    } catch (error) {
      if (isSessionCurrent() && !handleExpiredCall(error)) {
        Alert.alert(
          'Could not decline call',
          error?.message || 'Please try again.',
        );
      }
    } finally {
      responseLock.current = false;
      if (isSessionCurrent()) setResponding(false);
    }
  };

  const accept = async (cameraOff = false) => {
    if (responseLock.current || !callId || !isSessionCurrent()) return;
    if (call?.expiresAtMs && call.expiresAtMs <= Date.now()) { onDismiss?.(); return; }
    responseLock.current = true;

    setResponding(true);

    try {
      const relationship = await blockService.getRelationship(call.callerId);
      if (!isSessionCurrent()) return;
      if (relationship.blocked) { onDismiss?.(); return; }
      if (call?.expiresAtMs && call.expiresAtMs <= Date.now()) { onDismiss?.(); return; }
      const accepted = await callService.respond({
        callId,
        action: 'accept',
      });

      if (!isSessionCurrent()) return;
      answered.current = true;
      onDismiss?.();

      navigation.navigate('VideoCall', {
        call: {
          ...call,
          ...accepted,
        },
        creator: caller,
        cameraOff,
      });
    } catch (error) {
      if (isSessionCurrent() && !handleExpiredCall(error)) {
        Alert.alert(
          'Could not answer call',
          error?.message || 'Please try again.',
        );
      }
    } finally {
      responseLock.current = false;
      if (isSessionCurrent()) setResponding(false);
    }
  };

  const rate = Number(call?.ratePerMinute);
  return (
    <View style={styles.overlay}>
      {caller?.profilePic ? <Image source={{ uri: caller.profilePic }} style={StyleSheet.absoluteFill} blurRadius={18} /> : null}
      {previewOn ? <LocalRtcVideoView style={StyleSheet.absoluteFill} /> : null}
      <Shade from={previewOn ? 'rgba(0,0,0,0)' : 'rgba(13,12,15,0.45)'} to="rgba(0,0,0,0.85)" />

      <Animated.View style={[styles.card, { top: insets.top + 10, transform: [{ scale: pulse.interpolate({ inputRange: [1, 1.14], outputRange: [1, 1.015] }) }] }]}>
        <View style={styles.cardRow}>
          <Avatar uri={caller?.profilePic} name={caller?.username} size={58} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {caller?.username || (identityError ? 'Caller identity unavailable' : 'Incoming call')}
              {identityError && <Text onPress={()=>setIdentityVersion(n=>n+1)}> Retry</Text>}
            </Text>
            <View style={styles.identityBadges}>
              {Number.isInteger(caller?.level)&&caller.level>=0&&caller.level<=10?<AmiraLevelBadge level={caller.level}/>:null}
              {caller?.vipActive===true?<Text accessibilityLabel="VIP caller" style={styles.vip}>👑 VIP</Text>:null}
              {caller?.countryName ? <Text style={styles.country} numberOfLines={1}>{caller.countryName}</Text> : null}
            </View>
          </View>
        </View>
        <View style={styles.cardFoot}>
          <Text style={styles.label}>Incoming video call</Text>
          {rate > 0 ? <Text style={styles.rate}>{rate} credits/min</Text> : null}
        </View>
      </Animated.View>

      {previewOn ? <View style={styles.previewTag}><Camera color="#FFFFFF" size={14} /><Text style={styles.previewText}>Your camera · check how you look</Text></View> : null}

      <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, 14) + 30 }]}>
        <Pressy style={[styles.action, responding && styles.disabled]} onPress={decline} disabled={responding} accessibilityRole="button" accessibilityLabel="Decline">
          <View style={[styles.round, styles.decline]}><PhoneOff color="#FFFFFF" size={28} /></View>
          <Text style={styles.white}>Decline</Text>
        </Pressy>
        <Pressy style={[styles.action, responding && styles.disabled]} onPress={() => accept(true)} disabled={responding} accessibilityRole="button" accessibilityLabel="Answer with camera off">
          <View style={[styles.round, styles.small]}><VideoOff color="#FFFFFF" size={22} /></View>
          <Text style={styles.white}>Camera off</Text>
        </Pressy>
        <Pressy style={[styles.action, responding && styles.disabled]} onPress={() => accept(false)} disabled={responding} accessibilityRole="button" accessibilityLabel="Accept">
          <View style={[styles.round, styles.accept]}>{responding ? <ActivityIndicator color="white" /> : <Video color="#FFFFFF" fill="#FFFFFF" size={28} />}</View>
          <Text style={styles.white}>Accept</Text>
        </Pressy>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 20, backgroundColor: '#0D0C0F' },
  card: { position: 'absolute', left: 14, right: 14, borderRadius: 26, padding: 14, backgroundColor: 'rgba(26,24,29,0.82)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  identityBadges: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  vip: { color: '#4A2E00', backgroundColor: '#FCD34D', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, fontSize: 11.5, fontWeight: '800', overflow: 'hidden' },
  country: { color: 'rgba(255,255,255,0.75)', fontSize: 12.5, flexShrink: 1 },
  cardFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  label: { color: COLORS.textSecondary, fontWeight: '600', fontSize: 12.5 },
  rate: { color: COLORS.warningText, fontWeight: '700', fontSize: 12.5 },
  previewTag: { position: 'absolute', alignSelf: 'center', top: '46%', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  previewText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  actions: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 30 },
  action: { alignItems: 'center', gap: 8, minWidth: 80 },
  round: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  small: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.16)', marginBottom: 8 },
  decline: { backgroundColor: '#E5484D' },
  accept: { backgroundColor: '#22C55E' },
  disabled: { opacity: 0.6 },
  white: { color: 'white', fontWeight: '700', fontSize: 13 },
});

export default IncomingCallCard;
