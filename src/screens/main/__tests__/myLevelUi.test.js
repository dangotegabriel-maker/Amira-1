let mockAuthenticatedSession;
const mockNewSession=()=>{const token={isCurrent:()=>mockAuthenticatedSession===token};mockAuthenticatedSession=token;};
jest.setTimeout(30000);
import React from 'react';
import {Alert,ScrollView,StyleSheet} from 'react-native';
import {act,fireEvent,render} from '@testing-library/react-native';
let mockUser;
const mockService={getOwn:jest.fn(),claim:jest.fn()};
jest.mock('../../../context/UserContext',()=>({useUser:()=>({authenticatedSession:mockAuthenticatedSession,user:mockUser})}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true}));
jest.mock('../../../services/giftService',()=>({giftService:{catalog:async()=>({available:false,gifts:[]})}}));
jest.mock('../../../services/levelService',()=>({levelService:mockService}));
const Screen=require('../MyLevelScreen').default;
const flush=async()=>act(async()=>{for(let i=0;i<8;i++)await Promise.resolve();});
beforeEach(()=>{mockNewSession();jest.clearAllMocks();mockUser={uid:'c',role:'consumer',wallet:{creditBalance:99999}};mockService.getOwn.mockResolvedValue({level:0,thresholdsConfigured:false,milestones:[]});jest.spyOn(Alert,'alert').mockImplementation(()=>{});});
afterEach(()=>jest.restoreAllMocks());
test('Consumer has all eleven swipe pages, Level 0 selected, no fake progress or claims',async()=>{const navigation={navigate:jest.fn()},screen=render(<Screen navigation={navigation}/>);await flush();for(let level=0;level<=10;level++)expect(screen.getByTestId(`level-page-${level}`)).toBeTruthy();expect(StyleSheet.flatten(screen.getByTestId('level-page-0').props.style).borderColor).toBe('#FF4D7A');expect(screen.queryByText('Claim milestone')).toBeNull();expect(screen.queryByText(/99999|99,999|%|buy .*more|\d+ \/ \d+/i)).toBeNull();expect(screen.getByText('Your Amira Level grows with XP from your goals and with Credits you buy, 1 XP each.')).toBeTruthy();expect(Alert.alert).not.toHaveBeenCalled();fireEvent.press(screen.getByText('Recharge'));expect(navigation.navigate).toHaveBeenCalledWith('RechargeHub');expect(mockService.claim).not.toHaveBeenCalled();screen.unmount();});
test('isolated authoritative test Level selects current page initially',async()=>{mockService.getOwn.mockResolvedValue({level:3,thresholdsConfigured:true,milestones:[]});const screen=render(<Screen navigation={{}}/>);await flush();expect(StyleSheet.flatten(screen.getByTestId('level-page-3').props.style).borderColor).toBe('#FF4D7A');const horizontal=screen.UNSAFE_getAllByType(ScrollView).find(node=>node.props.horizontal);expect(horizontal.props.contentOffset.x).toBeGreaterThan(0);screen.unmount();});
test('pending applicant remains eligible and approved Host loads no Consumer Level',async()=>{mockUser={uid:'p',role:'host',hostStatus:{isApproved:false}};let screen=render(<Screen navigation={{}}/>);await flush();expect(screen.getByTestId('level-page-0')).toBeTruthy();screen.unmount();mockService.getOwn.mockClear();mockUser.hostStatus.isApproved=true;screen=render(<Screen navigation={{}}/>);await flush();expect(screen.toJSON()).toBeNull();expect(mockService.getOwn).not.toHaveBeenCalled();screen.unmount();});
test('only configured eligible test milestone has a user-initiated claim action',async()=>{mockService.getOwn.mockResolvedValue({level:1,thresholdsConfigured:true,milestones:[{level:1,reward:{freeMessages:2},eligible:true,claimed:false}]});mockService.claim.mockResolvedValue({idempotent:false});const screen=render(<Screen navigation={{}}/>);await flush();expect(screen.getAllByText('Claim milestone')).toHaveLength(1);expect(Alert.alert).not.toHaveBeenCalled();mockService.getOwn.mockResolvedValue({level:1,thresholdsConfigured:true,milestones:[{level:1,reward:{freeMessages:2},eligible:false,claimed:true}]});fireEvent.press(screen.getByText('Claim milestone'));await flush();expect(mockService.claim).toHaveBeenCalledWith(1);expect(screen.queryByText('Claim milestone')).toBeNull();screen.unmount();});
test('failed Level load does not fabricate a current badge or wallet progress',async()=>{mockService.getOwn.mockRejectedValue(new Error('offline'));const screen=render(<Screen navigation={{}}/>);await flush();expect(screen.getByText('Try again')).toBeTruthy();expect(screen.queryByLabelText('Amira Level 0')).toBeNull();screen.unmount();});


