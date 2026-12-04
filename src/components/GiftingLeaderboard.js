import { COLORS } from '../theme/COLORS';
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from './ThemedText';
const GiftingLeaderboard=()=> <View style={styles.container}><Text style={styles.title}>Top Gifters</Text><Text style={styles.empty}>Gift rankings are currently unavailable.</Text></View>;
const styles=StyleSheet.create({container:{backgroundColor:COLORS.surface,borderRadius:20,padding:15,marginTop:10},title:{fontSize:18,fontWeight:'bold'},empty:{color:COLORS.textSecondary,marginTop:12}});
export default GiftingLeaderboard;
