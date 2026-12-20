import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { DEV_FEATURES } from '../config/devFeatures';
// Android uses TextureView: it draws like a normal view, so the remote video
// can't end up hidden behind the app window or the local preview (a black
// remote picture with SurfaceView). iOS keeps SurfaceView.
const Surface=({uid,local})=>{if(DEV_FEATURES.enableCallSimulator)return null;const{RtcSurfaceView,RtcTextureView}=require('react-native-agora');
 if(Platform.OS==='android'&&RtcTextureView)return <RtcTextureView style={StyleSheet.absoluteFill} canvas={{uid}}/>;
 return <RtcSurfaceView style={StyleSheet.absoluteFill} canvas={{uid}} zOrderMediaOverlay={local}/>;};
export const LocalRtcVideoView=({style})=><View style={[styles.base,style]}><Surface uid={0} local /></View>;
export const RemoteRtcVideoView=({uid,style})=><View style={[styles.base,style]}>{uid?<Surface uid={uid}/>:null}</View>;
const styles=StyleSheet.create({base:{overflow:'hidden',backgroundColor:'#17121D'}});
