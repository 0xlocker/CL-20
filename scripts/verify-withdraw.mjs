import { ethers } from "ethers";
import {
  ERC20_ABI,
  ROUTER_ABI,
  applySlippage,
  approveIfNeeded,
  artifact,
  deadlineFromEnv,
  executeConfirmation,
  printTxCost,
  publicProvider,
  requiredEnv,
  sendProvider,
  tokenMeta,
  wallet,
} from "./common.mjs";

const dryRun = process.env.EXECUTE !== executeConfirmation();
const readProvider = publicProvider();
const writeProvider = sendProvider();
const readWallet = wallet(readProvider);
const writeWallet = wallet(writeProvider);
const compiled = await artifact();
const lockerAddress = ethers.getAddress(requiredEnv("LOCKER_ADDRESS"));
const lockId = BigInt(process.env.LOCK_ID || "0");
const action = process.env.VERIFY_ACTION || "verifyAndWithdraw";

const lockerRead = new ethers.Contract(lockerAddress, compiled.abi, readProvider);
const lockerEstimate = new ethers.Contract(lockerAddress, compiled.abi, readWallet);
const lockerSend = new ethers.Contract(lockerAddress, compiled.abi, writeWallet);
const lock = await lockerRead.locks(lockId);

if (lock.lockedToken === ethers.ZeroAddress) {
  throw new Error(`Lock ${lockId} does not exist`);
}
if (readWallet.address.toLowerCase() !== (await lockerRead.owner()).toLowerCase()) {
  throw new Error(`Wallet ${readWallet.address} is not locker owner`);
}

const lockedMeta = await tokenMeta(lock.lockedToken, readProvider);
const quoteMeta = await tokenMeta(lock.quoteToken, readProvider);
const deadline = deadlineFromEnv();
let minQuoteOut;
if (process.env.MIN_VERIFY_QUOTE_OUT) {
  minQuoteOut = ethers.parseUnits(process.env.MIN_VERIFY_QUOTE_OUT, quoteMeta.decimals);
} else {
  const router = new ethers.Contract(await lockerRead.router(), ROUTER_ABI, readProvider);
  const amounts = await router.getAmountsOut(lock.probeAmount, [lock.lockedToken, lock.quoteToken]);
  minQuoteOut = applySlippage(amounts[amounts.length - 1], Number(process.env.PROBE_SLIPPAGE_BPS || "500"));
}

console.log("Mode:", dryRun ? "dry-run" : "EXECUTE");
console.log("Action:", action);
console.log("Locker:", lockerAddress);
console.log("Lock ID:", lockId.toString());
console.log("Owner:", readWallet.address);
console.log("Locked token:", lock.lockedToken, lockedMeta.symbol);
console.log("Quote token:", lock.quoteToken, quoteMeta.symbol);
console.log("Unlock basis:", Number(lock.unlockBasis) === 1 ? "USDT" : "QUOTE_TOKEN/WETH");
console.log("Probe amount sold for verify:", ethers.formatUnits(lock.probeAmount, lockedMeta.decimals), lockedMeta.symbol);
console.log("Minimum verify quote out:", ethers.formatUnits(minQuoteOut, quoteMeta.decimals), quoteMeta.symbol);
console.log("Price unlocked:", lock.priceUnlocked);
console.log("Withdrawn:", lock.withdrawn);

if (action === "withdraw") {
  const gas = await lockerEstimate.withdraw.estimateGas(lockId);
  console.log("Estimated withdraw gas:", gas.toString());
  if (dryRun) {
    console.log("Dry run complete. No transaction sent.");
    process.exit(0);
  }
  const tx = await lockerSend.withdraw(lockId);
  console.log("Withdraw tx:", tx.hash);
  printTxCost(await tx.wait());
  process.exit(0);
}

if (!lock.priceUnlocked) {
  const tokenRead = new ethers.Contract(lock.lockedToken, ERC20_ABI, readProvider);
  const allowance = await tokenRead.allowance(readWallet.address, lockerAddress);
  if (allowance < lock.probeAmount) {
    console.log("Approval required before verify:", ethers.formatUnits(lock.probeAmount, lockedMeta.decimals), lockedMeta.symbol);
    if (dryRun) {
      console.log("Dry run stops here because verify gas cannot be estimated until allowance exists.");
      process.exit(0);
    }
    const tokenSend = new ethers.Contract(lock.lockedToken, ERC20_ABI, writeWallet);
    await approveIfNeeded({
      token: tokenSend,
      owner: writeWallet.address,
      spender: lockerAddress,
      amount: lock.probeAmount,
      label: lockedMeta.symbol,
    });
  }
}

if (action === "verify") {
  const gas = await lockerEstimate.verify.estimateGas(lockId, minQuoteOut, deadline);
  console.log("Estimated verify gas:", gas.toString());
  if (dryRun) {
    console.log("Dry run complete. No transaction sent.");
    process.exit(0);
  }
  const tx = await lockerSend.verify(lockId, minQuoteOut, deadline);
  console.log("Verify tx:", tx.hash);
  printTxCost(await tx.wait());
} else if (action === "verifyAndWithdraw") {
  const gas = await lockerEstimate.verifyAndWithdraw.estimateGas(lockId, minQuoteOut, deadline);
  console.log("Estimated verify+withdraw gas:", gas.toString());
  if (dryRun) {
    console.log("Dry run complete. No transaction sent.");
    process.exit(0);
  }
  const tx = await lockerSend.verifyAndWithdraw(lockId, minQuoteOut, deadline);
  console.log("Verify+withdraw tx:", tx.hash);
  printTxCost(await tx.wait());
} else {
  throw new Error("VERIFY_ACTION must be verify, verifyAndWithdraw, or withdraw");
}
