import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Pill, Pills } from '../../components/ui';
import SetupFrame from './SetupFrame';

const INTERESTS = ['Music', 'Food', 'Travel', 'Movies', 'Football', 'Fashion', 'Gaming', 'Art', 'Dance', 'Tech', 'Fitness', 'Books', 'Cooking', 'Afrobeats', 'Highlife', 'Church'];

const InterestsScreen = () => {
  const [selected, setSelected] = useState([]);
  const toggle = (interest) => setSelected((list) => list.includes(interest) ? list.filter((i) => i !== interest) : [...list, interest]);
  return <SetupFrame title="What are you into?" lead="Pick 3 or more. We'll match you with people who share them."
    footer={<Button title={selected.length ? `Continue · ${selected.length} picked` : 'Continue'} disabled={selected.length < 3}
      onPress={() => Alert.alert('Deferred', 'Interest matching is not part of the V2 foundation batch.')} />}>
    <Pills>{INTERESTS.map((i) => <Pill key={i} label={i} active={selected.includes(i)} onPress={() => toggle(i)} />)}</Pills>
  </SetupFrame>;
};
export default InterestsScreen;
