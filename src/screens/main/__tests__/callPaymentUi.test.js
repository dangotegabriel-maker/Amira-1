let mockAuthenticatedSession;
const mockNewSession=()=>{const token={isCurrent:()=>mockAuthenticatedSession===token};mockAuthenticatedSession=token;};
import React from 'react';
import { Alert, AppState } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

// React Native's first component render can require slow cold transforms on Windows.
jest.setTimeout(30000);

let mockRelationship = { valid: true, following: false, label: 'Follow' };
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('../../../services/followService', () => ({ followService: { subscribeRelationship: (_id, cb) => { cb(mockRelationship); return () => {}; }, follow: jest.fn(async () => true) } }));
jest.mock('../../../services/callReviewService', () => ({ callReviewService: { status: jest.fn(async () => ({ eligible: false })), submit: jest.fn() } }));
let mockListener;
let mockUser;
const mockRtc = {
  subscribe: jest.fn(() => () => {}), requestPermissions: jest.fn(async () => {}),
  joinSession: jest.fn(async () => {}), leaveSession: jest.fn(async () => {}),
  setMicrophoneMuted: jest.fn(async () => {}), setCameraEnabled: jest.fn(async () => {}), switchCamera: jest.fn(),
};
const mockCalls = {
  subscribe: jest.fn((_id, listener) => { mockListener = listener; return () => {}; }),
  getRtcCredentials: jest.fn(async () => ({ token: 'test' })), acknowledgeConnected: jest.fn(async () => ({})),
  syncPaymentState: jest.fn(async () => ({ serverNowMs: Date.now() })),
  confirmPaid: jest.fn(async () => ({ billingMode: 'paid' })), settleIncrement: jest.fn(async () => ({})),
  reportConnection: jest.fn(async () => ({})),
  end: jest.fn(async () => ({ durationSeconds: 30, billedCredits: 5 })),
};
jest.mock('../../../context/UserContext', () => ({ useUser: () => ({authenticatedSession:mockAuthenticatedSession, user: mockUser, coins: 100 }) }));
jest.mock('../../../services/rtcService', () => ({ rtcService: mockRtc }));
jest.mock('../../../services/callService', () => ({ callService: mockCalls }));
jest.mock('../../../services/blockService', () => ({ blockService: { block: jest.fn() } }));
jest.mock('../../../services/reportService', () => ({ reportService: { requestId: () => 'report-stable', submit: jest.fn() } }));
jest.mock('../../../services/firebaseService', () => ({ dbService: {} }));
jest.mock('../../../services/hapticService', () => ({ hapticService: { lightImpact: jest.fn() } }));
jest.mock('../../../components/RtcVideoView', () => ({ LocalRtcVideoView: () => null, RemoteRtcVideoView: () => null }));
jest.mock('../../../components/GiftTray',()=>({visible,hostUid,source,callId,onGiftSent})=>{if(!visible)return null;const React=require('react'),{Text,TouchableOpacity}=require('react-native');return <TouchableOpacity accessibilityLabel="Authoritative Gift Tray" onPress={()=>onGiftSent({giftId:'fixture',name:'Fixture Gift',asset:{kind:'emoji',key:'🎁'}},{transactionId:'t'})}><Text>{`${hostUid}:${source}:${callId}`}</Text></TouchableOpacity>;});
jest.mock('../../../components/CallChatOverlay',()=>({visible,peerUid})=>{if(!visible)return null;const React=require('react'),{Text}=require('react-native');return <Text>{`call-chat:${peerUid}`}</Text>;});
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('lucide-react-native',()=>new Proxy({},{get:(_t,key)=>key==='__esModule'?false:()=>null}));

const VideoCallScreen = require('../VideoCallScreen').default;
const CallSummaryScreen = require('../CallSummaryScreen').default;
const { getCallPaymentPresentation } = require('../../../services/callUiState');
const navigation = { replace: jest.fn(), goBack: jest.fn(), reset: jest.fn(), navigate: jest.fn() };
const pendingCall = () => ({ callId: 'call-1', callerId: 'consumer', receiverId: 'host', participantIds: ['consumer', 'host'],
  status: 'connected', billingMode: 'awaiting_paid_confirmation', ratePerMinute: 25,
  connectedAtMs: Date.now() - 30000, previewEndsAtMs: Date.now(), paymentDecisionDeadlineMs: Date.now() + 60000 });
