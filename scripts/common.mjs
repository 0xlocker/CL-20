import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { ethers } from "ethers";

const __filename = fileURLToPath(import.meta.url);
export const ROOT_DIR = path.resolve(path.dirname(__filename), "..");
dotenv.config({ path: path.join(ROOT_DIR, ".env") });

export const ARTIFACT_PATH = path.join(
  ROOT_DIR,
  "artifacts/src/MinimalConvictionLocker.sol/MinimalConvictionLocker.json"
);

export const DEFAULTS = {
  lockedToken: "0x368a8b834464D1B28bdeB4d2437D016de4F5EA67",
  quoteToken: "0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9",
  pair: "0xD7850331ad7090C7c9bD2883e9b42945C13Dfa4f",
  router: "0xC532a74256D3Db42D0Bf7a0400fEFDbad7694008",
  wethUsdtV3Pool: ethers.ZeroAddress,
};

const DEFAULT_SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";

export const ERC20_ABI = [
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function balanceOf(address account) view returns (uint256)",
  "function allowance(address owner,address spender) view returns (uint256)",
  "function approve(address spender,uint256 value) returns (bool)",
];

export const ROUTER_ABI = [
  "function WETH() view returns (address)",
  "function getAmountsOut(uint256 amountIn,address[] calldata path) view returns (uint256[] memory amounts)",
];

export function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name} in .env`);
  }
  return value;
}

export function optionalAddress(name, fallback) {
  const value = process.env[name] || fallback;
  return value ? ethers.getAddress(value) : ethers.ZeroAddress;
}

export function publicProvider() {
  return new ethers.JsonRpcProvider(process.env.RPC_URL || process.env.SEPOLIA_RPC_URL || DEFAULT_SEPOLIA_RPC);
}

export function sendProvider() {
  return new ethers.JsonRpcProvider(
    process.env.PRIVATE_RPC_URL
      || process.env.SEPOLIA_PRIVATE_RPC_URL
      || process.env.RPC_URL
      || process.env.SEPOLIA_RPC_URL
      || DEFAULT_SEPOLIA_RPC
  );
}

export function networkLabel() {
  return process.env.NETWORK_NAME || "sepolia";
}

export function expectedChainId() {
  return BigInt(process.env.CHAIN_ID || "11155111");
}

export function executeConfirmation() {
  if (process.env.EXECUTE_CONFIRMATION) {
    return process.env.EXECUTE_CONFIRMATION;
  }
  return expectedChainId() === 1n ? "I_UNDERSTAND_MAINNET" : "I_UNDERSTAND_SEPOLIA";
}

export function wallet(provider) {
  const privateKey = process.env.OWNER_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("Missing OWNER_PRIVATE_KEY in .env");
  }
  return new ethers.Wallet(privateKey, provider);
}

export async function artifact() {
  try {
    return JSON.parse(await readFile(ARTIFACT_PATH, "utf8"));
  } catch (error) {
    throw new Error(`Missing contract artifact. Run npm run compile first. ${error.message}`);
  }
}

export function parsePath(value) {
  return value.split(",").map((entry) => ethers.getAddress(entry.trim()));
}

export function applySlippage(amount, slippageBps) {
  return amount * BigInt(10_000 - slippageBps) / 10_000n;
}

export function targetMultipleX100FromEnv() {
  if (process.env.TARGET_INCREASE_PERCENT) {
    const raw = process.env.TARGET_INCREASE_PERCENT.trim();
    if (!/^\d+$/.test(raw)) {
      throw new Error("TARGET_INCREASE_PERCENT must be a whole percent, like 100 or 200");
    }
    const parsed = 100n + BigInt(raw);
    if (parsed <= 100n || parsed > 65_535n) {
      throw new Error("TARGET_INCREASE_PERCENT must be above 0 and fit uint16 x100");
    }
    return Number(parsed);
  }

  const raw = String(process.env.TARGET_MULTIPLE || "5.00").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    throw new Error("TARGET_MULTIPLE must be like 1.50, 2.00, 3, or 10");
  }
  const [whole, fraction = ""] = raw.split(".");
  const parsed = BigInt(whole) * 100n + BigInt((fraction + "00").slice(0, 2));
  if (parsed <= 100n || parsed > 65_535n) {
    throw new Error("TARGET_MULTIPLE must be greater than 1.00 and fit uint16 x100");
  }
  return Number(parsed);
}

export function unlockBasisFromEnv() {
  const raw = (process.env.UNLOCK_BASIS || "WETH").trim().toUpperCase();
  if (["QUOTE", "QUOTE_TOKEN", "WETH", "NATIVE", "ETH"].includes(raw)) {
    return { code: 0, label: "QUOTE_TOKEN/WETH" };
  }
  if (["USDT", "USD"].includes(raw)) {
    return { code: 1, label: "USDT" };
  }
  throw new Error("UNLOCK_BASIS must be WETH, NATIVE, ETH, QUOTE_TOKEN, USDT, or USD");
}

export function unlockTimeFromEnv() {
  if (process.env.UNLOCK_UNIX_TIME) {
    return BigInt(process.env.UNLOCK_UNIX_TIME);
  }
  const days = BigInt(process.env.UNLOCK_DAYS || "365");
  return BigInt(Math.floor(Date.now() / 1000)) + days * 24n * 60n * 60n;
}

export function deadlineFromEnv() {
  const seconds = BigInt(process.env.DEADLINE_SECONDS || "180");
  return BigInt(Math.floor(Date.now() / 1000)) + seconds;
}

export async function tokenMeta(address, provider) {
  const token = new ethers.Contract(address, ERC20_ABI, provider);
  const [symbol, decimals] = await Promise.all([
    token.symbol().catch(() => "UNKNOWN"),
    token.decimals(),
  ]);
  return { token, symbol, decimals: Number(decimals) };
}

export async function approveIfNeeded({ token, owner, spender, amount, label }) {
  const allowance = await token.allowance(owner, spender);
  if (allowance >= amount) {
    console.log(`${label} allowance ok: ${allowance.toString()}`);
    return false;
  }
  if (allowance > 0n) {
    const reset = await token.approve(spender, 0);
    console.log(`${label} reset approval tx: ${reset.hash}`);
    await reset.wait();
  }
  const approve = await token.approve(spender, amount);
  console.log(`${label} approval tx: ${approve.hash}`);
  await approve.wait();
  return true;
}

export function printTxCost(receipt) {
  const gasPrice = receipt.gasPrice ?? 0n;
  console.log("Gas used:", receipt.gasUsed.toString());
  if (gasPrice > 0n) {
    console.log("Gas cost ETH:", ethers.formatEther(receipt.gasUsed * gasPrice));
  }
}
