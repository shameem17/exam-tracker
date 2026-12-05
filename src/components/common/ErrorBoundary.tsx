import { Component, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { MessageScreen } from './screens';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <MessageScreen title="Something went wrong">
        <p className="text-sm text-muted-foreground">The page hit an unexpected error.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </MessageScreen>
    );
  }
}
