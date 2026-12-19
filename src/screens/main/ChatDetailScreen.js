import { useActionLock } from '../../hooks/useActionLock';
import { withRouteSafety } from '../../navigation/routeSafety';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Alert, FlatList, Image, KeyboardAvoidingView, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '../../components/ThemedText';
import { MoreHorizontal, Send, Video, Gift, Sparkles } from 'lucide-react-native';
import { FadeIn, Pressy } from '../../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIsFocused } from '@react-navigation/native';
import { useComposerAboveKeyboard } from '../../hooks/useComposerAboveKeyboard';
import { useMessageActivity } from '../../context/MessageActivityContext';
import { chatPassService, chatAccessLabel, CHAT_PASS_COPY } from '../../services/chatPassService';
import { followService } from '../../services/followService';
import { publicIdentityService } from '../../services/publicIdentityService';
import { isApprovedHost, isConsumer } from '../../models/userModel';
import { startVideoCall } from '../../services/callNavigationService';
import { COLORS } from '../../theme/COLORS';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { useUser } from '../../context/UserContext';
import { messagingService } from '../../services/messagingService';
import { blockService } from '../../services/blockService';
import { reportService } from '../../services/reportService';
import ReportUserModal from '../../components/ReportUserModal';
import GiftTray from '../../components/GiftTray';
import {bondService,bondLabel} from '../../services/bondService';
import GiftArt from '../../components/GiftArt';
import {sponsoredInviteService} from '../../services/sponsoredInviteService';
import ChatOptionsSheet from '../../components/ChatOptionsSheet';
import { conversationPrefsService } from '../../services/conversationPrefsService';
import { DEFAULT_PREFS, visibleAfterClear } from '../../utils/conversationPrefs';
import { LANGUAGE_NAMES } from '../../utils/chatLanguages';
import { rechargeHint } from '../../utils/paymentsConfig';
import { hasIncomingOffPlatformRisk, offPlatformRisk, OFF_PLATFORM_SENDER_NOTE, OFF_PLATFORM_WARNING } from '../../utils/offPlatformSafety';

const toMillis = (value) => {
  if (!value) return 0;

  if (typeof value.toMillis === 'function') {
    return value.toMillis();
  }

  if (typeof value.toDate === 'function') {
    return value.toDate().getTime();
  }

  if (value instanceof Date) {
    return value.getTime();
  }

  return 0;
};

