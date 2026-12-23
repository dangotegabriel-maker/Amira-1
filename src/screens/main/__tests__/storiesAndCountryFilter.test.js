import React from 'react';
import {act,fireEvent,render} from '@testing-library/react-native';
let mockUser={uid:'consumer',role:'consumer',wallet:{creditBalance:120}};
const mockSession={isCurrent:()=>true};
const mockDiscovery={getApprovedHosts:jest.fn(),getNewHosts:jest.fn(async()=>[]),getFollowingHosts:jest.fn(async()=>[])};
const mockCall=jest.fn();
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:async()=>null,setItem:async()=>{}}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:20,bottom:20}),SafeAreaInsetsContext:require('react').createContext({top:20,bottom:20,left:0,right:0})}));
jest.mock('../../../context/UserContext',()=>({useUser:()=>({authenticatedSession:mockSession,user:mockUser})}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true,useNavigation:()=>({navigate:jest.fn()}),useFocusEffect:cb=>require('react').useEffect(cb,[cb])}));
jest.mock('../../../services/discoveryService',()=>({discoveryService:mockDiscovery}));
jest.mock('../../../services/followService',()=>({followService:{subscribeRelationship:(_id,cb)=>{cb({following:false});return()=>{};},follow:jest.fn(async()=>true),unfollow:jest.fn(async()=>false)}}));
jest.mock('../../../services/creditWalletService',()=>({creditWalletService:{}}));
jest.mock('../../../services/memberJourneyService',()=>({memberJourneyService:{get:async()=>null}}));
jest.mock('../../../services/rewardsService',()=>({rewardsService:{getDashboard:async()=>null}}));
jest.mock('../../../services/callNavigationService',()=>({startVideoCall:(...a)=>mockCall(...a)}));
jest.mock('../../../components/GiftTray',()=>()=>null);
jest.mock('../../../components/SponsoredCallInviteBanner',()=>()=>null);
jest.mock('../../../components/DailyCheckInPopup',()=>()=>null);
jest.mock('../../../components/FlashSalePopup',()=>()=>null);
jest.mock('../../../navigation/routeSafety',()=>({withRouteSafety:(_n,S)=>S,backOrMain:jest.fn()}));
jest.mock('expo-video',()=>({VideoView:()=>null,useVideoPlayer:()=>({play(){},pause(){}})}));
jest.mock('expo-image',()=>({Image:()=>null}));
const {filterDiscoveryHosts,discoveryFilterCount}=require('../../../utils/discoveryFilters');
const {placeCounts,regionForCountryCode}=require('../../../data/regions');
const {setSessionDiscoveryFilters,EMPTY_DISCOVERY_FILTERS}=require('../../../hooks/useDiscoveryFilters');
const {getCountryByCode}=require('../../../data/countries');
const Home=require('../HomeScreen').default;
const Story=require('../StoryViewerScreen').default;
const later=Date.now()+3600000;
const host=(uid,countryCode,availability='online',story=false)=>({uid,username:uid,countryCode,age:24,profilePic:`https://x.test/${uid}.jpg`,hostStatus:{isApproved:true,availability},hostProfile:{videoRateCredits:25,interests:[]},hasActiveStory:story,stories:story?[{id:`${uid}-s`,uri:`https://x.test/${uid}-s.jpg`,type:'image',createdAtMs:Date.now(),expiresAtMs:later}]:[]});
const flush=async()=>act(async()=>{for(let i=0;i<20;i++)await Promise.resolve();});
beforeEach(()=>{jest.clearAllMocks();setSessionDiscoveryFilters('consumer',EMPTY_DISCOVERY_FILTERS);});

test('regions: Africa is split, region filter works and a picked country wins',()=>{
 expect(regionForCountryCode('GH').key).toBe('west_africa');expect(regionForCountryCode('KE').key).toBe('east_africa');expect(regionForCountryCode('ZA').key).toBe('southern_africa');expect(regionForCountryCode('EG').key).toBe('north_africa_middle_east');expect(regionForCountryCode('AE').key).toBe('north_africa_middle_east');expect(regionForCountryCode('PH').key).toBe('asia_pacific');
 const hosts=[host('a','GH'),host('b','NG','offline'),host('c','KE')];
 expect(filterDiscoveryHosts(hosts,{region:'west_africa'}).map(h=>h.uid)).toEqual(['a','b']);
 expect(filterDiscoveryHosts(hosts,{region:'west_africa',country:{cca2:'KE'}}).map(h=>h.uid)).toEqual(['c']);
 expect(discoveryFilterCount({...EMPTY_DISCOVERY_FILTERS,region:'europe'})).toBe(1);
 const counts=placeCounts([...hosts,host('d','GH')]);
 expect(counts.countries.map(e=>[e.country.cca2,e.online])).toEqual([['GH',2],['KE',1],['NG',0]]);
 expect(counts.online).toBe(3);expect(counts.regions.find(r=>r.region.key==='west_africa').total).toBe(3);
});

