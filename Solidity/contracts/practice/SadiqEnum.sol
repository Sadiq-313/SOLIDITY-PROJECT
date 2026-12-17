// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SadiqEnum
/// @notice Practice contract for enums.
/// An enum is a named list of options. Under the hood each option is a
/// small integer (Pending = 0, Active = 1, Paused = 2, Closed = 3),
/// but in code you use the readable names instead of magic numbers.
/// Enums are perfect for state machines: order status, game phase,
/// proposal state, and so on.
contract SadiqEnum {
    enum Status {
        Pending, // 0 - created, not started yet
        Active, // 1 - running
        Paused, // 2 - temporarily stopped
        Closed // 3 - finished for good
    }

    /// @notice Current status. Starts at Pending (the first option, 0).
    Status public status;

    event StatusChanged(Status previousStatus, Status newStatus);

    /// @notice Read the current status.
    function getStatus() external view returns (Status) {
        return status;
    }

    /// @notice Move to the next status: Pending -> Active -> Paused ->
    /// Closed. Once Closed, there is nowhere further to go, so the call
    /// reverts.
    function advanceStatus() external {
        require(status != Status.Closed, "Already closed");
        Status previousStatus = status;
        // Enums convert to/from integers explicitly.
        status = Status(uint256(status) + 1);
        emit StatusChanged(previousStatus, status);
    }

    /// @notice Jump straight to a chosen status.
    function setStatus(Status newStatus) external {
        Status previousStatus = status;
        status = newStatus;
        emit StatusChanged(previousStatus, newStatus);
    }

    /// @notice True only while the status is Active. Comparing enums
    /// with == is how you branch on state in real contracts.
    function isActive() external view returns (bool) {
        return status == Status.Active;
    }
}
