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
test('keyboard top falls back to keyboard height when the reported frame ignores the keyboard',()=>{
  const { keyboardTopFrom } = require('../useAndroidKeyboardOverlap');
  expect(keyboardTopFrom({screenY:800,height:300},800,48)).toBe(452);
  expect(keyboardTopFrom({screenY:452,height:300},800,48)).toBe(452);
  expect(keyboardTopFrom({screenY:500},800,48)).toBe(500);
  expect(keyboardTopFrom({height:300},800,0)).toBe(500);
  expect(keyboardTopFrom(undefined,800,0)).toBe(null);
});
test('edge-to-edge phone whose window never resizes lifts the composer above the keyboard',()=>{
  jest.useFakeTimers();
  jest.spyOn(require('react-native').Dimensions,'get').mockReturnValue({width:400,height:800});
  const hook=renderHook(()=>useAndroidKeyboardOverlap(48));
  hook.result.current.viewport.current={measureInWindow:callback=>measurements.push(callback)};
  act(()=>events.keyboardDidShow({endCoordinates:{screenY:800,height:300}}));
  act(()=>measurements[0](0,0,400,800));
  expect(hook.result.current.overlap).toBe(348);
  act(()=>jest.advanceTimersByTime(400));
  expect(measurements).toHaveLength(3);
  act(()=>measurements[2](0,0,400,452));
  expect(hook.result.current.overlap).toBe(0);
  act(()=>events.keyboardDidHide());
  act(()=>jest.advanceTimersByTime(400));
  expect(measurements).toHaveLength(3);
  hook.unmount();
  jest.useRealTimers();
});

test('window coordinates offset by the status bar still lift the composer fully',()=>{
  jest.spyOn(require('react-native').Dimensions,'get').mockReturnValue({width:400,height:800});
  const hook=renderHook(()=>useAndroidKeyboardOverlap(48));
  hook.result.current.viewport.current={measureInWindow:callback=>measurements.push(callback)};
  act(()=>hook.result.current.measure());
  act(()=>measurements[0](0,-30,400,800));
  act(()=>events.keyboardDidShow({endCoordinates:{screenY:800,height:300}}));
  act(()=>measurements[1](0,-30,400,800));
  expect(hook.result.current.overlap).toBe(348);
  hook.unmount();
});
test('a window that resized for the keyboard gets no extra padding from the height check',()=>{
  const { heightOverlap } = require('../useAndroidKeyboardOverlap');
  expect(heightOverlap(300,48,800,452)).toBe(0);
  expect(heightOverlap(300,48,800,800)).toBe(348);
  expect(heightOverlap(300,48,null,800)).toBe(0);
  expect(heightOverlap(undefined,48,800,800)).toBe(0);
});

test('window that resized before the keyboard event is not lifted a second time',()=>{
  jest.spyOn(require('react-native').Dimensions,'get').mockReturnValue({width:400,height:800});
  const hook=renderHook(()=>useAndroidKeyboardOverlap(0));
  hook.result.current.viewport.current={measureInWindow:callback=>measurements.push(callback)};
  act(()=>hook.result.current.measure());
  act(()=>measurements[0](0,60,400,700));
  // Layout pass after the native resize but before keyboardDidShow.
  act(()=>hook.result.current.measure());
  act(()=>measurements[1](0,60,400,400));
  act(()=>events.keyboardDidShow({endCoordinates:{screenY:9999,height:300}}));
  act(()=>measurements[2](0,60,400,400));
  expect(hook.result.current.overlap).toBe(0);
  hook.unmount();
});

test('resized window with an oversized reported keyboard keeps the composer just above the keyboard',()=>{
  jest.spyOn(require('react-native').Dimensions,'get').mockReturnValue({width:411,height:891});
  const hook=renderHook(()=>useAndroidKeyboardOverlap(24));
  hook.result.current.viewport.current={measureInWindow:callback=>measurements.push(callback)};
  act(()=>hook.result.current.measure());
  act(()=>measurements[0](0,96,411,707));
  // Reported keyboard is far taller than the real one (383dp).
  act(()=>events.keyboardDidShow({endCoordinates:{screenY:220,height:671}}));
  act(()=>measurements[1](0,96,411,412));
  expect(hook.result.current.overlap).toBe(0);
  hook.unmount();
});

test('padding never swallows most of the chat when a phone does not resize',()=>{
  jest.spyOn(require('react-native').Dimensions,'get').mockReturnValue({width:411,height:891});
  const hook=renderHook(()=>useAndroidKeyboardOverlap(0));
  hook.result.current.viewport.current={measureInWindow:callback=>measurements.push(callback)};
  act(()=>hook.result.current.measure());
  act(()=>measurements[0](0,96,411,707));
  act(()=>events.keyboardDidShow({endCoordinates:{screenY:100,height:800}}));
  act(()=>measurements[1](0,96,411,795));
  expect(hook.result.current.overlap).toBeLessThanOrEqual(795*0.55);
  hook.unmount();
});
