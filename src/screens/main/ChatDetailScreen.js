import { useActionLock } from '../../hooks/useActionLock';
import { withRouteSafety } from '../../navigation/routeSafety';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Alert, FlatList, Image, KeyboardAvoidingView, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '../../components/ThemedText';
import { MoreHorizontal, Send, Video, Gift, Sparkles, Languages, X, Reply } from 'lucide-react-native';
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
import { LANGUAGE_NAMES, chatLanguageFor } from '../../utils/chatLanguages';
import { chatLanguageService } from '../../services/chatLanguageService';
import ChatRelationCard, { relationState } from '../../components/ChatRelationCard';
import FriendsMoment from '../../components/FriendsMoment';
import SwipeToReply from '../../components/SwipeToReply';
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
  const [relationRecord,setRelationRecord]=useState(null);
  const relation = relationRecord?.target === receiverId ? relationRecord.value : null;
  const [followBusy,setFollowBusy]=useState(false);
  const [replyTo,setReplyTo]=useState(null);
  const [highlightId,setHighlightId]=useState(null);
  const [translateOn,setTranslateOn]=useState(user?.autoTranslate !== false);
  const [translateNotice,setTranslateNotice]=useState('');
  const myLanguage = chatLanguageFor(user);

  const list = useRef(null);
  const pendingSend = useRef(null);
  useEffect(() => {
    setMessages([]); setConversation(null); setConversationExists(false); setAccess(null);
    setSending(false); sendLock.current = false;
    setBlocked({ blocked: true, blockedByMe: false }); setLoading(true);
    setUpdatesError(''); setConversationError('');
  }, [conversationId, current]);
  useEffect(() => { setText(''); setReplyTo(null); pendingSend.current = null; }, [conversationId, targetCurrent]);
  useEffect(() => { setTranslateOn(user?.autoTranslate !== false); }, [user?.autoTranslate]);

  useEffect(() => {
    setRecipient(null); setIdentityError(false);
    if (!current() || !focused || !receiverId) return undefined;
    let alive = true;
    publicIdentityService.message(receiverId).then((profile) => { if (alive && current()) setRecipient(profile); }).catch(() => {if(alive && current()) setIdentityError(true);});
    activity.setActiveConversation(conversationId);
    const stop = followService.subscribeRelationship(receiverId, (value) => { if (!alive || !current()) return; setBlocked(value); setRelationRecord({ target: receiverId, value }); setAccessVersion((n) => n + 1); }, () => { if (alive && current()) { setBlocked({blocked:true}); setAccess(null); } }, current);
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
  // One "You have become friends" moment per chat, at the point it happened.
  const friendsMomentId = shownMessages.find((item) => item.type === 'friendship_created')?.id;
  const listMessages = shownMessages.filter((item) => item.type !== 'friendship_created' || item.id === friendsMomentId);
  const lastIncomingTextId = [...listMessages].reverse().find((item) => item.type === 'text' && item.senderId && item.senderId !== user?.uid)?.id;

  // Auto-translate, switched on and off from the chat header.
  const toggleTranslate = () => runAction('translate', async () => {
    if (!current()) return;
    const next = !translateOn;
    setTranslateOn(next);
    setTranslateNotice(next ? `Auto-translate on. Messages appear in ${LANGUAGE_NAMES[myLanguage] || 'your language'}` : 'Auto-translate off. You see messages as they were written');
    try { await chatLanguageService.set({ autoTranslate: next }); }
    catch (_) { if (current()) { setTranslateOn(!next); setTranslateNotice(''); Alert.alert('Translation setting not saved', 'Please try again.'); } }
  });
  useEffect(() => { if (!translateNotice) return undefined; const timer = setTimeout(() => setTranslateNotice(''), 2600); return () => clearTimeout(timer); }, [translateNotice]);
  // Messages that arrived while translation was off get translated on request.
  const catchUpAsked = useRef(new Set());
  const untranslated = translateOn ? listMessages.filter((item) => item.type === 'text' && item.senderId && item.senderId !== user?.uid && item.text?.trim() && item.translation?.lang !== myLanguage && !catchUpAsked.current.has(`${myLanguage}:${item.id}`)).slice(-20).map((item) => item.id) : [];
  const untranslatedKey = untranslated.join(',');
  useEffect(() => {
    if (!untranslatedKey || !conversationId || !focused || !current()) return;
    const ids = untranslatedKey.split(',');
    ids.forEach((id) => catchUpAsked.current.add(`${myLanguage}:${id}`));
    chatLanguageService.catchUp(conversationId, ids).catch(() => {});
  }, [untranslatedKey, conversationId, focused, myLanguage]);

  const relationKind = relationState(relation);
  const followFromChat = () => runAction('follow', async () => {
    if (!current() || followBusy) return;
    setFollowBusy(true);
    try { await followService.follow(receiverId, current); }
    catch (error) { if (current()) Alert.alert('Unable to follow', error?.message || 'Please try again.'); }
    finally { if (current()) setFollowBusy(false); }
  });

  const authorName = (senderId) => senderId === user?.uid ? 'You' : name;
  const quoteText = (item) => item.type === 'gift' ? `🎁 ${item.giftSnapshot?.name || 'Gift'}` : String(item.text || '');
  const startReply = (item) => {
    if (!current() || blocked.blocked || !['text', 'gift'].includes(item?.type)) return;
    setReplyTo({ id: item.id, senderId: item.senderId, text: quoteText(item).replace(/\s+/g, ' ').trim() });
  };
  const jumpTo = (id) => {
    const index = listMessages.findIndex((item) => item.id === id);
    if (index < 0) return;
    list.current?.scrollToIndex({ index, animated: true, viewPosition: 0.4 });
    setHighlightId(id);
    setTimeout(() => { if (current()) setHighlightId((value) => value === id ? null : value); }, 1400);
  };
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
          accessibilityLabel={translateOn ? 'Turn auto-translate off' : 'Turn auto-translate on'}
          accessibilityState={{ checked: translateOn }}
          style={[styles.headerIcon, translateOn && styles.headerIconOn]}
          onPress={toggleTranslate}
        >
          <Languages color={translateOn ? COLORS.primary : COLORS.textSecondary} size={20} />
          {!translateOn && <View pointerEvents="none" style={styles.translateSlash} />}
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityLabel="Chat options"
          style={styles.headerIcon}
          onPress={() => setOptionsOpen(true)}
        >
          <MoreHorizontal color={COLORS.text} size={20} />
        </TouchableOpacity></View>
      ),
    });
  }, [navigation, name, receiverId, route.params?.activeCallId, blocked, hostActions, sponsoredAction, recipient, identityError, current, headerStatus?.label, bondText, translateOn]);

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
    const replyToId = replyTo?.id || null;
    if (!pendingSend.current || pendingSend.current.text !== text || pendingSend.current.receiverId !== receiverId || pendingSend.current.replyToId !== replyToId) {
      pendingSend.current = { text, receiverId, replyToId, id: messagingService.createMessageId() };
    }

    try {
      await messagingService.sendText(
        receiverId,
        text,
        conversationExists,
        pendingSend.current.id,
        ...(replyToId ? [replyToId] : [])
      );

      if (!current()) return;
      setAccessVersion((n) => n + 1);
      setConversationExists(true);
      pendingSend.current = null;
      setText(value => value === text ? '' : value);
      setReplyTo(value => value?.id === replyToId ? null : value);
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

  // Tight against the keyboard while typing; clear of the system bar otherwise.
  const bottomPadding = keyboard.visible ? 6 : Math.max(insets.bottom, 10);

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
      {!loading && recipient?.uid === receiverId ? (
        <ChatRelationCard relation={relation} name={name} photo={recipient?.profilePic} busy={followBusy} onFollow={followFromChat}
          onOpenProfile={() => navigation.navigate('UserProfile', { userId: receiverId, ...(route.params?.activeCallId ? { activeCallId: route.params.activeCallId } : {}) }, { pop: true })} />
      ) : null}
      {translateNotice ? <FadeIn from={-6} duration={200} style={styles.noticeWrap}><View accessibilityRole="alert" style={styles.notice}><Languages color={COLORS.primary} size={14} /><Text style={styles.noticeText}>{translateNotice}</Text></View></FadeIn> : null}
      {loading ? (
        <ActivityIndicator
          style={{ flex: 1 }}
          color={COLORS.primary}
        />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          ref={list}
          data={listMessages}
          extraData={`${translateOn}|${highlightId}|${relationKind}`}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onScrollToIndexFailed={({ index }) => setTimeout(() => list.current?.scrollToIndex({ index, animated: true, viewPosition: 0.4 }), 250)}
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
            if (item.type === 'friendship_created') return <FriendsMoment name={name} />;
            const mine =
              item.senderId === user.uid;
            const highlighted = highlightId === item.id;
            const quote = item.replyTo?.id ? (
              <TouchableOpacity accessibilityLabel={`Replying to ${authorName(item.replyTo.senderId)}: ${item.replyTo.text}`} onPress={() => jumpTo(item.replyTo.id)} style={[styles.quote, mine && styles.quoteMine]} hitSlop={6}>
                <Text numberOfLines={2} style={styles.quoteText}><Text style={styles.quoteName}>{authorName(item.replyTo.senderId)}: </Text>{item.replyTo.text}</Text>
              </TouchableOpacity>
            ) : null;
            if (item.type === 'gift') return (
              <SwipeToReply enabled={!blocked.blocked} onReply={() => startReply(item)} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '75%' }}>
              <FadeIn from={8} duration={240}>
                <TouchableOpacity activeOpacity={0.85} delayLongPress={280} onLongPress={() => startReply(item)} accessibilityHint="Swipe right or long press to reply" accessibilityLabel={item.text} style={[styles.giftBubble, highlighted && styles.highlight]}>
                  <GiftArt gift={{ ...item.giftSnapshot, priceCredits: item.priceCredits }} size={72} animated={false} />
                  <Text style={styles.giftText}>{mine ? item.text : `${name} ${String(item.text || 'Sent a gift').replace(/^Sent/, 'sent you')}`}</Text>
                </TouchableOpacity>
              </FadeIn>
              </SwipeToReply>
            );

            const read =
              mine && isMessageRead(item);
            const translation = !mine && translateOn && item.translation?.text ? item.translation.text : '';

            return (
              <SwipeToReply enabled={!blocked.blocked} onReply={() => startReply(item)} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '78%' }}>
              <FadeIn from={8} duration={240}>
              <TouchableOpacity
                activeOpacity={0.85}
                delayLongPress={280}
                onLongPress={() => startReply(item)}
                accessibilityHint="Swipe right or long press to reply"
                style={[
                  styles.bubble,
                  mine
                    ? styles.mine
                    : styles.theirs,
                  quote && styles.bubbleWithQuote,
                  highlighted && styles.highlight,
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

                  {item.text}
                </Text>
                {translation ? <>
                  <View style={styles.translationRule} />
                  <Text accessibilityLabel={`Translation${languageName(item.translation.from) ? ` from ${languageName(item.translation.from)}` : ''}: ${translation}`} style={styles.body}>{translation}</Text>
                </> : null}
              </TouchableOpacity>
              {quote}
              {item.id === lastIncomingTextId && translateOn ? (
                <TouchableOpacity accessibilityLabel="Translation settings" onPress={() => navigation.navigate('ChatLanguage')} style={styles.translateChip} hitSlop={6}>
                  <Text style={styles.translateChipText}>Translation settings</Text>
                </TouchableOpacity>
              ) : null}
              </FadeIn>
              </SwipeToReply>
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
      {replyTo && !blocked.blocked ? (
        <View style={styles.replyBar} accessibilityLabel={`Replying to ${authorName(replyTo.senderId)}`}>
          <Reply color={COLORS.primary} size={16} />
          <View style={{ flex: 1 }}>
            <Text style={styles.replyBarName}>Replying to {authorName(replyTo.senderId)}</Text>
            <Text numberOfLines={1} style={styles.replyBarText}>{replyTo.text}</Text>
          </View>
          <TouchableOpacity accessibilityLabel="Cancel reply" onPress={() => setReplyTo(null)} hitSlop={10} style={styles.replyBarClose}><X color={COLORS.textSecondary} size={16} /></TouchableOpacity>
        </View>
      ) : null}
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

const languageName = (code) => LANGUAGE_NAMES[code] || '';

const styles = StyleSheet.create({
  giftBubble: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 18, backgroundColor: 'rgba(255,181,71,0.14)', borderWidth: 1, borderColor: 'rgba(255,181,71,0.4)', marginVertical: 3 },
  giftText: { color: '#FFB547', fontWeight: '700', fontSize: 13, marginTop: 4, textAlign: 'center' },
  translationRule: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border, marginVertical: 8 },
  translateChip: { alignSelf: 'flex-start', marginTop: -2, marginBottom: 8, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: COLORS.surface },
  translateChipText: { color: COLORS.textSecondary, fontSize: 11.5, fontWeight: '600' },
  headerIconOn: { backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: 'rgba(255,77,122,0.45)' },
  translateSlash: { position: 'absolute', width: 24, height: 2, borderRadius: 1, backgroundColor: COLORS.textSecondary, transform: [{ rotate: '-45deg' }] },
  noticeWrap: { position: 'absolute', top: 70, left: 0, right: 0, alignItems: 'center', zIndex: 5 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: '88%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: COLORS.surfaceAlt, borderWidth: 1, borderColor: COLORS.border },
  noticeText: { color: COLORS.text, fontSize: 12.5, fontWeight: '600', flexShrink: 1 },
  bubbleWithQuote: { marginBottom: 4 },
  quote: { alignSelf: 'flex-start', marginBottom: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: COLORS.surfaceAlt, borderLeftWidth: 3, borderLeftColor: COLORS.textSecondary },
  quoteMine: { alignSelf: 'flex-end', borderLeftColor: COLORS.primary },
  quoteText: { color: COLORS.textSecondary, fontSize: 12.5 },
  quoteName: { color: COLORS.textSecondary, fontWeight: '800', fontSize: 12.5 },
  highlight: { borderWidth: 2, borderColor: COLORS.secondary },
  replyBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginBottom: 6, paddingVertical: 8, paddingLeft: 12, paddingRight: 6, borderRadius: 14, backgroundColor: COLORS.surface, borderLeftWidth: 3, borderLeftColor: COLORS.primary },
  replyBarName: { color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  replyBarText: { color: COLORS.textSecondary, fontSize: 13, marginTop: 1 },
  replyBarClose: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surfaceAlt },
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
