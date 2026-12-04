import {Alert} from 'react-native';
import {startVideoCall} from '../callNavigationService';
import {callService} from '../callService';
jest.mock('../callService',()=>({callService:{prepare:jest.fn(),request:jest.fn()}}));
beforeEach(()=>{
  jest.clearAllMocks();
  jest.spyOn(Alert,'alert').mockImplementation((_title,_body,buttons)=>buttons?.find(b=>b.text==='Start Call')?.onPress());
  callService.prepare.mockResolvedValue({creatorId:'h',termsVersion:'automatic-paid-v3'});
  callService.request.mockResolvedValue({callId:'server-call',ratePerMinute:37});
});
afterEach(()=>jest.restoreAllMocks());
test('chat projection discloses rate but sends no client pricing to call preparation',async()=>{
  const navigation={navigate:jest.fn()},creator={uid:'h',hostStatus:{isApproved:true},hostProfile:{videoRateCredits:37}};
  await startVideoCall({navigation,creator});
  expect(Alert.alert.mock.calls[0][1]).toContain('37 Credits/min');
  expect(callService.prepare).toHaveBeenCalledWith({creatorId:'h',demoHost:undefined});
  expect(callService.request).toHaveBeenCalledWith({creatorId:'h',termsVersion:'automatic-paid-v3'});
  expect(navigation.navigate).toHaveBeenCalledWith('VideoCall',{call:{callId:'server-call',ratePerMinute:37},creator});
});
test('missing rate fails closed without making a call or inventing a price',async()=>{
  await startVideoCall({navigation:{navigate:jest.fn()},creator:{uid:'h'}});
  expect(callService.prepare).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledWith('Video call unavailable','Authoritative call terms are unavailable.');
});
