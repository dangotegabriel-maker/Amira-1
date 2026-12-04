import React, { useState } from 'react';
import { View } from 'react-native';
import { Images } from 'lucide-react-native';
import { EmptyState, Screen, Segmented } from '../../components/ui';

const MomentsScreen = () => {
  const [tab, setTab] = useState('foryou');
  return <Screen scroll={false} testID="moments">
    <Segmented options={[{ key: 'foryou', label: 'For you' }, { key: 'following', label: 'Following' }]} value={tab} onChange={setTab} />
    <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 60 }} accessibilityLabel="Moments unavailable">
      <EmptyState icon={Images} title="Moments are not available yet" sub={tab === 'following' ? 'Moments from Hosts you follow will appear here when this feature becomes available.' : 'Moments from Hosts will appear here when this feature becomes available.'} />
    </View>
  </Screen>;
};

export default MomentsScreen;
