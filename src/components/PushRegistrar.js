import { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import { pushService } from '../services/pushService';

// Registers this phone for push once the person is signed in, and opens the
// right screen when they tap one. Host reminders open the Journey screen.
export default function PushRegistrar({ enabled, uid, host }) {
  const navigation = useNavigation();
  useEffect(() => {
    if (!enabled || !uid) return undefined;
    pushService.register().catch(() => {});
    return pushService.onOpen((data) => {
      const type = typeof data?.type === 'string' ? data.type : '';
      if (host && type.startsWith('host_')) navigation.navigate('HostJourney');
      else if (data?.screen && typeof data.screen === 'string') { try { navigation.navigate(data.screen); } catch (_) { /* unknown screen */ } }
    });
  }, [enabled, uid, host, navigation]);
  return null;
}
