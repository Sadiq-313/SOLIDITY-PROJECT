// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SadiqValueStore
/// @notice The simplest possible on-chain storage: one number that anyone
/// can read, and anyone can update. Every update is recorded in an event
/// and counted, so the history of changes is visible on-chain.
contract SadiqValueStore {
    /// @notice The stored value.
    uint256 private _value;

    /// @notice How many times the value has been updated since deployment.
    uint256 public updateCount;

    /// @notice Emitted on every update, with who changed it and from what.
    event ValueUpdated(address indexed user, uint256 previousValue, uint256 newValue);

    /// @param initialValue The value stored at deployment time.
    constructor(uint256 initialValue) {
        _value = initialValue;
    }

    /// @notice Read the current value. View function: costs no gas.
    function getValue() external view returns (uint256) {
        return _value;
    }

    /// @notice Replace the stored value and record the change.
    function updateValue(uint256 newValue) external {
        uint256 previousValue = _value;
        _value = newValue;
        updateCount += 1;
        emit ValueUpdated(msg.sender, previousValue, newValue);
    }
}
