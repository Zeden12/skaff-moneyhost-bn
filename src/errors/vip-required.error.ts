export class VIPRequiredError extends Error {
  constructor(message = 'Amount exceeds maximum allowed. VIP approval required.') {
    super(message);
    this.name = 'VIPRequiredError';
  }
}
