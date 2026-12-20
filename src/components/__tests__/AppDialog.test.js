import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { DialogHost } from '../AppDialog';

jest.mock('lucide-react-native', () => new Proxy({}, { get: (_t, key) => key === '__esModule' ? false : () => null }));
jest.useFakeTimers();

const flush = () => act(() => { jest.runAllTimers(); });

test('Alert.alert shows the Amira card and runs the pressed button', () => {
  const screen = render(<DialogHost />);
  const end = jest.fn(), stay = jest.fn();
  act(() => Alert.alert('End call with Esi?', 'You have talked for 4 min.', [{ text: 'End call', style: 'destructive', onPress: end }, { text: 'Keep talking', style: 'cancel', onPress: stay }]));
  expect(screen.getByText('End call with Esi?')).toBeTruthy();
  fireEvent.press(screen.getByText('End call')); flush();
  expect(end).toHaveBeenCalledTimes(1); expect(stay).not.toHaveBeenCalled();
  expect(screen.queryByText('End call with Esi?')).toBeNull();
});

test('a plain alert gets an OK button and queued alerts show one after another', () => {
  const screen = render(<DialogHost />);
  act(() => { Alert.alert('First'); Alert.alert('Second'); });
  expect(screen.getByText('First')).toBeTruthy(); expect(screen.queryByText('Second')).toBeNull();
  fireEvent.press(screen.getByText('OK')); flush();
  expect(screen.getByText('Second')).toBeTruthy();
});

test('choice buttons are picked first, then confirmed', () => {
  const screen = render(<DialogHost />);
  const day = jest.fn(), moment = jest.fn(), dismissed = jest.fn();
  act(() => Alert.alert('Where should this go?', '', [
    { text: 'Just 24 hours', sub: 'Gone tomorrow', onPress: day },
    { text: 'Keep as Moment', sub: 'Stays on profile', onPress: moment },
  ], { cancelable: true, onDismiss: dismissed, confirmText: 'Post' }));
  fireEvent.press(screen.getByLabelText('Keep as Moment'));
  fireEvent.press(screen.getByText('Post')); flush();
  expect(moment).toHaveBeenCalledTimes(1); expect(day).not.toHaveBeenCalled(); expect(dismissed).not.toHaveBeenCalled();
  act(() => Alert.alert('Again', '', [{ text: 'A', sub: 'a', onPress: day }], { cancelable: true, onDismiss: dismissed }));
  fireEvent.press(screen.getByText('Cancel')); flush();
  expect(dismissed).toHaveBeenCalledTimes(1); expect(day).not.toHaveBeenCalled();
});

test('unmounting gives Alert.alert back', () => {
  const original = Alert.alert;
  const screen = render(<DialogHost />);
  expect(Alert.alert).not.toBe(original);
  screen.unmount();
  expect(Alert.alert).toBe(original);
});
