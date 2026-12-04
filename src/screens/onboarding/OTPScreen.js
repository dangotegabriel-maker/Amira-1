import React from 'react';
import { View } from 'react-native';
import { MessageSquareOff } from 'lucide-react-native';
import { BigTitle, Button, FadeIn, IconTile, Lead, Screen } from '../../components/ui';

// Native phone verification is disabled at the auth service boundary.
// A direct route must not expose an obsolete verification/profile-write flow.
const OTPScreen = ({ navigation }) => <Screen top scroll={false} footer={<Button title="Back to sign in" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Login' }] })} />}>
  <View style={{ flex: 1, justifyContent: 'center' }}>
    <FadeIn style={{ alignItems: 'center' }}>
      <IconTile icon={MessageSquareOff} size={80} iconSize={36} radius={26} style={{ marginBottom: 14 }} />
      <BigTitle style={{ textAlign: 'center' }}>Phone sign-in unavailable</BigTitle>
      <Lead style={{ textAlign: 'center' }}>Phone sign-in is disabled until secure app verification is configured. Please use another sign-in method.</Lead>
    </FadeIn>
  </View>
</Screen>;
export default OTPScreen;
