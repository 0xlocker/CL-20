# Sepolia 2027 Locker Flow Report

Report date: 2026-05-04  
Network: Ethereum Sepolia  
Token symbol: `2027`  
Token decimals: `18`

This report documents the exact Sepolia test flow that was executed for the `2027` token, Uniswap V2 pool, CL20-style locker contract, price verification attempts, final unlock, and final manual sale. It also explains the decoded calldata and event data for both the "price not met" and "price met" verification transactions, then closes with the realized gain calculation.

No private keys or secret environment values are included here.

## Key Contracts And Addresses

| Role | Address |
| --- | --- |
| `2027` token | [`0x368a8b834464D1B28bdeB4d2437D016de4F5EA67`](https://sepolia.etherscan.io/address/0x368a8b834464D1B28bdeB4d2437D016de4F5EA67) |
| Locker contract | [`0x727A36984f5382FFb53A18Af04a898C074850bF2`](https://sepolia.etherscan.io/address/0x727A36984f5382FFb53A18Af04a898C074850bF2) |
| Uniswap V2 pair | [`0xD7850331ad7090C7c9bD2883e9b42945C13Dfa4f`](https://sepolia.etherscan.io/address/0xD7850331ad7090C7c9bD2883e9b42945C13Dfa4f) |
| Sepolia WETH | [`0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9`](https://sepolia.etherscan.io/address/0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9) |
| Uniswap V2 router | [`0xC532a74256D3Db42D0Bf7a0400fEFDbad7694008`](https://sepolia.etherscan.io/address/0xC532a74256D3Db42D0Bf7a0400fEFDbad7694008) |
| Uniswap V2 factory | [`0x7E0987E5b3a30e3f2828572Bb659A548460a3003`](https://sepolia.etherscan.io/address/0x7E0987E5b3a30e3f2828572Bb659A548460a3003) |

## Wallet Roles

| Wallet role in this report | Address | What it did |
| --- | --- | --- |
| LP/deployer wallet | [`0x6871FABb7a49543Ad2EC77799d322a3780BEfEB6`](https://sepolia.etherscan.io/address/0x6871FABb7a49543Ad2EC77799d322a3780BEfEB6) | Deployed the token, seeded the V2 pool, and still holds the LP tokens. |
| Buyer1 / locker owner | [`0x11CD7342fec216c6b5892Da0AA84908a7334dE1b`](https://sepolia.etherscan.io/address/0x11CD7342fec216c6b5892Da0AA84908a7334dE1b) | Deployed the locker, funded the locked buy, bought probe tokens, attempted unlock before target, unlocked after target, then sold all unlocked tokens. |
| Buyer2 / price pusher | [`0x35E1b8f4d2d79B165168eA57c7fA5Ec28785a6e9`](https://sepolia.etherscan.io/address/0x35E1b8f4d2d79B165168eA57c7fA5Ec28785a6e9) | Made the large standard Uniswap buy that pushed the pool price above the locker target. |

Important naming note: the final on-chain run used the LP/deployer wallet for token and pool creation, Buyer1 as the locker owner, and Buyer2 as the later price-pushing buyer.

## Executive Summary

1. The LP/deployer wallet deployed the Sepolia `2027` ERC-20 token with a total supply of `1,000,000,000 2027`.
2. The LP/deployer wallet created and seeded the Uniswap V2 pool with `115,000 2027` and `0.035 ETH`.
3. Buyer1 deployed the locker contract and sent `0.001 ETH` into its constructor flow.
4. The locker bought `3185.12653832263799761 2027`, immediately sold `1 2027` as a baseline probe, and locked the remaining `3184.12653832263799761 2027`.
5. The baseline probe output was `0.000000320992000972 WETH`.
6. The configured target was `5x`, stored as `targetMultipleX100 = 500`.
7. The target quote was therefore `0.00000160496000486 WETH` for a future `1 2027` sell probe.
8. Buyer1 manually bought `2 2027`, then used `1 2027` to attempt `verifyAndWithdraw`.
9. The first verify sold `1 2027` for `0.000000320997768403 WETH`, which was below the target, so it emitted `unlocked = false` and did not withdraw.
10. Buyer2 then made a normal Uniswap buy with `0.045 ETH`, receiving `62036.407071287937707557 2027`.
11. Buyer1 approved another `1 2027` and called `verifyAndWithdraw` again.
12. The final verify sold `1 2027` for `0.000001622295588531 WETH`, which exceeded the target, so it emitted `unlocked = true` and withdrew the locked `3184.12653832263799761 2027` to Buyer1.
13. Buyer1 then sold all unlocked `2027` tokens for `0.004855821508137639 ETH`.
14. The price target was hit at the marginal one-token probe level: `5.054006279341871x` the baseline probe price.
15. Buyer1 did not realize a full 5x sale on the whole unlocked position, because selling the full position moved the shallow AMM price against the seller. Buyer1's net gain after gas on the full token flow was approximately `385.1255540499267%`.

## Transaction Timeline

### 1. Token Deployment

Transaction: [`0xf676ee5ad207f50911b8deed5726046725ed779dff3778c27f9ffa0302b1f637`](https://sepolia.etherscan.io/tx/0xf676ee5ad207f50911b8deed5726046725ed779dff3778c27f9ffa0302b1f637)  
Block: `10790351`  
Timestamp: `2026-05-04T20:09:36.000Z`  
From: LP/deployer wallet `0x6871FABb7a49543Ad2EC77799d322a3780BEfEB6`  
Created contract: `0x368a8b834464D1B28bdeB4d2437D016de4F5EA67`  
Gas used: `952096`  
Gas cost: `0.000000952136940128 ETH`

What happened:

- The `Token2027` ERC-20 contract was deployed.
- The deployment minted `1,000,000,000 2027` to the LP/deployer wallet.
- The token was later verified on Sepolia Etherscan.

Relevant transfer:

| From | To | Amount |
| --- | --- | --- |
| `0x0000000000000000000000000000000000000000` | LP/deployer wallet | `1,000,000,000 2027` |

### 2. Token Approval For Initial Liquidity

Transaction: [`0x34e3a424a9f1b52947640185991e2794abc2a0dbe812a1740d19e21e1aaea8eb`](https://sepolia.etherscan.io/tx/0x34e3a424a9f1b52947640185991e2794abc2a0dbe812a1740d19e21e1aaea8eb)  
Block: `10790484`  
Timestamp: `2026-05-04T20:39:00.000Z`  
From: LP/deployer wallet  
To: `2027` token contract  
Gas used: `46940`  
Gas cost: `0.0000000469409388 ETH`

Decoded function:

```text
approve(
  spender = 0xC532a74256D3Db42D0Bf7a0400fEFDbad7694008,
  amount  = 115000000000000000000000
)
```

Human-readable amount:

```text
115,000 2027
```

What happened:

- The LP/deployer wallet approved the Uniswap V2 router to transfer exactly `115,000 2027`.

### 3. Initial Uniswap V2 Pool Creation And Liquidity Add

Transaction: [`0x700452916423b7c806b24f3f4ba46881ade45ad748fb7bc9ffa88c693cb1a0c1`](https://sepolia.etherscan.io/tx/0x700452916423b7c806b24f3f4ba46881ade45ad748fb7bc9ffa88c693cb1a0c1)  
Block: `10790485`  
Timestamp: `2026-05-04T20:39:12.000Z`  
From: LP/deployer wallet  
To: Uniswap V2 router  
ETH value sent: `0.035 ETH`  
Gas used: `2297192`  
Gas cost: `0.00000229723794384 ETH`

Decoded function:

```text
addLiquidityETH(
  token              = 0x368a8b834464D1B28bdeB4d2437D016de4F5EA67,
  amountTokenDesired = 115000000000000000000000,
  amountTokenMin     = 115000000000000000000000,
  amountETHMin       = 35000000000000000,
  to                 = 0x6871FABb7a49543Ad2EC77799d322a3780BEfEB6,
  deadline           = 1777928340
)
```

Human-readable parameters:

| Field | Amount |
| --- | ---: |
| `amountTokenDesired` | `115,000 2027` |
| `amountTokenMin` | `115,000 2027` |
| `amountETHMin` | `0.035 ETH` |
| Deadline | `2026-05-04T20:59:00.000Z` |

What happened:

- The router wrapped `0.035 ETH` into WETH.
- The pair was seeded with `115,000 2027` and `0.035 WETH`.
- The LP/deployer wallet received `63.4428877022476009` LP tokens.
- The Uniswap V2 pair total supply became `63.4428877022476019` LP tokens, including the usual `0.000000000000001` minimum liquidity sent to the zero address.

Initial pair reserves after liquidity:

| Reserve | Amount |
| --- | ---: |
| `2027` | `115,000` |
| WETH | `0.035` |

### 4. Buyer1 Locker Deployment, Baseline Probe, And Lock Creation

Transaction: [`0x3298fbe9517f9219ffbfe0af439bd62fa548cc07413181c60c6eb8bdaf3bcf70`](https://sepolia.etherscan.io/tx/0x3298fbe9517f9219ffbfe0af439bd62fa548cc07413181c60c6eb8bdaf3bcf70)  
Block: `10790537`  
Timestamp: `2026-05-04T20:50:48.000Z`  
From: Buyer1 / locker owner  
Created contract: `0x727A36984f5382FFb53A18Af04a898C074850bF2`  
ETH value sent: `0.001 ETH`  
Gas used: `2945146`  
Gas cost: `0.000002945199012628 ETH`

Configuration used:

| Config field | Value |
| --- | --- |
| Owner | `0x11CD7342fec216c6b5892Da0AA84908a7334dE1b` |
| Locked token | `0x368a8b834464D1B28bdeB4d2437D016de4F5EA67` |
| Quote token | Sepolia WETH `0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9` |
| Pair | `0xD7850331ad7090C7c9bD2883e9b42945C13Dfa4f` |
| ETH in | `0.001 ETH` |
| Lock BPS | `10000`, meaning 100% of bought tokens were allocated to the lock before the probe slice was removed |
| Probe amount | `1 2027` |
| Unlock basis | `0`, meaning quote-token/WETH basis |
| Target multiple | `500`, meaning 5.00x |
| Fallback unlock time | `2027-05-04T20:50:33.000Z` |

What happened inside the deployment transaction:

1. The locker contract was created.
2. It used `0.001 ETH` to buy `2027` through the Uniswap V2 router.
3. That buy produced `3185.12653832263799761 2027`.
4. The contract immediately sold `1 2027` back into WETH as the baseline probe.
5. The baseline probe output was `0.000000320992000972 WETH`.
6. The remaining `3184.12653832263799761 2027` was locked in lock ID `0`.
7. The WETH from the baseline probe was forwarded to Buyer1.

Relevant swap logs:

| Action | Token in | Token out |
| --- | ---: | ---: |
| Initial locker buy | `0.001 WETH` | `3185.12653832263799761 2027` |
| Baseline probe sell | `1 2027` | `0.000000320992000972 WETH` |

Decoded `LockCreated` event:

| Field | Raw value | Human-readable |
| --- | ---: | --- |
| `lockId` | `0` | Lock ID `0` |
| `owner` | `0x11CD7342fec216c6b5892Da0AA84908a7334dE1b` | Buyer1 |
| `lockedToken` | `0x368a8b834464D1B28bdeB4d2437D016de4F5EA67` | `2027` |
| `quoteToken` | `0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9` | WETH |
| `pair` | `0xD7850331ad7090C7c9bD2883e9b42945C13Dfa4f` | V2 pair |
| `lockedAmount` | `3184126538322637997610` | `3184.12653832263799761 2027` |
| `probeAmount` | `1000000000000000000` | `1 2027` |
| `baselineQuoteAmount` | `320992000972` | `0.000000320992000972 WETH` |
| `unlockBasis` | `0` | WETH quote-token basis |
| `baselineUnlockValue` | `320992000972` | `0.000000320992000972 WETH` |
| `targetUnlockValue` | `1604960004860` | `0.00000160496000486 WETH` |
| `unlockTime` | `1809463833` | `2027-05-04T20:50:33.000Z` |
| `targetMultipleX100` | `500` | `5.00x` |

Decoded `EthBoughtAndLocked` event:

| Field | Raw value | Human-readable |
| --- | ---: | --- |
| `ethSpent` | `1000000000000000` | `0.001 ETH` |
| `outputAmount` | `3185126538322637997610` | `3185.12653832263799761 2027` |
| `lockedAmount` | `3184126538322637997610` | `3184.12653832263799761 2027` |
| `lockBps` | `10000` | 100% allocation |
| `baselineQuoteAmount` | `320992000972` | `0.000000320992000972 WETH` |

### 5. Buyer1 Manual Probe Token Purchase

Transaction: [`0x80ee7dc63b6b5d48ce602fda8a8f39a3eb88a21c17bbe974b0896fed2cb79420`](https://sepolia.etherscan.io/tx/0x80ee7dc63b6b5d48ce602fda8a8f39a3eb88a21c17bbe974b0896fed2cb79420)  
Block: `10790595`  
Timestamp: `2026-05-04T21:04:00.000Z`  
From: Buyer1  
To: Uniswap V2 router  
ETH value sent: `0.00000067815203953 ETH`  
Actual WETH used by swap: `0.000000645859085267 WETH`  
Gas used: `127783`  
Gas cost: `0.000000127784916745 ETH`

Decoded function:

```text
swapETHForExactTokens(
  amountOut = 2000000000000000000,
  path      = [
    0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9,
    0x368a8b834464D1B28bdeB4d2437D016de4F5EA67
  ],
  to        = 0x11CD7342fec216c6b5892Da0AA84908a7334dE1b,
  deadline  = 1777928806
)
```

Human-readable:

- Buyer1 requested exactly `2 2027`.
- The router used `0.000000645859085267 WETH`.
- The excess ETH from the transaction value was refunded by the router.
- Buyer1 now held `2 2027` for two future sell probes.

Relevant swap log:

| Token in | Token out | Recipient |
| ---: | ---: | --- |
| `0.000000645859085267 WETH` | `2 2027` | Buyer1 |

### 6. Buyer1 Approval For First Verify Probe

Transaction: [`0x5c5772682c1d2554e1a9e141e0fc2bc1c6b5ec380e2c475a64936498a252e256`](https://sepolia.etherscan.io/tx/0x5c5772682c1d2554e1a9e141e0fc2bc1c6b5ec380e2c475a64936498a252e256)  
Block: `10790596`  
Timestamp: `2026-05-04T21:04:12.000Z`  
From: Buyer1  
To: `2027` token contract  
Gas used: `46928`  
Gas cost: `0.00000004692870392 ETH`

Decoded function:

```text
approve(
  spender = 0x727A36984f5382FFb53A18Af04a898C074850bF2,
  amount  = 1000000000000000000
)
```

Human-readable:

- Buyer1 approved the locker to pull exactly `1 2027` for the first verification probe.

### 7. First Verify And Withdraw Attempt: Price Not Met

Transaction: [`0x527d9a8a4e0ee2d6e49dc79035988aebaee310b2001c1aa371c63201ca7bf6f4`](https://sepolia.etherscan.io/tx/0x527d9a8a4e0ee2d6e49dc79035988aebaee310b2001c1aa371c63201ca7bf6f4)  
Block: `10790597`  
Timestamp: `2026-05-04T21:04:24.000Z`  
From: Buyer1  
To: locker contract  
ETH value sent: `0`  
Gas used: `177080`  
Gas cost: `0.0000001770826562 ETH`  
Status: success

This transaction succeeded, but it did not unlock. That distinction matters. The contract does not revert when the price is below target; `verifyAndWithdraw` returns `(false, currentQuoteAmount)`, emits `LockVerified(... unlocked = false)`, and leaves the lock in place.

#### Function Called

Selector:

```text
0x8741c097
```

Decoded signature:

```text
verifyAndWithdraw(uint256 lockId, uint256 minQuoteOut, uint256 deadline)
```

Full calldata:

```text
0x8741c097
0000000000000000000000000000000000000000000000000000000000000000
00000000000000000000000000000000000000000000000000000046ffa8aba3
0000000000000000000000000000000000000000000000000000000069f90a66
```

Decoded calldata words:

| Calldata section | Hex | Decoded | Meaning |
| --- | --- | ---: | --- |
| Selector | `0x8741c097` | `verifyAndWithdraw(uint256,uint256,uint256)` | Calls the combined verify plus withdraw path. |
| Word 1 | `0x0000000000000000000000000000000000000000000000000000000000000000` | `0` | `lockId = 0`. |
| Word 2 | `0x00000000000000000000000000000000000000000000000000000046ffa8aba3` | `304936954787` | `minQuoteOut = 0.000000304936954787 WETH`. This is slippage protection for the probe swap, not the unlock target. |
| Word 3 | `0x0000000000000000000000000000000000000000000000000000000069f90a66` | `1777928806` | Deadline `2026-05-04T21:06:46.000Z`. |

#### What The Contract Did

1. Pulled `1 2027` from Buyer1 into the locker.
2. Approved the Uniswap V2 router to spend that `1 2027`.
3. Sold `1 2027` through the pair for WETH.
4. Received `0.000000320997768403 WETH`.
5. Compared that output against the target of `0.00000160496000486 WETH`.
6. Since `0.000000320997768403 < 0.00000160496000486`, it emitted `unlocked = false`.
7. It returned the WETH probe output to Buyer1.
8. It did not withdraw the locked `2027`.

Relevant token movements:

| Movement | Amount |
| --- | ---: |
| Buyer1 -> locker | `1 2027` |
| Locker -> pair | `1 2027` |
| Pair -> locker | `0.000000320997768403 WETH` |
| Locker -> Buyer1 | `0.000000320997768403 WETH` |

Relevant Uniswap V2 `Swap` event:

| Field | Raw value | Human-readable |
| --- | ---: | --- |
| `amount0In` | `1000000000000000000` | `1 2027` |
| `amount1In` | `0` | `0 WETH` |
| `amount0Out` | `0` | `0 2027` |
| `amount1Out` | `320997768403` | `0.000000320997768403 WETH` |
| `to` | `0x727A36984f5382FFb53A18Af04a898C074850bF2` | Locker |

#### Decoded `LockVerified` Event: Price Not Met

Event signature:

```text
LockVerified(uint256 indexed lockId, uint256 currentQuoteAmount, uint8 unlockBasis, uint256 currentUnlockValue, uint256 targetUnlockValue, bool unlocked)
```

Topic 0:

```text
0xdeaf1c8e3d6374d94a6faf57d863bf3e51de3ced3d0c4f22f7f50f72d1b8f914
```

Topic 1:

```text
0x0000000000000000000000000000000000000000000000000000000000000000
```

Topic 1 is the indexed `lockId`, so this event is for lock `0`.

Raw event data:

```text
0x
0000000000000000000000000000000000000000000000000000004abcf53cd3
0000000000000000000000000000000000000000000000000000000000000000
0000000000000000000000000000000000000000000000000000004abcf53cd3
00000000000000000000000000000000000000000000000000000175af122afc
0000000000000000000000000000000000000000000000000000000000000000
```

Decoded event data:

| Event word | Hex | Decoded | Human-readable |
| --- | --- | ---: | --- |
| Word 1 | `0x4abcf53cd3` | `320997768403` | `currentQuoteAmount = 0.000000320997768403 WETH` |
| Word 2 | `0x0` | `0` | `unlockBasis = 0`, meaning WETH quote-token basis |
| Word 3 | `0x4abcf53cd3` | `320997768403` | `currentUnlockValue = 0.000000320997768403 WETH` |
| Word 4 | `0x175af122afc` | `1604960004860` | `targetUnlockValue = 0.00000160496000486 WETH` |
| Word 5 | `0x0` | `false` | Price target was not met |

Resulting lock state:

| Field | Value |
| --- | --- |
| `priceUnlocked` | `false` |
| `withdrawn` | `false` |
| Buyer1 remaining token balance after probe | `1 2027` |

### 8. Buyer2 Standard Uniswap Buy: Price Push

Transaction: [`0xc8de20c28a039b233e4534ebc854f775fb1e465d594942d2136f3668d24611ce`](https://sepolia.etherscan.io/tx/0xc8de20c28a039b233e4534ebc854f775fb1e465d594942d2136f3668d24611ce)  
Block: `10790618`  
Timestamp: `2026-05-04T21:08:36.000Z`  
From: Buyer2  
To: Uniswap V2 router  
ETH value sent: `0.045 ETH`  
Gas used: `120410`  
Gas cost: `0.00000012041180615 ETH`

Decoded function:

```text
swapExactETHForTokens(
  amountOutMin = 58934586717723540822179,
  path         = [
    0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9,
    0x368a8b834464D1B28bdeB4d2437D016de4F5EA67
  ],
  to           = 0x35E1b8f4d2d79B165168eA57c7fA5Ec28785a6e9,
  deadline     = 1777929085
)
```

Human-readable:

| Field | Amount |
| --- | ---: |
| ETH in | `0.045 ETH` |
| `amountOutMin` | `58934.586717723540822179 2027` |
| Actual `2027` received | `62036.407071287937707557 2027` |
| Deadline | `2026-05-04T21:11:25.000Z` |

Relevant Uniswap V2 `Swap` event:

| Field | Raw value | Human-readable |
| --- | ---: | --- |
| `amount0In` | `0` | `0 2027` |
| `amount1In` | `45000000000000000` | `0.045 WETH` |
| `amount0Out` | `62036407071287937707557` | `62036.407071287937707557 2027` |
| `amount1Out` | `0` | `0 WETH` |
| `to` | `0x35E1b8f4d2d79B165168eA57c7fA5Ec28785a6e9` | Buyer2 |

Pair reserves after Buyer2's buy:

| Reserve | Amount |
| --- | ---: |
| `2027` | `49778.466390389424294833` |
| WETH | `0.081000003869315892` |

Why this mattered:

- The locker does not check an oracle.
- It checks live executable pool price by selling exactly `1 2027`.
- After Buyer2's `0.045 ETH` buy, the expected sell-probe output rose above the stored target.
- The observed post-buy verification quote was `0.000001622295588531 WETH`, above the target `0.00000160496000486 WETH`.

### 9. Buyer1 Approval For Final Verify Probe

Transaction: [`0x7d55d6237edf344aea9d4d914f9726d3b8141e263d3d62475dfacfe478286820`](https://sepolia.etherscan.io/tx/0x7d55d6237edf344aea9d4d914f9726d3b8141e263d3d62475dfacfe478286820)  
Block: `10790627`  
Timestamp: `2026-05-04T21:10:36.000Z`  
From: Buyer1  
To: `2027` token contract  
Gas used: `46928`  
Gas cost: `0.000000046928750848 ETH`

Decoded function:

```text
approve(
  spender = 0x727A36984f5382FFb53A18Af04a898C074850bF2,
  amount  = 1000000000000000000
)
```

Human-readable:

- Buyer1 approved the locker to pull the remaining `1 2027` probe token.

### 10. Final Verify And Withdraw: Price Met

Transaction: [`0x6a417d1b5051d90cc127318c5cf34e8427b7e7e4678eb1e47605173f64530685`](https://sepolia.etherscan.io/tx/0x6a417d1b5051d90cc127318c5cf34e8427b7e7e4678eb1e47605173f64530685)  
Block: `10790628`  
Timestamp: `2026-05-04T21:10:48.000Z`  
From: Buyer1  
To: locker contract  
ETH value sent: `0`  
Gas used: `193714`  
Gas cost: `0.000000193717099424 ETH`  
Status: success

This transaction both verified that the target had been reached and withdrew the locked tokens to Buyer1.

#### Function Called

Selector:

```text
0x8741c097
```

Decoded signature:

```text
verifyAndWithdraw(uint256 lockId, uint256 minQuoteOut, uint256 deadline)
```

Full calldata:

```text
0x8741c097
0000000000000000000000000000000000000000000000000000000000000000
00000000000000000000000000000000000000000000000000000166d588df90
0000000000000000000000000000000000000000000000000000000069f90bf4
```

Decoded calldata words:

| Calldata section | Hex | Decoded | Meaning |
| --- | --- | ---: | --- |
| Selector | `0x8741c097` | `verifyAndWithdraw(uint256,uint256,uint256)` | Calls the combined verify plus withdraw path. |
| Word 1 | `0x0000000000000000000000000000000000000000000000000000000000000000` | `0` | `lockId = 0`. |
| Word 2 | `0x00000000000000000000000000000000000000000000000000000166d588df90` | `1541180809104` | `minQuoteOut = 0.000001541180809104 WETH`. This protected the sell probe from excessive slippage. |
| Word 3 | `0x0000000000000000000000000000000000000000000000000000000069f90bf4` | `1777929204` | Deadline `2026-05-04T21:13:24.000Z`. |

#### What The Contract Did

1. Pulled `1 2027` from Buyer1 into the locker.
2. Approved the Uniswap V2 router to spend that `1 2027`.
3. Sold `1 2027` through the pair for WETH.
4. Received `0.000001622295588531 WETH`.
5. Compared that output against the target of `0.00000160496000486 WETH`.
6. Since `0.000001622295588531 >= 0.00000160496000486`, it set `priceUnlocked = true`.
7. It emitted `LockVerified(... unlocked = true)`.
8. It transferred the probe WETH output to Buyer1.
9. It withdrew the locked `3184.12653832263799761 2027` to Buyer1.
10. It emitted `Withdrawn(lockId = 0, owner = Buyer1, amount = 3184.12653832263799761 2027)`.

Relevant token movements:

| Movement | Amount |
| --- | ---: |
| Buyer1 -> locker | `1 2027` |
| Locker -> pair | `1 2027` |
| Pair -> locker | `0.000001622295588531 WETH` |
| Locker -> Buyer1 | `0.000001622295588531 WETH` |
| Locker -> Buyer1 | `3184.12653832263799761 2027` |

Relevant Uniswap V2 `Swap` event:

| Field | Raw value | Human-readable |
| --- | ---: | --- |
| `amount0In` | `1000000000000000000` | `1 2027` |
| `amount1In` | `0` | `0 WETH` |
| `amount0Out` | `0` | `0 2027` |
| `amount1Out` | `1622295588531` | `0.000001622295588531 WETH` |
| `to` | `0x727A36984f5382FFb53A18Af04a898C074850bF2` | Locker |

#### Decoded `LockVerified` Event: Price Met

Event signature:

```text
LockVerified(uint256 indexed lockId, uint256 currentQuoteAmount, uint8 unlockBasis, uint256 currentUnlockValue, uint256 targetUnlockValue, bool unlocked)
```

Topic 0:

```text
0xdeaf1c8e3d6374d94a6faf57d863bf3e51de3ced3d0c4f22f7f50f72d1b8f914
```

Topic 1:

```text
0x0000000000000000000000000000000000000000000000000000000000000000
```

Topic 1 is the indexed `lockId`, so this event is for lock `0`.

Raw event data:

```text
0x
00000000000000000000000000000000000000000000000000000179b85a2eb3
0000000000000000000000000000000000000000000000000000000000000000
00000000000000000000000000000000000000000000000000000179b85a2eb3
00000000000000000000000000000000000000000000000000000175af122afc
0000000000000000000000000000000000000000000000000000000000000001
```

Decoded event data:

| Event word | Hex | Decoded | Human-readable |
| --- | --- | ---: | --- |
| Word 1 | `0x179b85a2eb3` | `1622295588531` | `currentQuoteAmount = 0.000001622295588531 WETH` |
| Word 2 | `0x0` | `0` | `unlockBasis = 0`, meaning WETH quote-token basis |
| Word 3 | `0x179b85a2eb3` | `1622295588531` | `currentUnlockValue = 0.000001622295588531 WETH` |
| Word 4 | `0x175af122afc` | `1604960004860` | `targetUnlockValue = 0.00000160496000486 WETH` |
| Word 5 | `0x1` | `true` | Price target was met |

Decoded `Withdrawn` event:

| Field | Raw value | Human-readable |
| --- | ---: | --- |
| `lockId` | `0` | Lock ID `0` |
| `owner` | `0x11CD7342fec216c6b5892Da0AA84908a7334dE1b` | Buyer1 |
| `amount` | `3184126538322637997610` | `3184.12653832263799761 2027` |

Resulting lock state:

| Field | Value |
| --- | --- |
| `priceUnlocked` | `true` |
| `withdrawn` | `true` |
| `lastQuoteAmount` | `0.000001622295588531 WETH` |
| `lastUnlockValue` | `0.000001622295588531 WETH` |
| Locker `2027` balance after withdrawal | `0` |
| Locker WETH balance after withdrawal | `0` |

### 11. Buyer1 Approval For Manual Full Sell

Transaction: [`0x624ad2a1fb697931e585163e26f4ee3f29827a8b0660d1da5ba98aaf60e2f441`](https://sepolia.etherscan.io/tx/0x624ad2a1fb697931e585163e26f4ee3f29827a8b0660d1da5ba98aaf60e2f441)  
Block: `10790642`  
Timestamp: `2026-05-04T21:13:36.000Z`  
From: Buyer1  
To: `2027` token contract  
Gas used: `46952`  
Gas cost: `0.00000004695270428 ETH`

Decoded function:

```text
approve(
  spender = 0xC532a74256D3Db42D0Bf7a0400fEFDbad7694008,
  amount  = 3184126538322637997610
)
```

Human-readable:

- Buyer1 approved the Uniswap V2 router to spend exactly `3184.12653832263799761 2027`.

### 12. Buyer1 Manual Sale Of All Original Wallet Tokens

Transaction: [`0xf50ec4fbc9e4262702922c509f977b61114aac4b541376770d9ab6678375467b`](https://sepolia.etherscan.io/tx/0xf50ec4fbc9e4262702922c509f977b61114aac4b541376770d9ab6678375467b)  
Block: `10790643`  
Timestamp: `2026-05-04T21:13:48.000Z`  
From: Buyer1  
To: Uniswap V2 router  
ETH value sent: `0`  
Gas used: `112430`  
Gas cost: `0.00000011243168645 ETH`

Decoded function:

```text
swapExactTokensForETH(
  amountIn     = 3184126538322637997610,
  amountOutMin = 4613030432730757,
  path         = [
    0x368a8b834464D1B28bdeB4d2437D016de4F5EA67,
    0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9
  ],
  to           = 0x11CD7342fec216c6b5892Da0AA84908a7334dE1b,
  deadline     = 1777929390
)
```

Human-readable:

| Field | Amount |
| --- | ---: |
| `amountIn` | `3184.12653832263799761 2027` |
| `amountOutMin` | `0.004613030432730757 ETH` |
| Actual gross output | `0.004855821508137639 ETH` |
| Deadline | `2026-05-04T21:16:30.000Z` |

Relevant Uniswap V2 `Swap` event:

| Field | Raw value | Human-readable |
| --- | ---: | --- |
| `amount0In` | `3184126538322637997610` | `3184.12653832263799761 2027` |
| `amount1In` | `0` | `0 WETH` |
| `amount0Out` | `0` | `0 2027` |
| `amount1Out` | `4855821508137639` | `0.004855821508137639 WETH` |
| `to` | `0xC532a74256D3Db42D0Bf7a0400fEFDbad7694008` | Router, then unwrapped to ETH for Buyer1 |

What happened:

- Buyer1 sold the full unlocked `3184.12653832263799761 2027` position.
- The pair sent `0.004855821508137639 WETH` to the router.
- The router unwrapped WETH and sent ETH to Buyer1.
- Buyer1's final `2027` balance became `0`.
- Buyer1's final router allowance became `0`.

Final pair reserves after this sale:

| Reserve | Amount |
| --- | ---: |
| `2027` | `52963.592928712062292443` |
| WETH | `0.076142560065589722` |

## Locker Logic Explained

The packaged locker source is named `MinimalConvictionLocker`. The important behavior is that the locker verifies price by selling a fixed number of tokens into the pool, not by buying tokens from the pool.

The lock struct stores:

| Field | Meaning |
| --- | --- |
| `lockedToken` | The token being locked, here `2027`. |
| `quoteToken` | The token used to measure price, here WETH. |
| `pair` | The Uniswap V2 pair to use for the sell probe. |
| `lockedAmount` | The amount of `2027` held under the lock. |
| `probeAmount` | The amount of `2027` sold each time price is measured. Here it is exactly `1 2027`. |
| `baselineQuoteAmount` | WETH output from the initial baseline sell probe. |
| `lastQuoteAmount` | WETH output from the latest verification sell probe. |
| `baselineUnlockValue` | Baseline value after applying unlock basis. Because unlock basis is WETH, this equals `baselineQuoteAmount`. |
| `lastUnlockValue` | Latest value after applying unlock basis. Because unlock basis is WETH, this equals `lastQuoteAmount`. |
| `targetMultipleX100` | Target multiple, scaled by 100. `500` means `5.00x`. |
| `unlockBasis` | `0` means quote-token basis, so WETH here. |
| `priceUnlocked` | Whether the price target has been reached. |
| `withdrawn` | Whether the locked tokens have already been withdrawn. |

The target formula is:

```text
targetUnlockValue = ceil(baselineUnlockValue * targetMultipleX100 / 100)
```

For this lock:

```text
baselineUnlockValue = 320992000972 wei WETH
targetMultipleX100  = 500

targetUnlockValue = ceil(320992000972 * 500 / 100)
                  = 1604960004860 wei WETH
                  = 0.00000160496000486 WETH
```

That means the lock would only unlock if a later `1 2027` sell probe returned at least `0.00000160496000486 WETH`.

Why `500`, not `400`:

- `targetMultipleX100 = 500` means `5.00x`.
- If using a percent-increase input instead, `400%` increase means final price is `5x` the starting price.
- Likewise, a `100%` increase means `2x`.
- In this run, the actual stored value was `500`, so the lock was checking for `5x` directly.

## Price Target Analysis

Baseline:

```text
1 2027 sold for 0.000000320992000972 WETH
```

Target:

```text
5x target = 0.00000160496000486 WETH
```

First verify:

```text
1 2027 sold for 0.000000320997768403 WETH
```

Comparison:

```text
0.000000320997768403 < 0.00000160496000486
```

Result:

```text
Price not met.
Lock stayed locked.
```

Final verify:

```text
1 2027 sold for 0.000001622295588531 WETH
```

Comparison:

```text
0.000001622295588531 >= 0.00000160496000486
```

Result:

```text
Price met.
Lock unlocked.
Locked 2027 withdrawn to Buyer1.
```

Actual final probe multiple:

```text
0.000001622295588531 / 0.000000320992000972
= 5.054006279341871x
```

Actual increase over baseline:

```text
(5.054006279341871 - 1) * 100
= 405.40062793418707%
```

The pool price trigger was therefore hit. It was not merely close; it cleared the 5x target by a small margin.

## Final Wallet States

These were the final observed balances after Buyer1 sold all unlocked `2027`.

### LP/deployer Wallet

Address: `0x6871FABb7a49543Ad2EC77799d322a3780BEfEB6`

| Asset | Final balance |
| --- | ---: |
| ETH | `0.014996703684177232` |
| `2027` | `999885000` |
| Uniswap V2 LP tokens | `63.4428877022476009` |

### Buyer1 / Locker Owner

Address: `0x11CD7342fec216c6b5892Da0AA84908a7334dE1b`

| Asset | Final balance |
| --- | ---: |
| ETH | `0.053851478623521877` |
| `2027` | `0` |
| WETH | `0.000002264285357906` |
| Router allowance for `2027` | `0` |

The final WETH balance came from the three one-token sell probes:

| Probe | WETH output |
| --- | ---: |
| Baseline deployment probe | `0.000000320992000972 WETH` |
| First verify, price not met | `0.000000320997768403 WETH` |
| Final verify, price met | `0.000001622295588531 WETH` |
| Total | `0.000002264285357906 WETH` |

### Buyer2 / Price Pusher

Address: `0x35E1b8f4d2d79B165168eA57c7fA5Ec28785a6e9`

| Asset | Final balance |
| --- | ---: |
| ETH | `0.00499987958819385` |
| `2027` | `62036.407071287937707557` |
| WETH | `0` |

### Locker Contract

Address: `0x727A36984f5382FFb53A18Af04a898C074850bF2`

| Asset | Final balance |
| --- | ---: |
| ETH | `0` |
| `2027` | `0` |
| WETH | `0` |

Lock ID `0` final state:

| Field | Value |
| --- | --- |
| `priceUnlocked` | `true` |
| `withdrawn` | `true` |
| `lockedAmount` | `3184.12653832263799761 2027` |
| `baselineQuoteAmount` | `0.000000320992000972 WETH` |
| `lastQuoteAmount` | `0.000001622295588531 WETH` |
| `targetUnlockValue` | `0.00000160496000486 WETH` |

### Uniswap V2 Pair

Address: `0xD7850331ad7090C7c9bD2883e9b42945C13Dfa4f`

| Asset | Final reserve |
| --- | ---: |
| `2027` | `52963.592928712062292443` |
| WETH | `0.076142560065589722` |
| LP total supply | `63.4428877022476019` |

## Buyer1 Gain Calculation

There are two useful ways to describe the gain:

1. The locked-position sale gain, which only looks at the locked tokens that were sold after unlock.
2. The all-token-flow gain, which includes Buyer1's `0.001 ETH` locker buy, the manual `2 2027` probe-token purchase, the WETH received from probes, the final token sale, and gas.

### Locked-Position Gross Gain

The locker spent `0.001 ETH` and bought:

```text
3185.12653832263799761 2027
```

Of that, `1 2027` was immediately sold as the baseline probe. The amount actually locked was:

```text
3184.12653832263799761 2027
```

Pro-rata cost basis of the locked amount:

```text
0.001 ETH * 3184.12653832263799761 / 3185.12653832263799761
= 0.000999686040730888 ETH
```

Final sale of locked tokens:

```text
3184.12653832263799761 2027 sold for 0.004855821508137639 ETH
```

Gross profit on locked amount:

```text
0.004855821508137639 - 0.000999686040730888
= 0.003856135467406751 ETH
```

Gross multiple:

```text
0.004855821508137639 / 0.000999686040730888
= 4.8573465170999715x
```

Gross percent gain:

```text
(4.8573465170999715 - 1) * 100
= 385.73465170999714%
```

### All-Token-Flow Gross Gain Before Gas

Buyer1 token acquisition costs:

| Item | ETH-equivalent cost |
| --- | ---: |
| Locker buy input | `0.001 ETH` |
| Manual `2 2027` probe-token buy | `0.000000645859085267 ETH` |
| Total token acquisition cost | `0.001000645859085267 ETH` |

Buyer1 token-flow returns before gas:

| Item | ETH-equivalent return |
| --- | ---: |
| Final sale of unlocked tokens | `0.004855821508137639 ETH` |
| WETH from all three one-token probes | `0.000002264285357906 WETH` |
| Total ETH-equivalent return | `0.004858085793495545 ETH` |

Gross profit before gas:

```text
0.004858085793495545 - 0.001000645859085267
= 0.003857439934410278 ETH
```

Gross multiple before gas:

```text
0.004858085793495545 / 0.001000645859085267
= 4.854950179813393x
```

Gross percent gain before gas:

```text
(4.854950179813393 - 1) * 100
= 385.4950179813394%
```

### Buyer1 Gas Costs

Buyer1 paid gas for the locker deployment, manual probe buy, approvals, verification transactions, and final sale.

| Transaction | Gas cost |
| --- | ---: |
| Locker deploy and lock | `0.000002945199012628 ETH` |
| Buy `2 2027` probe tokens | `0.000000127784916745 ETH` |
| Approve first probe | `0.00000004692870392 ETH` |
| First verify, price not met | `0.0000001770826562 ETH` |
| Approve final probe | `0.000000046928750848 ETH` |
| Final verify and withdraw | `0.000000193717099424 ETH` |
| Approve final sale | `0.00000004695270428 ETH` |
| Sell all unlocked tokens | `0.00000011243168645 ETH` |
| Total Buyer1 gas | `0.000003697025530495 ETH` |

### All-Token-Flow Net Gain After Gas

Net profit after gas:

```text
Gross profit before gas - Buyer1 gas

0.003857439934410278 - 0.000003697025530495
= 0.003853742908879783 ETH
```

Net ETH-equivalent return after gas:

```text
0.004858085793495545 - 0.000003697025530495
= 0.00485438876796505 ETH
```

Net multiple after gas:

```text
0.00485438876796505 / 0.001000645859085267
= 4.851255540499267x
```

Net percent gain after gas:

```text
(4.851255540499267 - 1) * 100
= 385.1255540499267%
```

### Why The Realized Sale Was Less Than 5x

The lock target was based on a marginal sell probe:

```text
Sell exactly 1 2027.
Measure how much WETH comes out.
Compare that amount to the baseline 1-token sell output.
```

The final verification probe proved:

```text
1 2027 could be sold for 5.054006279341871x the baseline output.
```

However, Buyer1's final sale was not a one-token sale. It sold:

```text
3184.12653832263799761 2027
```

Because this was a shallow Uniswap V2 pool, selling thousands of tokens moved the AMM reserves and pushed the execution price down during the sale. That is why the marginal one-token price hit slightly above 5x, while the realized whole-position exit was approximately:

```text
4.8573465170999715x gross on the locked position
4.851255540499267x net after including all token-flow costs and Buyer1 gas
```

So the correct interpretation is:

- Yes, the locker price trigger was hit.
- Yes, the lock legitimately unlocked.
- No, the full position did not exit at a full 5x realized multiple because the final sale had price impact.

## Future Contract Notes

Two future improvements were identified during the run:

1. Add a clearer failure signal for unmet price checks.

   The current contract returns `false` from `verifyAndWithdraw` when the target is not met. That is correct behavior, but it is frustrating from an integration perspective because the transaction succeeds without an obvious revert message. A future version should emit or revert with richer detail, for example:

   ```text
   PriceTargetNotMet(currentUnlockValue, targetUnlockValue, ratioBps)
   ```

   That would let frontends and scripts show exactly how close the current price is.

2. Add a buy-side verification option.

   The current locker verifies by selling `PROBE_AMOUNT` of the locked token. That measures executable exit value, which is useful and conservative. But it requires the owner to hold and approve a probe token before verification. A future version could optionally verify by buying a fixed amount of token from the pool, for example with `getAmountsIn` / `swapETHForExactTokens`, so the verifier could fund the check with ETH instead of already holding the token.

   The sell-probe path should remain available because it measures actual exit liquidity. If a buy-probe path is added, it should be clearly labeled as an entry-side price check.
