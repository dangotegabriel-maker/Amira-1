import { useActionLock } from '../../hooks/useActionLock';
import { withRouteSafety, leaveCallRoute } from '../../navigation/routeSafety';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, AppState, Image, StyleSheet, View } from 'react-native';
import { Text } from '../../components/ThemedText';
import { Coins, Flag, Gift, MessageCircle, Mic, MicOff, PhoneOff, RefreshCw, VideoOff } from 'lucide-react-native';
import { Avatar, Button, FadeIn, IconTile, Pressy, Shade, useInsets, usePulse } from '../../components/ui';
import { COLORS } from '../../theme/COLORS';
import { BILLING_INCREMENT_SECONDS, DAILY_FREE_PREVIEW_SECONDS, RTC_RECONNECT_GRACE_SECONDS } from '../../config/callConfig';
import { rtcService } from '../../services/rtcService';
import { callService } from '../../services/callService';
import { quoteIncrement } from '../../services/billingService';
import { getCallPaymentPresentation } from '../../services/callUiState';
import { blockService } from '../../services/blockService';
import { reportService } from '../../services/reportService';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useUser } from '../../context/UserContext';
import { LocalRtcVideoView, RemoteRtcVideoView } from '../../components/RtcVideoView';
import GiftTray from '../../components/GiftTray';
import CallChatOverlay from '../../components/CallChatOverlay';

const { HEARTBEAT_INTERVAL_MS } = require('../../../shared/callRecoveryConfig');
const formatTime = (seconds) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
const friendlyEnd = { rejected: 'Call declined', missed: 'Call not answered', failed: 'Unable to connect', cancelled: 'Call cancelled' };

