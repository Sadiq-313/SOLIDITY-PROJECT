// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {BridgeToken} from "./BridgeToken.sol";

/// @title SourceBridge
/// @notice Lives on the source chain. A user calls bridgeTokens() and
/// their tokens are burned here. The emitted TokensBridged event -
/// carrying a unique transfer ID - is what the relayer watches for.
/// The matching amount is then minted on the destination chain.
contract SourceBridge is Ownable, Pausable {
    BridgeToken public immutable TOKEN;

    /// @notice Incrementing counter that makes every transfer ID unique.
    uint256 public nonce;

    event TokensBridged(
        bytes32 indexed transferId,
        address indexed sender,
        address indexed destinationReceiver,
        uint256 amount
    );

    error SourceBridge__ZeroAmount();
    error SourceBridge__ZeroReceiver();

    constructor(BridgeToken token_) Ownable(msg.sender) {
        TOKEN = token_;
    }

    /// @notice Burn `amount` of the caller's tokens on this chain and
    /// announce the transfer for the relayer.
    /// @param amount How many tokens to bridge.
    /// @param destinationReceiver Who receives the minted tokens on the
    /// destination chain (can be a different address than the sender).
    /// @return transferId The unique ID of this transfer.
    function bridgeTokens(uint256 amount, address destinationReceiver)
        external
        whenNotPaused
        returns (bytes32 transferId)
    {
        if (amount == 0) revert SourceBridge__ZeroAmount();
        if (destinationReceiver == address(0)) revert SourceBridge__ZeroReceiver();

        // Unique per transfer: chain, sender, receiver, amount and a
        // nonce that never repeats on this bridge.
        transferId = keccak256(
            abi.encodePacked(block.chainid, msg.sender, destinationReceiver, amount, nonce)
        );
        nonce += 1;

        // Announce, then burn. If the burn fails (not enough balance)
        // the whole call reverts and the event is discarded with it,
        // so the relayer can never see a transfer that did not burn.
        emit TokensBridged(transferId, msg.sender, destinationReceiver, amount);

        TOKEN.burnFromAccount(msg.sender, amount);
    }

    /// @notice Emergency stop: no new transfers can start while paused.
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }
}
