import React from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '../../components/ThemedText';
import { Clock } from 'lucide-react-native';
import { COLORS } from '../../theme/COLORS';
import { useUser } from '../../context/UserContext';
import { BigTitle, Button, FadeIn, IconTile, Lead, Screen, Tag } from '../../components/ui';

const HostPendingScreen = ({ navigation }) => {
  const { user } = useUser();
  const status = user?.hostStatus?.verificationStatus || 'not_started';
  const canEdit = ['not_started', 'in_progress', 'rejected', 'needs_resubmission'].includes(status);
  return (
    <Screen top footer={canEdit ? <Button title={status === 'rejected' || status === 'needs_resubmission' ? 'Update Application' : 'Continue Application'} onPress={() => navigation.navigate('HostApplication')} /> : null}>
      <FadeIn style={styles.head}>
        <IconTile icon={Clock} size={90} radius={30} iconSize={42} />
        <BigTitle style={styles.title}>Host access pending</BigTitle>
        <Lead style={styles.body}>Your host application is not approved yet. You cannot go online, receive paid host calls, or accrue host earnings until approval.</Lead>
        <Tag label={`Verification status: ${status.replace(/_/g, ' ')}`} style={{ marginTop: 16 }} />
      </FadeIn>
    </Screen>
  );
};

const styles = StyleSheet.create({
  head: { alignItems: 'center', marginTop: 70 },
  title: { textAlign: 'center', marginTop: 18 },
  body: { textAlign: 'center', marginTop: 8 },
});

export default HostPendingScreen;
