import { ethers } from "ethers";
import {
  DEFAULTS,
  ROUTER_ABI,
  applySlippage,
  artifact,
  deadlineFromEnv,
  executeConfirmation,
  expectedChainId,
  networkLabel,
  optionalAddress,
  parsePath,
  publicProvider,
  requiredEnv,
  sendProvider,
  targetMultipleX100FromEnv,
  tokenMeta,
  unlockBasisFromEnv,
  unlockTimeFromEnv,
  wallet,
} from "./common.mjs";

const confirmation = executeConfirmation();
const dryRun = process.env.EXECUTE !== confirmation;
const readProvider = publicProvider();
const writeProvider = sendProvider();
const readWallet = wallet(readProvider);
const writeWallet = wallet(writeProvider);

const [readNetwork, writeNetwork] = await Promise.all([
  readProvider.getNetwork(),
  writeProvider.getNetwork(),
]);
const chainId = expectedChainId();
if (readNetwork.chainId !== chainId || writeNetwork.chainId !== chainId) {
  throw new Error(`Expected chain ${chainId}. Got read=${readNetwork.chainId}, write=${writeNetwork.chainId}`);
}

const routerAddress = optionalAddress("UNISWAP_V2_ROUTER", DEFAULTS.router);
const router = new ethers.Contract(routerAddress, ROUTER_ABI, readProvider);
const weth = await router.WETH();

const owner = process.env.OWNER_ADDRESS
  ? ethers.getAddress(process.env.OWNER_ADDRESS)
  : readWallet.address;
if (owner.toLowerCase() !== readWallet.address.toLowerCase()) {
  throw new Error(`Owner ${owner} does not match OWNER_PRIVATE_KEY wallet ${readWallet.address}`);
}
const lockedToken = optionalAddress("LOCKED_TOKEN", DEFAULTS.lockedToken);
const quoteToken = optionalAddress("QUOTE_TOKEN", DEFAULTS.quoteToken);
const pair = optionalAddress("UNISWAP_V2_PAIR", DEFAULTS.pair);
const wethUsdtV3Pool = optionalAddress("WETH_USDT_V3_POOL", DEFAULTS.wethUsdtV3Pool);
const buyPath = process.env.BUY_PATH ? parsePath(process.env.BUY_PATH) : [weth, lockedToken];
const ethIn = ethers.parseEther(process.env.ETH_IN || "0.001");
const lockBps = Number(process.env.LOCK_BPS || "10000");
const unlockBasis = unlockBasisFromEnv();
const unlockTime = unlockTimeFromEnv();
const deadline = deadlineFromEnv();
const targetMultipleX100 = targetMultipleX100FromEnv();

const lockedMeta = await tokenMeta(lockedToken, readProvider);
const quoteMeta = await tokenMeta(quoteToken, readProvider);
const probeAmount = ethers.parseUnits(process.env.PROBE_AMOUNT || "1", lockedMeta.decimals);

const buyQuote = await router.getAmountsOut(ethIn, buyPath);
const expectedOutput = buyQuote[buyQuote.length - 1];
const minBuyOut = process.env.MIN_BUY_OUT
  ? ethers.parseUnits(process.env.MIN_BUY_OUT, lockedMeta.decimals)
  : applySlippage(expectedOutput, Number(process.env.BUY_SLIPPAGE_BPS || "500"));

const probeQuote = await router.getAmountsOut(probeAmount, [lockedToken, quoteToken]);
const expectedProbeOut = probeQuote[probeQuote.length - 1];
const minProbeQuoteOut = process.env.MIN_PROBE_QUOTE_OUT
  ? ethers.parseUnits(process.env.MIN_PROBE_QUOTE_OUT, quoteMeta.decimals)
  : applySlippage(expectedProbeOut, Number(process.env.PROBE_SLIPPAGE_BPS || "500"));

const config = {
  lockedToken,
  quoteToken,
  pair,
  buyPath,
  unlockTime,
  targetMultipleX100,
  lockBps,
  unlockBasis: unlockBasis.code,
  probeAmount,
  minBuyOut,
  minProbeQuoteOut,
  deadline,
};

const compiled = await artifact();
const readFactory = new ethers.ContractFactory(compiled.abi, compiled.bytecode, readWallet);
const deploymentTx = await readFactory.getDeployTransaction(owner, routerAddress, wethUsdtV3Pool, config, {
  value: ethIn,
});

