// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SadiqFoundryDemo
/// @notice A tiny storage contract used to practise the full Foundry
///         workflow: build -> test -> deploy script -> read/write with Cast.
contract SadiqFoundryDemo {
    uint256 private s_number;

    event NumberUpdated(uint256 previousNumber, uint256 newNumber);

    error SadiqFoundryDemo__ZeroNotAllowed();

    constructor(uint256 initialNumber) {
        if (initialNumber == 0) revert SadiqFoundryDemo__ZeroNotAllowed();
        s_number = initialNumber;
    }

    function setNumber(uint256 newNumber) public {
        if (newNumber == 0) revert SadiqFoundryDemo__ZeroNotAllowed();
        uint256 previousNumber = s_number;
        s_number = newNumber;
        emit NumberUpdated(previousNumber, newNumber);
    }

    function increment() public {
        uint256 previousNumber = s_number;
        s_number = previousNumber + 1;
        emit NumberUpdated(previousNumber, s_number);
    }

    function getNumber() public view returns (uint256) {
        return s_number;
    }
}
