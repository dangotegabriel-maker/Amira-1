import React from 'react';
export const useMessageActivity = () => ({ unread: 3, setActiveConversation: () => {} });
export const MessageActivityProvider = ({ children }) => <>{children}</>;
