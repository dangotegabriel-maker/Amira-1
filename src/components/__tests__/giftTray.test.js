let mockSession;
const mockNewSession=()=>{const token={isCurrent:()=>mockSession===token};mockSession=token;};
jest.mock('../../context/UserContext',()=>({useUser:()=>({authenticatedSession:mockSession})}));
import React from 'react';
import {Alert} from 'react-native';
import {act,fireEvent,render} from '@testing-library/react-native';
const mockRequestId=jest.fn(),mockCatalog=jest.fn(),mockSend=jest.fn(),mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate})}));
jest.mock('../../services/giftService',()=>({giftService:{catalog:mockCatalog,send:mockSend,requestId:mockRequestId}}));
jest.mock('lucide-react-native',()=>new Proxy({},{get:(_t,key)=>key==='__esModule'?false:()=>null}));
const Tray=require('../GiftTray').default;const flush=async()=>act(async()=>{for(let i=0;i<10;i++)await Promise.resolve();});
beforeEach(()=>{mockNewSession();jest.clearAllMocks();mockRequestId.mockReset().mockReturnValue("stable-request");jest.spyOn(Alert,'alert').mockImplementation(()=>{});});afterEach(()=>jest.restoreAllMocks());
test('missing server catalogue previews starter Gifts and prices without charging',async()=>{mockCatalog.mockResolvedValue({available:false,gifts:[]});const screen=render(<Tray visible hostUid="h" onClose={()=>{}}/>);await flush();await act(async()=>fireEvent.press(screen.getByText('Rose')));expect(screen.getByText('Rose')).toBeTruthy();expect(screen.getByText(/Preview prices/)).toBeTruthy();await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));expect(mockSend).not.toHaveBeenCalled();expect(Alert.alert.mock.calls[0][0]).toBe('Gifts are almost ready');screen.unmount();});
test('one tap uses authoritative identifiers and acknowledges only after success',async()=>{mockCatalog.mockResolvedValue({available:true,gifts:[{giftId:'fixture',name:'Fixture Gift',priceCredits:7,asset:{kind:'emoji',key:'x'}}]});mockSend.mockResolvedValue({transactionId:'t'});const screen=render(<Tray visible hostUid="h" source="messages" onClose={()=>{}}/>);await flush();await act(async()=>fireEvent.press(screen.getByText('Fixture Gift')));await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));expect(mockSend).toHaveBeenCalledWith({hostUid:'h',giftId:'fixture',source:'messages',requestId:'stable-request'});expect(screen.getByTestId('gift-burst')).toBeTruthy();expect(screen.getByText('Fixture Gift sent!')).toBeTruthy();expect(Alert.alert).not.toHaveBeenCalled();screen.unmount();});
test('live-call send includes authoritative call context and delegates success acknowledgement without a blocking alert',async()=>{mockCatalog.mockResolvedValue({available:true,gifts:[{giftId:'fixture',name:'Fixture Gift',priceCredits:7,asset:{}}]});mockSend.mockResolvedValue({transactionId:'t'});const sent=jest.fn(),screen=render(<Tray visible hostUid="h" source="video_call" callId="call-1" onGiftSent={sent} onClose={()=>{}}/>);await flush();await act(async()=>fireEvent.press(screen.getByText('Fixture Gift')));await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));expect(mockSend).toHaveBeenCalledWith({hostUid:'h',giftId:'fixture',source:'video_call',requestId:'stable-request',callId:'call-1'});expect(sent).toHaveBeenCalled();expect(Alert.alert).not.toHaveBeenCalled();screen.unmount();});
test('purchased-credit insufficiency is distinct and Recharge is described as unavailable',async()=>{mockCatalog.mockResolvedValue({available:true,gifts:[{giftId:'fixture',name:'Fixture Gift',priceCredits:7,asset:{}}]});mockSend.mockRejectedValue({details:{reason:'insufficient_purchased_credits'}});const close=jest.fn(),screen=render(<Tray visible hostUid="h" onClose={close}/>);await flush();await act(async()=>fireEvent.press(screen.getByText('Fixture Gift')));await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));const call=Alert.alert.mock.calls[0];expect(call[0]).toBe('More purchased Credits needed');expect(call[1]).toMatch(/Bonus and legacy Credits cannot be used/);call[2][0].onPress();expect(close).toHaveBeenCalled();expect(mockNavigate).toHaveBeenCalledWith('RechargeHub');screen.unmount();});


test('duplicate Gift taps send once and late success after closing cannot acknowledge or Alert',async()=>{
 mockCatalog.mockResolvedValue({available:true,gifts:[{giftId:'fixture',name:'Fixture Gift',priceCredits:7,asset:{kind:'emoji',key:'x'}}]});let resolve;mockSend.mockReturnValueOnce(new Promise(done=>{resolve=done;}));const sent=jest.fn(),screen=render(<Tray visible hostUid="h" onGiftSent={sent} onClose={()=>{}}/>);await flush();await act(async()=>fireEvent.press(screen.getByText('Fixture Gift')));await act(async()=>{fireEvent.press(screen.getByLabelText('Send gift'));fireEvent.press(screen.getByLabelText('Send gift'));});expect(mockSend).toHaveBeenCalledTimes(1);screen.rerender(<Tray visible={false} hostUid="h" onGiftSent={sent} onClose={()=>{}}/>);await act(async()=>resolve({transactionId:'t'}));expect(sent).not.toHaveBeenCalled();expect(Alert.alert).not.toHaveBeenCalled();
});


