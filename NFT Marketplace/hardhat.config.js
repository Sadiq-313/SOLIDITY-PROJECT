require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

// Never commit a private key. For a Sepolia deploy, set PRIVATE_KEY only
// in the current terminal session, e.g.:
//   set PRIVATE_KEY=your_key_here        (Windows CMD)
//   export PRIVATE_KEY=your_key_here     (macOS / Linux)
// and run: npx hardhat run scripts/deploy.js --network sepolia
const sepoliaAccounts = process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [];

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  // Contracts declare ^0.8.24. Hardhat compiles with 0.8.28 because the
  // installed OpenZeppelin 5.6.x uses the `mcopy` builtin, which the
  // 0.8.24 compiler does not provide.
  solidity: {
    version: "0.8.28",
    settings: { evmVersion: "cancun" },
  },
  networks: {
    hardhat: {},
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "https://rpc.sepolia.org",
      accounts: sepoliaAccounts,
      chainId: 11155111,
    },
  },
};
