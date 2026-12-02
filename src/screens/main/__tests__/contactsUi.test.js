import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
let mockAuthenticatedSession;const mockContacts=jest.fn();const mockFollow=jest.fn();const mockHistory=jest.fn();
jest.mock('../../../context/UserContext',()=>({useUser:()=>({authenticatedSession:mockAuthenticatedSession,user:{uid:'me',hostStatus:{isApproved:false}}})}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:callback=>require('react').useEffect(callback,[callback])}));
jest.mock('../../../services/socialHubService',()=>({socialHubService:{contacts:(...a)=>mockContacts(...a),giftHistory:(...a)=>mockHistory(...a)}}));
jest.mock('../../../services/followService',()=>({followService:{follow:(...a)=>mockFollow(...a)}}));
jest.mock('lucide-react-native',()=>new Proxy({},{get:(_t,key)=>key==='__esModule'?false:()=>null}));
const Contacts=require('../ContactsScreen').default;
const GiftLedger=require('../GiftLedgerScreen').default;
const navigation={navigate:jest.fn(),goBack:jest.fn()};
beforeEach(()=>{mockAuthenticatedSession={isCurrent:()=>true};jest.clearAllMocks();jest.spyOn(Alert,'alert').mockImplementation(()=>{});});
afterEach(()=>jest.restoreAllMocks());

test('fans tab shows Follow back only for people you do not follow, and follow back marks them friends',async()=>{
  mockContacts.mockResolvedValue({items:[{uid:'h1',username:'Esi',profilePic:'',youFollow:false,followsYou:true,isFriend:false},{uid:'h2',username:'Abena',profilePic:'',youFollow:true,followsYou:true,isFriend:true}]});
  mockFollow.mockResolvedValue(true);
  const screen=render(<Contacts navigation={navigation} route={{}}/>);await act(async()=>{});
  expect(mockContacts).toHaveBeenCalledWith('fans');
  expect(screen.getByLabelText('Follow back Esi')).toBeTruthy();
  expect(screen.queryByLabelText('Follow back Abena')).toBeNull();
  await act(async()=>fireEvent.press(screen.getByLabelText('Follow back Esi')));
  expect(mockFollow).toHaveBeenCalledWith('h1',expect.any(Function));
  expect(screen.queryByLabelText('Follow back Esi')).toBeNull();
  expect(screen.getAllByText('Friends').length).toBeGreaterThan(1);
});
test('switching tabs loads that list and shows its empty state',async()=>{
  mockContacts.mockResolvedValue({items:[]});
  const screen=render(<Contacts navigation={navigation} route={{params:{tab:'following'}}}/>);await act(async()=>{});
  expect(mockContacts).toHaveBeenLastCalledWith('following');
  await act(async()=>fireEvent.press(screen.getAllByRole('tab')[2]));
  expect(mockContacts).toHaveBeenLastCalledWith('friends');
  expect(screen.getByText(/Chat between friends is free/)).toBeTruthy();
});
test('contacts load failure is shown instead of an empty list',async()=>{
  mockContacts.mockRejectedValue(new Error('offline'));
  const screen=render(<Contacts navigation={navigation} route={{}}/>);await act(async()=>{});
  expect(screen.getByText(/Unable to load contacts/)).toBeTruthy();
});
test('gift history lists sent gifts with a total',async()=>{
  mockHistory.mockResolvedValue({items:[{transactionId:'t1',giftName:'Rose',priceCredits:10,source:'messages',createdAtMs:1,counterpart:{uid:'h1',username:'Esi'}},{transactionId:'t2',giftName:'Crown',priceCredits:50,source:'call',createdAtMs:2,counterpart:{uid:'h2',username:'Abena'}}]});
  const screen=render(<GiftLedger navigation={navigation} route={{params:{}}}/>);await act(async()=>{});
  expect(mockHistory).toHaveBeenCalledWith('sent');
  expect(screen.getByText('Rose to Esi')).toBeTruthy();
  expect(screen.getByText(/60 Credits spent/)).toBeTruthy();
});

test('Close friends tab shows warmth hearts for warm friends',async()=>{
  mockContacts.mockResolvedValue({items:[{uid:'h1',username:'Esi',profilePic:'',youFollow:true,followsYou:true,isFriend:true,warmth:60,closeFriend:true}]});
  const screen=render(<Contacts navigation={navigation} route={{params:{tab:'close'}}}/>);await act(async()=>{});
  expect(mockContacts).toHaveBeenCalledWith('close');
  expect(screen.getByText('Close friend')).toBeTruthy();
  expect(screen.getByLabelText('Warmth 60 of 100')).toBeTruthy();
});
