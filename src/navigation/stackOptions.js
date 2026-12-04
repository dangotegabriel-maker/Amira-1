import React from 'react';
import { AppHeader } from '../components/ui';

// Every stack screen that shows a header uses the Swipe Feed header: a rounded
// back button and a centred bold title. Screens slide in from the right.
export const swipeFeedHeader = ({ navigation, options, back }) => <AppHeader
  title={options.title}
  titleNode={typeof options.headerTitle === 'function' ? options.headerTitle({ children: options.title }) : null}
  onBack={back || navigation.canGoBack() ? navigation.goBack : undefined}
  right={options.headerRight ? options.headerRight({ tintColor: undefined }) : null}
/>;

export const STACK_SCREEN_OPTIONS = {
  headerShown: false,
  header: swipeFeedHeader,
  animation: 'slide_from_right',
  animationDuration: 260,
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
};