const flush = async () => { await act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); }); };
const open = async (call = pendingCall()) => {
  const screen = render(<VideoCallScreen navigation={navigation} route={{ params: {
    call, creator: { uid: mockUser.uid === 'consumer' ? 'host' : 'consumer', username: mockUser.uid === 'consumer' ? 'Host' : 'Alex', hostProfile: { videoRateCredits: 9999 } },
  } }} />);
  await act(async () => mockListener(call));
  await flush();
  return screen;
};

beforeEach(() => {mockNewSession();
  AppState.currentState = 'active';
  jest.useFakeTimers().setSystemTime(new Date('2026-09-08T12:00:00Z'));
  jest.clearAllMocks();
  mockUser = { uid: 'consumer', role: 'consumer', vip: { tier: 'VIP_3', status: 'active' } };
  mockCalls.confirmPaid.mockResolvedValue({ billingMode: 'paid' });
  mockCalls.syncPaymentState.mockImplementation(async () => ({ serverNowMs: Date.now() }));
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

test('RTC join receives an authorized renewal fetcher bound to the current call', async () => {
  const screen = await open();
  const [, isCurrent, renewCredentials] = mockRtc.joinSession.mock.calls[0];
  expect(isCurrent()).toBe(true);
  mockCalls.getRtcCredentials.mockClear();
  await renewCredentials();
  expect(mockCalls.getRtcCredentials).toHaveBeenCalledWith('call-1');
  screen.unmount();
  expect(isCurrent()).toBe(false);
});

test('renewal failure uses existing safe teardown and cannot continue connected heartbeats', async () => {
  const screen = await open();
  const listener = mockRtc.subscribe.mock.calls[0][0];
  await act(async () => listener({ type: 'error', code: 'rtc/token-renewal-failed' }));
  await flush();
  expect(mockRtc.leaveSession).toHaveBeenCalled();
  expect(mockCalls.end).toHaveBeenCalledWith('call-1', 'rtc_failure');
  const reports = mockCalls.reportConnection.mock.calls.length;
  await act(async () => jest.advanceTimersByTime(15000));
  expect(mockCalls.reportConnection).toHaveBeenCalledTimes(reports);
  screen.unmount();
});

test('consumer sees captured rate with no second confirmation and restores only after persisted automatic paid state', async () => {
  const call = pendingCall(), screen = await open(call);
  expect(screen.queryByText('Continue Paid')).toBeNull();
  expect(screen.getByText('Starting paid continuation…')).toBeTruthy();
  expect(screen.queryByText(/9999/)).toBeNull();
  expect(mockRtc.setMicrophoneMuted).toHaveBeenLastCalledWith(true);
  expect(mockRtc.setCameraEnabled).toHaveBeenLastCalledWith(false);
  expect(mockCalls.confirmPaid).not.toHaveBeenCalled();
  expect(mockRtc.setCameraEnabled).toHaveBeenLastCalledWith(false);
  await act(async () => mockListener({ ...call, billingMode: 'paid', paidStartedAtMs: Date.now(), paymentDecisionDeadlineMs: null }));
  expect(mockRtc.setMicrophoneMuted).toHaveBeenLastCalledWith(false);
  expect(mockRtc.setCameraEnabled).toHaveBeenLastCalledWith(true);
  expect(mockRtc.joinSession).toHaveBeenCalledTimes(1);
  expect(mockRtc.leaveSession).not.toHaveBeenCalled();
  screen.unmount();
});

test('host sees neutral waiting state and retains safety and End Call without spending controls', async () => {
  mockUser = { uid: 'host', role: 'host' };
  const screen = await open();
  expect(screen.queryByText('Continue Paid')).toBeNull();
  expect(screen.getAllByText('Checking automatic paid continuation').length).toBeGreaterThan(0);
  expect(screen.getByLabelText('Call safety')).toBeTruthy();
  expect(screen.queryByLabelText('Send Gift')).toBeNull();
  fireEvent.press(screen.getByLabelText('End Call'));
  await flush();
  expect(mockCalls.confirmPaid).not.toHaveBeenCalled();
  expect(navigation.replace).toHaveBeenCalledWith('CallSummary', expect.objectContaining({ isConsumer: false }));
  screen.unmount();
});

test('connected Consumer opens the unified authoritative tray without remounting RTC and sees timed server-success acknowledgement',async()=>{
 const call={...pendingCall(),billingMode:'paid',paidStartedAtMs:Date.now()},screen=await open(call);expect(screen.getByLabelText('Send Gift')).toBeTruthy();const joins=mockRtc.joinSession.mock.calls.length;
 fireEvent.press(screen.getByLabelText('Send Gift'));expect(screen.getByText('host:video_call:call-1')).toBeTruthy();expect(mockRtc.joinSession).toHaveBeenCalledTimes(joins);expect(mockRtc.leaveSession).not.toHaveBeenCalled();
 fireEvent.press(screen.getByLabelText('Authoritative Gift Tray'));expect(screen.getByText('Fixture Gift sent')).toBeTruthy();await act(async()=>jest.advanceTimersByTime(2500));expect(screen.queryByText('Fixture Gift sent')).toBeNull();expect(mockCalls.settleIncrement).not.toHaveBeenCalled();screen.unmount();
});

test('Gift control is absent while reconnecting and call chat floats over the video and can be hidden',async()=>{const call={...pendingCall(),status:'reconnecting'},screen=await open(call);expect(screen.queryByLabelText('Send Gift')).toBeNull();expect(screen.getByLabelText('Hide Call Chat')).toBeDisabled();await act(async()=>mockListener({...call,status:'connected'}));expect(screen.getByText('call-chat:host')).toBeTruthy();fireEvent.press(screen.getByLabelText('Hide Call Chat'));expect(screen.queryByText('call-chat:host')).toBeNull();fireEvent.press(screen.getByLabelText('Open Call Chat'));expect(screen.getByText('call-chat:host')).toBeTruthy();expect(navigation.navigate).not.toHaveBeenCalledWith('ChatDetail',expect.anything(),expect.anything());screen.unmount();});

test('automatic continuation screen has no manual spending control and still allows consumer to end', async () => {
  const screen = await open();
  expect(screen.queryByText('Continue Paid')).toBeNull();
  expect(mockRtc.setMicrophoneMuted).toHaveBeenLastCalledWith(true);
  expect(mockRtc.setCameraEnabled).toHaveBeenLastCalledWith(false);
  fireEvent.press(screen.getByLabelText('End Call'));
  await flush();
  expect(navigation.replace).toHaveBeenCalledWith('CallSummary', expect.objectContaining({ isConsumer: true, coinsSpent: 5 }));
  screen.unmount();
});

test('preview countdown projects the server deadline and requests authoritative expiry while pausing media', async () => {
  const call = { ...pendingCall(), billingMode: 'preview', connectedAtMs: Date.now(), previewEndsAtMs: Date.now() + 30000 };
  const screen = await open(call);
  expect(screen.getByText('FREE PREVIEW · 0:30')).toBeTruthy();
  expect(mockRtc.setCameraEnabled).toHaveBeenLastCalledWith(true);
  await act(async () => jest.advanceTimersByTime(30000));
  await flush();
  expect(screen.getByText('FREE PREVIEW · 0:00')).toBeTruthy();
  expect(screen.queryByText('Continue Paid')).toBeNull();
  expect(mockCalls.syncPaymentState.mock.calls.length).toBeGreaterThan(1);
  expect(mockRtc.setCameraEnabled).toHaveBeenLastCalledWith(false);
  await act(async () => mockListener({ ...call, billingMode: 'awaiting_paid_confirmation' }));
  expect(screen.getByText('Starting paid continuation…')).toBeTruthy();
  screen.unmount();
});

test('expired decision cannot show Continue Paid', async () => {
  const call = { ...pendingCall(), paymentDecisionDeadlineMs: Date.now() - 1 };
  const screen = await open(call);
  expect(screen.getByText('Payment decision expired')).toBeTruthy();
  expect(screen.queryByText('Continue Paid')).toBeNull();
  expect(mockRtc.setCameraEnabled).toHaveBeenLastCalledWith(false);
  screen.unmount();
});

test('deadline closes local RTC if the payment callable is unreachable', async () => {
  mockCalls.syncPaymentState.mockRejectedValue(new Error('offline'));
  const screen = await open({ ...pendingCall(), paymentDecisionDeadlineMs: Date.now() - 1 });
  await flush();
  expect(mockRtc.leaveSession).toHaveBeenCalled();
  expect(mockCalls.end).toHaveBeenCalledWith('call-1', 'payment_decision_timeout');
  screen.unmount();
});

test('deadline countdown does not restart on remount or tick count', () => {
  const call = { billingMode: 'preview', previewEndsAtMs: 40000 };
  expect(getCallPaymentPresentation(call, 39500)).toMatchObject({ previewRemaining: 1, mediaPaused: false });
  expect(getCallPaymentPresentation(call, 40000)).toMatchObject({ previewRemaining: 0, mediaPaused: true });
  expect(getCallPaymentPresentation(call, 90000).previewRemaining).toBe(0);
});

test.each([true, false])('summary shows Credits used only for consumer=%s, with no invented host earnings', (isConsumer) => {
  const screen = render(<CallSummaryScreen navigation={navigation} route={{ params: {
    duration: 30, coinsSpent: 5, isConsumer, targetUserName: 'Alex',
  } }} />);
  expect(Boolean(screen.queryByText('Credits used'))).toBe(isConsumer);
  expect(screen.queryByText('Diamonds Earned')).toBeNull();
  screen.unmount();
});

test.each(['Follow','Following','Friends'])('summary resolves real %s relationship without accidental unfollow', async(label) => {
  mockRelationship = { valid: true, following: label !== 'Follow', label };
  const screen = render(<CallSummaryScreen navigation={navigation} route={{params:{duration:30,targetUserId:'host',targetUserName:'Host'}}}/>);
  await flush(); expect(screen.getByText(label)).toBeTruthy(); screen.unmount();
});


test.each(['same UID','unmount'])('late call-end response cannot navigate after %s',async kind=>{
 let resolve;mockCalls.end.mockReturnValueOnce(new Promise(done=>{resolve=done;}));const screen=await open();act(()=>{fireEvent.press(screen.getByLabelText('End Call'));});await flush();
 if(kind==='same UID')mockNewSession();else screen.unmount();await act(async()=>resolve({durationSeconds:99,billedCredits:5}));expect(navigation.replace).not.toHaveBeenCalled();
});
test('obsolete permission rejection and call snapshot are harmless after same-UID replacement',async()=>{
 let reject;mockRtc.requestPermissions.mockReturnValueOnce(new Promise((_done,fail)=>{reject=fail;}));const screen=await open();const old=mockListener;mockNewSession();
 await act(async()=>reject(new Error('old permissions')));act(()=>old({...pendingCall(),status:'rejected'}));expect(Alert.alert).not.toHaveBeenCalled();expect(mockRtc.joinSession).not.toHaveBeenCalled();expect(navigation.goBack).not.toHaveBeenCalled();screen.unmount();
});


test('CallSummary exits to a fresh role-selected MainTabs root',async()=>{
 const screen=render(<CallSummaryScreen navigation={navigation} route={{params:{duration:30,targetUserId:'host'}}}/>);
 await flush();fireEvent.press(screen.getByText('Back to Discovery'));
 expect(navigation.reset).toHaveBeenCalledWith({index:0,routes:[{name:'MainTabs'}]});
});


test('competing End Call presses dispatch once; failed end is not a fabricated summary and can retry',async()=>{
 let reject;mockCalls.end.mockReturnValueOnce(new Promise((_done,fail)=>{reject=fail;}));
 const screen=await open({...pendingCall(),billingMode:'paid'});
 const end=screen.getByLabelText('End Call');
 act(()=>{fireEvent.press(end);fireEvent.press(end);});await flush();
 expect(mockCalls.end).toHaveBeenCalledTimes(1);expect(navigation.replace).not.toHaveBeenCalled();
 await act(async()=>reject(new Error('offline')));
 expect(screen.getByText('Call end not confirmed. Retry End Call.')).toBeTruthy();expect(navigation.replace).not.toHaveBeenCalled();
 await act(async()=>fireEvent.press(screen.getByLabelText('End Call')));await flush();
 expect(mockCalls.end).toHaveBeenCalledTimes(2);expect(navigation.replace).toHaveBeenCalledTimes(1);
});

test('call report failure is visible, duplicate submission is locked, and retry remains possible',async()=>{
 const reports=require('../../../services/reportService').reportService;let reject;
 reports.submit.mockReturnValueOnce(new Promise((_done,fail)=>{reject=fail;})).mockResolvedValueOnce(undefined);
 const screen=await open({...pendingCall(),billingMode:'paid'});
 fireEvent.press(screen.getByLabelText('Call safety'));
 const report=Alert.alert.mock.calls.at(-1)[2].find(action=>action.text==='Report').onPress;
 act(()=>{report();report();});expect(reports.submit).toHaveBeenCalledTimes(1);
 await act(async()=>reject(new Error('offline')));expect(Alert.alert).toHaveBeenLastCalledWith('Report not confirmed','Please try again.');
 await act(async()=>report());expect(reports.submit).toHaveBeenCalledTimes(2);expect(Alert.alert).toHaveBeenLastCalledWith('Report received');
});


test('CallSummary rating submits once for rapid presses and releases after a failure',async()=>{
 const review=require('../../../services/callReviewService').callReviewService;
 review.status.mockResolvedValueOnce({eligible:true});let reject;review.submit.mockReturnValueOnce(new Promise((_done,fail)=>{reject=fail;})).mockResolvedValueOnce({rating:3});
 const screen=render(<CallSummaryScreen navigation={navigation} route={{params:{callId:'call-1',duration:30,targetUserId:'host'}}}/>);await flush();
 fireEvent.press(screen.getByLabelText('3 stars'));
 act(()=>{fireEvent.press(screen.getByText('Submit review'));fireEvent.press(screen.getByText('Submit review'));});expect(review.submit).toHaveBeenCalledTimes(1);
 await act(async()=>reject(new Error('offline')));
 await act(async()=>fireEvent.press(screen.getByText('Submit review')));expect(review.submit).toHaveBeenCalledTimes(2);expect(screen.getByText('Thank you for your review')).toBeTruthy();
});


test('lost end acknowledgement never resumes connection evidence after RTC has left',async()=>{
 let rtcEvent;mockRtc.subscribe.mockImplementationOnce(callback=>{rtcEvent=callback;return()=>{};});
 mockCalls.end.mockRejectedValueOnce(new Error('lost acknowledgement'));
 const call={...pendingCall(),billingMode:'paid',accountingVersion:3,connection:{epoch:1,state:'connected',connectedMs:0,segmentStartedAtMs:Date.now(),leaseUntilMs:Date.now()+60000}};
 mockCalls.reportConnection.mockResolvedValue(call);
 const screen=await open(call);await act(async()=>rtcEvent({type:'remoteJoined',uid:2}));
 expect(mockCalls.reportConnection).toHaveBeenCalled();
 await act(async()=>fireEvent.press(screen.getByLabelText('End Call')));await flush();
 mockCalls.reportConnection.mockClear();
 await act(async()=>{rtcEvent({type:'remoteJoined',uid:2});jest.advanceTimersByTime(15000);});await flush();
 expect(mockCalls.reportConnection).not.toHaveBeenCalled();expect(navigation.replace).not.toHaveBeenCalled();
 expect(screen.getByText('Call end not confirmed. Retry End Call.')).toBeTruthy();screen.unmount();
});

test('in-flight connection report cannot apply its snapshot after RTC detaches and End fails',async()=>{
 let rtcEvent,resolveReport;
 mockRtc.subscribe.mockImplementationOnce(callback=>{rtcEvent=callback;return()=>{};});
 mockCalls.reportConnection.mockReturnValueOnce(new Promise(resolve=>{resolveReport=resolve;}));
 mockCalls.end.mockRejectedValueOnce(new Error('lost acknowledgement'))
   .mockRejectedValueOnce(new Error('still unavailable'));
 const call={...pendingCall(),billingMode:'paid',accountingVersion:3,lifecycleRevision:1,
   connection:{epoch:1,state:'connected',connectedMs:0,segmentStartedAtMs:Date.now(),leaseUntilMs:Date.now()+60000}};
 const screen=await open(call);
 // Do not await the native callback: it is awaiting the manually held report.
 act(()=>{void rtcEvent({type:'remoteJoined',uid:2});});await flush();
 expect(mockCalls.reportConnection).toHaveBeenCalledTimes(1);
 expect(mockCalls.reportConnection).toHaveBeenCalledWith('call-1',{state:'connected',sequence:1,epoch:1});
 await act(async()=>fireEvent.press(screen.getByLabelText('End Call')));await flush();
 expect(mockRtc.leaveSession).toHaveBeenCalledTimes(1);
 expect(mockCalls.end).toHaveBeenCalledTimes(1);
 expect(screen.getByText('Call end not confirmed. Retry End Call.')).toBeTruthy();
 expect(navigation.replace).not.toHaveBeenCalled();

 // Higher revision avoids passing because of revision filtering. A distinct
 // rendered rate proves the stale response cannot update call state even though
 // the end-error message masks phase, and the original session is still current.
 expect(mockAuthenticatedSession.isCurrent()).toBe(true);
 await act(async()=>resolveReport({...call,lifecycleRevision:2,ratePerMinute:987}));await flush();
 expect(screen.queryByText('987 credits/min')).toBeNull();
 expect(screen.getByText('25 credits/min')).toBeTruthy();
 expect(screen.getByText('Call end not confirmed. Retry End Call.')).toBeTruthy();
 await act(async()=>{void rtcEvent({type:'remoteJoined',uid:2});jest.advanceTimersByTime(15000);});await flush();
 expect(mockCalls.reportConnection).toHaveBeenCalledTimes(1);
 // Actually retry End, proving the stale response was rejected after its lock
 // was released, rather than because End was still pending or the screen stale.
 await act(async()=>fireEvent.press(screen.getByLabelText('End Call')));await flush();
 expect(mockCalls.end).toHaveBeenCalledTimes(2);
 expect(screen.getByText('Call end not confirmed. Retry End Call.')).toBeTruthy();
 expect(navigation.replace).not.toHaveBeenCalled();expect(navigation.navigate).not.toHaveBeenCalled();
 screen.unmount();
});


test.each(['permission','credentials'])('pending RTC %s cannot join after End detaches and acknowledgement fails',async stage=>{
 let resolve;const pending=new Promise(done=>{resolve=done;});
 if(stage==='permission')mockRtc.requestPermissions.mockReturnValueOnce(pending);
 else mockCalls.getRtcCredentials.mockReturnValueOnce(pending);
 mockCalls.end.mockRejectedValueOnce(new Error('lost acknowledgement'));
 const screen=await open({...pendingCall(),status:'connecting',billingMode:'preview'});
 expect(mockRtc.joinSession).not.toHaveBeenCalled();
 await act(async()=>fireEvent.press(screen.getByLabelText('End Call')));await flush();
 expect(screen.getByText('Call end not confirmed. Retry End Call.')).toBeTruthy();
 expect(mockAuthenticatedSession.isCurrent()).toBe(true);
 await act(async()=>resolve(stage==='credentials'?{token:'late-token'}:undefined));await flush();
 expect(mockRtc.joinSession).not.toHaveBeenCalled();expect(mockRtc.setCameraEnabled).not.toHaveBeenCalled();
 expect(navigation.replace).not.toHaveBeenCalled();
 await act(async()=>fireEvent.press(screen.getByLabelText('End Call')));await flush();
 expect(mockCalls.end).toHaveBeenCalledTimes(2);screen.unmount();
});

test('media publishing failure detaches RTC and uses authoritative End',async()=>{
 mockRtc.setCameraEnabled.mockRejectedValueOnce(new Error('Unable to update video publishing.'));
 const screen=await open();await flush();
 expect(mockRtc.leaveSession).toHaveBeenCalledTimes(1);
 expect(mockCalls.end).toHaveBeenCalledWith('call-1','media_pause_failed');
 expect(navigation.replace).toHaveBeenCalledTimes(1);screen.unmount();
});

test('accounting v3 rejects an older subscription revision without restoring paid media',async()=>{
 const call={...pendingCall(),accountingVersion:3,lifecycleRevision:8};
 const screen=await open(call);
 await act(async()=>mockListener({...call,lifecycleRevision:7,billingMode:'paid',ratePerMinute:987}));
 expect(screen.queryByText('987 credits/min')).toBeNull();
 expect(screen.getByText('Starting paid continuation…')).toBeTruthy();
 expect(mockRtc.setCameraEnabled).toHaveBeenLastCalledWith(false);
 await act(async()=>mockListener({...call,lifecycleRevision:9,billingMode:'paid'}));
 expect(mockRtc.setCameraEnabled).toHaveBeenLastCalledWith(true);
 screen.unmount();
});

test.each(['credentials'])('backgrounding during RTC %s detaches even when End acknowledgement fails',async stage=>{
 const callbacks=new Set();
 jest.spyOn(AppState,'addEventListener').mockImplementation((_event,callback)=>{callbacks.add(callback);return {remove:()=>callbacks.delete(callback)};});
 let resolve;const pending=new Promise(done=>{resolve=done;});
 if(stage==='permission')mockRtc.requestPermissions.mockReturnValueOnce(pending);
 else mockCalls.getRtcCredentials.mockReturnValueOnce(pending);
 mockCalls.end.mockRejectedValueOnce(new Error('lost acknowledgement'));
 const screen=await open({...pendingCall(),status:'connecting'});
 await act(async()=>{AppState.currentState='background';callbacks.forEach(callback=>callback('background'));});await flush();
 expect(mockCalls.end).toHaveBeenCalledWith('call-1','app_backgrounded');
 await act(async()=>{AppState.currentState='active';callbacks.forEach(callback=>callback('active'));resolve({token:'late'});});await flush();
 expect(mockRtc.joinSession).not.toHaveBeenCalled();
 expect(navigation.replace).not.toHaveBeenCalled();
 expect(screen.getByText('Call end not confirmed. Retry End Call.')).toBeTruthy();
 screen.unmount();
});

test('the Android permission prompt sending the app to the background does not end a connecting call',async()=>{
 const callbacks=new Set();
 jest.spyOn(AppState,'addEventListener').mockImplementation((_event,callback)=>{callbacks.add(callback);return {remove:()=>callbacks.delete(callback)};});
 let resolve;mockRtc.requestPermissions.mockReturnValueOnce(new Promise(done=>{resolve=done;}));
 const screen=await open({...pendingCall(),status:'connecting'});
 await act(async()=>{AppState.currentState='background';callbacks.forEach(callback=>callback('background'));});await flush();
 expect(mockCalls.end).not.toHaveBeenCalled();
 await act(async()=>{AppState.currentState='active';callbacks.forEach(callback=>callback('active'));resolve();});await flush();
 expect(mockRtc.requestPermissions).toHaveBeenCalledTimes(1);
 expect(mockRtc.joinSession).toHaveBeenCalledTimes(1);
 screen.unmount();
});

test('a connecting snapshot received while backgrounded cannot start RTC',async()=>{
 AppState.currentState='background';
 mockCalls.end.mockRejectedValueOnce(new Error('lost acknowledgement'));
 const screen=await open({...pendingCall(),status:'connecting'});
 expect(mockRtc.requestPermissions).not.toHaveBeenCalled();
 expect(mockRtc.joinSession).not.toHaveBeenCalled();
 expect(mockCalls.end).toHaveBeenCalledWith('call-1','app_backgrounded');
 expect(navigation.replace).not.toHaveBeenCalled();screen.unmount();
});

test('temporary inactivity during a permission prompt does not abandon connecting RTC',async()=>{
 const callbacks=new Set();
 jest.spyOn(AppState,'addEventListener').mockImplementation((_event,callback)=>{callbacks.add(callback);return {remove:()=>callbacks.delete(callback)};});
 let resolve;mockRtc.requestPermissions.mockReturnValueOnce(new Promise(done=>{resolve=done;}));
 const screen=await open({...pendingCall(),status:'connecting'});
 act(()=>{AppState.currentState='inactive';callbacks.forEach(callback=>callback('inactive'));});
 expect(mockCalls.end).not.toHaveBeenCalled();
 await act(async()=>{AppState.currentState='active';callbacks.forEach(callback=>callback('active'));resolve();});await flush();
 expect(mockRtc.joinSession).toHaveBeenCalledTimes(1);
 expect(mockCalls.end).not.toHaveBeenCalled();screen.unmount();
});
