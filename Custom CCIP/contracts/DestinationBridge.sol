// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {BridgeToken} from "./BridgeToken.sol";

/// @title DestinationBridge
/// @notice Lives on the destination chain. The authorized relayer -
/// who watches TokensBridged events on the source chain - calls
/// completeTransfer() here to mint the matching amount to the
/// receiver. Each transfer ID can be completed only once.
///
/// TRUST ASSUMPTION: this design trusts the relayer. The contract
/// cannot verify what happened on the source chain by itself, so a
/// dishonest relayer could mint without a matching burn. Production
/// bridges remove this trust with light-client proofs, validator
/// sets, or optimistic verification - see the README.
contract DestinationBridge is Ownable, Pausable {
    BridgeToken public immutable TOKEN;

    /// @notice The only address allowed to complete transfers.
    address public relayer;

    /// @notice transferId => already completed (replay protection).
    mapping(bytes32 => bool) public processedTransfers;

    event TransferCompleted(
        bytes32 indexed transferId, address indexed receiver, uint256 amount
    );
    event RelayerUpdated(address indexed oldRelayer, address indexed newRelayer);

    error DestinationBridge__NotRelayer();
    error DestinationBridge__AlreadyProcessed();
    error DestinationBridge__ZeroAmount();
    error DestinationBridge__ZeroReceiver();
    error DestinationBridge__ZeroRelayer();

    constructor(BridgeToken token_, address relayer_) Ownable(msg.sender) {
        if (relayer_ == address(0)) revert DestinationBridge__ZeroRelayer();
        TOKEN = token_;
        relayer = relayer_;
    }

    modifier onlyRelayer() {
        if (msg.sender != relayer) revert DestinationBridge__NotRelayer();
        _;
    }

    /// @notice Complete a bridged transfer by minting to the receiver.
    /// Called by the relayer after seeing TokensBridged on the source
    /// chain. The same transferId can never be completed twice.
    function completeTransfer(bytes32 transferId, address receiver, uint256 amount)
        external
        onlyRelayer
        whenNotPaused
    {
        if (amount == 0) revert DestinationBridge__ZeroAmount();
        if (receiver == address(0)) revert DestinationBridge__ZeroReceiver();
        if (processedTransfers[transferId]) {
            revert DestinationBridge__AlreadyProcessed();
        }

        // Mark processed BEFORE minting, so this ID can never mint twice.
        processedTransfers[transferId] = true;

        emit TransferCompleted(transferId, receiver, amount);

        TOKEN.mint(receiver, amount);
    }

    /// @notice Rotate the relayer address (owner only).
    function setRelayer(address newRelayer) external onlyOwner {
        if (newRelayer == address(0)) revert DestinationBridge__ZeroRelayer();
        emit RelayerUpdated(relayer, newRelayer);
        relayer = newRelayer;
    }

    /// @notice Emergency stop: no transfers can complete while paused.
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }
}
