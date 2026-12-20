let mockAuthenticatedSession;
const mockNewSession=()=>{const token={isCurrent:()=>mockAuthenticatedSession===token};mockAuthenticatedSession=token;};
import React from 'react';
import { Alert, AppState, FlatList, StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
let mockMessages=[], mockConversation=null, mockRole='consumer', mockTargetRole='host';
let mockFocused=true;
let mockKeyboardVisible=false;
jest.mock('../../../hooks/useComposerAboveKeyboard',()=>({useComposerAboveKeyboard:()=>({composer:{current:null},padding:0,visible:mockKeyboardVisible,debug:null,onComposerLayout:()=>{},onViewportLayout:()=>{}})}));
const mockMessaging={getConversationId:()=> 'c__h',prepareConversation:jest.fn(async()=>({exists:true})),
 subscribeMessages:jest.fn((id,cb)=>{cb(mockMessages);return()=>{};}),subscribeConversation:jest.fn((id,cb)=>{cb(mockConversation);return()=>{};}),
 markRead:jest.fn(async()=>{}),createMessageId:jest.fn(()=> 'stable-id'),sendText:jest.fn()};
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocused}));
jest.mock('../../../context/MessageActivityContext',()=>({useMessageActivity:()=>({setActiveConversation:()=>{}})}));
jest.mock('../../../services/chatPassService',()=>({CHAT_PASS_COPY:'1 Chat Pass unlocks a conversation for 24 hours.',chatAccessLabel:()=>'',chatPassService:{getAccess:async()=>({balance:3})}}));
jest.mock('../../../services/publicIdentityService',()=>({publicIdentityService:{message:async()=>({uid:'h',username:'Ken',role:mockTargetRole==='host'?'host':'consumer',hostStatus:{isApproved:mockTargetRole==='host'}})}}));
let mockRelation=null;
const mockFollow=jest.fn(async()=>true);
jest.mock('../../../services/followService',()=>({followService:{subscribeRelationship:(id,cb)=>{if(mockRelation)cb(mockRelation);return()=>{};},follow:(...args)=>mockFollow(...args)}}));
const mockChatLanguage={set:jest.fn(async()=>({ok:true})),catchUp:jest.fn(async()=>({translated:0}))};
jest.mock('../../../services/chatLanguageService',()=>({chatLanguageService:mockChatLanguage}));
jest.mock('../../../services/callNavigationService',()=>({startVideoCall:jest.fn()}));
jest.mock('../../../services/sponsoredInviteService',()=>({sponsoredInviteService:{send:jest.fn()}}));
jest.mock('../../../context/UserContext',()=>({useUser:()=>({authenticatedSession:mockAuthenticatedSession,user:{uid:'c',role:mockRole,hostStatus:{isApproved:mockRole==='host'}}})}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({bottom:24})}));
jest.mock('../../../services/messagingService',()=>({messagingService:mockMessaging}));
jest.mock('../../../services/blockService',()=>({blockService:{getRelationship:jest.fn(async()=>({blocked:false})),block:jest.fn(),unblock:jest.fn()}}));
jest.mock('../../../services/bondService',()=>({bondService:{get:async()=>({available:true,level:2,name:'Friend',points:400})},bondLabel:b=>b?.level>0?`💗 ${b.name} · Bond ${b.level}`:''}));
jest.mock('../../../services/reportService',()=>({reportService:{}}));
jest.mock('../../../components/ReportUserModal',()=>()=>null);
jest.mock('../../../services/conversationPrefsService',()=>({conversationPrefsService:{subscribe:()=>()=>{},update:jest.fn()}}));
jest.mock('../../../components/GiftTray',()=>({visible})=>visible?require('react').createElement(require('react-native').Text,null,'Authoritative Gift Tray'):null);
jest.mock('lucide-react-native',()=>new Proxy({},{get:(_t,key)=>key==='__esModule'?false:()=>null}));
const Chat=require('../ChatDetailScreen').default;
const navigation={setOptions:jest.fn(),navigate:jest.fn()};
const open=async()=>{const screen=render(<Chat route={{params:{userId:'h',name:'Ken'}}} navigation={navigation}/>);await act(async()=>{});return screen;};
beforeEach(()=>{mockRelation=null;mockKeyboardVisible=false;mockFocused=true;mockNewSession();mockRole='consumer';mockTargetRole='host';AppState.currentState='active';jest.clearAllMocks();mockMessages=[];mockConversation=null;jest.spyOn(Alert,'alert').mockImplementation(()=>{});});
afterEach(()=>jest.restoreAllMocks());

