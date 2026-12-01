export enum ActionMessageType {
  ConfirmTransaction = 'ConfirmTransaction',
  TransactionInProgress = 'TransactionInProgress',
  InsufficientFunds = 'InsufficientFunds',
  TransferBalanceChanged = 'TransferBalanceChanged',
  TransactionRejected = 'TransactionRejected',
  WaletMismatch = 'WaletMismatch',
  TransactionFailed = 'TransactionFailed',
  TransactionExpired = 'TransactionExpired',
  UnexpectedErrorMessage = 'UnexpectedErrorMessage',
  DifferentAccountsNotAllowedError = 'DifferentAccountsNotAllowedError',
}
