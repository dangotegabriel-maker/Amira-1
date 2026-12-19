import { Alert } from 'react-native';
import { startVideoCall } from '../callNavigationService';
import { callService } from '../callService';
import { correctedPadding } from '../../hooks/useComposerAboveKeyboard';
jest.mock('../callService', () => ({ callService: { prepare: jest.fn(), request: jest.fn() } }));
beforeEach(() => { jest.clearAllMocks(); jest.spyOn(Alert, 'alert').mockImplementation(() => {}); });
test('denied preflight does not enter VideoCall and offers real Recharge route', async () => {
  const navigation = { navigate: jest.fn() };
  callService.request.mockRejectedValue({ details: { reason: 'insufficient_call_credits', ratePerMinute: 25 } });
  const pending=startVideoCall({ navigation, creator: { uid: 'h',hostProfile:{videoRateCredits:25} } });
  Alert.alert.mock.calls[0][2][1].onPress();await pending;
  expect(navigation.navigate).not.toHaveBeenCalled();
  Alert.alert.mock.calls[1][2][0].onPress();
  expect(navigation.navigate).toHaveBeenCalledWith('RechargeHub');
});
test('eligible entry uses canonical call service before navigation', async () => {
  const navigation = { navigate: jest.fn() }, call = { callId: 'real' }, creator = { uid: 'h',hostProfile:{videoRateCredits:25} };
  callService.request.mockResolvedValue(call);
  const pending=startVideoCall({ navigation, creator });Alert.alert.mock.calls[0][2][1].onPress();await pending;
  expect(navigation.navigate).toHaveBeenCalledWith('VideoCall', { call, creator });
});
test('keyboard padding is zero after native resize and only the residual overlap otherwise', () => {
  expect(correctedPadding(0,500,500,800)).toBe(0);
  expect(correctedPadding(0,800,500,800)).toBe(300);
  expect(correctedPadding(0,800,null,800)).toBe(0);
});


test('obsolete disclosure confirmation cannot prepare or start a call',async()=>{
 let valid=true;const navigation={navigate:jest.fn()},pending=startVideoCall({navigation,creator:{uid:'h',hostProfile:{videoRateCredits:25}},isCurrent:()=>valid});valid=false;Alert.alert.mock.calls[0][2][1].onPress();await pending;expect(callService.prepare).not.toHaveBeenCalled();expect(callService.request).not.toHaveBeenCalled();expect(navigation.navigate).not.toHaveBeenCalled();
});
test('obsolete request rejection cannot Alert or offer recharge to a replacement screen',async()=>{
 let valid=true,reject;callService.request.mockImplementationOnce(()=>new Promise((_done,fail)=>{reject=fail;}));const navigation={navigate:jest.fn()},pending=startVideoCall({navigation,creator:{uid:'h',hostProfile:{videoRateCredits:25}},isCurrent:()=>valid});Alert.alert.mock.calls[0][2][1].onPress();await Promise.resolve();await Promise.resolve();valid=false;reject({details:{reason:'insufficient_call_credits'}});await pending;expect(Alert.alert).toHaveBeenCalledTimes(1);expect(navigation.navigate).not.toHaveBeenCalled();
});


test('rapid entry taps share one disclosure, one request and one navigation',async()=>{
 const navigation={navigate:jest.fn()},creator={uid:'h',hostProfile:{videoRateCredits:25}};
 const first=startVideoCall({navigation,creator});
 await startVideoCall({navigation,creator});
 expect(Alert.alert).toHaveBeenCalledTimes(1);
 Alert.alert.mock.calls[0][2][1].onPress();await first;
 expect(callService.request).toHaveBeenCalledTimes(1);
 expect(navigation.navigate).toHaveBeenCalledTimes(1);
});

test('cancelled disclosure releases the entry lock for retry',async()=>{
 const navigation={navigate:jest.fn()},creator={uid:'h',hostProfile:{videoRateCredits:25}};
 const first=startVideoCall({navigation,creator});Alert.alert.mock.calls[0][2][0].onPress();await first;
 const retry=startVideoCall({navigation,creator});expect(Alert.alert).toHaveBeenCalledTimes(2);
 Alert.alert.mock.calls[1][2][1].onPress();await retry;
 expect(callService.request).toHaveBeenCalledTimes(1);
});
