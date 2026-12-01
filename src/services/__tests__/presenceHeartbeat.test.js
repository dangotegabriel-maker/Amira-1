import { AppState } from 'react-native';
const mockAuth={currentUser:null};const mockWrite=jest.fn();
jest.mock('../firebaseService',()=>({auth:mockAuth,db:{}}));
jest.mock('firebase/firestore',()=>({doc:(_db,...parts)=>parts.join('/'),getDoc:jest.fn(),setDoc:(...args)=>mockWrite(...args),serverTimestamp:()=>0}));
const {presenceService,PRESENCE_HEARTBEAT_MS}=require('../presenceService');
const {PRESENCE_FRESHNESS_MS}=require('../../utils/socialDomain');
let listeners;
const start=()=>{mockAuth.currentUser={uid:'a'};const session={isCurrent:()=>true};return presenceService.start(session);};
const states=()=>mockWrite.mock.calls.map(call=>call[1].state);
beforeEach(()=>{jest.useFakeTimers();listeners=[];mockWrite.mockReset().mockResolvedValue();AppState.currentState='active';jest.spyOn(AppState,'addEventListener').mockImplementation((_e,callback)=>{const item={callback,remove:jest.fn()};listeners.push(item);return item;});});
afterEach(()=>{presenceService.stop();jest.restoreAllMocks();jest.useRealTimers();});

test('heartbeat refreshes well inside the freshness window',()=>{expect(PRESENCE_HEARTBEAT_MS*2).toBeLessThan(PRESENCE_FRESHNESS_MS);});
test('foreground app keeps writing online so it never reads as stale',()=>{
  start();mockWrite.mockClear();
  jest.advanceTimersByTime(PRESENCE_HEARTBEAT_MS*3);
  expect(states()).toEqual(['online','online','online']);
});
test('backgrounding stops the heartbeat and resuming restarts it',()=>{
  start();mockWrite.mockClear();
  listeners[0].callback('background');jest.advanceTimersByTime(PRESENCE_HEARTBEAT_MS*3);
  expect(states()).toEqual(['offline']);
  listeners[0].callback('active');jest.advanceTimersByTime(PRESENCE_HEARTBEAT_MS);
  expect(states()).toEqual(['offline','online','online']);
});
test('stop clears the heartbeat',()=>{const stop=start();stop();mockWrite.mockClear();jest.advanceTimersByTime(PRESENCE_HEARTBEAT_MS*3);expect(mockWrite).not.toHaveBeenCalled();});
