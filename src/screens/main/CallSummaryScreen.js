import { useActionLock } from '../../hooks/useActionLock';
import { withRouteSafety } from '../../navigation/routeSafety';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import React, { useEffect, useState } from 'react';
import { Alert, View, StyleSheet } from 'react-native';
import { Avatar, BigTitle, Button, Card, FadeIn, Pressy, Screen, Small, Stats } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { COLORS } from '../../theme/COLORS';
import { Star, UserPlus, Home, Check } from 'lucide-react-native';
import { hapticService } from '../../services/hapticService';
import { followService } from '../../services/followService';
import { callReviewService } from '../../services/callReviewService';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';


const CallSummaryScreen = ({ route, navigation }) => {
  const { callId, duration, coinsSpent, targetUserId, targetUserName, targetUserPhoto, isConsumer } = route.params;
  const [rating, setRating] = useState(0);
  const [relationship, setRelationship] = useState(null);
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const focused = useIsFocused();
  const current = useSessionGuard(`${callId || ""}:${targetUserId || ""}`, focused);
  const runAction = useActionLock(current);
  useEffect(() => { setBusy(false); }, [current]);
  useEffect(() => {
    if (!focused || !targetUserId) return undefined;
    return followService.subscribeRelationship(targetUserId, value => {if(current())setRelationship(value);}, () => {if(current())setRelationship(null);}, current);
  }, [focused, targetUserId, current]);
  useEffect(() => {
    if (!callId || !focused) return undefined;
    let active = true;
    callReviewService.status(callId).then((value) => { if (active && current()) { setReview(value); setRating(value.rating || 0); } }).catch(() => {});
    return () => { active = false; };
  }, [callId, focused, current]);
  const isFollowing = relationship?.following;
  const handleFollow = () => runAction('summary', async () => {
    if (!current() || !relationship?.valid || relationship.blocked || relationship.following || busy) return;
    setBusy(true);
    try { await followService.follow(targetUserId, current); }
    catch (error) { if(current())Alert.alert('Unable to follow', error.message); }
    finally { if(current())setBusy(false); }
  });
  const handleRating = (value) => { if (!review?.rating && !busy) { hapticService.lightImpact(); setRating(value); } };
  const submitReview = () => runAction('summary', async () => {
    if (!current() || !rating || busy) return;
    setBusy(true);
    try { const result = await callReviewService.submit(callId, rating); if(!current())return;setReview({ eligible: true, rating: result.rating }); }
    catch (error) { if(current())Alert.alert('Review not saved', error.message); }
    finally { if(current())setBusy(false); }
  });

  const formatDuration = (s) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <Screen top footer={<Button title="Back to Discovery" icon={Home} variant="ghost" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] })} />}>
      <FadeIn style={styles.head}>
        <View style={styles.avatarWrap}>
          {targetUserPhoto ? <Image source={targetUserPhoto} style={styles.avatar} contentFit="cover" /> : <Avatar name={targetUserName} size={96} />}
        </View>
        <BigTitle style={styles.title}>Call with {targetUserName || 'your match'}</BigTitle>
        <Small style={{ textAlign: 'center' }}>Call Summary</Small>
      </FadeIn>

      <FadeIn index={1}>
        <Stats style={{ marginTop: 18 }} items={[
          { label: 'Duration', value: formatDuration(duration) },
          ...(isConsumer === true ? [{ label: 'Credits used', value: String(coinsSpent ?? 0), color: COLORS.primary }] : []),
        ]} />
      </FadeIn>

      {review?.eligible && <FadeIn index={2}><Card style={styles.reviewCard}>
        <Text style={styles.sectionTitle}>{review.rating ? 'Thank you for your review' : 'How was your call?'}</Text>
        <View style={styles.ratingRow}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Pressy key={star} scaleTo={0.85} accessibilityLabel={`${star} star${star === 1 ? '' : 's'}`} onPress={() => handleRating(star)}>
              <Star size={36} color={star <= rating ? '#FFB547' : COLORS.border} fill={star <= rating ? '#FFB547' : 'transparent'} style={{ marginHorizontal: 4 }} />
            </Pressy>
          ))}
        </View>
        {!review.rating && <Button small title="Submit review" disabled={!rating || busy} onPress={submitReview} style={{ alignSelf: 'stretch', marginTop: 12 }} />}
      </Card></FadeIn>}

      <FadeIn index={3}>
        <Button
          style={{ marginTop: 14 }}
          variant={isFollowing ? 'green' : 'primary'}
          icon={isFollowing ? Check : UserPlus}
          onPress={handleFollow}
          disabled={!relationship?.valid || relationship?.blocked || isFollowing || busy}
          title={relationship?.blocked ? 'Unavailable' : relationship?.label || 'Checking relationship...'}
        />
      </FadeIn>
    </Screen>
  );
};

const styles = StyleSheet.create({
  head: { alignItems: 'center', marginTop: 24 },
  avatarWrap: { marginBottom: 12 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: COLORS.surface },
  title: { fontSize: 24, textAlign: 'center' },
  reviewCard: { alignItems: 'center', marginTop: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  ratingRow: { flexDirection: 'row' },
});

export default withRouteSafety('CallSummary', CallSummaryScreen);
