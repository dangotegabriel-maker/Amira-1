import React from 'react';
import { View } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { BigTitle, Button, FadeIn, IconTile, Lead, Screen } from '../../components/ui';

const LocationPermissionScreen = ({ navigation }) => <Screen top scroll={false} footer={<>
  <Button title="Allow location" onPress={() => navigation.replace('MainTabs')} />
  <Button title="Not now" variant="ghost" onPress={() => navigation.replace('MainTabs')} />
</>}>
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
    <FadeIn style={{ alignItems: 'center' }}>
      <IconTile icon={MapPin} size={96} iconSize={44} radius={32} style={{ marginBottom: 14 }} />
      <BigTitle style={{ textAlign: 'center' }}>See people near you</BigTitle>
      <Lead style={{ textAlign: 'center' }}>We only show your city, never your exact location.</Lead>
    </FadeIn>
  </View>
</Screen>;
export default LocationPermissionScreen;
