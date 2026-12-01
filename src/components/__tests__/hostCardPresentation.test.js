jest.mock('../../services/discoveryService',()=>({discoveryService:{isNewHost:()=>true}}));
import { getHostCardLabels } from '../HostCard';
const host={isDemo:true,hostProfile:{rateTier:'ENTRY',videoRateCredits:25}};
test('card omits pricing tier but retains rate',()=>{const labels=getHostCardLabels(host,{isDev:true});expect(labels.rate).toBe('25/min');expect(labels.rate).not.toContain('ENTRY');});
test('For You card does not display NEW badge',()=>expect(getHostCardLabels(host,{showNewBadge:false,isDev:true}).showNew).toBe(false));
test('demo badge is release-safe',()=>expect(getHostCardLabels(host,{isDev:false}).showDemo).toBe(false));
const {hostCardAction}=require('../HostCard');
test('online Hosts with a rate get a video button; offline or busy Hosts get a message button',()=>{
 const rated={hostProfile:{videoRateCredits:25}};
 expect(hostCardAction({...rated,hostStatus:{availability:'online'}},{hasMessage:true}).kind).toBe('call');
 expect(hostCardAction({...rated,hostStatus:{availability:'offline'}},{hasMessage:true}).kind).toBe('message');
 expect(hostCardAction({...rated,hostStatus:{availability:'busy'}},{hasMessage:true}).kind).toBe('message');
 expect(hostCardAction({hostStatus:{availability:'online'}},{hasMessage:true}).kind).toBe('message');
 expect(hostCardAction({...rated,hostStatus:{availability:'offline'}}).kind).toBe('none');
});
