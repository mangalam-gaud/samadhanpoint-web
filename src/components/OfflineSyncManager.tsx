import React from 'react';
import { AutoSubmitQueue, AutoSubmitQueueProps } from './AutoSubmitQueue';
import { Grievance } from '../types';

export interface OfflineSyncManagerProps {
  onGrievancesSynced?: (syncedRecords: Grievance[]) => void;
  onNotification?: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => void;
  className?: string;
  isFloating?: boolean;
  headless?: boolean;
  embedded?: boolean;
}

/**
 * OfflineSyncManager Component
 * 
 * Houses the 'Auto-Submit Queue' component that stores pending grievance submissions
 * while offline and automatically dispatches them as soon as the service worker
 * detects an active network connection. Runs in headless background mode by default
 * so it stays completely hidden from the main screen and operates silently.
 */
export const OfflineSyncManager: React.FC<OfflineSyncManagerProps> = ({ 
  onGrievancesSynced,
  onNotification,
  className = '',
  isFloating = false,
  headless = true,
  embedded = false,
}) => {
  return (
    <AutoSubmitQueue
      onGrievancesSynced={onGrievancesSynced}
      onNotification={onNotification}
      className={className}
      isFloating={isFloating}
      headless={headless}
      embedded={embedded}
    />
  );
};

// Re-export AutoSubmitQueue and types for direct modular usage
export { AutoSubmitQueue };
export type { AutoSubmitQueueProps };
export default OfflineSyncManager;