test('temporary blur keeps draft but invalidates old callbacks; recipient change clears draft',async()=>{
 const screen=await open();fireEvent.changeText(screen.getByPlaceholderText('Type a message...'),'Unsent draft');
 mockFocused=false;screen.rerender(<Chat route={{params:{userId:'h'}}} navigation={navigation}/>);
 mockFocused=true;screen.rerender(<Chat route={{params:{userId:'h'}}} navigation={navigation}/>);await act(async()=>{});
 expect(screen.getByDisplayValue('Unsent draft')).toBeTruthy();
 screen.rerender(<Chat route={{params:{userId:'other'}}} navigation={navigation}/>);await act(async()=>{});
 expect(screen.queryByDisplayValue('Unsent draft')).toBeNull();
});

test('chat preserves chronological snapshot order and unsubscribes on conversation change/unmount',async()=>{
 const stopOld=jest.fn(),stopNew=jest.fn();
 jest.spyOn(mockMessaging,'getConversationId').mockImplementation((uid,target)=>`${uid}__${target}`);
 mockMessaging.subscribeMessages.mockImplementationOnce((id,cb)=>{
   cb([{id:'older',senderId:'h',text:'Older'},{id:'newer',senderId:'h',text:'Newer'}]);
   return stopOld;
 }).mockImplementationOnce((id,cb)=>{cb([]);return stopNew;});
 const screen=await open();
 const list=screen.UNSAFE_getByType(FlatList);
 expect(list.props.data.map(item=>item.id)).toEqual(['older','newer']);
 expect(list.props.inverted).not.toBe(true);
 expect(list.props.onEndReached).toBeUndefined();
 screen.rerender(<Chat route={{params:{userId:'other'}}} navigation={navigation}/>);
 await act(async()=>{});
 expect(stopOld).toHaveBeenCalledTimes(1);
 expect(mockMessaging.subscribeMessages.mock.calls.map(args=>args[0])).toEqual(['c__h','c__other']);
 screen.unmount();
 expect(stopNew).toHaveBeenCalledTimes(1);
});
test('out-of-messages state retains draft and offers existing Rewards route',async()=>{
 mockMessaging.sendText.mockRejectedValue({details:{reason:'insufficient_chat_passes'}});
 const screen=await open();fireEvent.changeText(screen.getByPlaceholderText('Type a message...'),'Hello');
 await act(async()=>fireEvent.press(screen.getByLabelText('Send message')));
 expect(Alert.alert).toHaveBeenCalledWith('You need a Chat Pass to continue this conversation.',expect.any(String),expect.any(Array));
 expect(screen.getByDisplayValue('Hello')).toBeTruthy();
 const actions=Alert.alert.mock.calls[0][2];actions[0].onPress();expect(navigation.navigate).toHaveBeenCalledWith('Rewards');
 screen.unmount();
});
test('network retry reuses logical send identity and success clears draft',async()=>{
 mockMessaging.sendText.mockRejectedValueOnce(new Error('Network unavailable')).mockResolvedValueOnce('c__h');
 const screen=await open();fireEvent.changeText(screen.getByPlaceholderText('Type a message...'),'Hello');
 await act(async()=>fireEvent.press(screen.getByLabelText('Send message')));
 await act(async()=>fireEvent.press(screen.getByLabelText('Send message')));
 expect(mockMessaging.createMessageId).toHaveBeenCalledTimes(1);
 expect(mockMessaging.sendText.mock.calls.map(args=>args[3])).toEqual(['stable-id','stable-id']);
 expect(screen.getByPlaceholderText('Type a message...').props.value).toBe('');screen.unmount();
});
test('friendship event is distinguished, reading marks chat read, ordinary receipts remain',async()=>{
 mockMessages=[{id:'system',type:'friendship_created',senderId:null,text:'You are now friends'},
 {id:'text',type:'text',senderId:'c',text:'Hello',createdAt:new Date(1000)}];
 mockConversation={lastReadAt:{h:new Date(2000)}};
 const screen=await open();expect(screen.getByText('You have become friends')).toBeTruthy();
 expect(mockMessaging.markRead).toHaveBeenCalledWith('c__h');expect(screen.getByText(/\u2713\u2713/)).toBeTruthy();
 expect(mockMessaging.sendText).not.toHaveBeenCalled();screen.unmount();
});

