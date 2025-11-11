import { VelarSDK } from '@velarprotocol/velar-sdk';
import {
  makeContractCall,
  broadcastTransaction,
  PostConditionMode,
  contractPrincipalCV,
  // makeStandardSTXPostCondition,
  AnchorMode,
  uintCV,
  someCV,
  noneCV,
  boolCV,
  tupleCV,
  listCV
} from '@stacks/transactions';
 import { STACKS_MAINNET } from "@stacks/network";
// import dotenv from 'dotenv'; // ✅ correct
// dotenv.config();
import 'dotenv/config'


// import fetch from 'node-fetch';

// === CONFIGURATION ===
// const PRIVATE_KEY = process.env.STACKS_PRIVATE_KEY; // ⚠️ NEVER expose in production
const ACCOUNT_ADDRESS = 'SPAN2FC3ZN3HDDR7QSPWSJQMZXH9YNHDDN3460D8';

const INPUT_TOKEN = 'SP1Y5YSTAHZ88XYK1VPDH24GY0HPX5J4JECTMY4A1.wstx';
const OUTPUT_TOKEN = 'SP1Y5YSTAHZ88XYK1VPDH24GY0HPX5J4JECTMY4A1.velar-token';
const AMOUNT_TO_SWAP = 0.1; // adjust based on token decimals

const network =  STACKS_MAINNET; // ✅ Correct network object

// === HELPERS ===
function convertArgToCV(arg) {
  switch (arg.type) {
    case 'contract': {
      const [addr, contractName] = arg.value.split('.');
      return contractPrincipalCV(addr, contractName);
    }
    case 'uint': return uintCV(arg.value);
    case 'some': return someCV(convertArgToCV(arg.value));
    case 'none': return noneCV();
    case 'true': return boolCV(true);
    case 'false': return boolCV(false);
    case 'tuple': return tupleCV(arg.value);
    case 'list': return listCV(arg.value.map(convertArgToCV)); // ✅ Fix here

    default:
      throw new Error(`Unsupported arg.type: ${arg.type}`);
  }
}

function convertPCtoHR(pc) {
  if (pc.type === 'ft-postcondition') {
    // => a FungiblePostCondition
    return {
      type: 'ft-postcondition',
      address: pc.address,
      condition: pc.condition,    // 'eq' | 'gte' | 'lte'
      amount: pc.amount.toString(),
      asset: pc.asset,           // 'SPxxxx.contract::tokenName'
    };
  }
  if (pc.type === 'stx-postcondition') {
    // => an StxPostCondition
    return {
      type: 'stx-postcondition',
      address: pc.address,
      condition: pc.condition,    // 'eq' | 'gte' | 'lte'
      amount: pc.amount.toString()
    };
  }
  // For NFTs (rare in a swap scenario), you'd do 'nft-postcondition'
  throw new Error(`Unsupported postcondition type: ${pc.type}`);
}

// === MAIN FUNCTION ===
async function main() {
  const sdk = new VelarSDK();

  const swapInstance = await sdk.getSwapInstance({
    account: ACCOUNT_ADDRESS,
    inToken: INPUT_TOKEN,
    outToken: OUTPUT_TOKEN,
  });

  const amountOutResponse = await swapInstance.getComputedAmount({
    amount: 10,
  });

  console.log("Expected output amount for 10 units:", amountOutResponse);

  const swapOptions = await swapInstance.swap({
    amount: AMOUNT_TO_SWAP,
  });

  if (!swapOptions) {
    console.error("❌ swapOptions undefined. Possible token issue.");
    return;
  }

  const functionArgs = swapOptions.functionArgs.map(convertArgToCV);
const postConditions = swapOptions.postConditions.map(convertPCtoHR);

  const txOptions = {
    contractAddress: swapOptions.contractAddress,
    contractName: swapOptions.contractName,
    functionName: swapOptions.functionName,
    functionArgs,
    senderKey: PRIVATE_KEY,
    network,
    postConditionMode: PostConditionMode.Allow,
    postConditions,
    anchorMode: AnchorMode.Any,
  };

  const transaction = await makeContractCall(txOptions);
  console.log("transaction",transaction)
  const response = await broadcastTransaction({transaction});

  if ('error' in response) {
    console.error('❌ Transaction failed:', response.error);
  } else {
    console.log('✅ Transaction broadcasted! TxID:', response.txid);
  }
}

main().catch(console.error);
