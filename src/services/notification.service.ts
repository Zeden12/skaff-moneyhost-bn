import { Novu } from '@novu/api';

class NotificationService {
  private novu: Novu;

  constructor() {
    const apiKey = process.env.NOVU_API_KEY;

    if (!apiKey) {
      console.warn('⚠️ NOVU_API_KEY not found in environment variables. Notifications will not work.');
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
      if (!this.novu.subscribers) {
        return;
      }

      const result = await this.novu.subscribers.create({
        subscriberId: subscriberData.subscriberId,
        email: subscriberData.email,
        firstName: subscriberData.firstName,
        lastName: subscriberData.lastName,
        phone: subscriberData.phone,
      });

      return result;
    } catch (error) {
      console.error('❌ NotificationService: Error creating subscriber:', subscriberData.subscriberId, error);
      throw error;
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
      if (!this.novu.trigger) {
        return;
      }

      // Ensure subscriber exists
      await this.createSubscriber(data.to);

      // Trigger the notification
      const result = await this.novu.trigger({
        workflowId,
        to: data.to,
        payload: data.payload || {},
      });

      return result;
    } catch (error) {
      console.error('❌ NotificationService: Error triggering notification:', {
        workflowId,
        subscriberId: data.to.subscriberId,
        error: error instanceof Error ? error.message : error,
      });
      throw error;
    }
  }

  /**
   * Send withdrawal request notification to admin for approval
   */
  async notifyWithdrawalRequestToAdmin(adminId: string, withdrawalData: {
    amount: number;
    userName: string;
    withdrawalId: string;
    agentName?: string;
  }) {
    return this.triggerNotification('withdrawal-admin-approval', {
      to: { subscriberId: adminId },
      payload: {
        amount: withdrawalData.amount.toString(),
        userName: withdrawalData.userName,
        withdrawalId: withdrawalData.withdrawalId,
        agentName: withdrawalData.agentName || 'Unknown Agent',
        type: 'withdrawal_admin_approval',
      },
    });
  }

  /**
   * Send withdrawal request notification to agent (for info only - waiting admin approval)
   */
  async notifyWithdrawalRequestToAgent(agentId: string, withdrawalData: {
    amount: number;
    userName: string;
    withdrawalId: string;
  }) {
    return this.triggerNotification('withdrawal-agent-info', {
      to: { subscriberId: agentId },
      payload: {
        amount: withdrawalData.amount.toString(),
        userName: withdrawalData.userName,
        withdrawalId: withdrawalData.withdrawalId,
        type: 'withdrawal_agent_info',
        status: 'waiting_admin_approval',
      },
    });
  }

  /**
   * Send deposit request notification to agent
   */
  async notifyDepositRequest(agentId: string, depositData: {
    amount: number;
    userName: string;
    depositId: string;
  }) {

    try {
      const result = await this.triggerNotification('deposit-request', {
        to: { subscriberId: agentId },
        payload: {
          amount: depositData.amount.toString(),
          userName: depositData.userName,
          depositId: depositData.depositId,
          type: 'deposit_request',
        },
      });

      return result;
    } catch (error) {
      console.error('❌ NotificationService: Error in notifyDepositRequest:', error);
      throw error;
    }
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
        amount: depositData.amount.toString(),
        userName: depositData.userName,
        depositId: depositData.depositId,
        type: 'deposit_approved',
      },
    });
  }

  /**
   * Send withdrawal admin approval notification to agent (ready for agent processing)
   */
  async notifyWithdrawalAdminApprovedToAgent(agentId: string, withdrawalData: {
    amount: number;
    userName: string;
    withdrawalId: string;
    adminName?: string;
  }) {
    return this.triggerNotification('withdrawal-agent-approval', {
      to: { subscriberId: agentId },
      payload: {
        amount: withdrawalData.amount.toString(),
        userName: withdrawalData.userName,
        withdrawalId: withdrawalData.withdrawalId,
        adminName: withdrawalData.adminName || 'Admin',
        type: 'withdrawal_agent_approval',
        status: 'ready_for_agent_processing',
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
        amount: withdrawalData.amount.toString(),
        userName: withdrawalData.userName,
        withdrawalId: withdrawalData.withdrawalId,
        type: 'withdrawal_approval',
      },
    });
  }

  /**
   * Send appeal notification to agents
   */
  async notifyAppealToAgent(agentId: string, appealData: {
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
    return this.triggerNotification('system-announcement', {
      to: { subscriberId: 'system' },
      payload: {
        message,
        target,
        timestamp: new Date().toISOString(),
        type: 'system',
      },
    });
  }
}

export default new NotificationService();