test.each([['consumer','host',true],['host','consumer',false],['consumer','consumer',false]])('header call/gift actions for %s to %s',async(role,target,shown)=>{
 mockRole=role;mockTargetRole=target;
 const screen=await open();expect(Boolean(screen.queryByLabelText('Gifts'))).toBe(shown);
 if(shown){fireEvent.press(screen.getByLabelText('Gifts'));expect(await screen.findByText('Authoritative Gift Tray')).toBeTruthy();expect(mockMessaging.sendText).not.toHaveBeenCalled();}
 const header=render(navigation.setOptions.mock.calls.at(-1)[0].headerRight());
 expect(header.queryByLabelText(/Amira Level/)).toBeNull();
 expect(Boolean(header.queryByLabelText('Video call'))).toBe(shown);
 header.unmount();

 screen.unmount();
});


test('obsolete conversation snapshots/errors cannot overwrite the new conversation or mark the old one read',async()=>{
 const callbacks=[];mockMessaging.subscribeMessages.mockImplementation((id,value,error)=>{callbacks.push({id,value,error,stop:jest.fn()});return callbacks.at(-1).stop;});
 jest.spyOn(mockMessaging,'getConversationId').mockImplementation((uid,target)=>`${uid}__${target}`);
 const screen=await open();act(()=>callbacks[0].value([{id:'a',senderId:'h',text:'Old history'}]));
 screen.rerender(<Chat route={{params:{userId:'other'}}} navigation={navigation}/>);await act(async()=>{});
 mockMessaging.markRead.mockClear();act(()=>{callbacks[0].value([{id:'stale',text:'Stale private text'}]);callbacks[0].error(new Error('old'));});
 expect(screen.queryByText('Old history')).toBeNull();expect(screen.queryByText('Stale private text')).toBeNull();expect(mockMessaging.markRead).not.toHaveBeenCalled();expect(callbacks[0].stop).toHaveBeenCalledTimes(1);
});
test.each(['same UID','unmount','recipient'])('send failure after %s cannot alert or navigate',async kind=>{
 let reject;mockMessaging.sendText.mockReturnValueOnce(new Promise((_done,fail)=>{reject=fail;}));const screen=await open();fireEvent.changeText(screen.getByPlaceholderText('Type a message...'),'Hello');act(()=>{fireEvent.press(screen.getByLabelText('Send message'));});
 if(kind==='same UID')mockNewSession();else if(kind==='unmount')screen.unmount();else{screen.rerender(<Chat route={{params:{userId:'other'}}} navigation={navigation}/>);await act(async()=>{});}
 await act(async()=>reject({details:{reason:'insufficient_credits'}}));expect(Alert.alert).not.toHaveBeenCalled();expect(navigation.navigate).not.toHaveBeenCalled();
});


test.each([undefined,{userId:'c'},{userId:'bad/path'}])('invalid chat entry never starts identity or conversation work',async params=>{
 const screen=render(<Chat route={{params}} navigation={navigation}/>);await act(async()=>{});
 expect(screen.getByText('This screen is unavailable. Please open it again from the app.')).toBeTruthy();
 expect(mockMessaging.prepareConversation).not.toHaveBeenCalled();
 expect(mockMessaging.subscribeMessages).not.toHaveBeenCalled();
 expect(navigation.setOptions).not.toHaveBeenCalled();
});

