import React from 'react';
import {act,fireEvent,render} from '@testing-library/react-native';
const mockSession={isCurrent:()=>true};
const mockUser={uid:'h',hostStatus:{isApproved:true}};
let mockPeople;
const mockDiscovery={getFollowingConsumers:jest.fn(async()=>mockPeople),getFollowingHosts:jest.fn()};
const mockFollow={unfollowHost:jest.fn(async uid=>{mockPeople=mockPeople.filter(p=>p.uid!==uid);return false;})};
jest.mock('../../../context/UserContext',()=>({useUser:()=>({user:mockUser,authenticatedSession:mockSession})}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:callback=>require('react').useEffect(callback,[callback])}));
jest.mock('../../../services/discoveryService',()=>({discoveryService:mockDiscovery}));
jest.mock('../../../services/followService',()=>({followService:mockFollow}));
const Following=require('../FollowingScreen').default;
const flush=()=>act(async()=>{for(let i=0;i<10;i++)await Promise.resolve();});
beforeEach(()=>{jest.clearAllMocks();mockPeople=[{uid:'c',username:'Consumer',countryCode:'GH',interests:['Music']}];});
test('Host following uses Connect public country and interests without inventing availability',async()=>{
 const navigation={navigate:jest.fn()},screen=render(<Following navigation={navigation}/>);await flush();
 expect(screen.getByText('Ghana')).toBeTruthy();
 for(const term of ['Ghana','Music']){fireEvent.changeText(screen.getByPlaceholderText('Search people you follow'),term);expect(screen.getByText('Consumer')).toBeTruthy();}
 fireEvent.press(screen.getByText('Message'));expect(navigation.navigate).toHaveBeenCalledWith('ChatDetail',{userId:'c',name:'Consumer'});
 fireEvent.press(screen.getByText('Unfollow'));await flush();expect(mockFollow.unfollowHost).toHaveBeenCalledWith('c',expect.any(Function));expect(screen.queryByText('Consumer')).toBeNull();
 screen.unmount();const reopened=render(<Following navigation={navigation}/>);await flush();expect(reopened.queryByText('Consumer')).toBeNull();reopened.unmount();
});
