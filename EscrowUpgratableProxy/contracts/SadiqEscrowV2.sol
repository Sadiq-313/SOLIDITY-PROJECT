// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {SadiqEscrowV1} from "./SadiqEscrowV1.sol";

/// @title SadiqEscrowV2
/// @notice Upgraded escrow. Inherits V1 so storage layout and all
/// existing deals stay exactly as they were; adds a version bump and
/// helpers that report whether deals are still active.
contract SadiqEscrowV2 is SadiqEscrowV1 {
    function version() public pure override returns (uint256) {
        return 2;
    }

    /// @notice A deal is active while it can still move: created,
    /// funded, accepted or disputed. Released, refunded and resolved
    /// deals are finished.
    function isDealActive(uint256 dealId) public view returns (bool) {
        if (dealId >= dealCount) revert SadiqEscrow__DealNotFound(dealId);
        return _isActive(s_deals[dealId].state);
    }

    /// @notice How many deals are still active right now.
    function activeDealCount() external view returns (uint256 count) {
        for (uint256 i = 0; i < dealCount; i++) {
            if (_isActive(s_deals[i].state)) count++;
        }
    }

    function _isActive(DealState state) internal pure returns (bool) {
        return state == DealState.Created || state == DealState.Funded
            || state == DealState.Accepted || state == DealState.Disputed;
    }
}