test('in-call Chat propagates its call context to the recipient profile',async()=>{
 render(<Chat route={{params:{userId:'h',activeCallId:'call-1'}}} navigation={navigation}/>);await act(async()=>{});
 const header=render(navigation.setOptions.mock.calls.at(-1)[0].headerTitle());
 fireEvent.press(header.getByLabelText('Open profile'));
 expect(navigation.navigate).toHaveBeenCalledWith('UserProfile',{userId:'h',activeCallId:'call-1'},{pop:true});
});


test('double Send has one request and success preserves a newer draft typed while pending',async()=>{
 let resolve;mockMessaging.sendText.mockReturnValueOnce(new Promise(done=>{resolve=done;}));
 const screen=await open();fireEvent.changeText(screen.getByPlaceholderText('Type a message...'),'First message');
 act(()=>{fireEvent.press(screen.getByLabelText('Send message'));fireEvent.press(screen.getByLabelText('Send message'));});
 expect(mockMessaging.sendText).toHaveBeenCalledTimes(1);
 fireEvent.changeText(screen.getByPlaceholderText('Type a message...'),'Next draft');
 await act(async()=>resolve('c__h'));
 expect(screen.getByDisplayValue('Next draft')).toBeTruthy();
});

test('chat sponsored invitation uses one request for same-frame taps and retries failure',async()=>{
 const service=require('../../../services/sponsoredInviteService').sponsoredInviteService;
 mockRole='host';mockTargetRole='consumer';let reject;service.send.mockReturnValueOnce(new Promise((_ok,fail)=>{reject=fail;})).mockResolvedValueOnce({sponsoredSeconds:30});
 const screen=await open(),header=render(navigation.setOptions.mock.calls.at(-1)[0].headerRight());
 act(()=>{fireEvent.press(header.getByLabelText('Video Call Invite'));fireEvent.press(header.getByLabelText('Video Call Invite'));});
 expect(service.send).toHaveBeenCalledTimes(1);await act(async()=>reject(new Error('offline')));
 await act(async()=>fireEvent.press(header.getByLabelText('Video Call Invite')));expect(service.send).toHaveBeenCalledTimes(2);
 screen.unmount();
});


test('chat block is single-flight and unblock reloads both sides instead of granting access',async()=>{
 const service=require('../../../services/blockService').blockService;
 let resolve;service.block.mockReturnValueOnce(new Promise(done=>{resolve=done;}));service.unblock.mockResolvedValueOnce(undefined);
 const screen=await open();
 const openActions=()=>{const header=render(navigation.setOptions.mock.calls.at(-1)[0].headerRight());act(()=>fireEvent.press(header.getByLabelText('Chat options')));return label=>screen.UNSAFE_getAllByProps({accessibilityLabel:label}).find(node=>typeof node.props.onPress==='function').props.onPress;};
 const block=openActions()('Block');
 act(()=>{block();block();});expect(service.block).toHaveBeenCalledTimes(1);
 await act(async()=>resolve());
 service.getRelationship.mockResolvedValueOnce({blockedByMe:false,blockedMe:true,blocked:true});
 const unblock=openActions()('Unblock');
 await act(async()=>unblock());expect(service.unblock).toHaveBeenCalledTimes(1);
 expect(screen.queryByPlaceholderText('Type a message...')).toBeNull();
});


test('message listener failure preserves history, offers a fresh subscription and ignores replaced callbacks',async()=>{
 const records=[];mockMessaging.subscribeMessages.mockImplementation((id,value,error)=>{const stop=jest.fn();records.push({value,error,stop});return stop;});
 const screen=await open();act(()=>records[0].value([{id:'a',senderId:'h',text:'Confirmed history'}]));
 act(()=>records[0].error(new Error('offline')));
 expect(screen.getByText('Confirmed history')).toBeTruthy();expect(screen.getByText('Message updates are unavailable.')).toBeTruthy();
 await act(async()=>fireEvent.press(screen.getByText('Retry updates')));
 expect(records[0].stop).toHaveBeenCalledTimes(1);
 act(()=>{records.at(-1).error(new Error('offline'));records[0].value([]);});
 expect(screen.getByText('Message updates are unavailable.')).toBeTruthy();
 expect(screen.getByText('Confirmed history')).toBeTruthy();
 act(()=>records.at(-1).value([]));expect(screen.queryByText('Message updates are unavailable.')).toBeNull();
 screen.unmount();expect(records.at(-1).stop).toHaveBeenCalledTimes(1);
});