const ChatDetailScreen = ({ route, navigation }) => {
  const { user } = useUser();
  const focused = useIsFocused();
  const targetCurrent = useSessionGuard(route.params?.userId);
  const current = useSessionGuard(route.params?.userId, focused);
  const runAction = useActionLock(current);
  const sendLock = useRef(false);
  const confirmedRisk = useRef(null);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  useEffect(() => { const sub = AppState.addEventListener('change', (state) => setAppActive(state === 'active')); return () => sub.remove(); }, []);
  const activity = useMessageActivity();
  const insets = useSafeAreaInsets();
  const keyboard = useComposerAboveKeyboard();
  const [recipientRecord, setRecipientRecord] = useState(null);
  const recipient = recipientRecord?.actorUid === user?.uid && recipientRecord?.actorHost === isApprovedHost(user) && recipientRecord?.targetUid === route.params?.userId ? recipientRecord.profile : null;
  const setRecipient = profile => setRecipientRecord(profile ? {actorUid:user?.uid,actorHost:isApprovedHost(user),targetUid:receiverId,profile} : null);
  const [identityError,setIdentityError]=useState(false);
  const [identityVersion,setIdentityVersion]=useState(0);
  const [access, setAccess] = useState(null);
  const [accessVersion, setAccessVersion] = useState(0);

  const receiverId = route.params?.userId;
  const name = recipient?.uid === receiverId ? recipient.username || 'Identity unavailable' : 'Conversation';

  const conversationId =
    user?.uid && receiverId
      ? messagingService.getConversationId(user.uid, receiverId)
      : '';

  const [messages, setMessages] = useState([]);
  const [conversation, setConversation] = useState(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatesError, setUpdatesError] = useState('');
  const [updatesVersion, setUpdatesVersion] = useState(0);
  const [conversationError, setConversationError] = useState('');
  const [prepared, setPrepared] = useState(null);
  const conversationExists = prepared?.id === conversationId && prepared?.scope === current && prepared.exists;
  const setConversationExists = exists => setPrepared({ id: conversationId, scope: current, exists });
  const [sending, setSending] = useState(false);

  const [blocked, setBlocked] = useState({
    blocked: false,
    blockedByMe: false,
  });

  const [reportOpen, setReportOpen] = useState(false);
  const [giftOpen,setGiftOpen]=useState(false);
  const [bond,setBond]=useState(null);
  const [optionsOpen,setOptionsOpen]=useState(false);
  const [prefsRecord,setPrefsRecord]=useState(null);
  const prefs = prefsRecord?.id === conversationId ? prefsRecord.value : DEFAULT_PREFS;
  const [safetyDismissed,setSafetyDismissed]=useState('');

  const list = useRef(null);
  const pendingSend = useRef(null);
  useEffect(() => {
    setMessages([]); setConversation(null); setConversationExists(false); setAccess(null);
    setSending(false); sendLock.current = false;
    setBlocked({ blocked: true, blockedByMe: false }); setLoading(true);
    setUpdatesError(''); setConversationError('');
  }, [conversationId, current]);
  useEffect(() => { setText(''); pendingSend.current = null; }, [conversationId, targetCurrent]);

  useEffect(() => {
    setRecipient(null); setIdentityError(false);
    if (!current() || !focused || !receiverId) return undefined;
    let alive = true;
    publicIdentityService.message(receiverId).then((profile) => { if (alive && current()) setRecipient(profile); }).catch(() => {if(alive && current()) setIdentityError(true);});
    activity.setActiveConversation(conversationId);
    const stop = followService.subscribeRelationship(receiverId, (value) => { if (!alive || !current()) return; setBlocked(value); setAccessVersion((n) => n + 1); }, () => { if (alive && current()) { setBlocked({blocked:true}); setAccess(null); } }, current);
    return () => { alive = false; activity.setActiveConversation(null); stop(); };
  }, [focused, receiverId, conversationId, identityVersion, user?.hostStatus?.isApproved, blocked.blocked, current]);
  useEffect(() => {
    setAccess(null);
    if (!current() || !focused || !isConsumer(user) || !receiverId || blocked.blocked) return undefined;
    let alive = true, timer;
    chatPassService.getAccess(receiverId).then((value) => {
      if (!alive || !current()) return;
      setAccess(value);
      if (value.expiresAtMs > value.serverNowMs) timer = setTimeout(() => { if (alive && current()) setAccessVersion((n) => n + 1); }, Math.min(2147483647, value.expiresAtMs - value.serverNowMs + 100));
    }).catch(() => { if (alive && current()) setAccess(null); });
    return () => { alive = false; clearTimeout(timer); };
  }, [focused, receiverId, user?.role, accessVersion, blocked.blocked, current]);
  useEffect(() => {
    if (!current() || !conversationId) return undefined;
    let alive = true;
    const stop = conversationPrefsService.subscribe(conversationId, (value) => { if (alive && current()) setPrefsRecord({ id: conversationId, value }); }, () => {});
    return () => { alive = false; stop(); };
  }, [conversationId, current]);
  const updatePrefs = (patch, failure) => runAction('prefs', async () => {
    if (!current()) return;
    try { const value = await conversationPrefsService.update(conversationId, prefs, patch); if (current()) setPrefsRecord({ id: conversationId, value }); }
    catch (_) { if (current()) Alert.alert(failure, 'Please try again.'); }
  });
  const clearHistory = () => Alert.alert('Clear chat history?', 'Messages are hidden on this phone for your account only. The other person still sees them, and reports can still use them.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Clear', style: 'destructive', onPress: () => updatePrefs({ clearedAtMs: Date.now() }, 'Chat history not cleared') },
  ]);
  const shownMessages = visibleAfterClear(messages, prefs);
  const riskOf = (item) => offPlatformRisk(item?.text) || offPlatformRisk(item?.translation?.text);
  const riskKind = (() => { const hit = [...shownMessages].reverse().find((item) => item?.senderId && item.senderId !== user?.uid && riskOf(item)); return hit ? riskOf(hit) : null; })();
  const [showOriginal, setShowOriginal] = useState(() => new Set());
  const toggleOriginal = (id) => setShowOriginal((value) => { const next = new Set(value); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const showSafety = Boolean(riskKind) && safetyDismissed !== conversationId && hasIncomingOffPlatformRisk(shownMessages, user?.uid);
  const hostActions = isConsumer(user) && recipient?.uid === receiverId && isApprovedHost(recipient) && !blocked.blocked;
  const sponsoredAction=isApprovedHost(user)&&recipient?.uid===receiverId&&isConsumer(recipient)&&!blocked.blocked;
  const recipientAvailability = recipient?.uid === receiverId ? recipient?.hostStatus?.availability : null;
  const headerStatus = recipientAvailability === 'online' ? { label: 'Online', color: COLORS.onlineText } : recipientAvailability === 'busy' ? { label: 'In a call', color: '#92400E' } : null;
  const invite=()=>runAction('invite',async()=>{if(!current())return;try{const value=await sponsoredInviteService.send(receiverId,'messages');if(!current())return;Alert.alert(value.idempotent?'Invite already pending':'Invite sent',`${value.sponsoredSeconds} sponsored connected seconds. The Consumer must accept the disclosed terms.`);}catch(e){if(current())Alert.alert('Unable to invite',e.message);}});

  // Bond between this member and host, shown under the name for both sides.
  const bondPair = hostActions || sponsoredAction;
  useEffect(() => {
    setBond(null);
    if (!current() || !focused || !bondPair || !receiverId) return undefined;
    let alive = true;
    bondService.get(receiverId).then((value) => { if (alive && current()) setBond(value?.available ? value : null); }).catch(() => {});
    return () => { alive = false; };
  }, [focused, bondPair, receiverId, current]);
  const bondText = bondLabel(bond);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <TouchableOpacity
          accessibilityLabel={identityError ? 'Retry conversation identity' : 'Open profile'}
          style={styles.headerIdentity}
          onPress={() => identityError ? setIdentityVersion(n=>n+1) : recipient &&
            navigation.navigate('UserProfile', {
              userId: receiverId,
              ...(route.params?.activeCallId ? { activeCallId: route.params.activeCallId } : {}),
            }, { pop: true })
          }
        >
          {recipient?.profilePic ? <Image source={{ uri: recipient.profilePic }} style={styles.headerAvatar} /> : <View style={[styles.headerAvatar, styles.headerAvatarEmpty]}><Text style={styles.headerAvatarLetter}>{String(name || '?').slice(0, 1).toUpperCase()}</Text></View>}
          <View style={{ flexShrink: 1 }}>
            <Text numberOfLines={1} style={styles.headerName}>{identityError ? 'Identity unavailable. Retry' : name}</Text>
            {!identityError && headerStatus ? <View style={styles.statusRow}><View style={[styles.statusDot, { backgroundColor: headerStatus.color }]} /><Text style={[styles.headerStatus, { color: headerStatus.color }]}>{headerStatus.label}</Text></View> : null}
            {!identityError && bondText ? <Text numberOfLines={1} accessibilityLabel={`Bond: ${bond.name}, level ${bond.level}`} style={styles.headerBond}>{bondText}</Text> : null}
          </View>
        </TouchableOpacity>
      ),

      headerRight: () => (
        <View style={styles.headerActions}>
        {hostActions && <TouchableOpacity accessibilityLabel="Video call" style={styles.headerCall} onPress={() => startVideoCall({ navigation, isCurrent: current, creator: recipient })}><Video color="#FFFFFF" fill="#FFFFFF" size={19} /></TouchableOpacity>}
        {sponsoredAction&&<TouchableOpacity accessibilityLabel="Video Call Invite" style={styles.headerCall} onPress={invite}><Video color="#FFFFFF" fill="#FFFFFF" size={19}/></TouchableOpacity>}
        <TouchableOpacity
          accessibilityLabel="Chat options"
          style={styles.headerIcon}
          onPress={() => setOptionsOpen(true)}
        >
          <MoreHorizontal color={COLORS.text} size={20} />
        </TouchableOpacity></View>
      ),
    });
  }, [navigation, name, receiverId, route.params?.activeCallId, blocked, hostActions, sponsoredAction, recipient, identityError, current, headerStatus?.label, bondText]);

  useEffect(() => {
    if (!conversationId || !current()) return undefined;

    let active = true;
    setLoading(true); setUpdatesError('');

    blockService
      .getRelationship(receiverId)
      .then(value => { if (active && current()) setBlocked(value); })
      .catch(() => {});

    messagingService
      .prepareConversation(receiverId, current)
      .then((result) => {
        if (!active || !current()) return;

        setConversationExists(result.exists);
        setLoading(false);
      })
      .catch((error) => {
        if (!active || !current()) return;

        setLoading(false);
        setUpdatesError('Conversation could not be loaded.');
      });

    return () => {
      active = false;
    };
  }, [conversationId, receiverId, current, updatesVersion]);

  useEffect(() => {
    if (!conversationId || !conversationExists || !focused || !appActive) {
      return undefined;
    }

    let active = true;
    const stop = messagingService.subscribeMessages(
      conversationId,
      (items) => {
        if (!active || !current()) return;
        setMessages(items);
        setLoading(false);
        setUpdatesError('');

        messagingService
          .markRead(conversationId)
          .catch(() => {});
      },
      () => { if (active && current()) { setLoading(false); setUpdatesError('Message updates are unavailable.'); } }
    );
    return () => { active = false; stop(); };
  }, [conversationId, conversationExists, focused, appActive, current, updatesVersion]);

  useEffect(() => {
    if (!current() || !focused || !conversationId || !conversationExists) {
      return undefined;
    }

    let active = true;
    const stop = messagingService.subscribeConversation(
      conversationId,
      (value) => {
        if (active && current()) { setConversation(value); setConversationError(''); }
      },
      () => { if (active && current()) setConversationError('Conversation updates are unavailable.'); }
    );
    return () => { active = false; stop(); };
  }, [conversationId, conversationExists, focused, current, updatesVersion]);

  const send = async () => {
    if (!current() || sendLock.current || !text.trim()) return;
    const risk = offPlatformRisk(text);
    if (risk && confirmedRisk.current !== text) {
      Alert.alert('Keep it on Amira?', OFF_PLATFORM_SENDER_NOTE[risk], [
        { text: 'Edit message', style: 'cancel' },
        { text: 'Send anyway', style: 'destructive', onPress: () => { confirmedRisk.current = text; send(); } },
      ]);
      return;
    }
    sendLock.current = true;

    setSending(true);
    if (!pendingSend.current || pendingSend.current.text !== text || pendingSend.current.receiverId !== receiverId) {
      pendingSend.current = { text, receiverId, id: messagingService.createMessageId() };
    }

    try {
      await messagingService.sendText(
        receiverId,
        text,
        conversationExists,
        pendingSend.current.id
      );

      if (!current()) return;
      setAccessVersion((n) => n + 1);
      setConversationExists(true);
      pendingSend.current = null;
      setText(value => value === text ? '' : value);
    } catch (error) {
      if (!current()) return;
      if (['insufficient_messages', 'insufficient_chat_passes'].includes(error.details?.reason)) {
        Alert.alert('You need a Chat Pass to continue this conversation.', CHAT_PASS_COPY, [
          { text: 'View Rewards', onPress: () => current() && navigation.navigate('Rewards') },
          { text: 'Cancel', style: 'cancel' },
        ]);
        return;
      }
      if (error.details?.reason === 'insufficient_credits') {
        Alert.alert('Not enough Credits', `This message was not sent. ${rechargeHint()}`, [
          { text: 'View Recharge', onPress: () => current() && navigation.navigate('RechargeHub') },
          { text: 'Cancel', style: 'cancel' },
        ]);
        return;
      }
      if (error.details?.reason === 'paid_messaging_unavailable') {
        Alert.alert('Messaging access unavailable', 'Paid messaging does not have an approved price yet. Your message was not sent.');
        return;
      }
      Alert.alert(
        'Message not confirmed',
        'Retry the unchanged message to check the same send request.'
      );
    } finally {
      if (current()) { sendLock.current = false; setSending(false); }
    }
  };

  const toggleBlock = () => runAction('block', async () => {
    if (!current()) return;
    try {
      if (blocked.blockedByMe) {
        await blockService.unblock(receiverId);
        if (!current()) return;

        const relationship = await blockService.getRelationship(receiverId);
        if (current()) setBlocked(relationship);
      } else {
        await blockService.block(receiverId);
        if (!current()) return;

        setBlocked({
          ...blocked,
          blocked: true,
          blockedByMe: true,
        });
      }
    } catch (error) {
      if (!current()) return;
      Alert.alert(
        'Unable to update block',
        error.message
      );
    }
  });

  const isMessageRead = (item) => {
    if (item.senderId !== user.uid) {
      return false;
    }

    const recipientReadAt =
      conversation?.lastReadAt?.[receiverId];

    const messageCreatedAt = item.createdAt;

    if (!recipientReadAt || !messageCreatedAt) {
      return false;
    }

    return (
      toMillis(recipientReadAt) >=
      toMillis(messageCreatedAt)
    );
  };

  const bottomPadding = Math.max(
    keyboard.visible ? 0 : insets.bottom,
    10
  );

  return (
    <View testID="chat-viewport" onLayout={keyboard.onViewportLayout} style={styles.container}>
    <KeyboardAvoidingView
      style={[styles.container, { paddingBottom: keyboard.padding }]}
      behavior={
        Platform.OS === 'ios'
          ? 'padding'
          : undefined
      }
      keyboardVerticalOffset={
        Platform.OS === 'ios' ? 90 : 0
      }
    >
      {(updatesError || conversationError) ? <View style={{ padding: 14 }}>
        <Text>{updatesError || conversationError}</Text>
        <TouchableOpacity onPress={() => { setUpdatesVersion(n => n + 1); setIdentityVersion(n => n + 1); setAccessVersion(n => n + 1); }}>
          <Text>Retry updates</Text>
        </TouchableOpacity>
      </View> : null}
      {loading ? (
        <ActivityIndicator
          style={{ flex: 1 }}
          color={COLORS.primary}
        />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          ref={list}
          data={shownMessages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={() =>
            list.current?.scrollToEnd({
              animated: true,
            })
          }
          ListEmptyComponent={
            <Text style={styles.empty}>
              {updatesError ? '' : 'No messages yet. Say hello when you are ready.'}
            </Text>
          }
          renderItem={({ item }) => {
            if (item.type === 'friendship_created') return (
              <Text style={styles.systemMessage}>You and {name} are now friends 🎉</Text>
            );
            const mine =
              item.senderId === user.uid;
            if (item.type === 'gift') return (
              <FadeIn from={8} duration={240} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '75%' }}>
                <View accessibilityLabel={item.text} style={styles.giftBubble}>
                  <GiftArt gift={{ ...item.giftSnapshot, priceCredits: item.priceCredits }} size={72} animated={false} />
                  <Text style={styles.giftText}>{mine ? item.text : `${name} ${String(item.text || 'Sent a gift').replace(/^Sent/, 'sent you')}`}</Text>
                </View>
              </FadeIn>
            );

            const read =
              mine && isMessageRead(item);

            return (
              <FadeIn from={8} duration={240} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '75%' }}>
              <View
                style={[
                  styles.bubble,
                  mine
                    ? styles.mine
                    : styles.theirs,
                ]}
              >
                <Text
                  style={[
                    styles.body,
                    mine && styles.mineBody,
                  ]}
                >
                  {mine && (
                    <Text style={styles.receipt}>
                      {read ? '✓✓' : '✓'}
                      {'  '}
                    </Text>
                  )}

                  {!mine && item.translation?.text && !showOriginal.has(item.id) ? item.translation.text : item.text}
                </Text>
                {!mine && item.translation?.text ? (
                  <TouchableOpacity accessibilityLabel={showOriginal.has(item.id) ? 'Show translation' : 'Show original message'} onPress={() => toggleOriginal(item.id)} hitSlop={8}>
                    <Text style={styles.translated}>{showOriginal.has(item.id) ? 'Show translation' : `Translated${languageName(item.translation.from) ? ` from ${languageName(item.translation.from)}` : ''} · Show original`}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              </FadeIn>
            );
          }}
        />
      )}

      {showSafety && <View accessibilityRole="alert" style={styles.safety}>
        <Text style={styles.safetyText}>{OFF_PLATFORM_WARNING[riskKind]}</Text>
        <View style={styles.safetyActions}>
          <TouchableOpacity accessibilityLabel="Report this chat" onPress={() => setReportOpen(true)}><Text style={styles.safetyLink}>Report</Text></TouchableOpacity>
          <TouchableOpacity accessibilityLabel="Dismiss safety tip" onPress={() => setSafetyDismissed(conversationId)}><Text style={styles.safetyDismiss}>Got it</Text></TouchableOpacity>
        </View>
      </View>}
      {isConsumer(user) && !blocked.blocked && <View style={styles.pass}><Sparkles color={COLORS.primary} size={15} /><Text style={styles.passText}>{chatAccessLabel(access)}</Text></View>}
      {__DEV__ && KEYBOARD_DEBUG && keyboard.visible && keyboard.debug ? <Text style={styles.keyboardDebug}>{keyboard.debug}</Text> : null}
      <View
        testID="chat-composer"
        ref={keyboard.composer}
        collapsable={false}
        onLayout={keyboard.onComposerLayout}
        style={[
          styles.composer,
          {
            paddingBottom: bottomPadding,
          },
        ]}
      >
        {blocked.blocked ? (
          <Text style={styles.blocked}>
            {blocked.blockedByMe
              ? 'You blocked this user. Unblock to message.'
              : 'Messaging is unavailable for this conversation.'}
          </Text>
        ) : (
          <>
            {hostActions && <Pressy accessibilityLabel="Gifts" style={styles.giftButton} onPress={() => setGiftOpen(true)}><Gift color="#1A1208" size={20} /></Pressy>}
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={setText}
              placeholder="Type a message..."
              placeholderTextColor={COLORS.textSecondary}
              multiline
              underlineColorAndroid="transparent"
              maxLength={2000}
            />

            <TouchableOpacity
              accessibilityLabel="Send message"
              style={[
                styles.send,
                (!text.trim() || sending) &&
                  styles.sendDisabled,
              ]}
              disabled={
                sending || !text.trim()
              }
              onPress={send}
            >
              {sending ? (
                <ActivityIndicator color="white" />
              ) : (
                <Send
                  color="white"
                  size={19}
                />
              )}
            </TouchableOpacity>
          </>
        )}
      </View>

    <ChatOptionsSheet visible={optionsOpen} title={name} onClose={() => setOptionsOpen(false)} actions={[
      conversationExists && { label: prefs.pinned ? 'Unpin chat' : 'Pin chat', detail: 'Pinned chats stay at the top of Messages', onPress: () => updatePrefs({ pinned: !prefs.pinned }, 'Pin not saved') },
      conversationExists && { label: prefs.muted ? 'Unmute chat' : 'Mute chat', detail: 'Muted chats show no unread badge', onPress: () => updatePrefs({ muted: !prefs.muted }, 'Mute not saved') },
      conversationExists && { label: 'Clear chat history', detail: 'Hides messages for you only', onPress: clearHistory },
      { label: 'Report', onPress: () => setReportOpen(true) },
      { label: blocked.blockedByMe ? 'Unblock' : 'Block', destructive: true, onPress: () => toggleBlock() },
    ]} />
    <GiftTray visible={giftOpen} onClose={()=>setGiftOpen(false)} hostUid={receiverId} source="messages" onGiftSent={(_,result)=>{if(result?.bond&&current())setBond({available:true,...result.bond});}}/>
    <ReportUserModal key={receiverId} targetKey={receiverId}
        visible={reportOpen}
        onClose={() =>
          setReportOpen(false)
        }
        userName={name}
        onReport={async (
          reason,
          details,
          requestId
        ) => {
          if (!current()) return;
          try { await reportService.submit({
            requestId,
            reportedUserId: receiverId,
            contextType: 'conversation',
            contextId: conversationId,
            reason,
            details,
          });
          if (!current()) return;

          Alert.alert(
            'Report received',
            'Thank you. Our moderation team will review it.'
          );
          return true;
          } catch (_) { if (current()) Alert.alert('Report not confirmed', 'Please try again.'); return false; }
        }}
      />
    </KeyboardAvoidingView></View>
  );
};

