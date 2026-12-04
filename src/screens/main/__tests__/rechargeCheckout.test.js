import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
jest.mock('lucide-react-native',()=>new Proxy({},{get:(_t,key)=>key==='__esModule'?false:()=>null}));
const mockSession={isCurrent:()=>true};
jest.mock('../../../context/UserContext',()=>({useUser:()=>({user:{uid:'c'},authenticatedSession:mockSession})}));
const mockService={getWallet:jest.fn(),listPackages:jest.fn(),initializeRecharge:jest.fn(),verifyRecharge:jest.fn()};
jest.mock('../../../services/creditWalletService',()=>({creditWalletService:mockService}));
const mockOpen=jest.fn();
jest.mock('expo-web-browser',()=>({openBrowserAsync:(...args)=>mockOpen(...args)}));
const Recharge=require('../RechargeHubScreen').default;
const flush=async()=>act(async()=>{});
const OLD=process.env.EXPO_PUBLIC_PAYSTACK_CHECKOUT;
beforeEach(()=>{jest.clearAllMocks();jest.spyOn(Alert,'alert').mockImplementation(()=>{});
 mockService.getWallet.mockResolvedValue({totalCredits:20});
 mockService.listPackages.mockResolvedValue({packages:[{id:'ghs_10',credits:100,amountMinor:1000,currency:'GHS',label:'100 Credits'}]});
 mockService.initializeRecharge.mockResolvedValue({reference:'amr_1',checkoutUrl:'https://checkout.paystack.com/x'});
 mockOpen.mockResolvedValue({type:'dismiss'});});
afterEach(()=>{jest.restoreAllMocks();if(OLD===undefined)delete process.env.EXPO_PUBLIC_PAYSTACK_CHECKOUT;else process.env.EXPO_PUBLIC_PAYSTACK_CHECKOUT=OLD;});

test('without the checkout flag no payment can start',async()=>{
 delete process.env.EXPO_PUBLIC_PAYSTACK_CHECKOUT;
 const screen=render(<Recharge navigation={{}}/>);await flush();
 expect(screen.getByText('Recharge is not available yet')).toBeTruthy();
 expect(mockService.listPackages).not.toHaveBeenCalled();screen.unmount();
});

test('buying opens Paystack checkout and credits after server verification',async()=>{
 process.env.EXPO_PUBLIC_PAYSTACK_CHECKOUT='true';
 mockService.verifyRecharge.mockResolvedValue({status:'succeeded',creditedCredits:100,totalCredits:120});
 const screen=render(<Recharge navigation={{}}/>);await flush();
 await act(async()=>fireEvent.press(screen.getByLabelText('Buy 100 Credits for GH₵10')));await flush();
 expect(mockService.initializeRecharge).toHaveBeenCalledWith('ghs_10');
 expect(mockOpen).toHaveBeenCalledWith('https://checkout.paystack.com/x');
 expect(mockService.verifyRecharge).toHaveBeenCalledWith('amr_1');
 expect(screen.getByText('120')).toBeTruthy();
 expect(Alert.alert).toHaveBeenCalledWith('Credits added',expect.stringContaining('100'));screen.unmount();
});

test('an unpaid checkout keeps a Check payment button and adds nothing',async()=>{
 process.env.EXPO_PUBLIC_PAYSTACK_CHECKOUT='true';
 mockService.verifyRecharge.mockRejectedValue(new Error('Provider did not verify payment success.'));
 const screen=render(<Recharge navigation={{}}/>);await flush();
 await act(async()=>fireEvent.press(screen.getByLabelText('Buy 100 Credits for GH₵10')));await flush();
 expect(Alert.alert).toHaveBeenCalledWith('Payment not finished',expect.any(String));
 expect(screen.getByText('20')).toBeTruthy();
 expect(screen.getByLabelText('Check payment')).toBeTruthy();screen.unmount();
});

test('first top-up bonus and extra-Credit badges are shown from the server offer',async()=>{
 process.env.EXPO_PUBLIC_PAYSTACK_CHECKOUT='true';
 mockService.listPackages.mockResolvedValue({firstRecharge:{eligible:true,bonusPercent:30,maxBonusCredits:300},
  packages:[{id:'ghs_10',credits:100,amountMinor:1000,currency:'GHS',label:'100 Credits'},{id:'ghs_50',credits:540,amountMinor:5000,currency:'GHS',label:'540 Credits',bonusPercent:8}]});
 mockService.verifyRecharge.mockResolvedValue({status:'succeeded',creditedCredits:100,totalCredits:120,idempotent:false});
 const screen=render(<Recharge navigation={{}}/>);await flush();
 expect(screen.getByText('First top-up bonus: +30%')).toBeTruthy();
 expect(screen.getByText('+8% extra')).toBeTruthy();
 await act(async()=>fireEvent.press(screen.getByLabelText('Buy 100 Credits for GH₵10')));await flush();
 expect(Alert.alert).toHaveBeenCalledWith('Credits added',expect.stringContaining('first top-up bonus'));
 expect(screen.queryByText('First top-up bonus: +30%')).toBeNull();screen.unmount();
});
