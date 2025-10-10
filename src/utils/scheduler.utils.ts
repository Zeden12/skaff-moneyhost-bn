import cron from 'node-cron';
import { GlobalInvestmentPeriodService } from '../services/global-investment-period.service';
import { InvestmentService } from '../services/investment.service';

/**
 * Schedule a cron job to update global investment period statuses every hour.
 */
export function scheduleGlobalPeriodStatusUpdate(): void {
  // Runs at minute 0 of every hour
  cron.schedule('0 * * * *', async () => {
    try {
      console.log('[Scheduler] Starting automated status updates...');
      
      // Update global period statuses
      await GlobalInvestmentPeriodService.updateGlobalPeriodStatuses();
      console.log('[Scheduler] Global investment period statuses updated');
      
      // Update investment round statuses
      const roundUpdateResult = await InvestmentService.updateInvestmentRoundStatuses();
      console.log(`[Scheduler] Investment rounds updated - Activated: ${roundUpdateResult.activated}, Closed: ${roundUpdateResult.closed}`);
      
    } catch (error) {
      console.error('[Scheduler] Error updating statuses:', error);
    }
  });
}

/**
 * Schedule a daily job to run comprehensive status checks at midnight
 */
export function scheduleDailyStatusCheck(): void {
  // Runs every day at midnight
  cron.schedule('0 0 * * *', async () => {
    try {
      console.log('[Scheduler] Running daily comprehensive status check...');
      
      // Update global periods
      await GlobalInvestmentPeriodService.updateGlobalPeriodStatuses();
      
      // Update investment rounds
      const result = await InvestmentService.updateInvestmentRoundStatuses();
      
      console.log(`[Scheduler] Daily check complete - Rounds activated: ${result.activated}, closed: ${result.closed}`);
    } catch (error) {
      console.error('[Scheduler] Error in daily status check:', error);
    }
  });
}

/**
 * Initialize all scheduled jobs
 */
export function initializeSchedulers(): void {
  console.log('[Scheduler] Initializing automated status update jobs...');
  
  scheduleGlobalPeriodStatusUpdate();
  scheduleDailyStatusCheck();
  
  console.log('[Scheduler] All schedulers initialized successfully');
}