test('unmounted milestone claim does not trigger a follow-up read or success Alert',async()=>{
 mockService.getOwn.mockResolvedValue({level:1,thresholdsConfigured:true,milestones:[{level:1,reward:{freeMessages:2},eligible:true,claimed:false}]});let resolve;mockService.claim.mockReturnValueOnce(new Promise(done=>{resolve=done;}));const screen=render(<Screen navigation={{}}/>);await flush();fireEvent.press(screen.getByText('Claim milestone'));screen.unmount();mockService.getOwn.mockClear();await act(async()=>resolve({}));expect(mockService.getOwn).not.toHaveBeenCalled();expect(Alert.alert).not.toHaveBeenCalled();
});


test('milestone claim is single-flight and confirmed claim survives refresh failure',async()=>{
 mockService.getOwn.mockResolvedValueOnce({level:1,thresholdsConfigured:true,milestones:[{level:1,reward:{freeMessages:2},eligible:true,claimed:false}]}).mockRejectedValueOnce(new Error('offline'));
 let resolve;mockService.claim.mockReturnValueOnce(new Promise(done=>{resolve=done;}));
 const screen=render(<Screen navigation={{}}/>);await flush();
 act(()=>{fireEvent.press(screen.getByText('Claim milestone'));fireEvent.press(screen.getByText('Claim milestone'));});expect(mockService.claim).toHaveBeenCalledTimes(1);
 await act(async()=>resolve({level:1,reward:{freeMessages:2},idempotent:false}));
 expect(screen.getByText('Milestone claimed')).toBeTruthy();expect(screen.queryByText('Claim milestone')).toBeNull();
 expect(Alert.alert).toHaveBeenLastCalledWith('Milestone claimed',expect.stringContaining('could not be refreshed'));
});

test('failed milestone claim releases its lock and can retry without invented success',async()=>{
 mockService.getOwn.mockResolvedValue({level:1,thresholdsConfigured:true,milestones:[{level:1,reward:{freeMessages:2},eligible:true,claimed:false}]});mockService.claim.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({level:1});
 const screen=render(<Screen navigation={{}}/>);await flush();
 await act(async()=>fireEvent.press(screen.getByText('Claim milestone')));expect(Alert.alert).toHaveBeenLastCalledWith('Milestone not confirmed','Please try again.');
 await act(async()=>fireEvent.press(screen.getByText('Claim milestone')));expect(mockService.claim).toHaveBeenCalledTimes(2);
});

test('progress to the next Level and the gifts each Level unlocks are shown',async()=>{
 mockService.getOwn.mockResolvedValue({level:3,thresholdsConfigured:true,milestones:[],qualifyingCredits:112000,nextLevel:4,nextAt:150000,creditsToNext:38000});
 const screen=render(<Screen navigation={{}}/>);await flush();
 expect(screen.getByText('38,000 XP to Level 4')).toBeTruthy();
 expect(screen.getByText('Gifts open to everyone')).toBeTruthy();
 expect(screen.getByText(/🛥️ Yacht/)).toBeTruthy();
});
