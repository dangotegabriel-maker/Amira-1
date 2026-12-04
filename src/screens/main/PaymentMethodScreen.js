import React from 'react';
import { View } from 'react-native';
import { CreditCard } from 'lucide-react-native';
import { AppHeader, EmptyState, Screen } from '../../components/ui';

const PaymentMethodScreen = ({ navigation }) => <View style={{ flex: 1 }}>
  <AppHeader title="Payment method" onBack={() => navigation.goBack()} />
  <Screen><EmptyState icon={CreditCard} title="Payments are not available yet" sub="Secure recharge packages and server verification must be configured before a payment can be started." /></Screen>
</View>;
export default PaymentMethodScreen;
