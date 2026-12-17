// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {SadiqCounterV1} from "./SadiqCounterV1.sol";

/// @title SadiqCounterV2
/// @notice Upgraded counter. Inherits V1 so the storage layout stays
/// identical (count, owner), and only APPENDS a new variable (step)
/// plus new functions. Existing count and owner survive the upgrade.
contract SadiqCounterV2 is SadiqCounterV1 {
    // Appended after V1's variables - never reorder inherited storage.
    uint256 public step;

    event StepChanged(uint256 newStep);

    error SadiqCounter__ZeroStep();

    /// @notice Runs once after upgrading, to set the new variable.
    function initializeV2(uint256 step_) public reinitializer(2) {
        if (step_ == 0) revert SadiqCounter__ZeroStep();
        step = step_;
        emit StepChanged(step_);
    }

    /// @notice In V2, increment adds the step instead of 1.
    function increment() public override {
        count += step;
        emit CountChanged(count, msg.sender);
    }

    /// @notice New in V2: decrease the count, never below zero.
    function decrement() public {
        count = count >= step ? count - step : 0;
        emit CountChanged(count, msg.sender);
    }

    /// @notice New in V2: add any amount.
    function incrementBy(uint256 amount) public {
        count += amount;
        emit CountChanged(count, msg.sender);
    }

    function setStep(uint256 newStep) public onlyOwner {
        if (newStep == 0) revert SadiqCounter__ZeroStep();
        step = newStep;
        emit StepChanged(newStep);
    }

    function version() public pure override returns (uint256) {
        return 2;
    }
}