// Temporary: shows keyboard numbers in development builds so a screenshot
// from a tester's phone confirms the composer lines up with the keyboard.
const KEYBOARD_DEBUG = true;

const languageName = (code) => LANGUAGE_NAMES[code] || '';

const styles = StyleSheet.create({
  keyboardDebug: { color: COLORS.textSecondary, fontSize: 10, textAlign: 'center', paddingVertical: 2 },
  giftBubble: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 18, backgroundColor: 'rgba(255,181,71,0.14)', borderWidth: 1, borderColor: 'rgba(255,181,71,0.4)', marginVertical: 3 },
  giftText: { color: '#FFB547', fontWeight: '700', fontSize: 13, marginTop: 4, textAlign: 'center' },
  translated: { color: COLORS.textSecondary, fontSize: 11, fontWeight: '700', marginTop: 5 },
  headerIdentity: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: 220 },
  headerAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primarySoft },
  headerAvatarEmpty: { alignItems: 'center', justifyContent: 'center' },
  headerAvatarLetter: { color: COLORS.primary, fontWeight: '800', fontSize: 16 },
  headerName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  headerStatus: { fontSize: 12, fontWeight: '600' },
  headerBond: { fontSize: 11.5, fontWeight: '700', color: COLORS.primary, marginTop: 1 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  pass: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 18, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, backgroundColor: COLORS.primarySoft },
  passText: { flex: 1, color: COLORS.text, fontSize: 12.5, fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerCall: { width: 44, height: 44, borderRadius: 14, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  headerIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  giftButton: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFB547', alignItems: 'center', justifyContent: 'center' },
  safety: { marginHorizontal: 12, marginBottom: 6, padding: 12, borderRadius: 14, backgroundColor: COLORS.warningBg, borderWidth: 1, borderColor: COLORS.border },
  safetyText: { color: COLORS.warningText, fontSize: 13, lineHeight: 18 },
  safetyActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 18, marginTop: 8 },
  safetyLink: { color: '#9A4A00', fontWeight: '800' },
  safetyDismiss: { color: COLORS.warningText, fontWeight: '700' },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  list: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 20,
    flexGrow: 1,
  },

  empty: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    marginTop: 90,
  },

  systemMessage: { alignSelf: 'center', color: '#FFB547', backgroundColor: 'rgba(255,181,71,0.12)', overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, textAlign: 'center', marginVertical: 12, fontSize: 12.5, fontWeight: '600' },

  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    marginBottom: 8,
  },

  mine: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 4,
  },

  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderBottomLeftRadius: 4,
  },

  body: {
    color: COLORS.text,
    fontSize: 15,
    lineHeight: 21,
  },

  mineBody: {
    color: 'white',
  },

  receipt: {
    color: '#FFE4EA',
    fontSize: 9,
    fontWeight: '400',
    letterSpacing: -1,
  },

  composer: {
    flexShrink: 0,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },

  input: {
    flex: 1,
    maxHeight: 110,
    minHeight: 46,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 23,
    paddingHorizontal: 16,
    paddingVertical: 12,
    outlineStyle: 'none',
    color: COLORS.text,
    fontSize: 16,
  },

  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sendDisabled: {
    opacity: 0.65,
  },

  blocked: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.textSecondary,
    padding: 10,
  },
});

export default withRouteSafety('ChatDetail', ChatDetailScreen);
