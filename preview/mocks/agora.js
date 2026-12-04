// Preview stand-in for react-native-agora: video surfaces render as a soft
// placeholder so the call screen can be shown on the web.
import React from 'react';
import { View } from 'react-native';
export const RtcSurfaceView = ({ style }) => <View style={[style, { backgroundColor: '#3A2A33' }]} />;
export const createAgoraRtcEngine = () => new Proxy({}, { get: () => () => 0 });
export default { RtcSurfaceView, createAgoraRtcEngine };
