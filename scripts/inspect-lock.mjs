import { ethers } from "ethers";
import { artifact, publicProvider, requiredEnv, tokenMeta } from "./common.mjs";

const provider = publicProvider();
const compiled = await artifact();
const lockerAddress = ethers.getAddress(requiredEnv("LOCKER_ADDRESS"));
const locker = new ethers.Contract(lockerAddress, compiled.abi, provider);
const lockId = BigInt(process.env.LOCK_ID || "0");
const lock = await locker.locks(lockId);

if (lock.lockedToken === ethers.ZeroAddress) {
  throw new Error(`Lock ${lockId} does not exist`);
}

const lockedMeta = await tokenMeta(lock.lockedToken, provider);
const quoteMeta = await tokenMeta(lock.quoteToken, provider);
const canWithdraw = await locker.canWithdraw(lockId);
const targetQuoteAmount = await locker.targetQuoteAmount(lockId);
const targetUnlockValue = await locker.targetUnlockValueAmount(lockId);

console.log(JSON.stringify({
  locker: lockerAddress,
  lockId: lockId.toString(),
  lockedToken: lock.lockedToken,
  lockedSymbol: lockedMeta.symbol,
  quoteToken: lock.quoteToken,
  quoteSymbol: quoteMeta.symbol,
  pair: lock.pair,
  lockedAmountRaw: lock.lockedAmount.toString(),
  lockedAmount: ethers.formatUnits(lock.lockedAmount, lockedMeta.decimals),
  probeAmountRaw: lock.probeAmount.toString(),
  probeAmount: ethers.formatUnits(lock.probeAmount, lockedMeta.decimals),
  baselineQuoteAmountRaw: lock.baselineQuoteAmount.toString(),
  baselineQuoteAmount: ethers.formatUnits(lock.baselineQuoteAmount, quoteMeta.decimals),
  lastQuoteAmountRaw: lock.lastQuoteAmount.toString(),
  lastQuoteAmount: ethers.formatUnits(lock.lastQuoteAmount, quoteMeta.decimals),
  targetQuoteAmountRaw: targetQuoteAmount.toString(),
  targetQuoteAmount: ethers.formatUnits(targetQuoteAmount, quoteMeta.decimals),
  unlockBasis: Number(lock.unlockBasis) === 1 ? "USDT" : "QUOTE_TOKEN/WETH",
  baselineUnlockValueRaw: lock.baselineUnlockValue.toString(),
  lastUnlockValueRaw: lock.lastUnlockValue.toString(),
  targetUnlockValueRaw: targetUnlockValue.toString(),
  unlockTime: lock.unlockTime.toString(),
  unlockIso: new Date(Number(lock.unlockTime) * 1000).toISOString(),
  lastVerifiedAt: lock.lastVerifiedAt.toString(),
  targetMultipleX100: lock.targetMultipleX100.toString(),
  priceUnlocked: lock.priceUnlocked,
  withdrawn: lock.withdrawn,
  canWithdraw,
}, null, 2));
