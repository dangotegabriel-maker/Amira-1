import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
const mockAddDoc=jest.fn(async()=>({id:'t1'}));let mockAuthenticatedSession;
jest.mock('../../../services/firebaseService',()=>({auth:{currentUser:{uid:'me'}},db:{}}));
jest.mock('firebase/firestore',()=>({addDoc:(...args)=>mockAddDoc(...args),collection:(_db,name)=>name,serverTimestamp:()=>'now'}));
jest.mock('../../../context/UserContext',()=>({useUser:()=>({authenticatedSession:mockAuthenticatedSession})}));
const Support=require('../HelpSupportScreen').default;
const {validateTicket}=require('../../../services/supportService');
beforeEach(()=>{mockAuthenticatedSession={isCurrent:()=>true};mockAddDoc.mockClear();jest.spyOn(Alert,'alert').mockImplementation(()=>{});});
afterEach(()=>jest.restoreAllMocks());

test('ticket validation needs a category and a real message',()=>{
  expect(validateTicket({category:'',message:'long enough message'})).toMatch(/Choose/);
  expect(validateTicket({category:'call',message:'short'})).toMatch(/at least 10/);
  expect(validateTicket({category:'call',message:'x'.repeat(2001)})).toMatch(/2,000/);
  expect(validateTicket({category:'call',message:'My call dropped twice'})).toBe('');
});
test('a complete ticket is saved for the signed-in user and confirmed',async()=>{
  const screen=render(<Support navigation={{navigate:jest.fn()}}/>);
  fireEvent.press(screen.getByText('Video call problem'));
  fireEvent.changeText(screen.getByLabelText('Support message'),'  My call dropped after one minute.  ');
  await act(async()=>fireEvent.press(screen.getByLabelText('Send to customer service')));
  expect(mockAddDoc).toHaveBeenCalledWith('supportTickets',{uid:'me',category:'call',message:'My call dropped after one minute.',contactConsent:true,status:'open',createdAt:'now'});
  expect(screen.getByText('Thanks, we got your message.')).toBeTruthy();
});
test('an incomplete ticket is not sent',async()=>{
  const screen=render(<Support navigation={{navigate:jest.fn()}}/>);
  await act(async()=>fireEvent.press(screen.getByLabelText('Send to customer service')));
  expect(mockAddDoc).not.toHaveBeenCalled();expect(Alert.alert).toHaveBeenCalledWith('Almost there',expect.any(String));
});
