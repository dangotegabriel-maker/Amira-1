import { act, renderHook } from '@testing-library/react-native';
import { Keyboard, Platform } from 'react-native';
import { useAndroidKeyboardOverlap } from '../useAndroidKeyboardOverlap';

let events, measurements;
beforeEach(()=>{
  jest.replaceProperty(Platform,'OS','android');
  events={};measurements=[];
  jest.spyOn(Keyboard,'addListener').mockImplementation((name,callback)=>{events[name]=callback;return {remove:jest.fn()};});
});
afterEach(()=>jest.restoreAllMocks());
const open=()=>{
  const hook=renderHook(()=>useAndroidKeyboardOverlap());
  hook.result.current.viewport.current={measureInWindow:callback=>measurements.push(callback)};
  return hook;
};
test('resize and residual overlap are distinct; old pre-resize measurement cannot lift composer',()=>{
  const hook=open();
  act(()=>events.keyboardDidShow({endCoordinates:{screenY:500}}));
  expect(hook.result.current.visible).toBe(true);
  act(()=>hook.result.current.measure());
  act(()=>measurements[1](0,80,400,420));
  expect(hook.result.current.overlap).toBe(0);
  act(()=>measurements[0](0,80,400,720));
  expect(hook.result.current.overlap).toBe(0);
  act(()=>hook.result.current.measure());
  act(()=>measurements[2](0,80,400,470));
  expect(hook.result.current.overlap).toBe(50);
  hook.unmount();
});
test('hide invalidates outstanding native measurements and restores closed-keyboard spacing',()=>{
  const hook=open();
  act(()=>events.keyboardDidShow({endCoordinates:{screenY:500}}));
  act(()=>events.keyboardDidHide());
  act(()=>measurements[0](0,80,400,720));
  expect(hook.result.current.overlap).toBe(0);
  expect(hook.result.current.visible).toBe(false);
  hook.unmount();
});
