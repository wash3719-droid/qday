export const METHODOLOGY = [
  "QScan reads public chain data at the time of the scan and assigns one of five classifications. It assigns a classification only when the retrieved data supports it and does not compute a numerical risk score.",
  "Bitcoin: hashed address types are classified as exposed once any output has been spent, because spending publishes the key or script. Taproot addresses encode their key directly. Ethereum: an externally owned account with a nonce above zero has signed, and its key is recoverable from the signature. Solana: a wallet address is itself the Ed25519 public key.",
  "Public-key exposure is not present-day exploitability. Deriving a private key from a public key would require a fault-tolerant quantum computer at a scale that has not been publicly demonstrated.",
];

export const REPORT_DISCLAIMER =
  "QuantDash is an unaudited educational and research platform. Its tools do not guarantee wallet security, predict the arrival of cryptographically relevant quantum computers, or provide financial advice.";
