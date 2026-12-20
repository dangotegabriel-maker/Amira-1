import { Camera } from 'expo-camera';
import { DEV_FEATURES } from '../config/devFeatures';
import { createRtcTokenRenewal } from './rtcTokenRenewal';

let engine=null,handler=null,remoteUid=null,initializedAppId=null;
let tokenRenewal=null,joinedCredentials=null;
const stopRenewal=()=>{tokenRenewal?.stop();tokenRenewal=null;joinedCredentials=null;};
const ownsConnection=connection=>joinedCredentials && connection?.channelId===joinedCredentials.channelName && connection?.localUid===joinedCredentials.rtcUid;
const listeners=new Set();
const emit=(type,payload={})=>listeners.forEach((listener)=>listener({type,...payload}));
const getAgora=()=>{try{return require('react-native-agora');}catch(error){throw new Error(__DEV__?'Agora native module is unavailable. Install an Expo development build.':'Video calling is temporarily unavailable.');}};
const requireAppId=()=>{const appId=process.env.EXPO_PUBLIC_AGORA_APP_ID;if(!appId)throw new Error(__DEV__?'EXPO_PUBLIC_AGORA_APP_ID is missing.':'Video calling is temporarily unavailable.');return appId;};
const initialize=async()=>{if(DEV_FEATURES.enableCallSimulator)return {provider:'development-simulator'};const appId=requireAppId();if(engine&&initializedAppId===appId)return {provider:'agora'};const agora=getAgora();engine=agora.createAgoraRtcEngine();engine.initialize({appId});engine.enableVideo();handler={onTokenPrivilegeWillExpire:(connection)=>{if(ownsConnection(connection))tokenRenewal?.renew();},onRequestToken:(connection)=>{if(ownsConnection(connection))tokenRenewal?.expire();},onJoinChannelSuccess:()=>emit('localJoined'),onUserJoined:(_connection,uid)=>{remoteUid=uid;emit('remoteJoined',{uid});},onUserOffline:(_connection,uid,reason)=>{if(uid===remoteUid)remoteUid=null;emit('remoteLeft',{uid,reason});},onConnectionStateChanged:(_connection,state,reason)=>{emit('connectionState',{state,reason});if(state===4||state===5)emit('connectionLost');},onConnectionLost:()=>emit('connectionLost'),onRejoinChannelSuccess:()=>emit('reconnected'),onError:(code,message)=>emit('error',{code,message})};engine.registerEventHandler(handler);initializedAppId=appId;return {provider:'agora'};};
export const rtcService=Object.freeze({
  provider:DEV_FEATURES.enableCallSimulator?'development-simulator':'agora',initialize,
  requestPermissions:async()=>{const [camera,microphone]=await Promise.all([Camera.requestCameraPermissionsAsync(),Camera.requestMicrophonePermissionsAsync()]);if(!camera.granted)throw new Error('Camera permission is required for video calling.');if(!microphone.granted)throw new Error('Microphone permission is required for video calling.');return true;},
  joinSession:async(credentials,isCurrent=()=>true,fetchCredentials)=>{if(!isCurrent())return;if(DEV_FEATURES.enableCallSimulator){emit('localJoined');setTimeout(()=>emit('remoteJoined',{uid:2}),500);return {simulated:true};}await initialize();if(!isCurrent())return;if(!credentials?.token||!credentials?.channelName||!credentials?.rtcUid||credentials.appId!==initializedAppId)throw new Error('Secure RTC credentials are unavailable.');stopRenewal();const joinedEngine=engine;joinedCredentials={...credentials};const owner=joinedCredentials;engine.startPreview();const result=engine.joinChannel(credentials.token,credentials.channelName,credentials.rtcUid,{channelProfile:0,clientRoleType:1,publishMicrophoneTrack:true,publishCameraTrack:true,autoSubscribeAudio:true,autoSubscribeVideo:true});if(result!==0){stopRenewal();throw new Error('Unable to connect to the video call.');}if(fetchCredentials)tokenRenewal=createRtcTokenRenewal({credentials,fetchCredentials,applyToken:token=>joinedEngine.renewToken(token),isCurrent:()=>isCurrent()&&engine===joinedEngine&&joinedCredentials===owner,onFailure:()=>emit('error',{code:'rtc/token-renewal-failed'})});return {simulated:false};},
  // Front-camera preview for the incoming call screen. Never asks for
  // permission: it only runs when the camera is already allowed.
  startLocalPreview:async()=>{if(DEV_FEATURES.enableCallSimulator)return false;const permission=await Camera.getCameraPermissionsAsync();if(!permission?.granted)return false;await initialize();if(!engine)return false;return engine.startPreview()===0;},
  stopLocalPreview:()=>{if(engine&&!joinedCredentials)engine.stopPreview();},
  leaveSession:async()=>{stopRenewal();if(engine){engine.stopPreview();engine.leaveChannel();}remoteUid=null;emit('disconnected');},
  destroy:()=>{stopRenewal();if(engine){if(handler)engine.unregisterEventHandler(handler);engine.release();}engine=null;handler=null;remoteUid=null;initializedAppId=null;},
  setCameraEnabled:async(enabled)=>{if(engine&&engine.muteLocalVideoStream(!enabled)!==0)throw new Error('Unable to update video publishing.');},setMicrophoneMuted:async(muted)=>{if(engine&&engine.muteLocalAudioStream(muted)!==0)throw new Error('Unable to update audio publishing.');},switchCamera:async()=>engine?.switchCamera(),
  subscribe:(listener)=>{listeners.add(listener);return()=>listeners.delete(listener);},getRemoteUid:()=>remoteUid,
});
