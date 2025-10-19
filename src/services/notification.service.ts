import { Novu } from '@novu/api';

class NotificationService {
  private novu: Novu;

  constructor() {
    const apiKey = process.env.NOVU_API_KEY;
    if (!apiKey) {
      console.warn('NOVU_API_KEY not found in environment variables. Notifications will not work.');
      // Create a dummy instance to prevent crashes
      this.novu = {} as any;
      return;
    }

    this.novu = new Novu({
      secretKey: apiKey,
    });
  }

  /**
   * Create or update a subscriber
   */
  async createSubscriber(subscriberData: {
    subscriberId: string;
    email?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  }) {
    try {
      if (!this.novu.trigger) return; // Skip if API key not configured

      await this.novu.subscribers.create({
        subscriberId: subscriberData.subscriberId,
        email: subscriberData.email,
        firstName: subscriberData.firstName,
        lastName: subscriberData.lastName,
        phone: subscriberData.phone,
      });
    } catch (error) {
      console.error('Error creating subscriber:', error);
    }
  }

  /**
   * Trigger a notification
   */
  async triggerNotification(workflowId: string, data: {
    to: {
      subscriberId: string;
      email?: string;
      firstName?: string;
      lastName?: string;
      phone?: string;
    };
    payload?: Record<string, any>;
  }) {
    try {
      if (!this.novu.trigger) return; // Skip if API key not configured

      // Ensure subscriber exists
      await this.createSubscriber(data.to);

      // Trigger the notification
      const result = await this.novu.trigger({
        workflowId,
        to: data.to,
        payload: data.payload || {},
      });

      console.log(`Notification triggered: ${workflowId} for subscriber ${data.to.subscriberId}`);
      return result;
    } catch (error) {
      console.error('Error triggering notification:', error);
      throw error;
    }
  }

  /**
   * Send withdrawal request notification to agents
   */
  async notifyWithdrawalRequest(agentId: string, withdrawalData: {
    amount: number;
    userName: string;
    withdrawalId: string;
  }) {
    return this.triggerNotification('withdrawal-request', {
      to: { subscriberId: agentId },
      payload: {
        amount: withdrawalData.amount,
        userName: withdrawalData.userName,
        withdrawalId: withdrawalData.withdrawalId,
        type: 'withdrawal_request',
      },
    });
  }

  /**
   * Send deposit approval notification to user
   */
  async notifyDepositApproved(userId: string, depositData: {
    amount: number;
    userName: string;
    depositId: string;
  }) {
    return this.triggerNotification('deposit-approval', {
      to: { subscriberId: userId },
      payload: {
        amount: depositData.amount,
        userName: depositData.userName,
        depositId: depositData.depositId,
        type: 'deposit_approved',
      },
    });
  }

  /**
   * Send withdrawal approval notification to user
   */
  async notifyWithdrawalApproved(userId: string, withdrawalData: {
    amount: number;
    userName: string;
    withdrawalId: string;
  }) {
    return this.triggerNotification('withdrawal-approval', {
      to: { subscriberId: userId },
      payload: {
        amount: withdrawalData.amount,
        userName: withdrawalData.userName,
        withdrawalId: withdrawalData.withdrawalId,
        type: 'withdrawal_approved',
      },
    });
  }

  /**
   * Send appeal notification to agents
   */
  async notifyAppealSubmitted(agentId: string, appealData: {
    userName: string;
    appealId: string;
    issue: string;
  }) {
    return this.triggerNotification('appeal-submitted', {
      to: { subscriberId: agentId },
      payload: {
        userName: appealData.userName,
        appealId: appealData.appealId,
        issue: appealData.issue,
        type: 'appeal',
      },
    });
  }

  /**
   * Send system notification to all users
   */
  async notifySystemAnnouncement(message: string, target: 'all' | 'admin' | 'agent' | 'user' = 'all') {
    // For system announcements, we would need to get all subscribers
    // This is a simplified version - in production you'd want to broadcast to all relevant users
    console.log(`System announcement: ${message} (target: ${target})`);
    // Implementation would depend on how you want to handle broadcasts
  }
}

export default new NotificationService();