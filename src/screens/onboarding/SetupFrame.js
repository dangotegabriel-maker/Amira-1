import React from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { BigTitle, FadeIn, Lead, Screen, Steps } from '../../components/ui';

// Shared layout for the sign-up steps: progress dashes, a big title, a short
// line of help, the step's content and a pinned button at the bottom.
const SetupFrame = ({ step, total = 4, title, lead, children, footer, scroll = true }) => <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
  <Screen top scroll={scroll} footer={footer}>
    {step ? <Steps total={total} current={step} /> : null}
    <FadeIn>
      {title ? <BigTitle>{title}</BigTitle> : null}
      {lead ? <Lead>{lead}</Lead> : null}
    </FadeIn>
    <FadeIn index={1} style={!scroll ? { flex: 1 } : undefined}>{children}</FadeIn>
  </Screen>
</KeyboardAvoidingView>;

export default SetupFrame;
