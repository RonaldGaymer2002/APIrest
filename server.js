import express from 'express';
import { ethers } from 'ethers';

// Initialize Express App
const app = express();
app.use(express.json());

// ==========================================
// CONFIGURATION & CONSTANTS
// ==========================================

// Port on which the Express server will listen
const PORT = 3000;

// Ganache Local RPC URL
const GANACHE_URL = 'http://127.0.0.1:8545';

// USDT Token Contract Address on Ganache (Update this with your deployed contract address)
const CONTRACT_ADDRESS = '0xB029739310c16F6Ed17a878a82715C9E7460a01E';

// Main/Principal Account used for simulating/estimating gas calls (usually the first Ganache account)
const MAIN_ACCOUNT_ADDRESS = '0xd2e5b2297285cff4f4d4b29d61f903f373ad1246';

// Simplified Human-Readable ABI for the USDT (ERC-20) Smart Contract
const CONTRACT_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function transfer(address to, uint256 value) returns (bool)',
  'function approve(address spender, uint256 value) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)'
];

// Instantiating the JSON-RPC Provider to communicate with Ganache
const provider = new ethers.JsonRpcProvider(GANACHE_URL);

// Instantiating the Read-Only Contract instance
const usdtContract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);

// ==========================================
// API ENDPOINTS
// ==========================================

/**
 * 1. GET /balances/:address
 * Queries and returns the native ETH balance and the USDT token balance simultaneously.
 * - Native ETH: 18 decimals, formatted using ethers.formatEther.
 * - USDT Token: 6 decimals, formatted using ethers.formatUnits(balance, 6).
 */
app.get('/balances/:address', async (req, res) => {
  const { address } = req.params;

  // Validate address format
  if (!ethers.isAddress(address)) {
    return res.status(400).json({ error: 'Dirección Ethereum inválida.' });
  }

  try {
    // Run both queries concurrently to maximize efficiency
    const [ethBalance, usdtBalance] = await Promise.all([
      provider.getBalance(address),
      usdtContract.balanceOf(address)
    ]);

    // Format the balances to readable units
    const formattedEth = ethers.formatEther(ethBalance);
    const formattedUsdt = ethers.formatUnits(usdtBalance, 6);

    return res.status(200).json({
      address,
      balances: {
        ETH: formattedEth,
        USDT: formattedUsdt
      }
    });
  } catch (error) {
    console.error('Error al obtener balances:', error);
    return res.status(500).json({
      error: 'Error al consultar balances en la blockchain.',
      details: error.message
    });
  }
});

/**
 * 2. POST /estimate-gas
 * Simulates a USDT transfer from the main account to estimate the gas cost.
 * Body Parameters:
 * - to: The recipient address.
 * - amount: The amount of USDT tokens to transfer (in standard decimal format, e.g., 10.5).
 */
app.post('/estimate-gas', async (req, res) => {
  const { to, amount } = req.body;

  if (!to || !amount) {
    return res.status(400).json({ error: 'Los parámetros "to" y "amount" son obligatorios.' });
  }

  if (!ethers.isAddress(to)) {
    return res.status(400).json({ error: 'La dirección del destinatario ("to") es inválida.' });
  }

  try {
    // Parse USDT amount (6 decimals)
    const parsedAmount = ethers.parseUnits(amount.toString(), 6);

    // Estimate gas simulating the call from the main account
    const gasEstimate = await usdtContract.transfer.estimateGas(to, parsedAmount, {
      from: MAIN_ACCOUNT_ADDRESS
    });

    // Format gas cost
    const gasWei = gasEstimate.toString();
    const gasGwei = ethers.formatUnits(gasEstimate, 'gwei');

    return res.status(200).json({
      success: true,
      simulation: {
        from: MAIN_ACCOUNT_ADDRESS,
        to,
        amount
      },
      gasEstimate: {
        wei: gasWei,
        gwei: gasGwei
      }
    });
  } catch (error) {
    console.error('Error al estimar gas:', error);
    return res.status(500).json({
      error: 'Error al simular y estimar el costo de gas.',
      details: error.message
    });
  }
});

/**
 * 3. POST /transfer
 * Executes a USDT transfer from the wallet specified by privateKey to recipient.
 * Body Parameters:
 * - to: Recipient address.
 * - amount: Amount of USDT to transfer (e.g., 150.0).
 * - privateKey: The private key of the sender to sign the transaction.
 */
