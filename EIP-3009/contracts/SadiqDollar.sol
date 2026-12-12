// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title SadiqDollar (SDLR)
/// @notice ERC-20 token with EIP-3009 Transfer With Authorization.
/// The holder signs a transfer authorization off-chain (no gas), and a
/// relayer submits it on-chain and pays the gas. Every authorization
/// carries a unique nonce and a validity window, so it can be used
/// only once and only inside its time window.
contract SadiqDollar is ERC20, EIP712, Ownable {
    bytes32 public constant TRANSFER_WITH_AUTHORIZATION_TYPEHASH = keccak256(
        "TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"
    );
    bytes32 public constant RECEIVE_WITH_AUTHORIZATION_TYPEHASH = keccak256(
        "ReceiveWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"
    );
    bytes32 public constant CANCEL_AUTHORIZATION_TYPEHASH =
        keccak256("CancelAuthorization(address authorizer,bytes32 nonce)");

    /// @dev authorizer => nonce => used or canceled
    mapping(address => mapping(bytes32 => bool)) private _authorizationStates;

    event AuthorizationUsed(address indexed authorizer, bytes32 indexed nonce);
    event AuthorizationCanceled(address indexed authorizer, bytes32 indexed nonce);

    error SadiqDollar__AuthorizationExpired();
    error SadiqDollar__AuthorizationNotYetValid();
    error SadiqDollar__AuthorizationAlreadyUsed();
    error SadiqDollar__InvalidSignature();
    error SadiqDollar__CallerNotPayee();
    error SadiqDollar__ZeroInitialSupply();

    constructor(uint256 initialSupply)
        ERC20("Sadiq Dollar", "SDLR")
        EIP712("Sadiq Dollar", "1")
        Ownable(msg.sender)
    {
        if (initialSupply == 0) revert SadiqDollar__ZeroInitialSupply();
        _mint(msg.sender, initialSupply);
    }

    /// @notice 6 decimals, like USDC.
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    /// @notice True if this nonce was already used or canceled.
    function authorizationState(address authorizer, bytes32 nonce) external view returns (bool) {
        return _authorizationStates[authorizer][nonce];
    }

    function mint(address to, uint256 amount) public onlyOwner {
        _mint(to, amount);
    }

    /// @notice Anyone (a relayer) can submit the holder's signed
    /// authorization. The holder pays no gas.
    function transferWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) public {
        bytes32 structHash = keccak256(
            abi.encode(
                TRANSFER_WITH_AUTHORIZATION_TYPEHASH, from, to, value, validAfter, validBefore, nonce
            )
        );
        _transferWithAuthorization(from, to, value, validAfter, validBefore, nonce, structHash, v, r, s);
    }

    /// @notice Same as transferWithAuthorization, but only the payee
    /// (the `to` address) can submit it. This stops a relayer from
    /// front-running the payment.
    function receiveWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) public {
        if (msg.sender != to) revert SadiqDollar__CallerNotPayee();
        bytes32 structHash = keccak256(
            abi.encode(
                RECEIVE_WITH_AUTHORIZATION_TYPEHASH, from, to, value, validAfter, validBefore, nonce
            )
        );
        _transferWithAuthorization(from, to, value, validAfter, validBefore, nonce, structHash, v, r, s);
    }

    /// @notice The holder can cancel an authorization before it is used,
    /// by signing a CancelAuthorization message.
    function cancelAuthorization(address authorizer, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)
        public
    {
        if (_authorizationStates[authorizer][nonce]) {
            revert SadiqDollar__AuthorizationAlreadyUsed();
        }
        bytes32 structHash =
            keccak256(abi.encode(CANCEL_AUTHORIZATION_TYPEHASH, authorizer, nonce));
        address signer = ECDSA.recover(_hashTypedDataV4(structHash), v, r, s);
        if (signer != authorizer) revert SadiqDollar__InvalidSignature();

        _authorizationStates[authorizer][nonce] = true;
        emit AuthorizationCanceled(authorizer, nonce);
    }

    function _transferWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        bytes32 structHash,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) internal {
        // EIP-3009 validity windows are defined against block.timestamp;
        // windows are minutes-to-hours long, so validator timestamp
        // drift of a few seconds cannot change the outcome.
        // forge-lint: disable-next-line(block-timestamp)
        if (block.timestamp <= validAfter) revert SadiqDollar__AuthorizationNotYetValid();
        // forge-lint: disable-next-line(block-timestamp)
        if (block.timestamp >= validBefore) revert SadiqDollar__AuthorizationExpired();
        if (_authorizationStates[from][nonce]) {
            revert SadiqDollar__AuthorizationAlreadyUsed();
        }

        address signer = ECDSA.recover(_hashTypedDataV4(structHash), v, r, s);
        if (signer != from) revert SadiqDollar__InvalidSignature();

        // Mark the nonce used before moving tokens (replay protection).
        _authorizationStates[from][nonce] = true;
        emit AuthorizationUsed(from, nonce);

        _transfer(from, to, value);
    }
}
