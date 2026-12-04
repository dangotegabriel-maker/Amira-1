import React from 'react';
import { View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { AppHeader, EmptyState, Screen } from '../../components/ui';

const PaymentScreen = ({ navigation }) => <View style={{ flex: 1 }}>
  <AppHeader title="Secure payment" onBack={() => navigation.goBack()} />
  <Screen><EmptyState icon={ShieldCheck} title="Payments are not available in this version." /></Screen>
</View>;
export default PaymentScreen;