test('For You shows the stories strip, opens the viewer queue, and the globe filters by country',async()=>{
 mockDiscovery.getApprovedHosts.mockResolvedValue([host('esi','GH','online',true),host('abena','NG','online',true),host('kofi','GH','offline')]);
 const nav={navigate:jest.fn()};const screen=render(<Home navigation={nav}/>);await flush();
 fireEvent.press(screen.getAllByLabelText('Watch esi story')[0]);
 expect(nav.navigate).toHaveBeenCalledWith('StoryViewer',expect.objectContaining({startIndex:expect.any(Number),queue:expect.any(Array)}));
 expect(nav.navigate.mock.calls[0][1].queue.map(h=>h.uid).sort()).toEqual(['abena','esi']);
 fireEvent.press(screen.getByLabelText('Filter by country'));await flush();
 expect(screen.getByLabelText('Show Hosts in Ghana')).toBeTruthy();expect(screen.getByLabelText('Show Hosts in West Africa')).toBeTruthy();
 fireEvent.press(screen.getByLabelText('Show Hosts in Nigeria'));fireEvent.press(screen.getByLabelText('Show 1 online'));await flush();
 expect(screen.getByText(/Nigeria · 1 online/)).toBeTruthy();
 expect(screen.queryAllByLabelText('Watch esi story')).toHaveLength(0);
 fireEvent.press(screen.getByLabelText('Remove country filter'));await flush();
 expect(screen.getAllByLabelText('Watch esi story').length).toBeGreaterThan(0);screen.unmount();
});

test('a country with nobody in it widens to its region instead of an empty feed',async()=>{
 mockDiscovery.getApprovedHosts.mockResolvedValue([host('esi','GH'),host('wanjiru','KE')]);
 setSessionDiscoveryFilters('consumer',{...EMPTY_DISCOVERY_FILTERS,country:getCountryByCode('TG')});
 const screen=render(<Home navigation={{navigate:jest.fn()}}/>);await flush();
 expect(screen.getByText(/No one in Togo is here right now/)).toBeTruthy();
 expect(screen.getByText(/showing West Africa instead/)).toBeTruthy();
 expect(screen.getAllByLabelText('Open esi profile').length).toBeGreaterThan(0);expect(screen.queryByLabelText('Open wanjiru profile')).toBeNull();screen.unmount();
});

test('story viewer walks the queue to the next Host and offers a paid call while online',async()=>{
 const nav={navigate:jest.fn()};const queue=[host('esi','GH','online',true),host('abena','NG','offline',true)];
 const screen=render(<Story route={{params:{queue,startIndex:0}}} navigation={nav}/>);await flush();
 expect(screen.getByLabelText('Reply to esi')).toBeTruthy();
 fireEvent.press(screen.getByLabelText('Video call esi, 25/min'));expect(mockCall).toHaveBeenCalledWith(expect.objectContaining({creator:queue[0]}));
 fireEvent.press(screen.getAllByLabelText('Next story')[0]);await flush();
 expect(screen.getByLabelText('Reply to abena')).toBeTruthy();
 expect(screen.queryByLabelText(/Video call abena/)).toBeNull();screen.unmount();
});

test('feed cards: an online Host can be called, anyone else gets chat, and coming back does not reset the grid',async()=>{
 mockDiscovery.getApprovedHosts.mockResolvedValue([host('esi','GH'),host('kofi','GH','offline'),host('ama','GH','busy')]);
 const nav={navigate:jest.fn()};const screen=render(<Home navigation={nav}/>);await flush();
 fireEvent.press(screen.getByLabelText('Video call esi, 25/min'));expect(mockCall).toHaveBeenCalledWith(expect.objectContaining({creator:expect.objectContaining({uid:'esi'})}));
 expect(screen.queryByLabelText(/Video call (kofi|ama)/)).toBeNull();
 fireEvent.press(screen.getByLabelText('Message kofi'));expect(nav.navigate).toHaveBeenCalledWith('ChatDetail',{userId:'kofi',name:'kofi'});
 fireEvent.press(screen.getByLabelText('Open ama profile'));expect(nav.navigate).toHaveBeenCalledWith('UserProfile',{userId:'ama'});
 // A quiet refresh keeps the cards on screen while the new list loads.
 let done;mockDiscovery.getApprovedHosts.mockReturnValueOnce(new Promise(resolve=>{done=resolve;}));
 const {FlatList}=require('react-native');act(()=>{screen.UNSAFE_getByType(FlatList).props.onRefresh();});
 expect(screen.getByLabelText('Open esi profile')).toBeTruthy();
 await act(async()=>done([host('yaa','GH')]));await flush();
 expect(screen.getByLabelText('Open yaa profile')).toBeTruthy();expect(screen.queryByLabelText('Open esi profile')).toBeNull();screen.unmount();
});

test('the filter button is always on Home and shows how many filters are on',async()=>{
 mockDiscovery.getApprovedHosts.mockResolvedValue([host('esi','GH')]);
 const screen=render(<Home navigation={{navigate:jest.fn()}}/>);await flush();
 fireEvent.press(screen.getByLabelText('Filters'));await flush();
 const Modal=require('../../../components/DiscoveryFilterModal').default;
 expect(screen.UNSAFE_getByType(Modal).props.visible).toBe(true);
 await act(async()=>screen.UNSAFE_getByType(Modal).props.onApply({...EMPTY_DISCOVERY_FILTERS,onlineOnly:true}));await flush();
 expect(screen.getByLabelText('Filters, 1 applied')).toBeTruthy();screen.unmount();
});

test('a perk badge sits beside the name while it is live',async()=>{
 mockDiscovery.getApprovedHosts.mockResolvedValue([{...host('esi','GH'),journeyPerks:{spotlightUntilMs:Date.now()+60000}},{...host('ama','GH'),journeyPerks:{spotlightUntilMs:Date.now()-60000}}]);
 const screen=render(<Home navigation={{navigate:jest.fn()}}/>);await flush();
 expect(screen.getAllByLabelText('In the Spotlight')).toHaveLength(1);screen.unmount();
});