await readProvider.call({ ...deploymentTx, from: readWallet.address });
const gasEstimate = await readWallet.estimateGas(deploymentTx);
const gasLimit = gasEstimate * BigInt(process.env.GAS_LIMIT_BPS || "12000") / 10_000n;
const feeData = await readProvider.getFeeData();
const maxFee = feeData.maxFeePerGas ?? feeData.gasPrice;
if (!maxFee) {
  throw new Error("Provider did not return maxFeePerGas or gasPrice");
}

const worstCost = ethIn + gasLimit * maxFee;
const maxTotalCost = ethers.parseEther(process.env.MAX_TOTAL_COST_ETH || "0.005");
const balance = await readProvider.getBalance(readWallet.address);
if (balance < worstCost) {
  throw new Error(`Insufficient ETH. Balance ${ethers.formatEther(balance)}, worst-case ${ethers.formatEther(worstCost)}`);
}
if (worstCost > maxTotalCost) {
  throw new Error(`Cost cap exceeded. Worst-case ${ethers.formatEther(worstCost)} ETH > cap ${ethers.formatEther(maxTotalCost)} ETH`);
}

console.log("Mode:", dryRun ? "dry-run" : "EXECUTE");
console.log("Network:", networkLabel(), `(chain ${chainId})`);
console.log("Owner:", owner);
console.log("Router:", routerAddress);
console.log("Locked token:", lockedToken, lockedMeta.symbol);
console.log("Quote token:", quoteToken, quoteMeta.symbol);
console.log("Pair:", pair);
console.log("Buy path:", buyPath.join(" -> "));
console.log("ETH in:", ethers.formatEther(ethIn));
console.log("Expected bought tokens:", ethers.formatUnits(expectedOutput, lockedMeta.decimals), lockedMeta.symbol);
console.log("Minimum bought tokens:", ethers.formatUnits(minBuyOut, lockedMeta.decimals), lockedMeta.symbol);
console.log("Lock percent bps:", lockBps);
console.log("Price-check probe:", ethers.formatUnits(probeAmount, lockedMeta.decimals), lockedMeta.symbol);
console.log("Expected probe quote:", ethers.formatUnits(expectedProbeOut, quoteMeta.decimals), quoteMeta.symbol);
console.log("Minimum probe quote:", ethers.formatUnits(minProbeQuoteOut, quoteMeta.decimals), quoteMeta.symbol);
console.log("Unlock basis:", unlockBasis.label);
console.log("Target multiple x100:", targetMultipleX100);
console.log("Unlock time:", unlockTime.toString(), `(${new Date(Number(unlockTime) * 1000).toISOString()})`);
console.log("Estimated deploy+buy+lock gas:", gasEstimate.toString());
console.log("Gas limit:", gasLimit.toString());
console.log("Worst-case total cost:", ethers.formatEther(worstCost), "ETH");

if (dryRun) {
  console.log(`Dry run complete. No transaction sent. Set EXECUTE=${confirmation} to deploy.`);
  process.exit(0);
}

const writeFactory = new ethers.ContractFactory(compiled.abi, compiled.bytecode, writeWallet);
const contract = await writeFactory.deploy(owner, routerAddress, wethUsdtV3Pool, config, {
  value: ethIn,
  gasLimit,
});
console.log("Deploy+lock tx:", contract.deploymentTransaction().hash);
await contract.waitForDeployment();
const receipt = await contract.deploymentTransaction().wait();
const lockerAddress = await contract.getAddress();

console.log("LOCKER_ADDRESS=", lockerAddress);
for (const log of receipt.logs) {
  try {
    const parsed = contract.interface.parseLog(log);
    if (parsed?.name === "EthBoughtAndLocked") {
      console.log("Lock ID:", parsed.args.lockId.toString());
      console.log("Bought amount:", parsed.args.outputAmount.toString());
      console.log("Locked amount:", parsed.args.lockedAmount.toString());
      console.log("Baseline quote amount:", parsed.args.baselineQuoteAmount.toString());
    }
  } catch {
    // Ignore router/pair logs.
  }
}
console.log("Gas used:", receipt.gasUsed.toString());