const VideoCallScreen = ({ route, navigation }) => {
  const initialCall = route.params?.call;
  const sessionCurrent = useSessionGuard(initialCall?.callId || initialCall?.id);
  const remoteProfile = route.params?.creator || initialCall?.creator;
  const runAction = useActionLock(sessionCurrent);
  const reportRequest = useMemo(() => ({ id: null }), [sessionCurrent]);
  const [endError, setEndError] = useState(false);
  const { user, coins } = useUser();
  const insets = useInsets();
  const [call, setCall] = useState(initialCall);
  const [phase, setPhase] = useState(initialCall?.status || 'ringing');
  const pulse = usePulse(!['connected', 'reconnecting'].includes(phase), 1.12, 1000);
  const [muted, setMuted] = useState(false);
  // A Host can answer with the camera off and turn it on later.
  const [cameraOff, setCameraOff] = useState(route.params?.cameraOff === true);
  const [remoteUid, setRemoteUid] = useState(null);
  const [chatOpen, setChatOpen] = useState(true);
  const [rtcReady, setRtcReady] = useState(false);
  const [clockReady, setClockReady] = useState(initialCall?.simulated === true);
  const [giftOpen,setGiftOpen]=useState(false),[giftNotice,setGiftNotice]=useState(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const clockOffset = useRef(0), syncPending = useRef(false), lastSync = useRef(0);
  const rtcEvidence = useRef(false), eventSequence = useRef(0), eventQueue = useRef(Promise.resolve());
  const rtcDetached = useRef(false);
  const reportConnection = (state) => {
    eventQueue.current = eventQueue.current.catch(() => {}).then(async () => {
      if (!sessionCurrent() || rtcDetached.current) return;
      const current = callRef.current;
      if (endedRef.current || ![2,3].includes(current?.accountingVersion) || !['connected','reconnecting'].includes(current.status)) return;
      if (state === 'connected' && !rtcEvidence.current) return;
      const sequence = ++eventSequence.current;
      const value = await callService.reportConnection(current.callId || current.id, { state, sequence, epoch: current.connection.epoch });
      if (sessionCurrent() && !endedRef.current && !rtcDetached.current && (value.lifecycleRevision || 0) >= (callRef.current?.lifecycleRevision || 0)) { callRef.current = value; setCall(value); setPhase(value.status); }
    }).catch(() => {});
    return eventQueue.current;
  };
  const reconnectRef = useRef(), joinedRef = useRef(false), endedRef = useRef(false);
  const callRef = useRef(call), finishRef = useRef(), syncRef = useRef();
  // Android's camera and microphone prompt briefly sends the app to the
  // background. While it is open, that must not end the call. One prompt is
  // shared: asking while ringing and again at connect reuse the same request.
  const permissionPrompt = useRef(false), permissionRequest = useRef(null);
  const askPermissions = useCallback(() => {
    if (permissionRequest.current) return permissionRequest.current;
    permissionPrompt.current = true;
    const request = Promise.resolve().then(() => rtcService.requestPermissions());
    permissionRequest.current = request;
    request.then(() => { permissionPrompt.current = false; }, () => { permissionPrompt.current = false; permissionRequest.current = null; });
    return request;
  }, []);
  // Ask while the call is still ringing, so the prompt never lands mid-connect.
  useEffect(() => { if (AppState.currentState === 'active') askPermissions().catch(() => undefined); }, [askPermissions]);
  callRef.current = call;
  const mode = call?.billingMode;
  const isConsumer = call?.simulated ? user?.role === 'consumer' : user?.uid === call?.callerId;
  // Production calls always display and bill their server-captured snapshot.
  const rate = call?.economicsSnapshot?.consumerRatePerMinute ?? call?.ratePerMinute;
  const payment = getCallPaymentPresentation(call, nowMs);
  const paymentPaused = phase === 'reconnecting' || payment.mediaPaused || (mode !== 'paid' && !clockReady);
  const duration = [2,3].includes(call?.accountingVersion) ? Math.floor(((call.connection?.connectedMs || 0) + (call.connection?.state === 'connected' ? Math.max(0, Math.min(nowMs, call.connection.leaseUntilMs) - call.connection.segmentStartedAtMs) : 0)) / 1000) : call?.connectedAtMs ? Math.max(0, Math.floor((nowMs - call.connectedAtMs) / 1000)) : 0;
  const previewRemaining = payment.previewRemaining ?? DAILY_FREE_PREVIEW_SECONDS;
  const giftTimer=useRef();
  useEffect(()=>()=>clearTimeout(giftTimer.current),[]);
  useEffect(()=>{if(phase!=='connected')setGiftOpen(false);},[phase, sessionCurrent]);
  const acknowledgeGift=(gift)=>{if(!sessionCurrent())return;setGiftNotice(gift);clearTimeout(giftTimer.current);giftTimer.current=setTimeout(()=>{if(sessionCurrent())setGiftNotice(null);},2500);};

  const finish = async (reason = 'participant_ended') => {
    if (!sessionCurrent() || endedRef.current) return;
    endedRef.current = true;
    // Leaving RTC invalidates connection evidence even if the authoritative end
    // response is lost. A retryable end must never restart connected heartbeats.
    rtcDetached.current = true; rtcEvidence.current = false;
    setRtcReady(false); setRemoteUid(null); setGiftOpen(false);
    setEndError(false);
    clearTimeout(reconnectRef.current);
    await rtcService.leaveSession().catch(() => {});
    if (!sessionCurrent()) return;
    const current = callRef.current;
    let result = { durationSeconds: current?.durationSeconds ?? duration, billedCredits: current?.billedCredits || 0 };
    if (!current?.simulated) {
      try { result = await callService.end(current.callId || current.id, reason); }
      catch (_) {
        if (sessionCurrent()) {
          endedRef.current = false;
          setEndError(true);
          Alert.alert('Call end not confirmed', 'Please retry End Call. The server remains the authority for the call and its final charges.');
        }
        return;
      }
    }
    if (!sessionCurrent()) return;
    leaveCallRoute(navigation, route.key, {
      callId: current?.simulated ? undefined : current?.callId || current?.id,
      duration: result.durationSeconds ?? duration, coinsSpent: result.billedCredits ?? 0,
      isConsumer, targetUserId: remoteProfile?.uid || (isConsumer ? current?.receiverId : current?.callerId), targetUserName: remoteProfile?.username,
      targetUserPhoto: remoteProfile?.profilePic,
    });
  };
  finishRef.current = finish;
  syncRef.current = async () => {
    const current = callRef.current;
    if (!sessionCurrent() || current?.simulated || syncPending.current || endedRef.current) return;
    syncPending.current = true;
    lastSync.current = Date.now();
    try {
      const state = await callService.syncPaymentState(current.callId || current.id);
      if (!sessionCurrent() || endedRef.current) return;
      clockOffset.current = state.serverNowMs - Date.now();
      setClockReady(true);
      setNowMs(state.serverNowMs);
      // Firestore remains the mode authority; an older callable response must
      // never overwrite a newer paid/ended snapshot.
    } catch (_) {
      if (!sessionCurrent()) return;
      // Retry while the call remains mounted. Expired previews stay muted.
      if (getCallPaymentPresentation(callRef.current, Date.now() + clockOffset.current).decisionExpired) {
        finishRef.current('payment_decision_timeout');
      }
    } finally { if (sessionCurrent()) syncPending.current = false; }
  };

  useEffect(() => {
    if (!sessionCurrent()) return undefined;
    endedRef.current = false; joinedRef.current = false; setEndError(false);
    rtcDetached.current = false; rtcEvidence.current = false; eventSequence.current = 0; eventQueue.current = Promise.resolve();
    syncPending.current = false; lastSync.current = 0; clockOffset.current = 0; reconnectRef.current = null;
    setRtcReady(false); setRemoteUid(null); setClockReady(initialCall?.simulated === true);
    setGiftOpen(false); setGiftNotice(null); clearTimeout(giftTimer.current);
    callRef.current = initialCall; setCall(initialCall); setPhase(initialCall?.status || 'ringing');
    if (!initialCall?.callId && !initialCall?.id) {
      Alert.alert('Video call unavailable', 'Please start the call again.', [{ text: 'OK', onPress: () => sessionCurrent() && navigation.goBack() }]);
      return undefined;
    }
    let unsubscribe = () => {}, simTimer, active = true;
    const beginGrace = (reason) => {
      rtcEvidence.current = false;
      reportConnection('disconnected');
      setPhase('reconnecting');
      if (reconnectRef.current) return;
      clearTimeout(reconnectRef.current);
      reconnectRef.current = setTimeout(() => { if(sessionCurrent())finishRef.current(reason); }, RTC_RECONNECT_GRACE_SECONDS * 1000);
    };
    const off = rtcService.subscribe(async (event) => {
      if (!active || !sessionCurrent() || endedRef.current || rtcDetached.current) return;
      if (event.type === 'remoteJoined') {
        clearTimeout(reconnectRef.current); reconnectRef.current = null;
        rtcEvidence.current = true;
        setRemoteUid(event.uid);
        if (!callRef.current?.simulated) {
          if (callRef.current?.connection) await reportConnection('connected');
          else await callService.acknowledgeConnected(callRef.current.callId || callRef.current.id).catch(() => {});
          if (active && sessionCurrent() && !endedRef.current && !rtcDetached.current && callRef.current?.status === 'connected') setPhase('connected');
        } else {
          const connectedAtMs = Date.now();
          setCall((current) => ({ ...current, status: 'connected', billingMode: 'preview', connectedAtMs,
            previewEndsAtMs: connectedAtMs + DAILY_FREE_PREVIEW_SECONDS * 1000 }));
          setPhase('connected');
        }
      }
      if (event.type === 'remoteLeft') { setRemoteUid(null); beginGrace('remote_left'); }
      if (event.type === 'connectionLost') beginGrace('connection_lost');
      if (event.type === 'reconnected' && rtcService.getRemoteUid()) { rtcEvidence.current = true; clearTimeout(reconnectRef.current); reconnectRef.current = null; reportConnection('connected'); }
      if (event.type === 'error') finishRef.current('rtc_failure');
    });
    if (initialCall?.simulated) {
      simTimer = setTimeout(async () => {
        try {
          setPhase('connecting');
          await askPermissions();
          if (!active || !sessionCurrent()) return;
          await rtcService.joinSession({ simulated: true }, sessionCurrent);
          joinedRef.current = true;
          if (active && sessionCurrent()) setRtcReady(true);
        } catch (error) {
          if (!active || !sessionCurrent()) return;
          Alert.alert('Video call unavailable', error.message, [{ text: 'OK', onPress: () => sessionCurrent() && finishRef.current('permission_denied') }]);
        }
      }, 900);
    } else {
      unsubscribe = callService.subscribe(initialCall.callId || initialCall.id, (next) => {
        if (!active || !sessionCurrent() || endedRef.current) return;
        if ([2,3].includes(next.accountingVersion) && (next.lifecycleRevision || 0) < (callRef.current?.lifecycleRevision || 0)) return;
        callRef.current = next;
        eventSequence.current = Math.max(eventSequence.current, next.connection?.participants?.[user?.uid]?.sequence || 0);
        setCall(next);
        setPhase(next.status);
        if (['connecting', 'connected', 'reconnecting'].includes(next.status) && !joinedRef.current && !rtcDetached.current) {
          if (AppState.currentState === 'background' && !permissionPrompt.current) {
            finishRef.current('app_backgrounded');
            return;
          }
          joinedRef.current = true;
          (async () => {
            try {
              await askPermissions();
              if (!active || !sessionCurrent() || endedRef.current || rtcDetached.current) return;
              const credentials = await callService.getRtcCredentials(next.callId || next.id);
              if (!active || !sessionCurrent() || endedRef.current || rtcDetached.current) return;
              await rtcService.joinSession(credentials, () => active && sessionCurrent() && !endedRef.current && !rtcDetached.current,
                () => callService.getRtcCredentials(next.callId || next.id));
              if (active && sessionCurrent() && !endedRef.current && !rtcDetached.current) setRtcReady(true);

            } catch (error) {
              if (!active || !sessionCurrent()) return;
              Alert.alert('Unable to connect', error.message, [{ text: 'End Call', onPress: () => sessionCurrent() && finishRef.current('rtc_failure') }]);
            }
          })();
        }
        if (friendlyEnd[next.status]) {
          endedRef.current = true;
          rtcService.leaveSession().catch(() => {});
          Alert.alert(friendlyEnd[next.status], 'The video call has ended.', [{ text: 'OK', onPress: () => sessionCurrent() && leaveCallRoute(navigation, route.key) }]);
        }
        if (next.status === 'ended') finishRef.current(next.endReason || 'remote_ended');
      }, () => {
        if (!active || !sessionCurrent() || endedRef.current) return;
        Alert.alert('Call updates unavailable', 'Unable to read current call status. You can end the call.',
          [{ text: 'End Call', onPress: () => sessionCurrent() && finishRef.current('connection_lost') }]);
      });
    }
    return () => {
      active = false;
      endedRef.current = true;
      clearTimeout(simTimer);
      clearTimeout(reconnectRef.current);
      unsubscribe();
      off();
      rtcService.leaveSession().catch(() => {});
    };
  }, [sessionCurrent]);

  useEffect(() => {
    if (![2,3].includes(call?.accountingVersion) || !['connecting','connected','reconnecting'].includes(call?.status)) return undefined;
    const timer = setInterval(() => { if (sessionCurrent() && rtcEvidence.current && !endedRef.current) { if (callRef.current.status === 'connecting') callService.acknowledgeConnected(callRef.current.callId || callRef.current.id).catch(() => {}); else reportConnection('connected'); } }, HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [call?.accountingVersion, call?.status, sessionCurrent]);

  useEffect(() => {
    if (call?.status !== 'connected') return undefined;
    if (!call.simulated && mode !== 'paid') syncRef.current();
    const timer = setInterval(() => {
      if (!sessionCurrent() || endedRef.current) return;
      const current = callRef.current, now = Date.now() + clockOffset.current;
      setNowMs(now);
      const state = getCallPaymentPresentation(current, now);
      if (current.simulated && current.billingMode === 'preview' && state.previewRemaining === 0) {
        setCall((value) => ({ ...value, billingMode: coins >= quoteIncrement(rate) ? 'paid' : 'ended', paidStartedAtMs: Date.now() }));
      } else if (!current.simulated && current.billingMode !== 'paid'
          && (!clockReady || state.mediaPaused || current.freeVideoSource === 'consumer_rewards') && Date.now() - lastSync.current >= 2000) {
        syncRef.current();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [call?.status, call?.simulated, mode, clockReady, sessionCurrent]);

  useEffect(() => {
    if (!sessionCurrent() || !rtcReady || endedRef.current) return;
    // Existing Agora mute methods preserve channel membership and camera choice.
    Promise.all([
      rtcService.setMicrophoneMuted(paymentPaused || muted),
      rtcService.setCameraEnabled(!paymentPaused && !cameraOff),
    ]).catch(() => {if(sessionCurrent())finishRef.current('media_pause_failed');});
  }, [rtcReady, paymentPaused, muted, cameraOff, sessionCurrent]);

  useEffect(() => {
    if (phase !== 'connected' || mode !== 'paid' || call?.simulated) return undefined;
    const timer = setInterval(() => {
      if (sessionCurrent() && !endedRef.current) runAction('settle', () => callService.settleIncrement(call.callId || call.id).catch(() => {}));
      // Insufficient-credit mode/deadline arrive through the call snapshot.
    }, BILLING_INCREMENT_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [phase, mode, call?.callId, call?.id, call?.simulated, sessionCurrent]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // Permission prompts can briefly make a connecting app inactive.
      if (permissionPrompt.current) return;
      if (sessionCurrent() && ((state === 'background' && phase === 'connecting')
          || (state !== 'active' && ['connected', 'reconnecting'].includes(phase)))) finishRef.current('app_backgrounded');
    });
    return () => sub.remove();
  }, [phase, sessionCurrent]);

  const safety = () => {
    const targetUid = remoteProfile?.uid || (user?.uid === call?.callerId ? call?.receiverId : call?.callerId);
    if (!sessionCurrent() || !targetUid) return;
    Alert.alert('Call safety', 'Choose an action.', [
      { text: 'Report', onPress: () => runAction('safety', async () => {
        try { await reportService.submit({ requestId: reportRequest.id || (reportRequest.id = reportService.requestId()), reportedUserId: targetUid, contextType: 'call', contextId: call.callId || call.id, reason: 'other', details: 'Reported during video call' });
          if (sessionCurrent()) Alert.alert('Report received');
        } catch (_) { if (sessionCurrent()) Alert.alert('Report not confirmed', 'Please try again.'); }
      }) },
      { text: 'Block & end', style: 'destructive', onPress: () => runAction('safety', async () => {
        try { await blockService.block(targetUid); if (sessionCurrent()) await finish('blocked'); }
        catch (_) { if (sessionCurrent()) Alert.alert('Block not confirmed', 'Please retry. You can still end the call.'); }
      }) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };
  const waitingText = 'Checking automatic paid continuation';
  const status = phase === 'connected'
    ? (mode === 'preview' ? (call?.freeVideoSource === 'consumer_rewards' ? 'FREE VIDEO TIME · ' : 'FREE PREVIEW · ') + formatTime(previewRemaining)
      : mode === 'paid' ? 'PAID · ' + rate + ' credits/min' : isConsumer ? 'Payment decision' : waitingText)
    : phase === 'ringing' ? 'Calling…' : phase === 'reconnecting' ? 'Connection interrupted…' : 'Connecting video…';

  const inCall = ['connected', 'reconnecting'].includes(phase);
  const name = remoteProfile?.username || 'Video call';
  const ctl = (label, onPress, Icon, extra) => <Pressy accessibilityLabel={label} onPress={onPress} disabled={extra?.disabled} style={[styles.control, extra?.style]}>{Icon}</Pressy>;

  return <View style={styles.container}>
    <View style={styles.remote}>
      {remoteUid ? <RemoteRtcVideoView uid={remoteUid} style={StyleSheet.absoluteFill} />
        : remoteProfile?.profilePic ? <Image source={{ uri: remoteProfile.profilePic }} style={styles.remoteImage} blurRadius={inCall ? 0 : 2} /> : null}
      {remoteUid ? <Shade from="rgba(0,0,0,0)" to="rgba(0,0,0,0.45)" /> : <Shade from="rgba(0,0,0,0.35)" to="rgba(0,0,0,0.85)" />}
    </View>
    {inCall ? <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.topName} numberOfLines={1}>{name}</Text>
        <Text style={styles.status}>{endError ? "Call end not confirmed. Retry End Call." : status}</Text>
        {phase === 'connected' && mode === 'paid' && <Text style={styles.billing}>
          {formatTime(duration)}{isConsumer ? ' · ' + coins + ' credits · next ' + quoteIncrement(rate) + ' credits/' + BILLING_INCREMENT_SECONDS + 's' : ''}
        </Text>}
      </View>
      <View style={styles.ratePill}><Coins color={COLORS.accent || '#FFB547'} size={15} /><Text style={styles.rate}>{rate} credits/min</Text></View>
    </View> : <View style={styles.ring}>
      <View style={styles.ringAvatar}>
        <Animated.View style={[styles.halo, { transform: [{ scale: pulse }], opacity: pulse.interpolate({ inputRange: [1, 1.12], outputRange: [0.5, 0.1] }) }]} />
        <Avatar uri={remoteProfile?.profilePic} name={name} size={112} ring="#FFFFFF" />
      </View>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.status}>{endError ? "Call end not confirmed. Retry End Call." : status}</Text>
      <View style={styles.ringRate}><Text style={styles.rate}>{rate} credits/min</Text></View>
    </View>}
    {rtcReady && !cameraOff && <LocalRtcVideoView style={[styles.preview, { top: insets.top + 74 }]} />}
    {paymentPaused && inCall && <View style={styles.decision}>
      <IconTile icon={Coins} size={56} radius={18} color="#FFB547" bg="rgba(255,181,71,0.14)" style={{ marginBottom: 12 }} />
      <Text style={styles.decisionTitle}>
        {payment.decisionExpired ? 'Payment decision expired' : isConsumer
          ? (payment.awaiting ? 'Starting paid continuation…' : 'Confirming free-time status…') : waitingText}
      </Text>
      <Text style={styles.decisionText}>Audio and video are paused.</Text>
      {isConsumer && payment.awaiting && !payment.decisionExpired && <Text style={styles.decisionText}>{rate} credits/min · Billing starts automatically in {BILLING_INCREMENT_SECONDS}-second increments when funding is available.</Text>}
      {payment.decisionExpired && <Text style={styles.decisionText}>This call can no longer continue.</Text>}
      <Button variant="danger" title="End Call" accessibilityLabel="End paused call" onPress={() => finish('preview_ended')} style={{ alignSelf: 'stretch', marginTop: 6 }} />
    </View>}
    {giftNotice&&<FadeIn from={16} style={styles.giftNotice}><View accessibilityLiveRegion="polite" style={styles.giftRow}><Text style={styles.giftNoticeIcon}>{giftNotice.asset?.kind==='emoji'?giftNotice.asset.key:'🎁'}</Text><Text style={styles.giftNoticeText}>{giftNotice.name} sent</Text></View></FadeIn>}
    {isConsumer&&phase==='connected'&&<Pressy style={styles.giftFab} onPress={()=>setGiftOpen(true)} accessibilityLabel="Send Gift"><Gift color="#1A1200" size={26} /></Pressy>}
    {phase==='connected'&&<CallChatOverlay visible={chatOpen} onHide={()=>setChatOpen(false)} myUid={user?.uid} peerUid={remoteProfile?.uid || (user?.uid === call?.callerId ? call?.receiverId : call?.callerId)} bottom={Math.max(insets.bottom, 14) + 100} />}
    <View style={[styles.controls, { paddingBottom: Math.max(insets.bottom, 14) + 16 }]}>
      {inCall ? <>
        {ctl(muted ? 'Unmute' : 'Mute', () => setMuted(!muted), muted || paymentPaused ? <MicOff color="white" size={24} /> : <Mic color="white" size={24} />)}
        {cameraOff ? ctl('Turn camera on', () => setCameraOff(false), <VideoOff color="white" size={24} />) : ctl('Switch camera', () => rtcService.switchCamera(), <RefreshCw color="white" size={24} />)}
        {ctl(chatOpen ? 'Hide Call Chat' : 'Open Call Chat', ()=>setChatOpen((open) => !open), <MessageCircle color="white" size={24} />, { disabled: phase!=='connected' })}
        {ctl('Call safety', safety, <Flag color="white" size={24} />)}
        {ctl('End Call', () => finish(), <PhoneOff color="white" size={26} />, { style: styles.hangup })}
      </> : <View style={{ alignItems: 'center' }}>
        {ctl('End Call', () => finish(), <PhoneOff color="white" size={28} />, { style: [styles.hangup, styles.hangupBig] })}
        <Text style={styles.ctlLabel}>Cancel</Text>
        <Pressy accessibilityLabel="Call safety" onPress={safety} style={styles.safetyLink}><Flag color="rgba(255,255,255,0.7)" size={14} /><Text style={styles.safetyText}>Report or block</Text></Pressy>
      </View>}
    </View>
    <GiftTray visible={giftOpen} onClose={()=>setGiftOpen(false)} hostUid={call?.receiverId} source="video_call" callId={call?.callId||call?.id} onGiftSent={acknowledgeGift}/>
  </View>;
};
const styles=StyleSheet.create({
  container:{flex:1,backgroundColor:'#0D0C0F'},
  remote:{...StyleSheet.absoluteFillObject},
  remoteImage:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},
  top:{position:'absolute',left:0,right:0,top:0,paddingHorizontal:18,flexDirection:'row',alignItems:'flex-start',gap:10},
  topName:{color:'white',fontSize:20,fontWeight:'800'},
  ring:{position:'absolute',left:0,right:0,top:'20%',alignItems:'center',paddingHorizontal:24},
  ringAvatar:{width:150,height:150,alignItems:'center',justifyContent:'center',marginBottom:16},
  halo:{position:'absolute',width:150,height:150,borderRadius:75,backgroundColor:'#FF4D7A'},
  name:{color:'white',fontSize:28,fontWeight:'800'},
  status:{color:'rgba(255,255,255,0.85)',fontSize:13.5,fontWeight:'600',marginTop:5},
  ratePill:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'rgba(0,0,0,0.45)',paddingHorizontal:12,paddingVertical:8,borderRadius:999},
  ringRate:{marginTop:14,backgroundColor:'rgba(255,255,255,0.15)',paddingHorizontal:14,paddingVertical:8,borderRadius:999},
  rate:{color:'#FFFFFF',fontWeight:'700',fontSize:13},
  billing:{color:'#FFB547',fontWeight:'700',fontSize:12.5,marginTop:4},
  preview:{position:'absolute',right:16,width:100,height:144,borderRadius:16,borderWidth:2,borderColor:'rgba(255,255,255,0.8)',overflow:'hidden'},
  decision:{position:'absolute',left:18,right:18,top:'30%',backgroundColor:COLORS.surface,borderRadius:16,padding:22,alignItems:'center',borderWidth:1,borderColor:COLORS.border},
  decisionTitle:{fontSize:20,fontWeight:'800',color:COLORS.text,textAlign:'center'},
  decisionText:{textAlign:'center',color:COLORS.textSecondary,lineHeight:20,marginTop:8},
  giftNotice:{position:'absolute',left:16,bottom:190},
  giftRow:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,paddingLeft:8,paddingRight:16,paddingVertical:6},
  giftNoticeIcon:{fontSize:28},
  giftNoticeText:{color:'white',fontWeight:'700'},
  giftFab:{position:'absolute',right:16,bottom:150,width:56,height:56,borderRadius:28,backgroundColor:'#FFB547',alignItems:'center',justifyContent:'center'},
  controls:{position:'absolute',bottom:0,left:0,right:0,paddingHorizontal:14,paddingTop:14,flexDirection:'row',justifyContent:'space-around',alignItems:'center'},
  control:{width:54,height:54,borderRadius:27,backgroundColor:'rgba(255,255,255,0.16)',alignItems:'center',justifyContent:'center'},
  hangup:{backgroundColor:'#FF3B4E'},
  hangupBig:{width:72,height:72,borderRadius:36},
  ctlLabel:{color:'white',fontWeight:'600',marginTop:8},
  safetyLink:{flexDirection:'row',alignItems:'center',gap:6,marginTop:18,paddingHorizontal:12,paddingVertical:6},
  safetyText:{color:'rgba(255,255,255,0.7)',fontSize:12.5,fontWeight:'600'},
});
export default withRouteSafety('VideoCall', VideoCallScreen);