test('composer removes bottom safe inset while keyboard is visible and message viewport stays flexible',async()=>{
 const screen=await open();
 expect(StyleSheet.flatten(screen.getByTestId('chat-composer').props.style).paddingBottom).toBe(24);
 expect(screen.getByTestId('chat-composer').props.collapsable).toBe(false);
 mockKeyboardVisible=true;screen.rerender(<Chat route={{params:{userId:'h'}}} navigation={navigation}/>);await act(async()=>{});
 expect(StyleSheet.flatten(screen.getByTestId('chat-composer').props.style).paddingBottom).toBe(6);
 expect(StyleSheet.flatten(screen.UNSAFE_getByType(FlatList).props.style).flex).toBe(1);
 screen.unmount();
});

test('incoming off-app payment request shows a safety tip with report, and it can be dismissed',async()=>{
 mockMessaging.subscribeMessages.mockImplementation((id,cb)=>{cb(mockMessages);return()=>{};});
 mockMessages=[{id:'a',senderId:'h',text:'send me momo first 0241234567'}];
 const screen=await open();
 expect(screen.getByText(/never send money outside Amira/)).toBeTruthy();
 fireEvent.press(screen.getByLabelText('Dismiss safety tip'));
 expect(screen.queryByText(/never send money outside Amira/)).toBeNull();
});

test('own risky message does not trigger the safety tip',async()=>{
 mockMessaging.subscribeMessages.mockImplementation((id,cb)=>{cb(mockMessages);return()=>{};});
 mockMessages=[{id:'a',senderId:'c',text:'whatsapp me'}];
 const screen=await open();
 expect(screen.queryByText(/Stay safe/)).toBeNull();
});

