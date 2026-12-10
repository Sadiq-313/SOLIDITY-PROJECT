// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title MultiSigWallet — 2-of-3 Multi-Signature Wallet (EIP-712)
/// @notice Koi bhi transaction tabhi execute hoti hai jab 2 alag authorized
/// owners ne us par EIP-712 signature di ho. Har transaction ka apna nonce
/// hota hai, is liye signature dobara use nahi ho sakti (replay protection).
/// Frontend signature count par kabhi bharosa nahi karta — verify hamesha
/// yahan, on-chain hoti hai.
contract MultiSigWallet is EIP712, ReentrancyGuard {
    using ECDSA for bytes32;

    /// @notice Transaction ka structure — yehi EIP-712 typed data banta hai.
    struct Transaction {
        address recipient;
        uint256 amount;
        uint256 nonce;
    }

    /// @notice EIP-712 typehash: keccak256("Transaction(address recipient,uint256 amount,uint256 nonce)")
    bytes32 private constant TRANSACTION_TYPEHASH =
        keccak256("Transaction(address recipient,uint256 amount,uint256 nonce)");

    uint256 public constant REQUIRED_SIGNATURES = 2;
    uint256 public constant TOTAL_OWNERS = 3;

    address[3] public owners;
    mapping(address => bool) public isOwner;

    /// @notice Agla proposal nonce (ab tak kitne proposals ban chuke hain).
    uint256 public nonce;
    mapping(uint256 => Transaction) public proposals;
    mapping(uint256 => bool) public executed;

    event TransactionCreated(
        uint256 indexed nonce,
        address indexed proposer,
        address indexed recipient,
        uint256 amount
    );
    event TransactionExecuted(
        uint256 indexed nonce,
        address indexed recipient,
        uint256 amount,
        address indexed executor
    );
    event Deposit(address indexed sender, uint256 amount);

    error NotOwner();
    error ZeroAddress();
    error ZeroAmount();
    error DuplicateOwner();
    error InsufficientBalance();
    error ProposalNotFound();
    error ProposalMismatch();
    error AlreadyExecuted();
    error NotEnoughSignatures();
    error TooManySignatures();
    error InvalidSignature();
    error DuplicateSignature();
    error UnauthorizedSigner();
    error TransferFailed();

    modifier onlyOwner() {
        if (!isOwner[msg.sender]) revert NotOwner();
        _;
    }

    /// @notice EIP-712 domain: name "MultiSigWallet", version "1".
    /// chainId aur verifyingContract OpenZeppelin khud lagata hai.
    /// @param _owners Exactly 3 owner addresses (koi zero address nahi, koi duplicate nahi).
    constructor(address[3] memory _owners) EIP712("MultiSigWallet", "1") {
        for (uint256 i = 0; i < 3; i++) {
            if (_owners[i] == address(0)) revert ZeroAddress();
            if (isOwner[_owners[i]]) revert DuplicateOwner();
            owners[i] = _owners[i];
            isOwner[_owners[i]] = true;
        }
    }

    /// @notice Wallet mein ETH jama karo (koi bhi bhej sakta hai).
    receive() external payable {
        emit Deposit(msg.sender, msg.value);
    }

    /// @notice Nayi transaction propose karo (sirf owner). Har proposal ko
    /// naya unique nonce milta hai, taake signatures dobara use na hon.
    /// @return proposalNonce Is proposal ka nonce.
    function proposeTransaction(
        address recipient,
        uint256 amount
    ) external onlyOwner returns (uint256 proposalNonce) {
        if (recipient == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();

        proposalNonce = nonce;
        proposals[proposalNonce] = Transaction({
            recipient: recipient,
            amount: amount,
            nonce: proposalNonce
        });
        nonce++;

        emit TransactionCreated(proposalNonce, msg.sender, recipient, amount);
    }

    /// @notice 2 alag owners ki valid EIP-712 signatures se transaction execute karo.
    /// Teesra owner optionally sign kar sakta hai (2 ya 3 signatures qabool hain).
    /// @param txData Wohi transaction jo propose hui thi (recipient, amount, nonce).
    /// @param signatures Owners ki EIP-712 signatures (kam se kam 2, zyada se zyada 3).
    function executeTransaction(
        Transaction calldata txData,
        bytes[] calldata signatures
    ) external onlyOwner nonReentrant {
        if (signatures.length < REQUIRED_SIGNATURES) revert NotEnoughSignatures();
        if (signatures.length > TOTAL_OWNERS) revert TooManySignatures();
        if (txData.nonce >= nonce) revert ProposalNotFound();
        if (executed[txData.nonce]) revert AlreadyExecuted();

        // Proposed transaction se match karna zaroori hai.
        Transaction memory proposed = proposals[txData.nonce];
        if (
            proposed.recipient != txData.recipient ||
            proposed.amount != txData.amount
        ) revert ProposalMismatch();

        if (txData.recipient == address(0)) revert ZeroAddress();
        if (txData.amount == 0) revert ZeroAmount();
        if (address(this).balance < txData.amount) revert InsufficientBalance();

        // EIP-712 digest: domain (name, version, chainId, contract) + transaction data.
        bytes32 digest = _hashTypedDataV4(
            keccak256(
                abi.encode(
                    TRANSACTION_TYPEHASH,
                    txData.recipient,
                    txData.amount,
                    txData.nonce
                )
            )
        );

        // Har signature ko recover karo aur check karo ke signer owner hai
        // aur pehle use nahi hua (duplicate rokna).
        address[] memory signers = new address[](signatures.length);
        for (uint256 i = 0; i < signatures.length; i++) {
            address signer = digest.recover(signatures[i]);
            if (!isOwner[signer]) revert UnauthorizedSigner();
            for (uint256 j = 0; j < i; j++) {
                if (signers[j] == signer) revert DuplicateSignature();
            }
            signers[i] = signer;
        }

        // Checks-effects-interactions: pehle state badlo, phir ETH bhejo.
        executed[txData.nonce] = true;

        (bool success, ) = txData.recipient.call{value: txData.amount}("");
        if (!success) revert TransferFailed();

        emit TransactionExecuted(
            txData.nonce,
            txData.recipient,
            txData.amount,
            msg.sender
        );
    }

    /// @notice Kisi transaction ka EIP-712 digest nikalo (frontend is se
    /// sign karne se pehle digest check kar sakta hai).
    function getTransactionDigest(
        Transaction calldata txData
    ) external view returns (bytes32) {
        return
            _hashTypedDataV4(
                keccak256(
                    abi.encode(
                        TRANSACTION_TYPEHASH,
                        txData.recipient,
                        txData.amount,
                        txData.nonce
                    )
                )
            );
    }

    /// @notice Saare 3 owners wapas karo.
    function getOwners() external view returns (address[3] memory) {
        return owners;
    }

    /// @notice Kisi nonce ki proposed transaction wapas karo.
    function getProposal(
        uint256 proposalNonce
    ) external view returns (Transaction memory) {
        return proposals[proposalNonce];
    }
}
