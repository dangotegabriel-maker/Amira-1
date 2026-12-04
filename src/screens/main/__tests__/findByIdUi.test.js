import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
const mockFind=jest.fn();
jest.mock('lucide-react-native',()=>new Proxy({},{get:(_t,key)=>key==='__esModule'?false:()=>null}));
jest.mock('../../../context/UserContext',()=>({useUser:()=>({authenticatedSession:{isCurrent:()=>true},user:{uid:'c',hostStatus:{isApproved:false}}})}));
jest.mock('../../../services/publicIdentityService',()=>({publicIdentityService:{findByAmiraId:(...a)=>mockFind(...a)}}));
const FindById=require('../FindByIdScreen').default;
test('finding a Host by Amira ID opens their profile, and misses show the server message',async()=>{
 const navigation={navigate:jest.fn()};
 mockFind.mockResolvedValueOnce({code:'AMR-111111',person:{uid:'h',username:'Ama',profilePic:'',isHost:true}}).mockRejectedValueOnce(new Error('No one with that Amira ID can be shown.'));
 const screen=render(<FindById navigation={navigation}/>);
 fireEvent.changeText(screen.getByLabelText('Amira ID'),'amr-111111');
 await act(async()=>fireEvent.press(screen.getByLabelText('Search')));
 expect(mockFind).toHaveBeenCalledWith('amr-111111');
 fireEvent.press(screen.getByLabelText('Open Ama'));expect(navigation.navigate).toHaveBeenCalledWith('UserProfile',{userId:'h'});
 await act(async()=>fireEvent.press(screen.getByLabelText('Search')));
 expect(screen.getByText('No one with that Amira ID can be shown.')).toBeTruthy();expect(screen.queryByLabelText('Open Ama')).toBeNull();
});
