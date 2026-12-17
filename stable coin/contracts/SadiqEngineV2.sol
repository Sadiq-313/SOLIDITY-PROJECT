// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {SadiqEngineV1} from "./SadiqEngineV1.sol";

/// @title SadiqEngineV2
/// @notice UUPS upgrade of SadiqEngineV1. Same proxy, same storage:
/// collateral and debt records carry over untouched. The only change
/// is that minting now charges a flat fee worth $1 of collateral,
/// taken from the minter's deposited collateral and sent to a treasury.
contract SadiqEngineV2 is SadiqEngineV1 {
    // --- Appended storage (V1 layout above stays identical) ---
    address public treasury;
    uint256 public mintFeeUsd; // 18 decimals, e.g. 1e18 = $1

    event MintFeeCharged(address indexed user, uint256 feeCollateral, address indexed treasury);
    event TreasuryUpdated(address indexed newTreasury);
    event MintFeeUpdated(uint256 newFeeUsd);

    error SadiqEngineV2__InsufficientCollateralForFee();

    /// @notice Called once, atomically with the upgrade
    /// (upgradeToAndCall data), to set up V2's new variables.
    function initializeV2(address treasury_) external reinitializer(2) onlyOwner {
        if (treasury_ == address(0)) revert SadiqEngine__ZeroAddress();
        treasury = treasury_;
        mintFeeUsd = 1e18; // $1
        emit TreasuryUpdated(treasury_);
    }

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert SadiqEngine__ZeroAddress();
        treasury = newTreasury;
        emit TreasuryUpdated(newTreasury);
    }

    function setMintFeeUsd(uint256 newFeeUsd) external onlyOwner {
        mintFeeUsd = newFeeUsd;
        emit MintFeeUpdated(newFeeUsd);
    }

    /// @notice The collateral amount that the current fee is worth.
    function getMintFeeCollateral() public view returns (uint256) {
        return getCollateralAmountFromUsd(mintFeeUsd);
    }

    /// @notice V2 minting: charge the fee from deposited collateral,
    /// then mint exactly like V1 (health factor still enforced after
    /// the fee is deducted).
    function mintStable(uint256 amount) external override nonReentrant {
        uint256 fee = getMintFeeCollateral();
        if (collateralDeposited[msg.sender] < fee) {
            revert SadiqEngineV2__InsufficientCollateralForFee();
        }
        collateralDeposited[msg.sender] -= fee;
        emit MintFeeCharged(msg.sender, fee, treasury);
        _mintStable(msg.sender, amount);
        // nonReentrant guard is active and state is updated first (CEI).
        // forge-lint: disable-next-line(reentrancy-no-eth)
        if (!collateralToken.transfer(treasury, fee)) {
            revert SadiqEngine__TransferFailed();
        }
    }
}
