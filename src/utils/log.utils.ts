import LogService from '../services/log.service';

/**
 * Utility class for easy logging of common actions
 */
export class LogUtils {
  /**
   * Log user login action
   */
  static async logUserLogin(
    userEmail: string,
    userRole: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
    details?: Record<string, any>
  ) {
    return LogService.createLog({
      actionType: 'User Login',
      performedBy: {
        email: userEmail,
        role: userRole,
      },
      target: {
        email: userEmail,
        role: userRole,
        name: null,
      },
      message: `User ${userEmail} logged in successfully`,
      details,
    });
  }

  /**
   * Log user logout action
   */
  static async logUserLogout(
    userEmail: string,
    userRole: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
    details?: Record<string, any>
  ) {
    return LogService.createLog({
      actionType: 'User Logout',
      performedBy: {
        email: userEmail,
        role: userRole,
      },
      target: {
        email: userEmail,
        role: userRole,
        name: null,
      },
      message: `User ${userEmail} logged out`,
      details,
    });
  }

  /**
   * Log user approval action
   */
  static async logUserApproval(
    adminEmail: string,
    targetEmail: string,
    targetRole: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
    targetName: string | null,
    details?: Record<string, any>
  ) {
    return LogService.createLog({
      actionType: 'User Approved',
      performedBy: {
        email: adminEmail,
        role: 'ADMIN',
      },
      target: {
        email: targetEmail,
        role: targetRole,
        name: targetName,
      },
      message: `Admin ${adminEmail} approved ${targetRole.toLowerCase()} ${targetEmail}`,
      details,
    });
  }

  /**
   * Log user suspension action
   */
  static async logUserSuspension(
    adminEmail: string,
    targetEmail: string,
    targetRole: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
    targetName: string | null,
    reason?: string,
    details?: Record<string, any>
  ) {
    return LogService.createLog({
      actionType: 'User Suspended',
      performedBy: {
        email: adminEmail,
        role: 'ADMIN',
      },
      target: {
        email: targetEmail,
        role: targetRole,
        name: targetName,
      },
      message: `Admin ${adminEmail} suspended ${targetRole.toLowerCase()} ${targetEmail}${reason ? ` - Reason: ${reason}` : ''}`,
      details: { reason, ...details },
    });
  }

  /**
   * Log deposit creation
   */
  static async logDepositCreation(
    userEmail: string,
    agentEmail: string,
    amount: number,
    depositId: string,
    details?: Record<string, any>
  ) {
    return LogService.createLog({
      actionType: 'Deposit Created',
      performedBy: {
        email: userEmail,
        role: 'USER',
      },
      target: {
        email: agentEmail,
        role: 'AGENT',
        name: null,
      },
      message: `User ${userEmail} created deposit of ${amount} with agent ${agentEmail}`,
      details: { amount, depositId, ...details },
    });
  }

  /**
   * Log deposit approval
   */
  static async logDepositApproval(
    approverEmail: string,
    approverRole: 'ADMIN' | 'AGENT',
    userEmail: string,
    amount: number,
    depositId: string,
    details?: Record<string, any>
  ) {
    return LogService.createLog({
      actionType: 'Deposit Approved',
      performedBy: {
        email: approverEmail,
        role: approverRole,
      },
      target: {
        email: userEmail,
        role: 'USER',
        name: null,
      },
      message: `${approverRole} ${approverEmail} approved deposit of ${amount} for user ${userEmail}`,
      details: { amount, depositId, ...details },
    });
  }

  /**
   * Log withdrawal creation
   */
  static async logWithdrawalCreation(
    userEmail: string,
    agentEmail: string,
    amount: number,
    withdrawalId: string,
    details?: Record<string, any>
  ) {
    return LogService.createLog({
      actionType: 'Withdrawal Created',
      performedBy: {
        email: userEmail,
        role: 'USER',
      },
      target: {
        email: agentEmail,
        role: 'AGENT',
        name: null,
      },
      message: `User ${userEmail} requested withdrawal of ${amount} from agent ${agentEmail}`,
      details: { amount, withdrawalId, ...details },
    });
  }

  /**
   * Log withdrawal approval
   */
  static async logWithdrawalApproval(
    approverEmail: string,
    approverRole: 'ADMIN' | 'AGENT',
    userEmail: string,
    amount: number,
    withdrawalId: string,
    details?: Record<string, any>
  ) {
    return LogService.createLog({
      actionType: 'Withdrawal Approved',
      performedBy: {
        email: approverEmail,
        role: approverRole,
      },
      target: {
        email: userEmail,
        role: 'USER',
        name: null,
      },
      message: `${approverRole} ${approverEmail} approved withdrawal of ${amount} for user ${userEmail}`,
      details: { amount, withdrawalId, ...details },
    });
  }

  /**
   * Log password reset
   */
  static async logPasswordReset(
    userEmail: string,
    userRole: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
    details?: Record<string, any>
  ) {
    return LogService.createLog({
      actionType: 'Password Reset',
      performedBy: {
        email: userEmail,
        role: userRole,
      },
      target: {
        email: userEmail,
        role: userRole,
        name: null,
      },
      message: `User ${userEmail} reset their password`,
      details,
    });
  }

  /**
   * Generic log action method
   */
  static async logAction(
    actionType: string,
    performedByEmail: string,
    performedByRole: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
    targetEmail: string | null,
    targetRole: 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
    targetName: string | null,
    message: string,
    details?: Record<string, any> | string | null
  ) {
    return LogService.createLog({
      actionType,
      performedBy: {
        email: performedByEmail,
        role: performedByRole,
      },
      target: {
        email: targetEmail,
        role: targetRole,
        name: targetName,
      },
      message,
      details,
    });
  }
}

export default LogUtils;