app.post('/transfer', async (req, res) => {
  const { to, amount, privateKey } = req.body;

  if (!to || !amount || !privateKey) {
    return res.status(400).json({ error: 'Los parámetros "to", "amount" y "privateKey" son obligatorios.' });
  }

  if (!ethers.isAddress(to)) {
    return res.status(400).json({ error: 'La dirección del destinatario ("to") es inválida.' });
  }

  try {
    // Instantiate signer wallet
    const wallet = new ethers.Wallet(privateKey, provider);

    // Connect contract instance to the signing wallet
    const contractWithSigner = usdtContract.connect(wallet);

    // Parse USDT amount (6 decimals)
    const parsedAmount = ethers.parseUnits(amount.toString(), 6);

    // Execute transfer
    const tx = await contractWithSigner.transfer(to, parsedAmount);

    // Wait for transaction to be mined
    const receipt = await tx.wait();

    return res.status(200).json({
      success: true,
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber
    });
  } catch (error) {
    console.error('Error al realizar transferencia:', error);
    return res.status(400).json({
      error: 'La transferencia falló o fue revertida por la EVM.',
      details: error.message
    });
  }
});

/**
 * 4. POST /approve
 * Approves a spender to manage a specific limit of USDT tokens on behalf of the wallet.
 * Body Parameters:
 * - spender: The address authorized to spend tokens.
 * - amount: The amount limit of USDT to approve.
 * - privateKey: The private key of the token owner.
 */
app.post('/approve', async (req, res) => {
  const { spender, amount, privateKey } = req.body;

  if (!spender || !amount || !privateKey) {
    return res.status(400).json({ error: 'Los parámetros "spender", "amount" y "privateKey" son obligatorios.' });
  }

  if (!ethers.isAddress(spender)) {
    return res.status(400).json({ error: 'La dirección del spender es inválida.' });
  }

  try {
    // Instantiate signer wallet
    const wallet = new ethers.Wallet(privateKey, provider);

    // Connect contract instance to the signing wallet
    const contractWithSigner = usdtContract.connect(wallet);

    // Parse USDT amount (6 decimals)
    const parsedAmount = ethers.parseUnits(amount.toString(), 6);

    // Execute approve
    const tx = await contractWithSigner.approve(spender, parsedAmount);

    // Wait for transaction to be mined
    const receipt = await tx.wait();

    return res.status(200).json({
      success: true,
      transactionHash: receipt.hash,
      blockNumber: receipt.blockNumber
    });
  } catch (error) {
    console.error('Error al otorgar aprobación:', error);
    return res.status(400).json({
      error: 'La aprobación falló o fue revertida por la EVM.',
      details: error.message
    });
  }
});

/**
 * 5. GET /allowance
 * Queries the amount of USDT tokens that a spender is allowed to spend on behalf of an owner.
 * Query Parameters:
 * - owner: The address of the token owner.
 * - spender: The address of the authorized spender.
 * Example: GET /allowance?owner=0x...&spender=0x...
 */
app.get('/allowance', async (req, res) => {
  const { owner, spender } = req.query;

  if (!owner || !spender) {
    return res.status(400).json({ error: 'Los parámetros de consulta "owner" y "spender" son obligatorios.' });
  }

  if (!ethers.isAddress(owner) || !ethers.isAddress(spender)) {
    return res.status(400).json({ error: 'Direcciones "owner" o "spender" inválidas.' });
  }

  try {
    // Call the allowance view method
    const allowedAmount = await usdtContract.allowance(owner, spender);

    // Format output to readable USDT units (6 decimals)
    const formattedAllowance = ethers.formatUnits(allowedAmount, 6);

    return res.status(200).json({
      owner,
      spender,
      allowance: formattedAllowance
    });
  } catch (error) {
    console.error('Error al obtener allowance:', error);
    return res.status(500).json({
      error: 'Error al consultar allowance en la blockchain.',
      details: error.message
    });
  }
});

// Start Express Server
app.listen(PORT, () => {
  console.log(`Servidor Express corriendo en http://localhost:${PORT}`);
  console.log(`Conectado a Ganache en: ${GANACHE_URL}`);
  console.log(`Dirección del contrato USDT: ${CONTRACT_ADDRESS}`);
});
