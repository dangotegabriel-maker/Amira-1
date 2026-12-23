import { rewardDescription } from '../../utils/rewardText';
import { useActionLock } from '../../hooks/useActionLock';
import { useSessionGuard } from '../../hooks/useSessionGuard';
import { isConsumer } from '../../models/userModel';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { Check, Gift, ListChecks } from 'lucide-react-native';
import { Button, Card, FadeIn, IconTile, Pill, Pressy, ProgressBar, Row, Screen, Stats } from '../../components/ui';
import { Text } from '../../components/ThemedText';
import { useIsFocused } from '@react-navigation/native';
import { useUser } from '../../context/UserContext';
import { rewardsService } from '../../services/rewardsService';
import { COLORS } from '../../theme/COLORS';


const videoTime = (seconds) => `${Math.floor(seconds / 60)}m ${seconds % 60}s`;

const RewardsScreen = ({ navigation }) => {
  const { user } = useUser();
  const focused = useIsFocused();
  const current = useSessionGuard('', focused);
  const runAction = useActionLock(current);
  const [dashboard, setDashboard] = useState(null);
  const [rewards, setRewards] = useState(null);
  const [error, setError] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [tasks, setTasks] = useState(null);
  const [taskClaiming, setTaskClaiming] = useState('');
  const consumer = isConsumer(user);
  useEffect(() => { setClaiming(false); setTaskClaiming(''); }, [current]);

  useEffect(() => {
    if (!consumer || !focused) return undefined;
    let active = true, midnightTimer;
    setDashboard(null); setRewards(null); setError('');
    const load = async () => {
      if (!active || !current()) return;
      try {
        const [next, taskState] = await Promise.all([rewardsService.getDashboard(), rewardsService.getTasks()]);
        if (!active || !current()) return;
        setDashboard(next); setTasks(taskState); setError('');
        // UI refresh only. Claim eligibility always uses the backend's UTC date.
        const nextMidnight = (Math.floor(next.serverNowMs / 86400000) + 1) * 86400000;
        midnightTimer = setTimeout(load, Math.max(250, nextMidnight - next.serverNowMs + 250));
      } catch (_) { if (active && current()) setError('Could not load rewards. Please try again.'); }
    };
    load();
    const stop = rewardsService.subscribe((value) => { if (active && current()) setRewards(value); },
      () => { if (active && current()) setError('Rewards updates are unavailable. Please refresh.'); });
    return () => { active = false; clearTimeout(midnightTimer); stop(); };
  }, [consumer, user?.uid, focused, refresh, current]);

  if (!consumer) return null;
  const balance = rewards || dashboard?.balances;
  const checkIn = rewards?.checkIn || dashboard?.checkIn;
  const claimed = dashboard && (checkIn?.lastClaimDate === dashboard.dateKey || dashboard.alreadyClaimed || dashboard.claimed);
  const nextDay = dashboard?.nextDay;
  const claim = () => runAction('claim', async () => {
    if (!current() || claiming || claimed || !dashboard || error) return;
    setClaiming(true);
    try {
      const result = await rewardsService.claimDailyCheckIn();
      if(!current())return;
      setDashboard(result);
      setRewards({ ...result.balances, checkIn: result.checkIn });
      Alert.alert(result.alreadyClaimed ? 'Already claimed today' : [result.reward?.freeMessages,result.reward?.freeVideoSeconds,result.reward?.quickMatchCount].some(value=>value>0) ? 'Reward claimed' : 'Check-in complete', rewardDescription(result.reward || {}));
    } catch (failure) { if(current())Alert.alert('Unable to claim reward', failure.message || 'Please try again.'); }
    finally { if(current())setClaiming(false); }
  });
  const claimTask = (task) => runAction('claim', async () => {
    const key=`${task.scope}:${task.id}`;if(!current()||taskClaiming||!task.claimable)return;
    setTaskClaiming(key);
    try {
      const result=await rewardsService.claimTask(task.scope,task.id);
      if(!current())return;
      if(result.claimed && result.task) setTasks(previous=>previous && ({...previous,
        gettingStarted:previous.gettingStarted?.map(item=>item.id===task.id&&item.scope===task.scope?result.task:item),
        daily:previous.daily?.map(item=>item.id===task.id&&item.scope===task.scope?result.task:item)}));
      Alert.alert(result.idempotent?'Already claimed':'Reward claimed',task.reward.description);
      try { const next=await rewardsService.getTasks();if(current())setTasks(next); }
      catch (_) { if(current())Alert.alert('Reward claimed', 'The task list could not be refreshed. Please refresh to see the latest status.'); }
    } catch(failure){if(current())Alert.alert('Unable to confirm reward',failure.message||'Please try again.');}
    finally{if(current())setTaskClaiming('');}
  });
  const taskSection=(title,items,empty)=> <View>
    <Text style={styles.heading}>{title}</Text>
    {!items?.length?<Text style={styles.body}>{empty}</Text>:items.map((task,index)=><FadeIn key={`${task.scope}:${task.id}`} index={index}><View style={styles.task}>
      <IconTile icon={ListChecks} size={40}/>
      <View style={{flex:1}}>
        <Text style={styles.taskTitle}>{task.title}</Text>
        <Text style={styles.note}>{task.description}</Text>
        <Text style={styles.note}>{task.progress} of {task.target} complete · {task.reward.description}</Text>
        <ProgressBar value={task.target?task.progress/task.target:0} style={{marginTop:8}}/>
        <Text style={styles.status}>{task.claimed?'Claimed':task.claimable?'Ready to claim':'In progress'}</Text>
      </View>
      {task.claimable&&!task.claimed&&<Pill active label={taskClaiming===`${task.scope}:${task.id}`?'Claiming…':'Claim'} onPress={taskClaiming?undefined:()=>claimTask(task)}/>}
    </View></FadeIn>)}
  </View>;

  return <Screen>
    <Text style={styles.subtitle}>Your reward entitlements are separate from purchased Credits and cannot be withdrawn.</Text>
    {error ? <Card style={{ marginBottom: 12 }}><Text style={styles.body}>{error}</Text><Pressy onPress={() => setRefresh((value) => value + 1)}><Text style={styles.link}>Try again</Text></Pressy></Card> : null}
    {!dashboard ? !error && <ActivityIndicator color={COLORS.primary} accessibilityLabel="Loading rewards" /> : <>
      <FadeIn><Stats items={[{ label: 'Chat Passes', value: String(balance.freeMessages) }, { label: 'Free Video Time', value: videoTime(balance.freeVideoSeconds) }, { label: 'Quick Matches', value: String(balance.quickMatchCount) }]} /></FadeIn>
      <Text style={styles.note}>1 Chat Pass unlocks a conversation for 24 hours. Friends message freely. Earn Chat Passes from Daily Check-In and friendships. Quick Matches are saved for future features.</Text>
      {!dashboard.earnedVideoEnabled && <Text style={styles.note}>Earned Free Video Time is saved for later activation. The current daily call preview remains available under its existing rules.</Text>}
      <Text style={styles.heading}>Daily Check-In</Text>
      <Text style={styles.body}>Claim once per UTC day. Consecutive claims advance through seven days. Missing a UTC day resets your next claim to Day 1, unless a streak shield covers it.</Text>
      {dashboard.developmentDefaults && <Text style={styles.note}>Development reward schedule. Values are configurable.</Text>}
      <View style={styles.days}>
        {dashboard.schedule.map((reward, index) => { const now = !claimed && nextDay === index + 1; const done = nextDay ? index + 1 < nextDay || (claimed && index + 1 === nextDay) : false; return <FadeIn key={index} index={index} style={[styles.dayCell, index === 6 && styles.dayWide]}><View style={[styles.day, now && styles.selectedDay, done && styles.doneDay]}>
          <Text style={styles.dayTitle}>Day {index + 1}</Text>
          <View style={[styles.dayIcon, done && { backgroundColor: COLORS.primary }]}>{done ? <Check color="#FFFFFF" size={14} strokeWidth={3} /> : <Gift color={COLORS.primary} size={15} />}</View>
          {index === 6 && <Text style={styles.dayTitle}>Bonus bundle</Text>}
          <Text style={styles.dayText} numberOfLines={2}>{rewardDescription(reward)}</Text>
        </View></FadeIn>; })}
      </View>
      <Text style={styles.body}>{claimed ? 'Today’s reward has been claimed.' : `Day ${nextDay} is ready to claim.`}</Text>
      {!claimed && <Button title="Claim daily reward" onPress={claim} loading={claiming} disabled={!!error} style={{ marginTop: 12 }} />}
      <Row icon={ListChecks} title="Today's goals" sub="Earn XP, chests and weekly medals" onPress={() => navigation?.navigate('MemberJourney')} style={{ marginTop: 18 }} />
      {taskSection('Getting Started',tasks?.gettingStarted,tasks?.configAvailable?'No Getting Started tasks are active.':'Getting Started rewards are unavailable right now.')}
      {taskSection('Daily Tasks',tasks?.daily,tasks?.configAvailable?'No Daily Tasks are active today.':'Daily Task rewards are unavailable right now.')}
    </>}
  </Screen>;
};

const styles = StyleSheet.create({
  subtitle: { color: COLORS.textSecondary, lineHeight: 19, fontSize: 13, marginBottom: 14 },
  heading: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginTop: 22 },
  body: { color: COLORS.textSecondary, lineHeight: 19, marginTop: 6, fontSize: 13 },
  note: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 6 },
  days: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3, marginTop: 10 },
  dayCell: { width: '25%', padding: 3 },
  dayWide: { width: '25%' },
  day: { minHeight: 92, padding: 8, borderRadius: 14, backgroundColor: COLORS.surface, alignItems: 'center', borderWidth: 1.5, borderColor: 'transparent' },
  selectedDay: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  doneDay: { opacity: 0.75 },
  dayTitle: { color: COLORS.text, fontWeight: '700', fontSize: 11.5 },
  dayIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center', marginVertical: 5 },
  dayText: { color: COLORS.textSecondary, fontSize: 10.5, textAlign: 'center' },
  link: { color: COLORS.primary, fontWeight: '800', marginTop: 10 },
  task: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  taskTitle: { color: COLORS.text, fontWeight: '700', fontSize: 14.5 },
  status: { color: COLORS.primary, fontWeight: '700', fontSize: 12, marginTop: 6 },
});
export default RewardsScreen;
