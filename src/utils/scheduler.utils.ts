import cron from 'node-cron';
import { GlobalInvestmentPeriodService } from '../services/global-investment-period.service';

/**
 * Schedule a cron job to update global investment period statuses every hour.
 */
export function scheduleGlobalPeriodStatusUpdate(): void {
  // Runs at minute 0 of every hour
  cron.schedule('0 * * * *', async () => {
    try {
      await GlobalInvestmentPeriodService.updateGlobalPeriodStatuses();
      console.log('[Scheduler] Global investment period statuses updated');
    } catch (error) {
      console.error('[Scheduler] Error updating global period statuses:', error);
    }
  });
}
