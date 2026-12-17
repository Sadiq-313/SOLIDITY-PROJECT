// Standalone relayer skeleton for the Sadiq Cross-Chain Bridge.
//
// It watches TokensBridged events on the SOURCE chain and calls
// completeTransfer() on the DESTINATION chain, paying destination gas
// from the relayer wallet.
//
// Run it with:  node --env-file=.env script/relayer.js
// Required in .env: SOURCE_RPC_URL, DESTINATION_RPC_URL,
// RELAYER_PRIVATE_KEY, SOURCE_BRIDGE, DESTINATION_BRIDGE.
// Never share the relayer private key, and never push .env to GitHub.
//
// NOTE: this is a skeleton. A production relayer also needs: starting
// from a saved block (so restarts do not miss events), waiting for
// source-chain confirmations before completing, retry/queue handling,
// and alerting. The destination contract's replay protection makes
// accidental double-completion harmless (it reverts).
const { ethers } = require("ethers");

const SOURCE_BRIDGE_ABI = [
  "event TokensBridged(bytes32 indexed transferId, address indexed sender, address indexed destinationReceiver, uint256 amount)",
];
const DESTINATION_BRIDGE_ABI = [
  "function completeTransfer(bytes32 transferId, address receiver, uint256 amount) external",
  "function processedTransfers(bytes32 transferId) external view returns (bool)",
];

async function main() {
  const required = [
    "SOURCE_RPC_URL",
    "DESTINATION_RPC_URL",
    "RELAYER_PRIVATE_KEY",
    "SOURCE_BRIDGE",
    "DESTINATION_BRIDGE",
  ];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error("Stopped: missing environment variables: " + missing.join(", "));
    console.error("Copy .env.example to .env, fill in your values, then run:");
    console.error("  node --env-file=.env script/relayer.js");
    process.exit(1);
  }

  const sourceProvider = new ethers.JsonRpcProvider(process.env.SOURCE_RPC_URL);
  const destProvider = new ethers.JsonRpcProvider(process.env.DESTINATION_RPC_URL);
  const relayerWallet = new ethers.Wallet(process.env.RELAYER_PRIVATE_KEY, destProvider);

  const sourceBridge = new ethers.Contract(
    process.env.SOURCE_BRIDGE, SOURCE_BRIDGE_ABI, sourceProvider
  );
  const destBridge = new ethers.Contract(
    process.env.DESTINATION_BRIDGE, DESTINATION_BRIDGE_ABI, relayerWallet
  );

  console.log("Relayer address:    ", relayerWallet.address);
  console.log("Watching SourceBridge:", process.env.SOURCE_BRIDGE);
  console.log("Completing on DestinationBridge:", process.env.DESTINATION_BRIDGE);
  console.log("Waiting for TokensBridged events... (Ctrl+C to stop)");

  sourceBridge.on(
    "TokensBridged",
    async (transferId, sender, destinationReceiver, amount, event) => {
      console.log(
        `TokensBridged: id=${transferId} from=${sender} to=${destinationReceiver} ` +
          `amount=${ethers.formatEther(amount)} SBT (source tx ${event.log.transactionHash})`
      );
      try {
        const already = await destBridge.processedTransfers(transferId);
        if (already) {
          console.log("  Already processed, skipping.");
          return;
        }
        const tx = await destBridge.completeTransfer(
          transferId, destinationReceiver, amount
        );
        console.log("  Completing on destination, tx:", tx.hash);
        await tx.wait();
        console.log("  Done. Receiver minted", ethers.formatEther(amount), "SBT.");
      } catch (e) {
        console.error("  Failed to complete transfer:", e.message);
      }
    }
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
