import dotenv from "dotenv";

dotenv.config();

const networks = {};
const rpcUrl = process.env.RPC_URL || process.env.SEPOLIA_RPC_URL;
if (rpcUrl || process.env.OWNER_PRIVATE_KEY) {
  networks[process.env.NETWORK_NAME || "sepolia"] = {
    type: "http",
    url: rpcUrl || "https://ethereum-sepolia-rpc.publicnode.com",
    accounts: process.env.OWNER_PRIVATE_KEY ? [process.env.OWNER_PRIVATE_KEY] : []
  };
}

export default {
  solidity: {
    version: "0.8.24",
    settings: {
      viaIR: true,
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  paths: {
    sources: "./src",
    artifacts: "./artifacts",
    cache: "./cache"
  },
  networks
};