test('Gift retry retains its request key, but replacement session gets a fresh owner and key',async()=>{
 mockCatalog.mockResolvedValue({available:true,gifts:[{giftId:'fixture',name:'Gift',priceCredits:7,asset:{}}]});
 mockRequestId.mockReturnValueOnce('first-request').mockReturnValueOnce('replacement-request');
 mockSend.mockRejectedValueOnce(new Error('unknown')).mockResolvedValueOnce({transactionId:'first'});
 const screen=render(<Tray visible hostUid="h" onClose={()=>{}}/>);await flush();await act(async()=>fireEvent.press(screen.getByText('Gift')));
 await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));
 await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));
 expect(mockSend.mock.calls.map(args=>args[0].requestId)).toEqual(['first-request','first-request']);
 mockNewSession();screen.rerender(<Tray visible hostUid="h" onClose={()=>{}}/>);await flush();
 await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));
 expect(mockSend.mock.calls[2][0].requestId).toBe('replacement-request');
});

test('old Gift completion cannot acknowledge a replacement target or release its pending operation',async()=>{
 mockCatalog.mockResolvedValue({available:true,gifts:[{giftId:'fixture',name:'Gift',priceCredits:7,asset:{}}]});
 let oldDone,newDone;mockSend.mockReturnValueOnce(new Promise(done=>{oldDone=done;})).mockReturnValueOnce(new Promise(done=>{newDone=done;}));
 const sent=jest.fn(),screen=render(<Tray visible hostUid="a" onGiftSent={sent} onClose={()=>{}}/>);await flush();await act(async()=>fireEvent.press(screen.getByText('Gift')));
 act(()=>{fireEvent.press(screen.getByLabelText('Send gift'));});
 screen.rerender(<Tray visible hostUid="b" onGiftSent={sent} onClose={()=>{}}/>);await flush();
 act(()=>{fireEvent.press(screen.getByLabelText('Send gift'));});await act(async()=>oldDone({transactionId:'a'}));
 expect(sent).not.toHaveBeenCalled();
 act(()=>{fireEvent.press(screen.getByLabelText('Send gift'));});expect(mockSend).toHaveBeenCalledTimes(2);
 await act(async()=>newDone({transactionId:'b'}));expect(sent).toHaveBeenCalledTimes(1);
 expect(mockSend.mock.calls.map(args=>args[0].hostUid)).toEqual(['a','b']);
});

test('locked gifts show what unlocks them, never call the server, and a gift grows the bond and unlocks bond gifts',async()=>{
 mockCatalog.mockResolvedValue({available:true,level:{level:2,qualifyingCredits:500,nextLevel:3,nextAt:700,creditsToNext:200},bond:{level:1,name:'Fan',points:250,nextLevel:2,nextName:'Friend',nextAt:300},gifts:[
  {giftId:'rose',name:'Rose',priceCredits:60,asset:{},minLevel:0,minBond:0,locked:null},
  {giftId:'bag',name:'Handbag',priceCredits:888,asset:{},minLevel:3,minBond:0,locked:{reason:'level_required',requiredLevel:3}},
  {giftId:'lock',name:'Love Lock',priceCredits:300,asset:{},minLevel:0,minBond:2,locked:{reason:'bond_required',requiredBond:2}}]});
 const screen=render(<Tray visible hostUid="h" onClose={()=>{}}/>);await flush();
 expect(mockCatalog).toHaveBeenCalledWith('h');
 expect(screen.getByText('⭐ Your level 2')).toBeTruthy();expect(screen.getByText('Lv 3 in 200 Credits')).toBeTruthy();expect(screen.getByText('💗 Bond: Fan')).toBeTruthy();
 expect(screen.getByText('Lv.3')).toBeTruthy();expect(screen.getByText('Bond 2')).toBeTruthy();
 await act(async()=>fireEvent.press(screen.getByText('Handbag')));
 expect(screen.getByText('🔒 Handbag unlocks at Level 3')).toBeTruthy();
 await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));
 expect(mockSend).not.toHaveBeenCalled();expect(Alert.alert).toHaveBeenCalledWith('Handbag unlocks at Level 3',expect.stringContaining('200 Credits away'),expect.any(Array));
 mockSend.mockResolvedValue({transactionId:'t',bond:{level:2,name:'Friend',points:310,nextLevel:3,nextName:'Close friend',nextAt:1000}});
 await act(async()=>fireEvent.press(screen.getByText('Rose')));await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));await flush();
 expect(screen.getByText('💗 Bond: Friend')).toBeTruthy();expect(screen.queryByText('Bond 2')).toBeNull();
});

test('VIP-only gifts show a VIP badge and their price; non-VIP members are told to join VIP or pick a bigger gift',async()=>{
 mockCatalog.mockResolvedValue({available:true,vip:false,level:{level:0,qualifyingCredits:0,nextLevel:1,nextAt:10000,creditsToNext:10000},gifts:[
  {giftId:'kiss',name:'Kiss',priceCredits:1000,asset:{},vipOnly:true,locked:{reason:'vip_required'}},
  {giftId:'rose',name:'Rose',priceCredits:1000,asset:{},locked:null}]});
 const screen=render(<Tray visible hostUid="h" onClose={()=>{}}/>);await flush();
 expect(screen.getByText('VIP')).toBeTruthy();expect(screen.getAllByText('1,000').length).toBe(2);
 await act(async()=>fireEvent.press(screen.getByText('Kiss')));
 expect(screen.getByText('🔒 Kiss is a VIP gift · or pick a bigger gift')).toBeTruthy();expect(screen.getByText('Unlock')).toBeTruthy();
 await act(async()=>fireEvent.press(screen.getByLabelText('Send gift')));
 expect(mockSend).not.toHaveBeenCalled();
 const call=Alert.alert.mock.calls[0];expect(call[0]).toBe('Kiss is a VIP gift');call[2][0].onPress();expect(mockNavigate).toHaveBeenCalledWith('VipInfo');
});