test('chat options pin the conversation for this user only',async()=>{
 const prefs=require('../../../services/conversationPrefsService').conversationPrefsService;
 prefs.update.mockResolvedValueOnce({pinned:true,muted:false,clearedAtMs:0});
 const screen=await open();
 const header=render(navigation.setOptions.mock.calls.at(-1)[0].headerRight());
 act(()=>fireEvent.press(header.getByLabelText('Chat options')));
 await act(async()=>screen.UNSAFE_getAllByProps({accessibilityLabel:'Pin chat'}).find(node=>typeof node.props.onPress==='function').props.onPress());
 expect(prefs.update).toHaveBeenCalledWith('c__h',expect.objectContaining({pinned:false}),{pinned:true});
});
test('sender is asked before an off-app message goes out and can edit or send anyway',async()=>{
 mockMessaging.sendText.mockResolvedValue('c__h');
 const screen=await open();fireEvent.changeText(screen.getByPlaceholderText('Type a message...'),"let's move off the app");
 await act(async()=>fireEvent.press(screen.getByLabelText('Send message')));
 expect(mockMessaging.sendText).not.toHaveBeenCalled();
 const [title,,buttons]=Alert.alert.mock.calls.at(-1);
 expect(title).toBe('Keep it on Amira?');
 expect(buttons.map(button=>button.text)).toEqual(['Edit message','Send anyway']);
 expect(screen.getByPlaceholderText('Type a message...').props.value).toBe("let's move off the app");
 await act(async()=>buttons[1].onPress());
 expect(mockMessaging.sendText).toHaveBeenCalledTimes(1);
 expect(mockMessaging.sendText.mock.calls[0][1]).toBe("let's move off the app");
 screen.unmount();
});
test('translation shows under the original; the header icon turns it off and on',async()=>{
 mockMessaging.subscribeMessages.mockImplementation((id,cb)=>{cb(mockMessages);return()=>{};});
 mockMessages=[{id:'t1',type:'text',senderId:'h',text:'Bonjour',translation:{lang:'en',from:'fr',text:'Hello'}}];
 const screen=await open();
 expect(screen.getByText('Bonjour')).toBeTruthy();expect(screen.getByText('Hello')).toBeTruthy();
 let header=render(navigation.setOptions.mock.calls.at(-1)[0].headerRight());
 await act(async()=>fireEvent.press(header.getByLabelText('Turn auto-translate off')));header.unmount();
 expect(mockChatLanguage.set).toHaveBeenCalledWith({autoTranslate:false});
 expect(screen.queryByText('Hello')).toBeNull();expect(screen.getByText('Bonjour')).toBeTruthy();
 header=render(navigation.setOptions.mock.calls.at(-1)[0].headerRight());
 expect(header.getByLabelText('Turn auto-translate on')).toBeTruthy();header.unmount();
 screen.unmount();
});
test('turning translation on asks the server to fill in recent untranslated messages once',async()=>{
 mockMessaging.subscribeMessages.mockImplementation((id,cb)=>{cb(mockMessages);return()=>{};});
 mockMessages=[{id:'a',type:'text',senderId:'h',text:'Bonjour'},{id:'b',type:'text',senderId:'c',text:'Hi'},{id:'d',type:'text',senderId:'h',text:'Ça va',translation:{lang:'en',text:'How are you'}}];
 const screen=await open();
 expect(mockChatLanguage.catchUp).toHaveBeenCalledTimes(1);expect(mockChatLanguage.catchUp).toHaveBeenCalledWith('c__h',['a']);
 screen.unmount();
});
test('only the first friends moment shows, and the top card follows the relationship',async()=>{
 mockMessages=[{id:'f1',type:'friendship_created',senderId:null},{id:'m',type:'text',senderId:'h',text:'Hi'},{id:'f2',type:'friendship_created',senderId:null}];
 mockRelation={following:true,followedBy:true,blocked:false,valid:true};
 let screen=await open();
 expect(screen.getAllByText('You have become friends')).toHaveLength(1);
 expect(screen.getByLabelText('Relationship: Friends')).toBeTruthy();screen.unmount();
 mockRelation={following:true,followedBy:false,blocked:false,valid:true};
 screen=await open();expect(screen.getByLabelText('Relationship: Following')).toBeTruthy();screen.unmount();
 mockRelation={following:false,followedBy:true,blocked:false,valid:true};
 screen=await open();await act(async()=>fireEvent.press(screen.getByLabelText('Follow back')));
 expect(mockFollow).toHaveBeenCalledWith('h',expect.any(Function));screen.unmount();
});
test('long press starts a reply that is sent with the message and then cleared',async()=>{
 mockMessaging.subscribeMessages.mockImplementation((id,cb)=>{cb(mockMessages);return()=>{};});
 mockMessages=[{id:'orig',type:'text',senderId:'h',text:'How is your day?'}];
 mockMessaging.sendText.mockResolvedValueOnce('c__h');
 const screen=await open();
 fireEvent(screen.getByText('How is your day?'),'longPress');
 expect(screen.getByText('Replying to Ken')).toBeTruthy();
 fireEvent.changeText(screen.getByPlaceholderText('Type a message...'),'Great');
 await act(async()=>fireEvent.press(screen.getByLabelText('Send message')));
 expect(mockMessaging.sendText).toHaveBeenCalledWith('h','Great',true,'stable-id','orig');
 expect(screen.queryByText('Replying to Ken')).toBeNull();
 screen.unmount();
});
test('a reply shows its quote and the cancel button drops a pending reply',async()=>{
 mockMessaging.subscribeMessages.mockImplementation((id,cb)=>{cb(mockMessages);return()=>{};});
 mockMessages=[{id:'orig',type:'text',senderId:'h',text:'Original'},{id:'r',type:'text',senderId:'c',text:'Answer',replyTo:{id:'orig',senderId:'h',type:'text',text:'Original'}}];
 const screen=await open();
 expect(screen.getByLabelText('Replying to Ken: Original')).toBeTruthy();
 fireEvent(screen.getByText(/Answer/),'longPress');expect(screen.getByText('Replying to You')).toBeTruthy();
 fireEvent.press(screen.getByLabelText('Cancel reply'));expect(screen.queryByText('Replying to You')).toBeNull();
 screen.unmount();
});
