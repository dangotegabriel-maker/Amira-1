import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Image, StyleSheet, View } from 'react-native';
import { PhoneOff, Video } from 'lucide-react-native';
import { Avatar, FadeIn, Pressy, Shade, usePulse } from './ui';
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

  const accept = async () => {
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
      onDismiss?.();

      navigation.navigate('VideoCall', {
        call: {
          ...call,
          ...accepted,
        },
        creator: caller,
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

  return (
    <View style={styles.overlay}>
      {caller?.profilePic ? <Image source={{ uri: caller.profilePic }} style={StyleSheet.absoluteFill} blurRadius={8} /> : null}
      <Shade from="rgba(13,12,15,0.55)" to="rgba(13,12,15,0.95)" />
      <FadeIn from={24} style={styles.card}>
        <View style={styles.ring}>
          <Animated.View style={[styles.halo, { transform: [{ scale: pulse }] }]} />
          <Avatar uri={caller?.profilePic} name={caller?.username} size={112} ring="#FFFFFF" />
        </View>

        <Text style={styles.label}>Incoming video call</Text>

        <Text style={styles.name}>
          {caller?.username || (identityError ? 'Caller identity unavailable' : 'Incoming call')}
          {identityError && <Text onPress={()=>setIdentityVersion(n=>n+1)}> Retry</Text>}
        </Text>

        <View style={styles.identityBadges}>
          {Number.isInteger(caller?.level)&&caller.level>=0&&caller.level<=10?<AmiraLevelBadge level={caller.level}/>:null}
          {caller?.vipActive===true?<Text accessibilityLabel="VIP caller" style={styles.vip}>VIP</Text>:null}
        </View>
        {caller?.countryName ? (
          <Text style={styles.country}>
            {caller.countryName}
          </Text>
        ) : null}
      </FadeIn>

      <View style={styles.actions}>
        <Pressy style={[styles.action, responding && styles.disabled]} onPress={decline} disabled={responding} accessibilityRole="button">
          <View style={[styles.round, styles.decline]}><PhoneOff color="#FFFFFF" size={28} /></View>
          <Text style={styles.white}>Decline</Text>
        </Pressy>
        <Pressy style={[styles.action, responding && styles.disabled]} onPress={accept} disabled={responding} accessibilityRole="button">
          <View style={[styles.round, styles.accept]}>{responding ? <ActivityIndicator color="white" /> : <Video color="#FFFFFF" fill="#FFFFFF" size={28} />}</View>
          <Text style={styles.white}>Accept</Text>
        </Pressy>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 20, backgroundColor: '#0D0C0F', alignItems: 'center', justifyContent: 'space-between', paddingTop: '22%', paddingBottom: 70 },
  card: { alignItems: 'center', paddingHorizontal: 24 },
  ring: { width: 150, height: 150, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  halo: { position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,77,122,0.28)' },
  label: { color: 'rgba(255,255,255,0.8)', fontWeight: '600', fontSize: 13.5 },
  name: { fontSize: 28, fontWeight: '800', color: '#FFFFFF', marginTop: 4, textAlign: 'center' },
  country: { color: 'rgba(255,255,255,0.75)', marginTop: 4 },
  identityBadges: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  vip: { color: '#1A1200', backgroundColor: '#FFB547', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, fontWeight: '800', overflow: 'hidden' },
  actions: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch', paddingHorizontal: 40 },
  action: { alignItems: 'center', gap: 8 },
  round: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  decline: { backgroundColor: '#FF3B4E' },
  accept: { backgroundColor: '#22C55E' },
  disabled: { opacity: 0.6 },
  white: { color: 'white', fontWeight: '700' },
});

export default IncomingCallCard;
