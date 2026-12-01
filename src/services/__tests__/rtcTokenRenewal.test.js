import { createRtcTokenRenewal } from '../rtcTokenRenewal';

let controller, fetchCredentials, applyToken, onFailure, live;
const initial = () => ({ appId: 'app', channelName: 'call', rtcUid: 7, token: 'initial', expiresAt: 900000 });
const next = () => ({ ...initial(), token: 'renewed', expiresAt: Date.now() + 900000 });
const flush = async () => { for (let i=0;i<8;i++) await Promise.resolve(); };
const start = () => controller = createRtcTokenRenewal({ credentials: initial(), fetchCredentials, applyToken, onFailure, isCurrent: () => live });
beforeEach(() => {
  jest.useFakeTimers(); jest.setSystemTime(0); live = true;
  fetchCredentials = jest.fn(async () => next()); applyToken = jest.fn(() => 0); onFailure = jest.fn();
});
afterEach(() => { controller?.stop(); jest.useRealTimers(); });

test('renews one minute before expiry and schedules subsequent renewals', async () => {
  start(); jest.advanceTimersByTime(839999); await flush(); expect(fetchCredentials).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1); await flush(); expect(applyToken).toHaveBeenCalledWith('renewed');
  jest.advanceTimersByTime(840000); await flush(); expect(applyToken).toHaveBeenCalledTimes(2);
  expect(onFailure).not.toHaveBeenCalled();
});
test('SDK callback and timer share one in-flight request', async () => {
  let resolve; fetchCredentials.mockImplementation(() => new Promise(done => { resolve=done; }));
  start(); jest.advanceTimersByTime(840000); await flush(); controller.renew(); controller.renew();
  expect(fetchCredentials).toHaveBeenCalledTimes(1); resolve(next()); await flush();
  expect(applyToken).toHaveBeenCalledTimes(1);
});
test.each(['stop','session'])('%s invalidation ignores late credentials', async kind => {
  let resolve; fetchCredentials.mockImplementation(() => new Promise(done => { resolve=done; }));
  start(); jest.advanceTimersByTime(840000); await flush();
  if(kind==='stop')controller.stop();else live=false;
  resolve(next()); await flush(); jest.advanceTimersByTime(1000000); await flush();
  expect(applyToken).not.toHaveBeenCalled(); expect(onFailure).not.toHaveBeenCalled();
});
test.each([
  {appId:'different'}, {channelName:'different'}, {rtcUid:8}, {token:''},
  {expiresAt:900000}, {expiresAt:0}, {expiresAt:NaN},
])('rejects changed identity or invalid/old token lifetime: %o', async patch => {
  fetchCredentials.mockImplementation(async () => ({ ...next(), ...patch }));
  start(); jest.advanceTimersByTime(840000); await flush();
  expect(applyToken).not.toHaveBeenCalled(); expect(onFailure).toHaveBeenCalledTimes(1);
});
test.each(['provider','native','timeout','expired'])('%s failure stops renewal and asks the owner to end the call', async kind => {
  if(kind==='provider')fetchCredentials.mockRejectedValue(new Error('denied'));
  if(kind==='native')applyToken.mockReturnValue(-1);
  if(kind==='timeout')fetchCredentials.mockImplementation(() => new Promise(() => {}));
  start(); jest.advanceTimersByTime(840000); await flush();
  if(kind==='timeout')jest.advanceTimersByTime(15000);
  if(kind==='expired')controller.expire();
  await flush(); expect(onFailure).toHaveBeenCalledTimes(1);
  const count=fetchCredentials.mock.calls.length;
  controller.renew(); jest.advanceTimersByTime(1800000); await flush();
  expect(fetchCredentials).toHaveBeenCalledTimes(count);
});
test('stalled request completing after deadline cannot apply a token', async () => {
  let resolve; fetchCredentials.mockImplementation(() => new Promise(done => { resolve=done; }));
  start(); jest.advanceTimersByTime(840000); await flush(); jest.advanceTimersByTime(15000);
  resolve(next()); await flush(); expect(applyToken).not.toHaveBeenCalled(); expect(onFailure).toHaveBeenCalledTimes(1);
});
test('a suspended JS timer cannot allow a late response past the renewal deadline', async () => {
  let resolve; fetchCredentials.mockImplementation(() => new Promise(done => { resolve=done; }));
  start(); jest.advanceTimersByTime(840000); await flush();
  // Advance the wall clock without executing timers, like a suspended runtime.
  jest.setSystemTime(860000); resolve(next()); await flush();
  expect(applyToken).not.toHaveBeenCalled(); expect(onFailure).toHaveBeenCalledTimes(1);
});
